import express from "express";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  id,
  nowIso,
  listMemorials,
  getMemorial,
  getMemorialRow,
  tokenMatches,
  purgeExpiredRemovals,
  serializeMemorial,
  applyFrameUpgrade,
  addVideoSlot,
  nextSlot,
  initSchema,
  assignStallNumbers,
  DOOR_STYLES,
  TRIBUTE_KINDS,
  BARN_SLOTS,
  PADDOCK_SLOTS,
  PASTURE_SLOTS,
  get,
  run,
} from "./db.js";
import { runCleanSlateOnce } from "./cleanSlate.js";
import { runHenryUpdateOnce } from "./henryUpdate.js";
import { cronAuthorized, ensureMonthlyDigestSchema, handleUnsubscribe, runMonthlyDigest } from "./monthlyDigest.js";
import { initStore, storageMode } from "./sql.js";
import { deleteAsset, readAsset, saveAsset } from "./assets.js";
import {
  createCheckoutSession,
  fulfillSession,
  handleStripeWebhook,
  paymentsMode,
  stripeEnabled,
} from "./payments.js";
import {
  applyGiftCardCredit,
  createGiftCard,
  createGiftCardCheckout,
  emailConfigured,
  fulfillGiftCardSession,
  getGiftCardByCode,
  giftLink,
  publicGiftCard,
  sendGiftCardEmail,
} from "./giftCards.js";
import { logNoteEmailStatus, queueOwnerNoteEmail } from "./noteEmails.js";
import { freeTributesFor, TRIBUTE_NAMES } from "../shared/tributes.js";
import { ensureAnalyticsSchema, recordVisit, statsSummary } from "./analytics.js";
import { STATS_PAGE_HTML } from "./statsPage.js";
import {
  shopItem,
  photoPack,
  SHOP_CATEGORIES,
  SHOP_ITEMS,
  PHOTO_PACKS,
  MAX_EXTRA_PHOTOS,
  frameItem,
  FRAME_ITEMS,
  FRAME_SWATCHES,
  isValidFrameColor,
  MEMORY_VIDEO,
  MEMORIAL_NOTE,
  memorialNoteItem,
  MAX_NOTE_CHARS,
  memoryVideoItem,
  MAX_MEMORY_VIDEOS,
  MAX_VIDEO_BYTES,
  VIDEO_MIME_TYPES,
  PLUSH_ITEMS,
} from "../shared/shop.js";
import { normalizeCountryCode, isCountryCode } from "../shared/countries.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(root, "dist");

function newToken() {
  return crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function placeLabel(memorial) {
  if (memorial.location === "paddock") {
    return `paddock fence post ${memorial.slotIndex + 1}`;
  }
  if (memorial.location === "pasture") {
    return `pasture fence post ${memorial.slotIndex + 1}`;
  }
  return `barn stall ${memorial.slotIndex + 1}`;
}

async function serializeOwnerMemorial(row) {
  if (!row.removed_at) return getMemorial(row.id);
  return serializeMemorial(row, { detail: true });
}

async function requireOwner(req, res) {
  const row = await getMemorialRow(req.params.id);
  const token = clean(req.body?.token || req.query?.token || req.headers["x-edit-token"], 80);
  if (!tokenMatches(row, token)) {
    res.status(403).json({ error: "This private edit link is not valid on this memorial." });
    return null;
  }
  return row;
}

const app = express();
const port = Number(process.env.PORT || 3000);
app.set("trust proxy", 1);

app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  try {
    await handleStripeWebhook(req);
    res.json({ received: true });
  } catch (err) {
    console.error(err);
    if (err.status === 503) {
      res.status(503).json({ error: err.message });
      return;
    }
    if (err.type === "StripeSignatureVerificationError") {
      res.status(400).json({ error: "The Stripe webhook could not be verified." });
      return;
    }
    res.status(500).json({ error: "The paid checkout could not be completed yet." });
  }
});

app.use(express.json({ limit: "200kb" }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith("image/")) {
      cb(new Error("Please upload a photo."));
      return;
    }
    cb(null, true);
  },
});

function clean(value, max) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

// Free "Heart Horse" flag: accepts isHeartHorse / is_heart_horse as "1", "true", true or "on".
// Returns null when the field was not sent at all.
function readHeartHorse(body) {
  const raw = body?.isHeartHorse ?? body?.is_heart_horse;
  if (raw === undefined || raw === null) return null;
  const value = String(raw).trim().toLowerCase();
  return ["1", "true", "on", "yes"].includes(value) ? 1 : 0;
}

