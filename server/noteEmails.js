
// Stall-owner email notifications when someone leaves a note on a horse's stall.
// Covers paid Memorial Notes (Stripe webhook / success page), gift-card credit and preview
// Memorial Notes, and free guestbook notes. Sending goes through Resend when RESEND_API_KEY
// is set; otherwise the notification is logged and skipped. Nothing here may ever fail a note save.
import { all, get, run } from "./sql.js";

export const SITE_ORIGIN = "https://greenpasturesmemorial.com";

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

function mailFrom() {
  return (
    process.env.NOTE_FROM_EMAIL ||
    process.env.MAIL_FROM ||
    process.env.GIFT_CARD_FROM_EMAIL ||
    process.env.RESEND_FROM_EMAIL ||
    "Green Pastures Memorial <beth.t@example.com>"
  );
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ""));
}

// Blank names, and the form's default placeholders, are shown as "A visitor".
export function authorLabel(name) {
  const n = String(name ?? "").replace(/\s+/g, " ").trim();
  if (!n || /^(a friend|anonymous|anon)$/i.test(n)) return "A visitor";
  return n;
}

export function stallUrl(memorialId) {
  return SITE_ORIGIN + "/#/horse/" + encodeURIComponent(String(memorialId || ""));
}

export function buildNoteEmail({ horseName, stallNumber, authorName, message, memorialId, kind = "memorial_note" }) {
  const horse = String(horseName || "your horse").trim();
  const stall = stallNumber == null || stallNumber === "" ? "" : "Stall " + Number(stallNumber);
  const author = authorLabel(authorName);
  const body = String(message ?? "").replace(/\r\n/g, "\n").trim();
  const url = stallUrl(memorialId);
  const isGuestbook = kind === "guestbook";
  const noteKind = isGuestbook ? "guestbook note" : "Memorial Note";
  const subject = "Someone left a note for " + horse + " at Green Pastures Memorial";
  const horseWithStall = horse + (stall ? " (" + stall + ")" : "");

  const text = [
    "Hello,",
    "",
    author + " left a " + noteKind + " for " + horseWithStall + " at Green Pastures Memorial.",
    "",
    "From: " + author,
    "",
    body
      .split("\n")
      .map((line) => "    " + line)
      .join("\n"),
    "",
    "Visit " + horse + "'s stall:",
    url,
    "",
    "With care,",
    "Green Pastures Memorial",
    "In Peaceful Pastures Above",
    "greenpasturesmemorial.com",
  ].join("\n");

  const htmlBody = escapeHtml(body).replace(/\n/g, "<br>");
  const html =
    '<div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;padding:28px;background:#fffdf8;border:1px solid #d8c08a;border-radius:16px;color:#4a3220;">' +
    '<p style="letter-spacing:.18em;text-transform:uppercase;font-size:12px;color:#a67f35;margin:0 0 4px;">Green Pastures Memorial</p>' +
    '<p style="font-style:italic;font-size:13px;color:#7a6248;margin:0 0 16px;">In Peaceful Pastures Above</p>' +
    '<h1 style="font-size:24px;margin:0 0 14px;">Someone left a note for ' + escapeHtml(horse) + "</h1>" +
    (stall
      ? '<p style="margin:0 0 14px;"><span style="display:inline-block;padding:4px 12px;border-radius:999px;background:#f6ecd8;border:1px solid #c9a24e;font-size:13px;font-weight:bold;letter-spacing:.08em;">' +
        escapeHtml(stall.toUpperCase()) +
        "</span></p>"
      : "") +
    "<p>" + escapeHtml(author) + " left a " + noteKind + " on " + escapeHtml(horse) + "'s stall.</p>" +
    '<p style="margin:16px 0 6px;font-size:13px;color:#7a6248;">From <strong style="color:#4a3220;">' + escapeHtml(author) + "</strong></p>" +
    '<blockquote style="margin:0 0 18px;padding:14px 18px;border-left:3px solid #c9a24e;background:#fbf5e8;font-style:italic;white-space:pre-line;">' +
    htmlBody +
    "</blockquote>" +
    '<p style="text-align:center;margin:24px 0;"><a href="' + escapeHtml(url) + '" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#5a3b24;color:#f8efe0;text-decoration:none;font-weight:bold;">Visit ' +
    escapeHtml(horse) +
    "'s stall</a></p>" +
    '<p style="font-size:13px;color:#7a6248;">Or visit ' + escapeHtml(url) + "</p>" +
    '<p style="font-size:13px;color:#7a6248;margin-top:20px;">With care,<br>Green Pastures Memorial</p>' +
    "</div>";

  return { subject, html, text };
}

async function ensureTable() {
  await run(
    "CREATE TABLE IF NOT EXISTS note_email_log (" +
      "note_key TEXT PRIMARY KEY," +
      "memorial_id TEXT," +
      "status TEXT NOT NULL," +
      "created_at TEXT NOT NULL" +
      ")"
  );
}

