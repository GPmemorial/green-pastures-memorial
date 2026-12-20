import express from "express";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  db,
  id,
  nowIso,
  listMemorials,
  getMemorial,
  getMemorialRow,
  tokenMatches,
  purgeExpiredRemovals,
  serializeMemorial,
  nextSlot,
  DOOR_STYLES,
  TRIBUTE_KINDS,
  BARN_SLOTS,
  PADDOCK_SLOTS,
} from "./db.js";
import { seedGiftsIfEmpty, seedIfEmpty } from "./seed.js";
import {
  shopItem,
  photoPack,
  SHOP_CATEGORIES,
  SHOP_ITEMS,
  PHOTO_PACKS,
  MAX_EXTRA_PHOTOS,
} from "../shared/shop.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const uploadsDir = path.join(root, "uploads");
const distDir = path.join(root, "dist");
fs.mkdirSync(uploadsDir, { recursive: true });

seedIfEmpty();
seedGiftsIfEmpty();
purgeExpiredRemovals();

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
  return `barn stall ${memorial.slotIndex + 1}`;
}

function serializeOwnerMemorial(row) {
  if (!row.removed_at) return getMemorial(row.id);
  return serializeMemorial(row, { detail: true });
}

function requireOwner(req, res) {
  const row = getMemorialRow(req.params.id);
  const token = clean(req.body?.token || req.query?.token || req.headers["x-edit-token"], 80);
  if (!tokenMatches(row, token)) {
    res.status(403).json({ error: "This private edit link is not valid on this memorial." });
    return null;
  }
  return row;
}

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(express.json({ limit: "200kb" }));
app.use("/uploads", express.static(uploadsDir, { maxAge: "7d" }));

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadsDir,
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase();
      const safe = [".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext)
        ? ext
        : ".jpg";
      cb(null, `${id("photo")}${safe}`);
    },
  }),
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

function cleanMultiline(value, max) {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, max);
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/memorials", (_req, res) => {
  res.json({ memorials: listMemorials() });
});

app.get("/api/memorials/:id", (req, res) => {
  const memorial = getMemorial(req.params.id);
  if (!memorial) {
    res.status(404).json({ error: "That memorial could not be found." });
    return;
  }
  res.json({ memorial });
});

app.get("/api/shop", (_req, res) => {
  res.json({
    preview: true,
    categories: SHOP_CATEGORIES,
    items: SHOP_ITEMS,
    photoPacks: PHOTO_PACKS,
  });
});

app.post("/api/memorials/:id/photo-packs", (req, res) => {
  const memorial = getMemorial(req.params.id);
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
  db.prepare(
    `INSERT INTO photo_packs (id, memorial_id, pack_id, price_cents, created_at) VALUES (?, ?, ?, ?, ?)`
  ).run(id("pack"), memorial.id, pack.id, pack.priceCents, nowIso());
  db.prepare(`UPDATE memorials SET extra_photo_limit = ? WHERE id = ?`).run(nextLimit, memorial.id);
  res.status(201).json({ preview: true, memorial: getMemorial(memorial.id) });
});

app.post("/api/memorials/:id/photos", (req, res) => {
  upload.single("photo")(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || "The photo could not be saved." });
      return;
    }
    const memorial = getMemorial(req.params.id);
    if (!memorial) {
      if (req.file) fs.unlink(req.file.path, () => {});
      res.status(404).json({ error: "That memorial could not be found." });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: "Please choose a photo to add." });
      return;
    }
    if (memorial.extraPhotos.length >= memorial.extraPhotoLimit) {
      fs.unlink(req.file.path, () => {});
      res.status(409).json({ error: "Add a photo pack before uploading more photos." });
      return;
    }
    db.prepare(
      `INSERT INTO memorial_photos (id, memorial_id, photo_path, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(id("pic"), memorial.id, req.file.filename, memorial.extraPhotos.length, nowIso());
    res.status(201).json({ memorial: getMemorial(memorial.id) });
  });
});

app.post("/api/memorials/:id/gifts", (req, res) => {
  const memorial = getMemorial(req.params.id);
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
  db.prepare(
    `INSERT INTO gifts (id, memorial_id, item_id, gifter_name, price_cents, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id("gift"), memorial.id, item.id, gifterName, item.priceCents, nowIso());
  res.status(201).json({
    preview: true,
    memorial: getMemorial(memorial.id),
  });
});

