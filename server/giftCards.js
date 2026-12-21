import Stripe from "stripe";
import { get, run } from "./sql.js";
import { id, nowIso } from "./db.js";

export const GIFT_CARD_PRICE_CENTS = 599;
export const GIFT_CARD_NAME = "Gift a Place in the Barn";

function giftMoney(cents) {
  return "$" + (Number(cents || 0) / 100).toFixed(2);
}

const stripeSecret = process.env.STRIPE_SECRET_KEY || "";
const stripe = stripeSecret ? new Stripe(stripeSecret) : null;

// Unambiguous alphabet (no 0/O, 1/I) for codes people may type by hand.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomBlock() {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}

async function newCode() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const code = "GP-" + randomBlock() + "-" + randomBlock();
    const existing = await get("SELECT id FROM gift_cards WHERE code = ?", [code]);
    if (!existing) return code;
  }
  throw new Error("A gift card code could not be created. Please try again.");
}

export function normalizeCode(value) {
  const raw = String(value ?? "").trim().toUpperCase().replace(/\s+/g, "");
  return /^GP-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(raw) ? raw : null;
}

function originFor(req) {
  return req.protocol + "://" + req.get("host");
}

export function giftLink(req, code) {
  return originFor(req) + "/#gift=" + code;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

export function publicGiftCard(row) {
  if (!row) return null;
  return {
    code: row.code,
    amountCents: Number(row.amount_cents),
    remainingCents: Number(row.remaining_cents),
    recipientName: row.recipient_name,
    senderName: row.sender_name,
    message: row.message || "",
    status: row.status,
    createdAt: row.created_at,
  };
}

export async function getGiftCardByCode(code) {
  const normalized = normalizeCode(code);
  if (!normalized) return null;
  return get("SELECT * FROM gift_cards WHERE code = ?", [normalized]);
}

export async function createGiftCard({ recipientName, recipientEmail, senderName, message, status = "active" }) {
  const cardId = id("gc");
  const code = await newCode();
  await run(
    "INSERT INTO gift_cards (id, code, amount_cents, remaining_cents, recipient_name, recipient_email, sender_name, message, status, email_sent, created_at) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)",
    [cardId, code, GIFT_CARD_PRICE_CENTS, GIFT_CARD_PRICE_CENTS, recipientName, recipientEmail, senderName, message || "", status, nowIso()]
  );
  return get("SELECT * FROM gift_cards WHERE id = ?", [cardId]);
}

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

// Email the recipient through Resend when RESEND_API_KEY is configured; otherwise the buyer sends it manually.
export async function sendGiftCardEmail(req, row) {
  if (!emailConfigured() || !row || row.status !== "active") return false;
  if (Number(row.email_sent)) return true;
  const link = giftLink(req, row.code);
  const note = row.message ? '<blockquote style="margin:16px 0;padding:12px 16px;border-left:3px solid #c9a24e;background:#fbf5e8;font-style:italic;">' + escapeHtml(row.message) + "</blockquote>" : "";
  const html =
    '<div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;padding:28px;background:#fffdf8;border:1px solid #d8c08a;border-radius:16px;color:#4a3220;">' +
    '<p style="letter-spacing:.18em;text-transform:uppercase;font-size:12px;color:#a67f35;margin:0 0 8px;">Green Pastures Memorial</p>' +
    "<h1 style=\"font-size:24px;margin:0 0 14px;\">A Place in the Barn for Your Horse</h1>" +
    "<p>Dear " + escapeHtml(row.recipient_name) + ",</p>" +
    "<p>" + escapeHtml(row.sender_name) + " has given you a gift card inviting you to create a memorial for your horse in the barn, paddock, or pasture.</p>" +
    note +
    '<p style="text-align:center;margin:22px 0;"><span style="display:inline-block;padding:10px 18px;border-radius:999px;background:#f6ecd8;border:1px solid #c9a24e;font-weight:bold;">' + giftMoney(row.amount_cents) + " Barn Keepsake Credit</span></p>" +
    "<p>Your gift card code: <strong>" + escapeHtml(row.code) + "</strong></p>" +
    '<p style="text-align:center;margin:24px 0;"><a href="' + escapeHtml(link) + '" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#5a3b24;color:#f8efe0;text-decoration:none;font-weight:bold;">Open your gift card</a></p>' +
    '<p style="font-size:13px;color:#7a6248;">Or visit ' + escapeHtml(link) + "</p>" +
    "</div>";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.GIFT_CARD_FROM_EMAIL || process.env.RESEND_FROM_EMAIL || "Green Pastures Memorial <beth.t@example.com>",
        to: [row.recipient_email],
        subject: "A Place in Green Pastures Memorial for Your Horse",
        html,
      }),
    });
    if (!response.ok) {
      console.error("Gift card email was not sent:", response.status);
      return false;
    }
    await run("UPDATE gift_cards SET email_sent = 1 WHERE id = ?", [row.id]);
    return true;
  } catch (error) {
    console.error("Gift card email failed:", error.message);
    return false;
  }
}

