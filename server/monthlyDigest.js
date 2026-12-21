// Monthly tribute summary ("digest") emails for stall owners.
// Once a month, each stall owner with an email on file gets a warm summary of the tributes,
// gifts, and notes left for their horse during the previous calendar month (Eastern Time).
// Triggered by POST /api/cron/monthly-tributes (protected by CRON_SECRET).
// Sending goes through Resend when RESEND_API_KEY is set; otherwise nothing is sent and
// nothing is recorded, so the digest can be sent later once email is configured.
import crypto from "node:crypto";
import { all, exec, get, run } from "./sql.js";
import { shopItem } from "../shared/shop.js";
// Shared outbound-email helpers from the stall-owner note notifications.
import { authorLabel, emailConfigured, escapeHtml, stallUrl } from "./noteEmails.js";

export { emailConfigured };

export const SITE_ORIGIN = "https://greenpasturesmemorial.com";
const DIGEST_TIME_ZONE = "America/New_York";
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const TRIBUTE_LABELS = {
  apple: ["apple", "apples"],
  carrot: ["carrot", "carrots"],
  wildflower: ["wildflower", "wildflowers"],
  lantern: ["lantern", "lanterns"],
};
const TRIBUTE_ORDER = ["apple", "carrot", "wildflower", "lantern"];
const MAX_NOTE_PREVIEWS = 5;
const NOTE_PREVIEW_CHARS = 220;

function mailFrom() {
  return (
    process.env.DIGEST_FROM_EMAIL ||
    process.env.NOTE_FROM_EMAIL ||
    process.env.MAIL_FROM ||
    process.env.GIFT_CARD_FROM_EMAIL ||
    process.env.RESEND_FROM_EMAIL ||
    "Green Pastures Memorial <beth.t@example.com>"
  );
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

export function unsubscribeUrl(token) {
  return SITE_ORIGIN + "/api/email/unsubscribe?token=" + encodeURIComponent(String(token || ""));
}

// ---- Schema (idempotent; runs on SQLite and Postgres) ----
export async function ensureMonthlyDigestSchema() {
  await ensureColumn("memorials", "email_opt_out", "email_opt_out INTEGER NOT NULL DEFAULT 0");
  await ensureColumn("memorials", "email_opt_out_token", "email_opt_out_token TEXT");
  await exec(
    "CREATE TABLE IF NOT EXISTS monthly_digest_log (" +
      "memorial_id TEXT NOT NULL," +
      "month_key TEXT NOT NULL," +
      "sent_at TEXT NOT NULL," +
      "summary_json TEXT NOT NULL DEFAULT ''," +
      "PRIMARY KEY (memorial_id, month_key)" +
    ")"
  );
  await exec("CREATE INDEX IF NOT EXISTS idx_memorials_opt_out_token ON memorials(email_opt_out_token)");
}

async function ensureColumn(table, column, ddl) {
  const columns = await all(
    "SELECT column_name AS name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ?",
    [table]
  ).catch(() => null);
  if (columns) {
    if (!columns.some((entry) => entry.name === column)) {
      await exec("ALTER TABLE " + table + " ADD COLUMN " + ddl);
    }
    return;
  }
  const sqliteColumns = await all("PRAGMA table_info(" + table + ")");
  if (!sqliteColumns.some((entry) => entry.name === column)) {
    await exec("ALTER TABLE " + table + " ADD COLUMN " + ddl);
  }
}

// ---- Month handling (Eastern Time calendar months) ----
function tzOffsetMs(date, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

// UTC instant of local midnight on the 1st of (year, month 1-12) in the digest time zone.
function monthStartUtc(year, month) {
  const guess = Date.UTC(year, month - 1, 1, 0, 0, 0);
  let t = guess - tzOffsetMs(new Date(guess), DIGEST_TIME_ZONE);
  t = guess - tzOffsetMs(new Date(t), DIGEST_TIME_ZONE);
  return new Date(t);
}

export function isValidMonthKey(value) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(value || ""));
}

export function previousMonthKey(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: DIGEST_TIME_ZONE, year: "numeric", month: "2-digit" })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  );
  let year = +parts.year;
  let month = +parts.month - 1;
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  return year + "-" + String(month).padStart(2, "0");
}

export function monthRange(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return {
    monthKey,
    monthName: MONTH_NAMES[month - 1] + " " + year,
    startIso: monthStartUtc(year, month).toISOString(),
    endIso: monthStartUtc(nextYear, nextMonth).toISOString(),
  };
}

