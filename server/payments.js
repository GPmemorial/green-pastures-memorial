import Stripe from "stripe";
import { get, run } from "./sql.js";
import { addVideoSlot, applyFrameUpgrade, getMemorial, id, nowIso } from "./db.js";
import { fulfillGiftCardWebhook } from "./giftCards.js";
import { queueOwnerNoteEmail } from "./noteEmails.js";
import { MAX_EXTRA_PHOTOS, frameItem, isValidFrameColor, memorialNoteItem, memoryVideoItem, photoPack, shopItem } from "../shared/shop.js";

const stripeSecret = process.env.STRIPE_SECRET_KEY || "";
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || "";
const stripe = stripeSecret ? new Stripe(stripeSecret) : null;

export function paymentsMode() {
  return stripe ? "stripe" : "preview";
}

export function stripeEnabled() {
  return Boolean(stripe);
}

function originFor(req) {
  return `${req.protocol}://${req.get("host")}`;
}

async function nextPhotoLimit(memorial, pack) {
  return pack.mode === "set"
    ? Math.max(memorial.extraPhotoLimit, pack.slots)
    : Math.min(MAX_EXTRA_PHOTOS, memorial.extraPhotoLimit + pack.slots);
}

async function waitForFulfillment(orderId) {
  let claimed = await get(`SELECT * FROM checkout_orders WHERE id = ?`, [orderId]);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (!claimed || claimed.status === "fulfilled" || claimed.status === "pending") return claimed;
    await new Promise((resolve) => setTimeout(resolve, 100));
    claimed = await get(`SELECT * FROM checkout_orders WHERE id = ?`, [orderId]);
  }
  return claimed;
}