// Optional country: accepts countryCode / country_code. Returns undefined when not sent,
// "" for blank ("None / Not shown"), the uppercase code when valid, or null when invalid.
function readCountryCode(body) {
  if (!body) return undefined;
  const raw = body.countryCode !== undefined ? body.countryCode : body.country_code;
  if (raw === undefined || raw === null) return undefined;
  return normalizeCountryCode(raw);
}

function cleanMultiline(value, max) {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, max);
}

function photoFilename(file) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  const safe = [".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext) ? ext : ".jpg";
  return `${id("photo")}${safe}`;
}

function contentTypeFor(name, fallback) {
  if (fallback) return fallback;
  const ext = path.extname(name).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

async function persistPhoto(file) {
  const filename = photoFilename(file);
  await saveAsset(filename, file.buffer, file.mimetype || contentTypeFor(filename));
  return filename;
}

function withPhoto(handler) {
  return (req, res, next) => {
    upload.single("photo")(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || "The photo could not be saved." });
        return;
      }
      Promise.resolve(handler(req, res)).catch(next);
    });
  };
}

app.get("/uploads/:name", async (req, res) => {
  const asset = await readAsset(req.params.name);
  if (!asset) {
    res.status(404).end();
    return;
  }
  res.setHeader("Cache-Control", "public, max-age=604800");
  res.type(contentTypeFor(req.params.name, asset.contentType));
  res.send(Buffer.from(asset.bytes));
});

// ---- Anonymous live visitor presence (in memory only; no names, IPs, or personal info) ----
const PRESENCE_TTL_MS = 12000;
const PRESENCE_MAX = 500;
const presence = new Map();
const PRESENCE_AREAS = new Set(["barn", "gate", "paddock", "pasture"]);

function presenceId(value) {
  const s = typeof value === "string" ? value.trim() : "";
  return /^[A-Za-z0-9_-]{8,64}$/.test(s) ? s : "";
}

function prunePresence(now = Date.now()) {
  for (const [key, v] of presence) {
    if (now - v.updatedAt > PRESENCE_TTL_MS) presence.delete(key);
  }
}

function finiteNum(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

app.post("/api/presence", (req, res) => {
  res.set("Cache-Control", "no-store");
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const vid = presenceId(body.id);
  if (!vid) {
    res.status(400).json({ error: "Invalid visitor." });
    return;
  }
  const now = Date.now();
  prunePresence(now);
  if (presence.has(vid) || presence.size < PRESENCE_MAX) {
    presence.set(vid, {
      x: finiteNum(body.x, 0, -40, 40),
      z: finiteNum(body.z, 3, -10, 90),
      yaw: finiteNum(body.yaw, Math.PI, -100, 100),
      area: PRESENCE_AREAS.has(body.area) ? body.area : "barn",
      style: Math.floor(finiteNum(body.style, 0, 0, 5)),
      updatedAt: now,
    });
  }
  const visitors = [];
  for (const [key, v] of presence) {
    if (key === vid) continue;
    visitors.push({ id: key, x: v.x, z: v.z, yaw: v.yaw, area: v.area, style: v.style });
  }
  res.json({ visitors });
});

app.post(
  "/api/presence/leave",
  express.text({ type: ["text/plain", "application/json"], limit: "2kb" }),
  (req, res) => {
    res.set("Cache-Control", "no-store");
    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        body = {};
      }
    }
    const vid = presenceId(body?.id);
    if (vid) presence.delete(vid);
    res.json({ ok: true });
  }
);

// ---- Anonymous visitor stats (unlisted /stats page; aggregate counts only) ----
function noIndexNoStore(res) {
  res.set("X-Robots-Tag", "noindex, nofollow");
  res.set("Cache-Control", "no-store");
}

function liveVisitorCount() {
  prunePresence();
  return presence.size;
}

app.post(
  "/api/visit",
  express.text({ type: ["text/plain", "application/json"], limit: "4kb" }),
  (req, res) => {
    res.set("Cache-Control", "no-store");
    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        body = {};
      }
    }
    if (!body || typeof body !== "object") body = {};
    // Answer immediately; recording happens in the background and never affects the visitor.
    res.status(204).end();
    recordVisit(req, body).catch((err) => console.error("visit tracking failed:", err?.message || err));
  }
);

app.get("/api/stats", async (_req, res, next) => {
  noIndexNoStore(res);
  try {
    res.json(await statsSummary(liveVisitorCount()));
  } catch (err) {
    next(err);
  }
});

app.get(["/stats", "/stats/"], (_req, res) => {
  noIndexNoStore(res);
  res.type("html").send(STATS_PAGE_HTML);
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, storage: storageMode(), payments: paymentsMode() });
});

app.get("/healthz", (_req, res) => {
  res.status(200).type("text/plain").send("ok");
});

app.get("/api/memorials", async (_req, res) => {
  res.json({ memorials: await listMemorials() });
});