// Claim a note so it is emailed at most once, even if Stripe delivers the webhook twice
// or the success page and webhook fulfill at the same moment.
async function claim(noteKey, memorialId) {
  await ensureTable();
  try {
    const result = await run(
      "INSERT INTO note_email_log (note_key, memorial_id, status, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (note_key) DO NOTHING",
      [noteKey, memorialId || null, "claimed", new Date().toISOString()]
    );
    return Boolean(result.changes);
  } catch (error) {
    // A concurrent insert can raise a unique violation instead of being ignored; treat as already claimed.
    if (/unique|duplicate/i.test(String(error.message))) return false;
    throw error;
  }
}

async function setStatus(noteKey, status) {
  try {
    await run("UPDATE note_email_log SET status = ? WHERE note_key = ?", [status, noteKey]);
  } catch {}
}

/**
 * Send the stall owner an email about a newly saved note.
 * kind: "memorial_note" (memorial_notes table) or "guestbook" (guestbook table).
 * Never throws.
 */
export async function notifyOwnerOfNote({ kind = "memorial_note", noteId, memorialId, source = "" }) {
  const noteKey = kind + ":" + noteId;
  try {
    if (!noteId) return { sent: false, reason: "missing-note-id" };
    if (!(await claim(noteKey, memorialId))) {
      console.log("[email] note notification already handled for " + noteKey + "; not sending again");
      return { sent: false, reason: "duplicate" };
    }

    let note;
    let horseId = memorialId;
    if (kind === "guestbook") {
      note = await get("SELECT id, memorial_id, display_name AS author_name, message FROM guestbook WHERE id = ?", [noteId]);
      horseId = note?.memorial_id || memorialId;
    } else {
      note = await get("SELECT id, horse_id, author_name, message FROM memorial_notes WHERE id = ?", [noteId]);
      horseId = note?.horse_id || memorialId;
    }
    if (!note) {
      await setStatus(noteKey, "note-missing");
      console.log("[email] note notification skipped: note " + noteKey + " not found");
      return { sent: false, reason: "note-missing" };
    }

    const memorial = await get("SELECT id, horse_name, stall_number, email FROM memorials WHERE id = ?", [horseId]);
    if (!memorial) {
      await setStatus(noteKey, "memorial-missing");
      console.log("[email] note notification skipped: memorial " + horseId + " not found");
      return { sent: false, reason: "memorial-missing" };
    }
    const label = memorial.horse_name + (memorial.stall_number != null ? " (Stall " + memorial.stall_number + ")" : "");
    const ownerEmail = String(memorial.email || "").trim().toLowerCase();
    if (!ownerEmail || !validEmail(ownerEmail)) {
      await setStatus(noteKey, "no-owner-email");
      console.log("[email] note notification skipped: no owner email on file for " + label + " [" + noteKey + (source ? ", " + source : "") + "]");
      return { sent: false, reason: "no-owner-email" };
    }
    if (!emailConfigured()) {
      await setStatus(noteKey, "email-not-configured");
      console.log("[email] note notification not sent for " + label + ": RESEND_API_KEY is not set [" + noteKey + (source ? ", " + source : "") + "]");
      return { sent: false, reason: "email-not-configured" };
    }

    const email = buildNoteEmail({
      horseName: memorial.horse_name,
      stallNumber: memorial.stall_number,
      authorName: note.author_name,
      message: note.message,
      memorialId: memorial.id,
      kind,
    });
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ from: mailFrom(), to: [ownerEmail], subject: email.subject, html: email.html, text: email.text }),
    });
    if (!response.ok) {
      await setStatus(noteKey, "failed");
      console.error("[email] note notification to owner of " + label + " was not sent: Resend responded " + response.status + " [" + noteKey + "]");
      return { sent: false, reason: "send-failed" };
    }
    await setStatus(noteKey, "sent");
    console.log("[email] note notification sent to owner of " + label + " [" + noteKey + (source ? ", " + source : "") + "]");
    return { sent: true };
  } catch (error) {
    await setStatus(noteKey, "error");
    console.error("[email] note notification failed for " + noteKey + ": " + (error?.message || error));
    return { sent: false, reason: "error" };
  }
}

// Fire-and-forget wrapper for request handlers and webhook fulfillment.
export function queueOwnerNoteEmail(args) {
  setImmediate(() => {
    notifyOwnerOfNote(args).catch((error) => {
      console.error("[email] note notification failed: " + (error?.message || error));
    });
  });
}

// Startup status (never prints email addresses).
export async function logNoteEmailStatus() {
  try {
    const rows = await all(
      "SELECT horse_name, stall_number, CASE WHEN email IS NULL OR TRIM(email) = '' THEN 0 ELSE 1 END AS has_email FROM memorials WHERE removed_at IS NULL ORDER BY stall_number"
    );
    console.log(
      "[email] note notifications: " +
        (emailConfigured() ? "Resend configured" : "RESEND_API_KEY not set (notifications are logged and skipped)") +
        "; owner email on file: " +
        rows
          .map((r) => r.horse_name + (r.stall_number != null ? " (Stall " + r.stall_number + ")" : "") + "=" + (Number(r.has_email) ? "yes" : "no"))
          .join(", ")
    );
  } catch (error) {
    console.error("[email] could not check note notification status: " + (error?.message || error));
  }
}