// ---- Gathering activity ----
function plural(n, one, many) {
  return n + " " + (n === 1 ? one : many);
}

function joinList(items) {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return items[0] + " and " + items[1];
  return items.slice(0, -1).join(", ") + ", and " + items[items.length - 1];
}

function giftName(itemId) {
  const item = shopItem(itemId);
  if (item?.name) return item.name;
  return String(itemId || "gift").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function previewText(message) {
  const text = String(message ?? "").replace(/\s+/g, " ").trim();
  return text.length > NOTE_PREVIEW_CHARS ? text.slice(0, NOTE_PREVIEW_CHARS - 1).trimEnd() + "…" : text;
}

export async function summarizeMemorialMonth(memorialId, range) {
  const inRange = [memorialId, range.startIso, range.endIso];
  const tributeRows = await all(
    "SELECT kind, COUNT(*) AS n FROM tributes WHERE memorial_id = ? AND created_at >= ? AND created_at < ? GROUP BY kind",
    inRange
  );
  const tributes = {};
  let tributeTotal = 0;
  for (const row of tributeRows) {
    const n = Number(row.n) || 0;
    tributes[row.kind] = n;
    tributeTotal += n;
  }
  const giftRows = await all(
    "SELECT item_id, gifter_name FROM gifts WHERE memorial_id = ? AND created_at >= ? AND created_at < ? ORDER BY created_at ASC",
    inRange
  );
  const giftCounts = new Map();
  for (const row of giftRows) {
    const name = giftName(row.item_id);
    giftCounts.set(name, (giftCounts.get(name) || 0) + 1);
  }
  const noteRows = await all(
    "SELECT author_name, message, created_at FROM memorial_notes WHERE horse_id = ? AND created_at >= ? AND created_at < ?",
    inRange
  );
  const guestbookRows = await all(
    "SELECT display_name, message, created_at FROM guestbook WHERE memorial_id = ? AND created_at >= ? AND created_at < ?",
    inRange
  );
  const notes = [
    ...noteRows.map((r) => ({ from: authorLabel(r.author_name), message: String(r.message || ""), at: r.created_at, kind: "memorial_note" })),
    ...guestbookRows.map((r) => ({ from: authorLabel(r.display_name), message: String(r.message || ""), at: r.created_at, kind: "guestbook" })),
  ].sort((a, b) => String(a.at).localeCompare(String(b.at)));

  const tributeParts = [
    ...TRIBUTE_ORDER.filter((k) => tributes[k]),
    ...Object.keys(tributes).filter((k) => !TRIBUTE_ORDER.includes(k) && tributes[k]),
  ].map((k) => {
    const labels = TRIBUTE_LABELS[k] || [k, k + "s"];
    return plural(tributes[k], labels[0], labels[1]);
  });
  const giftParts = [...giftCounts.entries()].map(([name, n]) => (n > 1 ? n + " × " + name : name));

  return {
    tributes,
    tributeTotal,
    tributeSummary: joinList(tributeParts),
    gifts: giftRows.length,
    giftSummary: joinList(giftParts),
    noteCount: notes.length,
    notes: notes.map((n) => ({ from: n.from, preview: previewText(n.message), kind: n.kind })),
    total: tributeTotal + giftRows.length + notes.length,
  };
}

// ---- Email content ----
export function buildDigestEmail({ horseName, stallNumber, memorialId, monthName, summary, unsubscribeToken }) {
  const horse = String(horseName || "your horse").trim();
  const stall = stallNumber == null || stallNumber === "" ? "" : "Stall " + Number(stallNumber);
  const horseWithStall = horse + (stall ? " (" + stall + ")" : "");
  const url = stallUrl(memorialId);
  const unsub = unsubscribeToken ? unsubscribeUrl(unsubscribeToken) : "";
  const subject = "Monthly Tributes for " + horse + " at Green Pastures Memorial";
  const previews = summary.notes.slice(0, MAX_NOTE_PREVIEWS);
  const moreNotes = summary.noteCount - previews.length;

  const lines = [];
  if (summary.tributeTotal) lines.push(["Tributes left", summary.tributeSummary]);
  if (summary.gifts) lines.push(["Gifts left", summary.giftSummary]);
  if (summary.noteCount) lines.push(["Notes left", plural(summary.noteCount, "note", "notes")]);

  const text = [
    "Hello,",
    "",
    "Here is a gentle look back at " + monthName + " for " + horseWithStall + " at Green Pastures Memorial.",
    "",
    ...lines.map(([label, value]) => label + ": " + value),
    ...(previews.length
      ? ["", "Notes from visitors:", ...previews.map((n) => "  - " + n.from + ": \"" + n.preview + "\""), ...(moreNotes > 0 ? ["  ...and " + plural(moreNotes, "more note", "more notes") + " on the stall."] : [])]
      : []),
    "",
    "Visit " + horse + "'s stall:",
    url,
    "",
    "Thank you for keeping " + horse + "'s memory close.",
    "",
    "With care,",
    "Green Pastures Memorial",
    "In Peaceful Pastures Above",
    "greenpasturesmemorial.com",
    ...(unsub ? ["", "To stop receiving these monthly summaries: " + unsub] : []),
  ].join("\n");

  const rowHtml = lines
    .map(
      ([label, value]) =>
        '<tr><td style="padding:8px 0;border-bottom:1px solid #efe2c6;color:#7a6248;font-size:14px;width:38%;vertical-align:top;">' +
        escapeHtml(label) +
        '</td><td style="padding:8px 0;border-bottom:1px solid #efe2c6;font-size:15px;vertical-align:top;">' +
        escapeHtml(value) +
        "</td></tr>"
    )
    .join("");
  const notesHtml = previews.length
    ? '<p style="margin:20px 0 8px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#a67f35;">Notes from visitors</p>' +
      previews
        .map(
          (n) =>
            '<blockquote style="margin:0 0 10px;padding:12px 16px;border-left:3px solid #c9a24e;background:#fbf5e8;font-style:italic;">' +
            escapeHtml(n.preview) +
            '<br><span style="font-style:normal;font-size:13px;color:#7a6248;">— ' +
            escapeHtml(n.from) +
            "</span></blockquote>"
        )
        .join("") +
      (moreNotes > 0
        ? '<p style="font-size:13px;color:#7a6248;">…and ' + plural(moreNotes, "more note", "more notes") + " waiting on the stall.</p>"
        : "")
    : "";

  const html =
    '<div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;padding:28px;background:#fffdf8;border:1px solid #d8c08a;border-radius:16px;color:#4a3220;">' +
    '<p style="letter-spacing:.18em;text-transform:uppercase;font-size:12px;color:#a67f35;margin:0 0 4px;">Green Pastures Memorial</p>' +
    '<p style="font-style:italic;font-size:13px;color:#7a6248;margin:0 0 16px;">In Peaceful Pastures Above</p>' +
    '<h1 style="font-size:24px;margin:0 0 10px;">Monthly Tributes for ' + escapeHtml(horse) + "</h1>" +
    '<p style="margin:0 0 14px;">' +
    (stall
      ? '<span style="display:inline-block;padding:4px 12px;border-radius:999px;background:#f6ecd8;border:1px solid #c9a24e;font-size:13px;font-weight:bold;letter-spacing:.08em;margin-right:8px;">' +
        escapeHtml(stall.toUpperCase()) +
        "</span>"
      : "") +
    '<span style="font-size:15px;color:#7a6248;">' + escapeHtml(monthName) + "</span></p>" +
    "<p>Here is a gentle look back at what visitors left for " + escapeHtml(horse) + " in " + escapeHtml(monthName) + ".</p>" +
    '<table role="presentation" style="width:100%;border-collapse:collapse;margin:12px 0 6px;">' + rowHtml + "</table>" +
    notesHtml +
    '<p style="text-align:center;margin:26px 0 10px;"><a href="' + escapeHtml(url) + '" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#5a3b24;color:#f8efe0;text-decoration:none;font-weight:bold;">Visit ' + escapeHtml(horse) + "'s stall</a></p>" +
    '<p style="font-size:13px;color:#7a6248;text-align:center;">Or visit ' + escapeHtml(url) + "</p>" +
    '<p style="margin-top:20px;">Thank you for keeping ' + escapeHtml(horse) + "'s memory close.</p>" +
    '<p style="margin:18px 0 0;font-size:13px;color:#7a6248;">With care,<br>Green Pastures Memorial</p>' +
    (unsub
      ? '<p style="margin:22px 0 0;padding-top:12px;border-top:1px solid #efe2c6;font-size:12px;color:#9a8468;">Don\'t want these monthly summaries? <a href="' +
        escapeHtml(unsub) +
        '" style="color:#7a6248;">Unsubscribe with one click</a>.</p>'
      : "") +
    "</div>";

  return { subject, html, text };
}

async function sendEmail({ to, subject, html, text }) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from: mailFrom(), to: [to], subject, html, text }),
  });
  if (!response.ok) throw new Error("Resend responded " + response.status);
}