app.get("/api/memorials/:id", async (req, res) => {
  const memorial = await getMemorial(req.params.id);
  if (!memorial) {
    res.status(404).json({ error: "That memorial could not be found." });
    return;
  }
  res.json({ memorial });
});

// Monthly tribute summary emails for stall owners (called by a monthly scheduler).
app.post("/api/cron/monthly-tributes", async (req, res) => {
  const auth = cronAuthorized(req);
  if (!auth.configured) {
    res.status(503).json({ error: "Monthly tribute summaries are not configured yet (CRON_SECRET is not set)." });
    return;
  }
  if (!auth.ok) {
    res.status(401).json({ error: "Not authorized." });
    return;
  }
  const dry = String(req.query.dryRun ?? req.body?.dryRun ?? "").toLowerCase();
  const dryRun = ["1", "true", "yes"].includes(dry);
  const month = req.query.month ?? req.body?.month;
  try {
    const result = await runMonthlyDigest({ monthKey: month ? String(month) : undefined, dryRun });
    res.json(result);
  } catch (error) {
    if (Number(error?.status) === 400) {
      res.status(400).json({ error: error.message });
      return;
    }
    throw error;
  }
});

// One-click unsubscribe from monthly tribute summaries.
app.get("/api/email/unsubscribe", handleUnsubscribe);

app.get("/api/shop", (_req, res) => {
  res.json({
    preview: !stripeEnabled(),
    payments: paymentsMode(),
    categories: SHOP_CATEGORIES,
    items: SHOP_ITEMS,
    frames: FRAME_ITEMS,
    frameSwatches: FRAME_SWATCHES,
    photoPacks: PHOTO_PACKS,
    memoryVideo: MEMORY_VIDEO,
    plushies: PLUSH_ITEMS,
    memorialNote: MEMORIAL_NOTE,
  });
});

app.get("/api/checkout/session/:id", async (req, res) => {
  if (!stripeEnabled()) {
    res.status(503).json({ error: "Stripe is not connected." });
    return;
  }
  const giftCardResult = await fulfillGiftCardSession(req, clean(req.params.id, 120));
  if (giftCardResult) {
    if (!giftCardResult.paid) {
      res.status(402).json({ error: "That payment is not complete yet." });
      return;
    }
    const card = giftCardResult.giftCard;
    res.json({
      paid: true,
      kind: "gift_card",
      giftCard: { ...publicGiftCard(card), recipientEmail: card.recipient_email },
      giftUrl: giftLink(req, card.code),
      emailSent: Boolean(Number(card.email_sent)),
      emailConfigured: emailConfigured(),
    });
    return;
  }
  const result = await fulfillSession(clean(req.params.id, 120));
  if (!result.paid) {
    res.status(402).json({ error: "That payment is not complete yet." });
    return;
  }
  if (result.order?.status !== "fulfilled") {
    res.status(503).json({ error: "Payment received. The gift is still being added." });
    return;
  }
  res.json({
    paid: true,
    kind: result.order.kind,
    memorial: result.memorial,
  });
});

app.post("/api/memorials/:id/photo-packs", async (req, res) => {
  const memorial = await getMemorial(req.params.id);
  if (!memorial) {
    res.status(404).json({ error: "That memorial could not be found." });
    return;
  }
  const pack = photoPack(clean(req.body.packId, 40));
  if (!pack) {
    res.status(400).json({ error: "Please choose a photo pack." });
    return;
  }
  const nextLimit =
    pack.mode === "set"
      ? Math.max(memorial.extraPhotoLimit, pack.slots)
      : Math.min(MAX_EXTRA_PHOTOS, memorial.extraPhotoLimit + pack.slots);
  if (nextLimit === memorial.extraPhotoLimit) {
    res.status(409).json({ error: "This memorial already has the full memory album." });
    return;
  }
  if (stripeEnabled()) {
    const session = await createCheckoutSession(req, {
      memorial,
      kind: "photo_pack",
      itemId: pack.id,
    });
    res.status(201).json({ preview: false, checkoutUrl: session.url });
    return;
  }
  await run(
    `INSERT INTO photo_packs (id, memorial_id, pack_id, price_cents, created_at) VALUES (?, ?, ?, ?, ?)`,
    [id("pack"), memorial.id, pack.id, pack.priceCents, nowIso()]
  );
  await run(`UPDATE memorials SET extra_photo_limit = ? WHERE id = ?`, [nextLimit, memorial.id]);
  res.status(201).json({ preview: true, memorial: await getMemorial(memorial.id) });
});