app.get("/api/slots", (_req, res) => {
  res.json({
    barn: { total: BARN_SLOTS, next: nextSlot("barn") },
    paddock: { total: PADDOCK_SLOTS, next: nextSlot("paddock") },
  });
});

app.post("/api/memorials", (req, res) => {
  upload.single("photo")(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || "The photo could not be saved." });
      return;
    }

    const horseName = clean(req.body.horseName, 60);
    const barnName = clean(req.body.barnName, 80);
    const birthYear = clean(req.body.birthYear, 12);
    const passingYear = clean(req.body.passingYear, 12);
    const tribute = cleanMultiline(req.body.tribute, 1200);
    const location = req.body.location === "paddock" ? "paddock" : "barn";
    const doorStyle = DOOR_STYLES.includes(req.body.doorStyle)
      ? req.body.doorStyle
      : "classic-oak";
    const goldenGlow = req.body.goldenGlow === "1" || req.body.goldenGlow === "true" ? 1 : 0;
    const email = clean(req.body.email, 120).toLowerCase();
    const emailUpdates = req.body.emailUpdates === "1" || req.body.emailUpdates === "true" ? 1 : 0;

    if (email && !validEmail(email)) {
      if (req.file) fs.unlink(req.file.path, () => {});
      res.status(400).json({ error: "Please enter a valid email, or leave it blank." });
      return;
    }

    if (horseName.length < 1) {
      if (req.file) fs.unlink(req.file.path, () => {});
      res.status(400).json({ error: "Please share your horse's name." });
      return;
    }

    const slotIndex = nextSlot(location);
    if (slotIndex == null) {
      if (req.file) fs.unlink(req.file.path, () => {});
      res.status(409).json({
        error:
          location === "barn"
            ? "Every barn stall is spoken for just now. A paddock plaque may still be open."
            : "Every paddock plaque is spoken for just now. A barn stall may still be open.",
      });
      return;
    }

    const memorialId = id("horse");
    const portraitSeed = Math.floor(Math.random() * 900) + 10;
    const editToken = newToken();
    db.prepare(
      `INSERT INTO memorials (
        id, horse_name, barn_name, birth_year, passing_year, tribute, photo_path,
        portrait_seed, location, slot_index, door_style, golden_glow, created_at,
        email, email_updates, edit_token
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      memorialId,
      horseName,
      barnName,
      birthYear,
      passingYear,
      tribute,
      req.file ? req.file.filename : null,
      portraitSeed,
      location,
      slotIndex,
      doorStyle,
      goldenGlow,
      nowIso(),
      email || null,
      email ? emailUpdates : 0,
      editToken
    );

    const memorial = getMemorial(memorialId);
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
  });
});

app.get("/api/manage/:id", (req, res) => {
  const row = requireOwner(req, res);
  if (!row) return;
  res.json({
    memorial: serializeOwnerMemorial(row),
    email: row.email || "",
    emailUpdates: Boolean(row.email_updates),
    removed: Boolean(row.removed_at),
  });
});

app.post("/api/manage/:id", (req, res) => {
  upload.single("photo")(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || "The photo could not be saved." });
      return;
    }
    const row = requireOwner(req, res);
    if (!row) {
      if (req.file) fs.unlink(req.file.path, () => {});
      return;
    }
    if (row.removed_at) {
      if (req.file) fs.unlink(req.file.path, () => {});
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
    const email = clean(req.body.email, 120).toLowerCase();
    const emailUpdates = req.body.emailUpdates === "1" || req.body.emailUpdates === "true" ? 1 : 0;
    if (email && !validEmail(email)) {
      if (req.file) fs.unlink(req.file.path, () => {});
      res.status(400).json({ error: "Please enter a valid email, or leave it blank." });
      return;
    }

    if (req.file && row.photo_path) {
      fs.unlink(path.join(uploadsDir, row.photo_path), () => {});
    }

    db.prepare(
      `UPDATE memorials SET
        horse_name = ?, barn_name = ?, birth_year = ?, passing_year = ?, tribute = ?,
        door_style = ?, golden_glow = ?, photo_path = ?, email = ?, email_updates = ?
       WHERE id = ?`
    ).run(
      horseName,
      barnName,
      birthYear,
      passingYear,
      tribute,
      doorStyle,
      goldenGlow,
      req.file ? req.file.filename : row.photo_path,
      email || null,
      email ? emailUpdates : 0,
      row.id
    );

    res.json({ memorial: getMemorial(row.id) });
  });
});

app.post("/api/manage/:id/remove", (req, res) => {
  const row = requireOwner(req, res);
  if (!row) return;
  db.prepare(`UPDATE memorials SET removed_at = ? WHERE id = ?`).run(nowIso(), row.id);
  res.json({ ok: true });
});

app.post("/api/manage/:id/restore", (req, res) => {
  const row = requireOwner(req, res);
  if (!row) return;
  db.prepare(`UPDATE memorials SET removed_at = NULL WHERE id = ?`).run(row.id);
  res.json({ memorial: getMemorial(row.id) });
});

app.post("/api/unsubscribe/:id", (req, res) => {
  const row = requireOwner(req, res);
  if (!row) return;
  db.prepare(`UPDATE memorials SET email_updates = 0 WHERE id = ?`).run(row.id);
  res.json({ ok: true });
});

app.post("/api/memorials/:id/tributes", (req, res) => {
  const memorial = getMemorial(req.params.id);
  if (!memorial) {
    res.status(404).json({ error: "That memorial could not be found." });
    return;
  }
  const kind = clean(req.body.kind, 20);
  if (!TRIBUTE_KINDS.includes(kind)) {
    res.status(400).json({ error: "Please choose a lantern, carrot, apple, or wildflowers." });
    return;
  }
  db.prepare(
    `INSERT INTO tributes (id, memorial_id, kind, created_at) VALUES (?, ?, ?, ?)`
  ).run(id("trib"), memorial.id, kind, nowIso());
  res.status(201).json({ memorial: getMemorial(memorial.id) });
});

app.post("/api/memorials/:id/guestbook", (req, res) => {
  const memorial = getMemorial(req.params.id);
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
  db.prepare(
    `INSERT INTO guestbook (id, memorial_id, display_name, message, created_at) VALUES (?, ?, ?, ?, ?)`
  ).run(id("note"), memorial.id, displayName, message, nowIso());
  res.status(201).json({ memorial: getMemorial(memorial.id) });
});

app.post("/api/reports", (req, res) => {
  const targetType = req.body.targetType === "guestbook" ? "guestbook" : "memorial";
  const targetId = clean(req.body.targetId, 80);
  const reason = clean(req.body.reason, 80);
  const details = cleanMultiline(req.body.details, 400);
  if (!targetId || !reason) {
    res.status(400).json({ error: "Please choose what you are reporting." });
    return;
  }
  if (targetType === "memorial") {
    const memorial = db.prepare(`SELECT id FROM memorials WHERE id = ?`).get(targetId);
    if (!memorial) {
      res.status(404).json({ error: "That memorial could not be found." });
      return;
    }
  } else {
    const note = db.prepare(`SELECT id FROM guestbook WHERE id = ?`).get(targetId);
    if (!note) {
      res.status(404).json({ error: "That guestbook note could not be found." });
      return;
    }
  }
  db.prepare(
    `INSERT INTO reports (id, target_type, target_id, reason, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id("report"), targetType, targetId, reason, details, nowIso());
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
  res.status(500).json({ error: "Something went quiet for a moment. Please try again." });
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Green Pastures Memorial is listening on http://127.0.0.1:${port}`);
});