async function ensureOptOutToken(memorial) {
  if (memorial.email_opt_out_token) return memorial.email_opt_out_token;
  const token = crypto.randomBytes(24).toString("base64url");
  await run("UPDATE memorials SET email_opt_out_token = ? WHERE id = ? AND (email_opt_out_token IS NULL OR email_opt_out_token = '')", [token, memorial.id]);
  const row = await get("SELECT email_opt_out_token FROM memorials WHERE id = ?", [memorial.id]);
  return row?.email_opt_out_token || token;
}

// ---- Main run ----
export async function runMonthlyDigest({ monthKey, dryRun = false, now = new Date(), send = sendEmail } = {}) {
  const key = monthKey ? String(monthKey) : previousMonthKey(now);
  if (!isValidMonthKey(key)) {
    const error = new Error("Please use a month like 2026-12.");
    error.status = 400;
    throw error;
  }
  const range = monthRange(key);
  const configured = emailConfigured();
  const memorials = await all(
    "SELECT id, horse_name, stall_number, email, email_opt_out, email_opt_out_token FROM memorials WHERE removed_at IS NULL ORDER BY stall_number ASC, created_at ASC"
  );
  const result = {
    ok: true,
    month: key,
    monthName: range.monthName,
    dryRun: Boolean(dryRun),
    emailConfigured: configured,
    activeMemorials: memorials.length,
    eligible: 0,
    wouldEmail: 0,
    sent: 0,
    failed: 0,
    skippedNoActivity: 0,
    skippedAlreadySent: 0,
    skippedNoEmail: 0,
    skippedOptedOut: 0,
    skippedNoProvider: 0,
    horses: [],
  };

  for (const memorial of memorials) {
    const label = memorial.horse_name + (memorial.stall_number != null ? " (Stall " + Number(memorial.stall_number) + ")" : "");
    const entry = { memorialId: memorial.id, horse: label };
    if (!validEmail(memorial.email)) {
      result.skippedNoEmail += 1;
      result.horses.push({ ...entry, status: "skipped-no-email" });
      continue;
    }
    if (Number(memorial.email_opt_out)) {
      result.skippedOptedOut += 1;
      result.horses.push({ ...entry, status: "skipped-opted-out" });
      continue;
    }
    result.eligible += 1;
    const summary = await summarizeMemorialMonth(memorial.id, range);
    const counts = { tributes: summary.tributeTotal, gifts: summary.gifts, notes: summary.noteCount };
    if (summary.total === 0) {
      result.skippedNoActivity += 1;
      result.horses.push({ ...entry, status: "skipped-no-activity", counts });
      continue;
    }
    const logged = await get("SELECT sent_at FROM monthly_digest_log WHERE memorial_id = ? AND month_key = ?", [memorial.id, key]);
    if (logged) {
      result.skippedAlreadySent += 1;
      result.horses.push({ ...entry, status: "skipped-already-sent", counts });
      continue;
    }
    result.wouldEmail += 1;
    if (dryRun) {
      result.horses.push({ ...entry, status: "would-email", counts, tributeSummary: summary.tributeSummary, giftSummary: summary.giftSummary });
      continue;
    }
    if (!configured) {
      result.skippedNoProvider += 1;
      result.horses.push({ ...entry, status: "skipped-no-email-provider", counts });
      continue;
    }
    // Claim this (memorial, month) first so overlapping runs can never email twice.
    const claim = await run(
      "INSERT INTO monthly_digest_log (memorial_id, month_key, sent_at, summary_json) VALUES (?, ?, ?, ?) ON CONFLICT (memorial_id, month_key) DO NOTHING",
      [memorial.id, key, "sending:" + new Date().toISOString(), JSON.stringify({ ...counts })]
    );
    if (!claim.changes) {
      result.wouldEmail -= 1;
      result.skippedAlreadySent += 1;
      result.horses.push({ ...entry, status: "skipped-already-sent", counts });
      continue;
    }
    try {
      const token = await ensureOptOutToken(memorial);
      const email = buildDigestEmail({
        horseName: memorial.horse_name,
        stallNumber: memorial.stall_number,
        memorialId: memorial.id,
        monthName: range.monthName,
        summary,
        unsubscribeToken: token,
      });
      await send({ to: String(memorial.email).trim(), ...email });
      await run("UPDATE monthly_digest_log SET sent_at = ?, summary_json = ? WHERE memorial_id = ? AND month_key = ?", [
        new Date().toISOString(),
        JSON.stringify({ ...counts, tributeSummary: summary.tributeSummary, giftSummary: summary.giftSummary }),
        memorial.id,
        key,
      ]);
      result.sent += 1;
      result.horses.push({ ...entry, status: "sent", counts });
      console.log("[digest] monthly tribute summary sent for " + label + " (" + key + ")");
    } catch (error) {
      // Release the claim so a later run can retry this horse.
      await run("DELETE FROM monthly_digest_log WHERE memorial_id = ? AND month_key = ? AND sent_at LIKE 'sending:%'", [memorial.id, key]).catch(() => {});
      result.failed += 1;
      result.horses.push({ ...entry, status: "failed", counts });
      console.error("[digest] monthly tribute summary failed for " + label + ": " + (error?.message || error));
    }
  }
  if (!dryRun && !configured && result.skippedNoProvider) {
    console.log("[digest] RESEND_API_KEY is not set; " + result.skippedNoProvider + " monthly summaries for " + key + " were not sent or recorded.");
  }
  return result;
}