app.post(
  "/api/memorials/:id/photos",
  withPhoto(async (req, res) => {
    const memorial = await getMemorial(req.params.id);
    if (!memorial) {
      res.status(404).json({ error: "That memorial could not be found." });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: "Please choose a photo to add." });
      return;
    }
    if (memorial.extraPhotos.length >= memorial.extraPhotoLimit) {
      res.status(409).json({ error: "Add a photo pack before uploading more photos." });
      return;
    }
    const filename = await persistPhoto(req.file);
    const caption = cleanMultiline(req.body?.caption, 240);
    await run(
      `INSERT INTO memorial_photos (id, memorial_id, photo_path, sort_order, created_at, caption)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id("pic"), memorial.id, filename, memorial.extraPhotos.length, nowIso(), caption]
    );
    res.status(201).json({ memorial: await getMemorial(memorial.id) });
  })
);

app.post("/api/memorials/:id/gifts", async (req, res) => {
  const memorial = await getMemorial(req.params.id);
  if (!memorial) {
    res.status(404).json({ error: "That memorial could not be found." });
    return;
  }
  const item = shopItem(clean(req.body.itemId, 40));
  const gifterName = clean(req.body.gifterName, 40) || "A friend";
  if (!item) {
    res.status(400).json({ error: "Please choose an item from the shop." });
    return;
  }
  const frame = frameItem(item.id);
  if (memoryVideoItem(item.id) && (memorial.videoLimit || 0) >= MAX_MEMORY_VIDEOS) {
    res.status(409).json({ error: "This memorial already has the most Memory Videos it can hold." });
    return;
  }
  const isNote = Boolean(memorialNoteItem(item.id));
  const noteMessage = isNote ? cleanMultiline(req.body.noteMessage ?? req.body.message, MAX_NOTE_CHARS) : null;
  if (isNote && !noteMessage) {
    res.status(400).json({ error: "Please write a few words for your memorial note." });
    return;
  }
  let frameColor = null;
  if (frame?.customColor) {
    frameColor = String(req.body.frameColor ?? "").trim().toLowerCase();
    if (!isValidFrameColor(frameColor)) {
      res.status(400).json({ error: "Please pick a frame color first." });
      return;
    }
  }
  const giftCardCode = clean(req.body.giftCardCode, 20);
  let credit = { covered: 0, card: null };
  if (giftCardCode) {
    const card = await getGiftCardByCode(giftCardCode);
    if (!card || card.status !== "active" || Number(card.remaining_cents) <= 0) {
      res.status(400).json({ error: "That gift card has no credit left to apply." });
      return;
    }
  }
  if (stripeEnabled() && !giftCardCode) {
    const session = await createCheckoutSession(req, {
      memorial,
      kind: "gift",
      itemId: item.id,
      gifterName,
      frameColor,
      noteMessage,
    });
    res.status(201).json({ preview: false, checkoutUrl: session.url });
    return;
  }
  if (giftCardCode) credit = await applyGiftCardCredit(giftCardCode, item.priceCents);
  if (isNote) {
    const noteId = id("note");
    await run(
      `INSERT INTO memorial_notes (id, horse_id, author_name, message, created_at) VALUES (?, ?, ?, ?, ?)`,
      [noteId, memorial.id, gifterName, noteMessage, nowIso()]
    );
    // Email the stall owner (async; never fails the note save). Covers gift-card credit and preview mode.
    queueOwnerNoteEmail({ kind: "memorial_note", noteId, memorialId: memorial.id, source: giftCardCode ? "gift-card" : "preview" });
  } else {
  await run(
    `INSERT INTO gifts (id, memorial_id, item_id, gifter_name, price_cents, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id("gift"), memorial.id, item.id, gifterName, item.priceCents, nowIso()]
  );
  }
  if (frame) await applyFrameUpgrade(memorial.id, frame.frameStyle, frameColor);
  if (memoryVideoItem(item.id)) await addVideoSlot(memorial.id);
  res.status(201).json({
    preview: true,
    memorial: await getMemorial(memorial.id),
    ...(giftCardCode ? { giftCreditAppliedCents: credit.covered, giftCard: publicGiftCard(credit.card) } : {}),
  });
});



