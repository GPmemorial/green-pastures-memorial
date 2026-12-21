import { all, run } from "./sql.js";
import { deleteAsset } from "./assets.js";

// One-time removal of the original practice/demo stall signs (the seeded sample
// horses) and everything attached to them. Real memorials created by visitors
// (Sir Henry Roach, Chase) are intentionally NOT in this list.
// The seeded samples are recognised by their exact name, barn name and portrait seed,
// and only if they never got an uploaded photo.
const PRACTICE_MEMORIALS = [
  ["Willow", "Willowbrook Farm", 11],
  ["Copper", "Red Cedar Stables", 22],
  ["Juniper", "North Field", 33],
  ["Maple", "Hearthstone Barn", 44],
  ["Atlas", "Riverbend", 55],
  ["Clover", "Meadowlark", 66],
  ["Solstice", "Golden Hour Farm", 77],
  ["Bramble", "Foxglove Paddock", 88],
];

const MARKER_TABLE = "maintenance_log";
const MARKER = "clean-slate-practice-removal-2026-12-20";

const TABLES = [
  "memorials",
  "tributes",
  "guestbook",
  "gifts",
  "reports",
  "memorial_photos",
  "photo_packs",
  "checkout_orders",
  "memorial_videos",
  "memorial_notes",
  "gift_cards",
  "assets",
];

async function counts() {
  const out = {};
  for (const table of TABLES) {
    try {
      out[table] = Number((await all(`SELECT COUNT(*) AS n FROM ${table}`))[0].n);
    } catch (error) {
      out[table] = `n/a (${error.message})`;
    }
  }
  return out;
}

async function safeAll(sql) {
  try {
    return await all(sql);
  } catch (error) {
    return [{ error: error.message }];
  }
}

async function inventory(label) {
  const memorials = await safeAll(
    `SELECT id, horse_name, location, slot_index, portrait_seed, photo_path, removed_at, created_at FROM memorials ORDER BY created_at`
  );
  const gifts = await safeAll(
    `SELECT g.id, g.memorial_id, m.horse_name, g.item_id, g.gifter_name, g.price_cents, g.created_at FROM gifts g LEFT JOIN memorials m ON m.id = g.memorial_id ORDER BY g.created_at`
  );
  const orders = await safeAll(
    `SELECT id, kind, memorial_id, item_id, gifter_name, price_cents, status, created_at FROM checkout_orders ORDER BY created_at`
  );
  const cards = await safeAll(
    `SELECT id, code, recipient_name, recipient_email, sender_name, status, remaining_cents, stripe_session_id, created_at FROM gift_cards ORDER BY created_at`
  );
  const notes = await safeAll(`SELECT id, horse_id, author_name, message, created_at FROM memorial_notes ORDER BY created_at`);
  const reports = await safeAll(`SELECT id, target_type, target_id, reason, created_at FROM reports ORDER BY created_at`);
  const photos = await safeAll(`SELECT id, memorial_id, photo_path FROM memorial_photos`);
  const packs = await safeAll(`SELECT id, memorial_id, pack_id FROM photo_packs`);
  const videos = await safeAll(`SELECT id, memorial_id, byte_size FROM memorial_videos`);
  const assets = await safeAll(`SELECT id, content_type FROM assets`);
  const tributes = await safeAll(`SELECT memorial_id, kind, COUNT(*) AS n FROM tributes GROUP BY memorial_id, kind`);
  const guestbook = await safeAll(`SELECT memorial_id, display_name, message FROM guestbook`);
  console.log(`[clean-slate] ${label} counts ${JSON.stringify(await counts())}`);
  console.log(`[clean-slate] ${label} memorials ${JSON.stringify(memorials)}`);
  console.log(`[clean-slate] ${label} gifts ${JSON.stringify(gifts)}`);
  console.log(`[clean-slate] ${label} checkout_orders ${JSON.stringify(orders)}`);
  console.log(`[clean-slate] ${label} gift_cards ${JSON.stringify(cards)}`);
  console.log(`[clean-slate] ${label} memorial_notes ${JSON.stringify(notes)}`);
  console.log(`[clean-slate] ${label} reports ${JSON.stringify(reports)}`);
  console.log(`[clean-slate] ${label} photos ${JSON.stringify(photos)} packs ${JSON.stringify(packs)} videos ${JSON.stringify(videos)}`);
  console.log(`[clean-slate] ${label} assets ${JSON.stringify(assets)}`);
  console.log(`[clean-slate] ${label} tributes ${JSON.stringify(tributes)}`);
  console.log(`[clean-slate] ${label} guestbook ${JSON.stringify(guestbook)}`);
}