// ---- Unsubscribe ----
function page(title, body) {
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="robots" content="noindex"><title>' + escapeHtml(title) + " · Green Pastures Memorial</title></head>" +
    '<body style="margin:0;background:#f4ecdc;font-family:Georgia,serif;color:#4a3220;">' +
    '<div style="max-width:520px;margin:48px auto;padding:30px;background:#fffdf8;border:1px solid #d8c08a;border-radius:16px;">' +
    '<p style="letter-spacing:.18em;text-transform:uppercase;font-size:12px;color:#a67f35;margin:0 0 4px;">Green Pastures Memorial</p>' +
    '<p style="font-style:italic;font-size:13px;color:#7a6248;margin:0 0 18px;">In Peaceful Pastures Above</p>' +
    '<h1 style="font-size:24px;margin:0 0 14px;">' + escapeHtml(title) + "</h1>" + body +
    '<p style="margin-top:24px;"><a href="' + SITE_ORIGIN + '/" style="color:#5a3b24;">Return to Green Pastures Memorial</a></p>' +
    "</div></body></html>"
  );
}

export async function handleUnsubscribe(req, res) {
  const token = String(req.query?.token || "").trim();
  res.setHeader("Cache-Control", "no-store");
  res.type("html");
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) {
    res.status(400).send(page("This link isn't working", "<p>This unsubscribe link looks incomplete. Please use the link at the bottom of one of our emails.</p>"));
    return;
  }
  const row = await get("SELECT id, horse_name, email_opt_out FROM memorials WHERE email_opt_out_token = ?", [token]);
  if (!row) {
    res.status(404).send(page("This link isn't working", "<p>We couldn't find this unsubscribe link. It may have been replaced. Please use the link at the bottom of our most recent email.</p>"));
    return;
  }
  if (!Number(row.email_opt_out)) {
    await run("UPDATE memorials SET email_opt_out = 1 WHERE id = ?", [row.id]);
  }
  const horse = escapeHtml(row.horse_name || "your horse");
  res.status(200).send(
    page(
      "You're unsubscribed",
      "<p>You won't receive any more monthly tribute summaries for " + horse + ".</p>" +
        "<p>" + horse + "'s stall will stay just as it is, and visitors can still leave tributes, gifts, and notes.</p>"
    )
  );
}

export function cronAuthorized(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return { configured: false, ok: false };
  const header = String(req.get("authorization") || "");
  const bearer = /^Bearer\s+(.+)$/i.exec(header)?.[1]?.trim() || "";
  const alt = String(req.get("x-cron-secret") || "").trim();
  const candidate = bearer || alt;
  const a = Buffer.from(candidate);
  const b = Buffer.from(secret);
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  return { configured: true, ok };
}