// ---- $5.99 "Gift a Place in the Barn" e-gift cards ------------------------
app.post("/api/gift-cards/checkout", async (req, res) => {
  const recipientName = clean(req.body?.recipientName, 60);
  const recipientEmail = clean(req.body?.recipientEmail, 120).toLowerCase();
  const senderName = clean(req.body?.senderName, 60);
  const message = cleanMultiline(req.body?.message, 500);
  if (!recipientName) {
    res.status(400).json({ error: "Please enter the recipient's name." });
    return;
  }
  if (!recipientEmail || !validEmail(recipientEmail)) {
    res.status(400).json({ error: "Please enter a valid email address for the recipient." });
    return;
  }
  if (!senderName) {
    res.status(400).json({ error: "Please enter your name." });
    return;
  }
  if (stripeEnabled()) {
    const pending = await createGiftCard({ recipientName, recipientEmail, senderName, message, status: "pending" });
    const session = await createGiftCardCheckout(req, pending);
    res.status(201).json({ preview: false, checkoutUrl: session.url });
    return;
  }
  let card = await createGiftCard({ recipientName, recipientEmail, senderName, message, status: "active" });
  const emailSent = await sendGiftCardEmail(req, card);
  if (emailSent) card = await getGiftCardByCode(card.code);
  res.status(201).json({
    preview: true,
    giftCard: { ...publicGiftCard(card), recipientEmail: card.recipient_email },
    giftUrl: giftLink(req, card.code),
    emailSent,
    emailConfigured: emailConfigured(),
  });
});

app.get("/api/gift-cards/:code", async (req, res) => {
  const card = await getGiftCardByCode(req.params.code);
  if (!card || card.status === "pending") {
    res.status(404).json({ error: "That gift card could not be found." });
    return;
  }
  res.json({ giftCard: publicGiftCard(card) });
});

// Check a gift card code before applying its credit at shop checkout.
app.post("/api/gift-cards/:code/redeem", async (req, res) => {
  const card = await getGiftCardByCode(req.params.code);
  if (!card || card.status === "pending") {
    res.status(404).json({ error: "That gift card could not be found." });
    return;
  }
  res.json({ giftCard: publicGiftCard(card), usable: card.status === "active" && Number(card.remaining_cents) > 0 });
});

// ---- Memory Video add-on -------------------------------------------------
const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_VIDEO_BYTES },
});

function withVideo(handler) {
  return (req, res, next) => {
    videoUpload.single("video")(req, res, (err) => {
      if (err) {
        const tooBig = err.code === "LIMIT_FILE_SIZE";
        res.status(tooBig ? 413 : 400).json({
          error: tooBig ? "That video is too large. Please choose a clip up to 15 MB." : "The video could not be saved.",
        });
        return;
      }
      Promise.resolve(handler(req, res)).catch(next);
    });
  };
}

// Detect the real container from the file bytes (phones sometimes send odd MIME types).
function sniffVideoType(buf, declared, originalName) {
  if (!buf || buf.length < 12) return null;
  if (buf.toString("latin1", 4, 8) === "ftyp") {
    const brand = buf.toString("latin1", 8, 12);
    return brand === "qt  " ? "video/quicktime" : "video/mp4";
  }
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "video/webm";
  const ext = path.extname(originalName || "").toLowerCase();
  if (VIDEO_MIME_TYPES.includes(declared)) return declared === "video/x-m4v" ? "video/mp4" : declared;
  if ([".mp4", ".m4v"].includes(ext)) return "video/mp4";
  if (ext === ".mov") return "video/quicktime";
  if (ext === ".webm") return "video/webm";
  return null;
}

app.post(
  "/api/memorials/:id/videos",
  withVideo(async (req, res) => {
    const memorial = await getMemorial(req.params.id);
    if (!memorial) {
      res.status(404).json({ error: "That memorial could not be found." });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: "Please choose a video to add." });
      return;
    }
    if ((memorial.videos || []).length >= (memorial.videoLimit || 0)) {
      res.status(409).json({ error: "Add a Memory Video ($3.99) before uploading a video." });
      return;
    }
    const mimeType = sniffVideoType(req.file.buffer, req.file.mimetype, req.file.originalname);
    if (!mimeType) {
      res.status(400).json({ error: "Please upload an MP4, MOV, or WebM video." });
      return;
    }
    const caption = cleanMultiline(req.body?.caption, 240);
    await run(
      "INSERT INTO memorial_videos (id, memorial_id, mime_type, bytes, byte_size, caption, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [id("vid"), memorial.id, mimeType, req.file.buffer, req.file.buffer.length, caption, nowIso()]
    );
    res.status(201).json({ memorial: await getMemorial(memorial.id) });
  })
);

function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(header || "").trim());
  if (!match || (match[1] === "" && match[2] === "")) return null;
  let start;
  let end;
  if (match[1] === "") {
    const suffix = Number(match[2]);
    if (!suffix) return { unsatisfiable: true };
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  if (start >= size || start > end) return { unsatisfiable: true };
  return { start, end };
}