export async function runCleanSlateOnce() {
  try {
    await cleanSlate();
  } catch (error) {
    // Never keep the site from starting because of the cleanup.
    console.error("[clean-slate] failed", error);
  }
}

async function cleanSlate() {
  await run(
    `CREATE TABLE IF NOT EXISTS ${MARKER_TABLE} (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL, details TEXT NOT NULL DEFAULT '')`
  );
  const done = await all(`SELECT name FROM ${MARKER_TABLE} WHERE name = ?`, [MARKER]);
  if (done.length) {
    console.log("[clean-slate] practice removal already applied; skipping");
    await inventory("current");
    return;
  }
  await inventory("before");

  const removed = {};
  const assetPaths = [];
  const targets = [];
  for (const [horseName, barnName, portraitSeed] of PRACTICE_MEMORIALS) {
    const rows = await all(
      `SELECT id, horse_name, photo_path FROM memorials WHERE horse_name = ? AND barn_name = ? AND portrait_seed = ? AND photo_path IS NULL`,
      [horseName, barnName, portraitSeed]
    );
    targets.push(...rows);
  }
  for (const row of targets) {
    const memorialId = row.id;
    const photos = await all(`SELECT photo_path FROM memorial_photos WHERE memorial_id = ?`, [memorialId]);
    assetPaths.push(row.photo_path, ...photos.map((p) => p.photo_path));
    const steps = [
      ["gifts", `DELETE FROM gifts WHERE memorial_id = ?`],
      ["tributes", `DELETE FROM tributes WHERE memorial_id = ?`],
      ["guestbook", `DELETE FROM guestbook WHERE memorial_id = ?`],
      ["memorial_photos", `DELETE FROM memorial_photos WHERE memorial_id = ?`],
      ["photo_packs", `DELETE FROM photo_packs WHERE memorial_id = ?`],
      ["memorial_videos", `DELETE FROM memorial_videos WHERE memorial_id = ?`],
      ["memorial_notes", `DELETE FROM memorial_notes WHERE horse_id = ?`],
      ["checkout_orders", `DELETE FROM checkout_orders WHERE memorial_id = ?`],
      ["reports", `DELETE FROM reports WHERE target_id = ?`],
      ["memorials", `DELETE FROM memorials WHERE id = ?`],
    ];
    for (const [table, sql] of steps) {
      const result = await run(sql, [memorialId]);
      removed[table] = (removed[table] || 0) + result.changes;
    }
    console.log(`[clean-slate] removed practice memorial ${row.horse_name} (${memorialId})`);
  }
  for (const photoPath of assetPaths.filter(Boolean)) {
    try {
      await deleteAsset(photoPath);
    } catch (error) {
      console.error("[clean-slate] asset delete failed", photoPath, error.message);
    }
  }
  // Test gift cards from checkout checks.
  const cardResult = await run(
    `DELETE FROM gift_cards WHERE code = ? OR LOWER(recipient_email) = ? OR LOWER(recipient_email) LIKE ?`,
    ["GP-N7J6-UVC9", "stripe-check@example.com", "%@example.com"]
  );
  removed.gift_cards = cardResult.changes;

  await run(`INSERT INTO ${MARKER_TABLE} (name, applied_at, details) VALUES (?, ?, ?)`, [
    MARKER,
    new Date().toISOString(),
    JSON.stringify(removed),
  ]);
  console.log(`[clean-slate] removed ${JSON.stringify(removed)}`);
  await inventory("after");
}