export async function fulfillPaidOrder(order) {
  const current = order ? await get(`SELECT * FROM checkout_orders WHERE id = ?`, [order.id]) : null;
  if (!current || current.status === "fulfilled") return current;

  const claim = await run(`UPDATE checkout_orders SET status = ? WHERE id = ? AND status = ?`, [
    "fulfilling",
    current.id,
    "pending",
  ]);
  if (!claim.changes) return waitForFulfillment(current.id);

  order = await get(`SELECT * FROM checkout_orders WHERE id = ?`, [current.id]);
  try {
    if (order.kind === "gift") {
      const item = shopItem(order.item_id);
      if (!item) throw new Error("That shop item is no longer available.");
      if (memorialNoteItem(item.id)) {
        const existingNote = await get(`SELECT id FROM memorial_notes WHERE id = ?`, [`note_${order.id}`]);
        if (!existingNote) {
          await run(
            `INSERT INTO memorial_notes (id, horse_id, author_name, message, created_at) VALUES (?, ?, ?, ?, ?)`,
            [`note_${order.id}`, order.memorial_id, order.gifter_name || "A friend", order.note_message || "", nowIso()]
          );
        }
        // Email the stall owner (async; the note_email_log claim means duplicate webhook
        // deliveries or a retried fulfillment never email twice). Never fails fulfillment.
        queueOwnerNoteEmail({ kind: "memorial_note", noteId: `note_${order.id}`, memorialId: order.memorial_id, source: "stripe" });
      } else {
      const existing = await get(`SELECT id FROM gifts WHERE id = ?`, [`gift_${order.id}`]);
      if (!existing) {
        await run(
          `INSERT INTO gifts (id, memorial_id, item_id, gifter_name, price_cents, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [`gift_${order.id}`, order.memorial_id, item.id, order.gifter_name || "A friend", order.price_cents, nowIso()]
        );
      }
      const frame = frameItem(item.id);
      if (frame) await applyFrameUpgrade(order.memorial_id, frame.frameStyle, order.frame_color || null);
      if (memoryVideoItem(item.id) && !existing) await addVideoSlot(order.memorial_id);
      }
    } else if (order.kind === "photo_pack") {
      const memorial = await getMemorial(order.memorial_id);
      const pack = photoPack(order.item_id);
      if (!memorial || !pack) throw new Error("That photo pack could not be added.");
      const existing = await get(`SELECT id FROM photo_packs WHERE id = ?`, [`pack_${order.id}`]);
      const nextLimit = await nextPhotoLimit(memorial, pack);
      if (!existing && nextLimit !== memorial.extraPhotoLimit) {
        await run(
          `INSERT INTO photo_packs (id, memorial_id, pack_id, price_cents, created_at) VALUES (?, ?, ?, ?, ?)`,
          [`pack_${order.id}`, memorial.id, pack.id, pack.priceCents, nowIso()]
        );
        await run(`UPDATE memorials SET extra_photo_limit = ? WHERE id = ?`, [nextLimit, memorial.id]);
      }
    } else {
      throw new Error("That checkout could not be completed.");
    }
    await run(`UPDATE checkout_orders SET status = ?, fulfilled_at = ? WHERE id = ?`, [
      "fulfilled",
      nowIso(),
      order.id,
    ]);
    return get(`SELECT * FROM checkout_orders WHERE id = ?`, [order.id]);
  } catch (error) {
    await run(`UPDATE checkout_orders SET status = ? WHERE id = ? AND status = ?`, [
      "pending",
      order.id,
      "fulfilling",
    ]);
    throw error;
  }
}

export async function fulfillSession(sessionId) {
  if (!stripe) throw new Error("Stripe is not connected.");
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
    const error = new Error("That checkout could not be found.");
    error.status = 404;
    throw error;
  }
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const order = await get(`SELECT * FROM checkout_orders WHERE stripe_session_id = ?`, [sessionId]);
  if (!order) throw new Error("That checkout could not be found.");
  if (session.metadata?.orderId && session.metadata.orderId !== order.id) {
    throw new Error("That checkout could not be found.");
  }
  if (session.amount_total != null && session.amount_total !== order.price_cents) {
    throw new Error("That payment does not match this checkout.");
  }
  if (session.payment_status !== "paid") {
    return { paid: false, order, memorial: await getMemorial(order.memorial_id) };
  }
  const fulfilled = await fulfillPaidOrder(order);
  if (fulfilled?.status !== "fulfilled") {
    const error = new Error("Payment received. The gift is still being added.");
    error.status = 503;
    throw error;
  }
  return {
    paid: true,
    order: fulfilled,
    memorial: await getMemorial(order.memorial_id),
  };
}

export async function createCheckoutSession(req, { memorial, kind, itemId, gifterName, frameColor = null, noteMessage = null }) {
  if (!stripe) throw new Error("Stripe is not connected.");
  const catalogItem = kind === "gift" ? shopItem(itemId) : photoPack(itemId);
  if (!catalogItem) throw new Error(kind === "gift" ? "Please choose an item from the shop." : "Please choose a photo pack.");

  if (kind === "photo_pack") {
    const nextLimit = await nextPhotoLimit(memorial, catalogItem);
    if (nextLimit === memorial.extraPhotoLimit) {
      const error = new Error("This memorial already has the full memory album.");
      error.status = 409;
      throw error;
    }
  }

  const orderId = id("order");
  const origin = originFor(req);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    success_url: `${origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/?checkout=cancel#/horse/${memorial.id}`,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: catalogItem.priceCents,
          product_data: {
            name: catalogItem.name,
            description:
              kind === "gift"
                ? `A gift for ${memorial.horseName} at Green Pastures Memorial`
                : `Extra photos for ${memorial.horseName} at Green Pastures Memorial`,
          },
        },
      },
    ],
    metadata: {
      orderId,
      memorialId: memorial.id,
      kind,
      itemId: catalogItem.id,
      ...(frameColor ? { frameColor } : {}),
    },
  });

  await run(
    `INSERT INTO checkout_orders (
      id, stripe_session_id, kind, memorial_id, item_id, gifter_name, price_cents, status, created_at, frame_color
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      orderId,
      session.id,
      kind,
      memorial.id,
      catalogItem.id,
      gifterName || "",
      catalogItem.priceCents,
      "pending",
      nowIso(),
      frameColor && isValidFrameColor(frameColor) ? frameColor : null,
    ]
  );
  if (noteMessage) {
    await run(`UPDATE checkout_orders SET note_message = ? WHERE id = ?`, [String(noteMessage).slice(0, 500), orderId]);
  }

  return session;
}

export async function handleStripeWebhook(req) {
  if (!stripe || !webhookSecret) {
    const error = new Error("Stripe webhook secret is not configured.");
    error.status = 503;
    throw error;
  }
  const signature = req.headers["stripe-signature"];
  const event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const session = event.data.object;
    if (session.metadata?.kind === "gift_card") {
      await fulfillGiftCardWebhook(session);
    } else if (session.payment_status === "paid") {
      await fulfillSession(session.id);
    }
  }
  return event.type;
}