async function serveVideo(req, res) {
  const row = await get(
    "SELECT mime_type, bytes, byte_size FROM memorial_videos WHERE id = ? AND memorial_id = ?",
    [clean(req.params.videoId, 60), clean(req.params.id, 60)]
  );
  if (!row) {
    res.status(404).json({ error: "That video could not be found." });
    return;
  }
  const bytes = Buffer.from(row.bytes);
  const size = bytes.length;
  res.setHeader("Content-Type", row.mime_type || "video/mp4");
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.setHeader("Content-Disposition", "inline");
  const range = req.headers.range ? parseRange(req.headers.range, size) : null;
  if (range?.unsatisfiable) {
    res.setHeader("Content-Range", "bytes */" + size);
    res.status(416).end();
    return;
  }
  if (range) {
    const chunk = bytes.subarray(range.start, range.end + 1);
    res.status(206);
    res.setHeader("Content-Range", "bytes " + range.start + "-" + range.end + "/" + size);
    res.setHeader("Content-Length", String(chunk.length));
    if (req.method === "HEAD") { res.end(); return; }
    res.end(chunk);
    return;
  }
  res.setHeader("Content-Length", String(size));
  if (req.method === "HEAD") { res.end(); return; }
  res.end(bytes);
}

app.get("/api/memorials/:id/videos/:videoId", serveVideo);
app.head("/api/memorials/:id/videos/:videoId", serveVideo);

app.get("/api/slots", async (_req, res) => {
  res.json({
    barn: { total: BARN_SLOTS, next: await nextSlot("barn") },
    paddock: { total: PADDOCK_SLOTS, next: await nextSlot("paddock") },
    pasture: { total: PASTURE_SLOTS, next: await nextSlot("pasture") },
  });
});

app.post(
  "/api/memorials",
  withPhoto(async (req, res) => {
    const horseName = clean(req.body.horseName, 60);
    const barnName = clean(req.body.barnName, 80);
    const birthYear = clean(req.body.birthYear, 12);
    const passingYear = clean(req.body.passingYear, 12);
    const tribute = cleanMultiline(req.body.tribute, 1200);
    const location = ["paddock", "pasture"].includes(req.body.location) ? req.body.location : "barn";
    const doorStyle = DOOR_STYLES.includes(req.body.doorStyle) ? req.body.doorStyle : "classic-oak";
    const goldenGlow = req.body.goldenGlow === "1" || req.body.goldenGlow === "true" ? 1 : 0;
    const isHeartHorse = readHeartHorse(req.body) ?? 0;
    const countrySent = readCountryCode(req.body);
    if (countrySent === null) {
      res.status(400).json({ error: "Please choose a country from the list, or leave it blank." });
      return;
    }
    const countryCode = countrySent ?? "";
    const email = clean(req.body.email, 120).toLowerCase();
    const emailUpdates = req.body.emailUpdates === "1" || req.body.emailUpdates === "true" ? 1 : 0;

    if (email && !validEmail(email)) {
      res.status(400).json({ error: "Please enter a valid email, or leave it blank." });
      return;
    }

    if (horseName.length < 1) {
      res.status(400).json({ error: "Please share your horse's name." });
      return;
    }

    const slotIndex = await nextSlot(location);
    if (slotIndex == null) {
      res.status(409).json({
        error:
          location === "barn"
            ? "Every barn stall is spoken for just now. A paddock or pasture fence post may still be open."
            : location === "paddock"
              ? "Every paddock fence post is spoken for just now. A barn stall or pasture fence post may still be open."
              : "Every pasture fence post is spoken for just now. A barn stall or paddock fence post may still be open.",
      });
      return;
    }

    const memorialId = id("horse");
    const portraitSeed = Math.floor(Math.random() * 900) + 10;
    const editToken = newToken();
    const photoPath = req.file ? await persistPhoto(req.file) : null;
    await run(
      `INSERT INTO memorials (
        id, horse_name, barn_name, birth_year, passing_year, tribute, photo_path,
        portrait_seed, location, slot_index, door_style, golden_glow, created_at,
        email, email_updates, edit_token, stall_number, is_heart_horse, country_code
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(stall_number), 0) + 1 FROM memorials), ?, ?)`,
      [
        memorialId,
        horseName,
        barnName,
        birthYear,
        passingYear,
        tribute,
        photoPath,
        portraitSeed,
        location,
        slotIndex,
        doorStyle,
        goldenGlow,
        nowIso(),
        email || null,
        email ? emailUpdates : 0,
        editToken,
        isHeartHorse,
        countryCode,
      ]
    );

    const memorial = await getMemorial(memorialId);
    const origin = `${req.protocol}://${req.get("host")}`;
    const visitUrl = `${origin}/#/horse/${memorial.id}`;
    const manageUrl = `${origin}/#/manage/${memorial.id}/${editToken}`;
    res.status(201).json({
      memorial,
      manageToken: editToken,
      visitUrl,
      manageUrl,
      emailPreview: email
        ? {
            to: email,
            subject: `${memorial.horseName} has a place at Green Pastures Memorial`,
            previewOnly: true,
            body: [
              `Hello,`,
              ``,
              `${memorial.horseName} now has a quiet place at Green Pastures Memorial, on ${placeLabel(memorial)}.`,
              ``,
              `Visit their stall or fence post:`,
              visitUrl,
              ``,
              `Keep this private edit link to change or remove the memorial later:`,
              manageUrl,
              ``,
              emailUpdates
                ? `You asked for occasional Green Pastures updates. Every email will include a one-tap unsubscribe.`
                : `We will only use this email to send this link, unless you ask for updates.`,
              ``,
              `Unsubscribe anytime: ${origin}/#/unsubscribe/${memorial.id}/${editToken}`,
              ``,
              `With care,`,
              `Green Pastures Memorial`,
              `greenpasturesmemorial.com`,
            ].join("\n"),
          }
        : null,
    });
  })
);