export async function createGiftCardCheckout(req, row) {
  if (!stripe) throw new Error("Stripe is not connected.");
  const origin = originFor(req);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    success_url: origin + "/?checkout=success&session_id={CHECKOUT_SESSION_ID}",
    cancel_url: origin + "/?checkout=cancel",
    customer_email: undefined,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: GIFT_CARD_PRICE_CENTS,
          product_data: { name: GIFT_CARD_NAME + " (e-gift card)", description: "$5.99 gift card for a place in Green Pastures Memorial" },
        },
      },
    ],
    metadata: { kind: "gift_card", giftCardId: row.id },
  });
  await run("UPDATE gift_cards SET stripe_session_id = ? WHERE id = ?", [session.id, row.id]);
  return session;
}

// Returns null when the session is not a gift card purchase.
export async function fulfillGiftCardSession(req, sessionId) {
  const row = await get("SELECT * FROM gift_cards WHERE stripe_session_id = ?", [sessionId]);
  if (!row) return null;
  if (!stripe) throw new Error("Stripe is not connected.");
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.metadata?.giftCardId && session.metadata.giftCardId !== row.id) {
    const error = new Error("That checkout could not be found.");
    error.status = 404;
    throw error;
  }
  if (session.payment_status !== "paid") return { paid: false, giftCard: row };
  let current = row;
  if (row.status === "pending") {
    await run("UPDATE gift_cards SET status = 'active' WHERE id = ? AND status = 'pending'", [row.id]);
    current = await get("SELECT * FROM gift_cards WHERE id = ?", [row.id]);
    await sendGiftCardEmail(req, current);
    current = await get("SELECT * FROM gift_cards WHERE id = ?", [row.id]);
  }
  return { paid: true, giftCard: current };
}

export async function fulfillGiftCardWebhook(session) {
  if (session.metadata?.kind !== "gift_card") return false;
  if (session.payment_status !== "paid") return true;
  const row = await get("SELECT * FROM gift_cards WHERE id = ?", [session.metadata.giftCardId || ""]);
  if (row && row.status === "pending") {
    await run("UPDATE gift_cards SET status = 'active', stripe_session_id = ? WHERE id = ?", [session.id, row.id]);
    const active = await get("SELECT * FROM gift_cards WHERE id = ?", [row.id]);
    const fakeReq = { protocol: "https", get: () => process.env.PUBLIC_HOST || "green-pastures-memorial.onrender.com" };
    await sendGiftCardEmail(fakeReq, active);
  }
  return true;
}

// Deduct up to the item price from an active gift card. Returns the cents covered (0 if not usable).
export async function applyGiftCardCredit(code, priceCents) {
  const row = await getGiftCardByCode(code);
  if (!row || row.status !== "active") return { covered: 0, card: row };
  const remaining = Number(row.remaining_cents);
  if (remaining <= 0) return { covered: 0, card: row };
  const covered = Math.min(remaining, Number(priceCents));
  const left = remaining - covered;
  const result = await run(
    "UPDATE gift_cards SET remaining_cents = ?, status = ? WHERE id = ? AND remaining_cents = ?",
    [left, left <= 0 ? "redeemed" : "active", row.id, remaining]
  );
  if (!result.changes) return { covered: 0, card: row };
  return { covered, card: await get("SELECT * FROM gift_cards WHERE id = ?", [row.id]) };
}