app.get("/api/manage/:id", async (req, res) => {
  const row = await requireOwner(req, res);
  if (!row) return;
  res.json({
    memorial: await serializeOwnerMemorial(row),
    email: row.email || "",
    emailUpdates: Boolean(Number(row.email_updates)),
    removed: Boolean(row.removed_at),
  });
});

const updateManagedMemorial = withPhoto(async (req, res) => {
    const row = await requireOwner(req, res);
    if (!row) return;
    if (row.removed_at) {
      res.status(409).json({ error: "This memorial is hidden. Restore it before editing." });
      return;
    }

    const horseName = clean(req.body.horseName, 60) || row.horse_name;
    const barnName = clean(req.body.barnName, 80);
    const birthYear = clean(req.body.birthYear, 12);
    const passingYear = clean(req.body.passingYear, 12);
    const tribute = cleanMultiline(req.body.tribute, 1200);
    const doorStyle = DOOR_STYLES.includes(req.body.doorStyle) ? req.body.doorStyle : row.door_style;
    const goldenGlow = req.body.goldenGlow === "1" || req.body.goldenGlow === "true" ? 1 : 0;
    // Leave the Heart Horse flag unchanged when an edit does not send it.
    const heartHorseSent = readHeartHorse(req.body);
    const isHeartHorse = heartHorseSent ?? (row.is_heart_horse === true || Number(row.is_heart_horse || 0) === 1 ? 1 : 0);
    // Leave the country unchanged when an edit does not send it.
    const countrySent = readCountryCode(req.body);
    if (countrySent === null) {
      res.status(400).json({ error: "Please choose a country from the list, or leave it blank." });
      return;
    }
    const countryCode = countrySent ?? (isCountryCode(row.country_code) ? row.country_code : "");
    const email = clean(req.body.email, 120).toLowerCase();
    const emailUpdates = req.body.emailUpdates === "1" || req.body.emailUpdates === "true" ? 1 : 0;
    if (email && !validEmail(email)) {
      res.status(400).json({ error: "Please enter a valid email, or leave it blank." });
      return;
    }

    const photoPath = req.file ? await persistPhoto(req.file) : row.photo_path;
    await run(
      `UPDATE memorials SET
        horse_name = ?, barn_name = ?, birth_year = ?, passing_year = ?, tribute = ?,
        door_style = ?, golden_glow = ?, photo_path = ?, email = ?, email_updates = ?,
        is_heart_horse = ?,
        country_code = ?
       WHERE id = ?`,
      [
        horseName,
        barnName,
        birthYear,
        passingYear,
        tribute,
        doorStyle,
        goldenGlow,
        photoPath,
        email || null,
        email ? emailUpdates : 0,
        isHeartHorse,
        countryCode,
        row.id,
      ]
    );
    if (req.file && row.photo_path && row.photo_path !== photoPath) {
      await deleteAsset(row.photo_path);
    }

    res.json({ memorial: await getMemorial(row.id) });
  });
app.post("/api/manage/:id", updateManagedMemorial);
app.put("/api/manage/:id", updateManagedMemorial);
app.patch("/api/manage/:id", updateManagedMemorial);

app.post("/api/manage/:id/remove", async (req, res) => {
  const row = await requireOwner(req, res);
  if (!row) return;
  await run(`UPDATE memorials SET removed_at = ? WHERE id = ?`, [nowIso(), row.id]);
  res.json({ ok: true });
});

app.post("/api/manage/:id/restore", async (req, res) => {
  const row = await requireOwner(req, res);
  if (!row) return;
  await run(`UPDATE memorials SET removed_at = NULL WHERE id = ?`, [row.id]);
  res.json({ memorial: await getMemorial(row.id) });
});

app.post("/api/unsubscribe/:id", async (req, res) => {
  const row = await requireOwner(req, res);
  if (!row) return;
  await run(`UPDATE memorials SET email_updates = 0 WHERE id = ?`, [row.id]);
  res.json({ ok: true });
});

app.post("/api/memorials/:id/tributes", async (req, res) => {
  const memorial = await getMemorial(req.params.id);
  if (!memorial) {
    res.status(404).json({ error: "That memorial could not be found." });
    return;
  }
  const kind = clean(req.body.kind, 20);
  if (!TRIBUTE_KINDS.includes(kind)) {
    res.status(400).json({ error: "Please choose a carrot, apple, or wildflowers." });
    return;
  }
  const allowed = freeTributesFor(memorial.location);
  if (!allowed.includes(kind)) {
    const names = allowed.map((k) => TRIBUTE_NAMES[k] || k);
    const place = memorial.location === "barn" ? "barn stalls" : memorial.location === "paddock" ? "paddock memorials" : "pasture memorials";
    const lantern = kind === "lantern" ? " The Memorial Lantern is now in the Tack & Tribute Shop." : "";
    res.status(400).json({ error: `Free tributes for ${place} are ${names.join(" and ")}.${lantern}` });
    return;
  }
  await run(`INSERT INTO tributes (id, memorial_id, kind, created_at) VALUES (?, ?, ?, ?)`, [
    id("trib"),
    memorial.id,
    kind,
    nowIso(),
  ]);
  res.status(201).json({ memorial: await getMemorial(memorial.id) });
});

app.post("/api/memorials/:id/guestbook", async (req, res) => {
  const memorial = await getMemorial(req.params.id);
  if (!memorial) {
    res.status(404).json({ error: "That memorial could not be found." });
    return;
  }
  const displayName = clean(req.body.displayName, 40) || "A friend";
  const message = cleanMultiline(req.body.message, 500);
  if (message.length < 2) {
    res.status(400).json({ error: "Please write a few words for the guestbook." });
    return;
  }
  const guestbookNoteId = id("note");
  await run(
    `INSERT INTO guestbook (id, memorial_id, display_name, message, created_at) VALUES (?, ?, ?, ?, ?)`,
    [guestbookNoteId, memorial.id, displayName, message, nowIso()]
  );
  // Email the stall owner (async; never fails the note save).
  queueOwnerNoteEmail({ kind: "guestbook", noteId: guestbookNoteId, memorialId: memorial.id, source: "guestbook" });
  res.status(201).json({ memorial: await getMemorial(memorial.id) });
});

app.post("/api/reports", async (req, res) => {
  const targetType = req.body.targetType === "guestbook" ? "guestbook" : "memorial";
  const targetId = clean(req.body.targetId, 80);
  const reason = clean(req.body.reason, 80);
  const details = cleanMultiline(req.body.details, 400);
  if (!targetId || !reason) {
    res.status(400).json({ error: "Please choose what you are reporting." });
    return;
  }
  if (targetType === "memorial") {
    const memorial = await get(`SELECT id FROM memorials WHERE id = ?`, [targetId]);
    if (!memorial) {
      res.status(404).json({ error: "That memorial could not be found." });
      return;
    }
  } else {
    const note = await get(`SELECT id FROM guestbook WHERE id = ?`, [targetId]);
    if (!note) {
      res.status(404).json({ error: "That guestbook note could not be found." });
      return;
    }
  }
  await run(
    `INSERT INTO reports (id, target_type, target_id, reason, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id("report"), targetType, targetId, reason, details, nowIso()]
  );
  res.status(201).json({ ok: true });
});

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }
    if (req.path.startsWith("/api") || req.path.startsWith("/uploads")) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.use((err, _req, res, _next) => {
  console.error(err);
  const status = Number(err.status) >= 400 && Number(err.status) < 600 ? Number(err.status) : 500;
  const safe = status < 500 || status === 503;
  res.status(status).json({
    error: safe ? err.message : "Something went quiet for a moment. Please try again.",
  });
});

async function start() {
  await initStore();
  await initSchema();
  await ensureAnalyticsSchema();
  await ensureMonthlyDigestSchema();
  // Practice/demo horses and gifts are no longer seeded; the barn starts clean.
  await runCleanSlateOnce();
  // Stall numbers: Henry = 1, Chase = 2, others by signup order (idempotent).
  await assignStallNumbers();
  await runHenryUpdateOnce();
  await logNoteEmailStatus();
  const expired = await purgeExpiredRemovals();
  for (const row of expired) {
    for (const photoPath of row.photoPaths || []) {
      await deleteAsset(photoPath);
    }
  }
  app.listen(port, "0.0.0.0", () => {
    console.log(`Green Pastures Memorial is listening on http://127.0.0.1:${port}`);
    console.log(`Memorial storage: ${storageMode()}`);
    console.log(`Payments: ${paymentsMode()}`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
