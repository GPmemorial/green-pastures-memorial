import { FRAME_STYLES, MAX_MEMORY_VIDEOS, isValidFrameColor } from "../shared/shop.js";
import { isCountryCode } from "../shared/countries.js";
import { all, exec, get, run, usesPostgres } from "./sql.js";

export const BARN_SLOTS = 16;
export const PADDOCK_SLOTS = 12;
export const PASTURE_SLOTS = 8;
export const DOOR_STYLES = [
  "classic-oak",
  "dark-walnut",
  "weathered-barnwood",
  "white-trim",
];
export const TRIBUTE_KINDS = ["lantern", "carrot", "apple", "wildflower"];

export function nowIso() {
  return new Date().toISOString();
}

export function id(prefix) {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

export async function initSchema() {
  await exec(`
    CREATE TABLE IF NOT EXISTS memorials (
      id TEXT PRIMARY KEY,
      horse_name TEXT NOT NULL,
      barn_name TEXT NOT NULL DEFAULT '',
      birth_year TEXT NOT NULL DEFAULT '',
      passing_year TEXT NOT NULL DEFAULT '',
      tribute TEXT NOT NULL DEFAULT '',
      photo_path TEXT,
      portrait_seed INTEGER NOT NULL DEFAULT 1,
      location TEXT NOT NULL,
      slot_index INTEGER NOT NULL,
      door_style TEXT NOT NULL DEFAULT 'classic-oak',
      golden_glow INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      UNIQUE(location, slot_index)
    );

    CREATE TABLE IF NOT EXISTS tributes (
      id TEXT PRIMARY KEY,
      memorial_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (memorial_id) REFERENCES memorials(id)
    );

    CREATE TABLE IF NOT EXISTS guestbook (
      id TEXT PRIMARY KEY,
      memorial_id TEXT NOT NULL,
      display_name TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (memorial_id) REFERENCES memorials(id)
    );

    CREATE TABLE IF NOT EXISTS gifts (
      id TEXT PRIMARY KEY,
      memorial_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      gifter_name TEXT NOT NULL,
      price_cents INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (memorial_id) REFERENCES memorials(id)
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS memorial_photos (
      id TEXT PRIMARY KEY,
      memorial_id TEXT NOT NULL,
      photo_path TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (memorial_id) REFERENCES memorials(id)
    );

    CREATE TABLE IF NOT EXISTS photo_packs (
      id TEXT PRIMARY KEY,
      memorial_id TEXT NOT NULL,
      pack_id TEXT NOT NULL,
      price_cents INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (memorial_id) REFERENCES memorials(id)
    );

    CREATE TABLE IF NOT EXISTS checkout_orders (
      id TEXT PRIMARY KEY,
      stripe_session_id TEXT UNIQUE,
      kind TEXT NOT NULL,
      memorial_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      gifter_name TEXT NOT NULL DEFAULT '',
      price_cents INTEGER NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      fulfilled_at TEXT,
      FOREIGN KEY (memorial_id) REFERENCES memorials(id)
    );

    CREATE INDEX IF NOT EXISTS idx_tributes_memorial ON tributes(memorial_id);
    CREATE INDEX IF NOT EXISTS idx_guestbook_memorial ON guestbook(memorial_id);
    CREATE INDEX IF NOT EXISTS idx_gifts_memorial ON gifts(memorial_id);
    CREATE INDEX IF NOT EXISTS idx_memorial_photos ON memorial_photos(memorial_id);
    CREATE INDEX IF NOT EXISTS idx_checkout_orders_session ON checkout_orders(stripe_session_id);
  `);

  await ensureColumn("memorials", "email", "email TEXT");
  await ensureColumn("memorials", "email_updates", "email_updates INTEGER NOT NULL DEFAULT 0");
  await ensureColumn("memorials", "edit_token", "edit_token TEXT");
  await ensureColumn("memorials", "removed_at", "removed_at TEXT");
  await ensureColumn("memorials", "extra_photo_limit", "extra_photo_limit INTEGER NOT NULL DEFAULT 0");
  // Optional note the owner writes for each extra memory photo.
  await ensureColumn("memorial_photos", "caption", "caption TEXT NOT NULL DEFAULT ''");
  // Portrait frame upgrade: black-iron (free default), gold, silver, or custom + hex color.
  await ensureColumn("memorials", "frame_style", "frame_style TEXT NOT NULL DEFAULT 'black-iron'");
  await ensureColumn("memorials", "frame_color", "frame_color TEXT");
  // Free Heart Horse sticker (Postgres also covered by migrations/008_heart_horse.sql).
  await ensureColumn("memorials", "is_heart_horse", "is_heart_horse INTEGER NOT NULL DEFAULT 0");
  await ensureColumn("checkout_orders", "frame_color", "frame_color TEXT");
  // Memory Video add-on: purchased video slots, and the clips themselves (stored in the database).
  await ensureColumn("memorials", "video_limit", "video_limit INTEGER NOT NULL DEFAULT 0");
  await exec(
    "CREATE TABLE IF NOT EXISTS memorial_videos (" +
      "id TEXT PRIMARY KEY," +
      "memorial_id TEXT NOT NULL," +
      "mime_type TEXT NOT NULL," +
      "bytes " + (usesPostgres() ? "BYTEA" : "BLOB") + " NOT NULL," +
      "byte_size INTEGER NOT NULL," +
      "caption TEXT NOT NULL DEFAULT ''," +
      "created_at TEXT NOT NULL," +
      "FOREIGN KEY (memorial_id) REFERENCES memorials(id)" +
    ");" +
    "CREATE INDEX IF NOT EXISTS idx_memorial_videos ON memorial_videos(memorial_id);"
  );

  // $1.99 Memorial Note keepsakes (signed tribute notes for each horse).
  await exec(
    "CREATE TABLE IF NOT EXISTS memorial_notes (" +
      "id TEXT PRIMARY KEY," +
      "horse_id TEXT NOT NULL," +
      "author_name TEXT NOT NULL DEFAULT 'A friend'," +
      "message TEXT NOT NULL," +
      "created_at TEXT NOT NULL," +
      "FOREIGN KEY (horse_id) REFERENCES memorials(id)" +
    ");" +
    "CREATE INDEX IF NOT EXISTS idx_memorial_notes_horse ON memorial_notes(horse_id);"
  );
  await ensureColumn("checkout_orders", "note_message", "note_message TEXT");

  // Sequential stall numbers: Sir Henry Roach is Stall 1, Chase is Stall 2, and each
  // new horse signed up gets the next number in order.
  await ensureColumn("memorials", "stall_number", "stall_number INTEGER");

  // Optional country (ISO 3166-1 alpha-2, '' = not shown) for the flag beside the nameplate
  // (Postgres also covered by migrations/010_country_code.sql).
  await ensureColumn("memorials", "country_code", "country_code TEXT NOT NULL DEFAULT ''");

  // $5.99 "Gift a Place in the Barn" e-gift cards (SQLite; Postgres uses migrations/007_gift_cards.sql).
  await exec(
    "CREATE TABLE IF NOT EXISTS gift_cards (" +
      "id TEXT PRIMARY KEY," +
      "code TEXT NOT NULL UNIQUE," +
      "amount_cents INTEGER NOT NULL DEFAULT 599," +
      "remaining_cents INTEGER NOT NULL DEFAULT 599," +
      "recipient_name TEXT NOT NULL DEFAULT ''," +
      "recipient_email TEXT NOT NULL DEFAULT ''," +
      "sender_name TEXT NOT NULL DEFAULT ''," +
      "message TEXT NOT NULL DEFAULT ''," +
      "status TEXT NOT NULL DEFAULT 'active'," +
      "email_sent INTEGER NOT NULL DEFAULT 0," +
      "stripe_session_id TEXT," +
      "created_at TEXT NOT NULL" +
    ");" +
    "CREATE INDEX IF NOT EXISTS idx_gift_cards_session ON gift_cards(stripe_session_id);"
  );
}

async function videosFor(memorialId) {
  const rows = await all(
    'SELECT id, mime_type AS "mimeType", byte_size AS "byteSize", caption, created_at AS "createdAt" ' +
      "FROM memorial_videos WHERE memorial_id = ? ORDER BY created_at ASC",
    [memorialId]
  );
  return rows.map((row) => ({
    id: row.id,
    url: "/api/memorials/" + memorialId + "/videos/" + row.id,
    mimeType: row.mimeType,
    byteSize: Number(row.byteSize || 0),
    caption: row.caption || "",
    createdAt: row.createdAt,
  }));
}

// One more Memory Video slot for this memorial (capped).
export async function addVideoSlot(memorialId) {
  const row = await get("SELECT video_limit FROM memorials WHERE id = ?", [memorialId]);
  const next = Math.min(MAX_MEMORY_VIDEOS, Number(row?.video_limit || 0) + 1);
  await run("UPDATE memorials SET video_limit = ? WHERE id = ?", [next, memorialId]);
  return next;
}

async function ensureColumn(table, column, ddl) {
  const columns = await all(
    `SELECT column_name AS name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ?`,
    [table]
  ).catch(() => null);
  if (columns) {
    if (!columns.some((entry) => entry.name === column)) {
      await exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
    }
    return;
  }
  const sqliteColumns = await all(`PRAGMA table_info(${table})`);
  if (!sqliteColumns.some((entry) => entry.name === column)) {
    await exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
}

async function extraPhotosFor(memorialId) {
  const rows = await all(
    `SELECT id, photo_path AS "photoPath", sort_order AS "sortOrder", caption
     FROM memorial_photos WHERE memorial_id = ? ORDER BY sort_order ASC, created_at ASC`,
    [memorialId]
  );
  return rows.map((row) => ({
    id: row.id,
    url: `/uploads/${row.photoPath}`,
    sortOrder: Number(row.sortOrder),
    caption: row.caption || "",
  }));
}

async function giftsFor(memorialId) {
  const rows = await all(
    `SELECT id, item_id AS "itemId", gifter_name AS "gifterName", price_cents AS "priceCents", created_at AS "createdAt"
     FROM gifts WHERE memorial_id = ? ORDER BY created_at DESC`,
    [memorialId]
  );
  return rows.map((row) => ({
    ...row,
    priceCents: Number(row.priceCents),
  }));
}

async function tributeCounts(memorialId) {
  const rows = await all(
    `SELECT kind, COUNT(*) AS n FROM tributes WHERE memorial_id = ? GROUP BY kind`,
    [memorialId]
  );
  const counts = { lantern: 0, carrot: 0, apple: 0, wildflower: 0 };
  for (const row of rows) counts[row.kind] = Number(row.n);
  return counts;
}

export async function serializeMemorial(row, { detail = false } = {}) {
  if (!row) return null;
  const memorial = {
    id: row.id,
    horseName: row.horse_name,
    barnName: row.barn_name,
    birthYear: row.birth_year,
    passingYear: row.passing_year,
    tribute: row.tribute,
    photoUrl: row.photo_path ? `/uploads/${row.photo_path}` : null,
    portraitSeed: Number(row.portrait_seed),
    location: row.location,
    slotIndex: Number(row.slot_index),
    stallNumber: row.stall_number == null ? null : Number(row.stall_number),
    doorStyle: row.door_style,
    goldenGlow: Boolean(Number(row.golden_glow)),
    isHeartHorse: row.is_heart_horse === true || Number(row.is_heart_horse || 0) === 1,
    countryCode: isCountryCode(row.country_code) ? row.country_code : "",
    frameStyle: FRAME_STYLES.includes(row.frame_style) ? row.frame_style : "black-iron",
    frameColor: row.frame_style === "custom" && isValidFrameColor(row.frame_color) ? row.frame_color.toLowerCase() : null,
    createdAt: row.created_at,
    tributes: await tributeCounts(row.id),
    gifts: await giftsFor(row.id),
    extraPhotoLimit: Number(row.extra_photo_limit || 0),
    extraPhotos: await extraPhotosFor(row.id),
    videoLimit: Number(row.video_limit || 0),
    videos: await videosFor(row.id),
    memorialNoteCount: Number(
      (await get(`SELECT COUNT(*) AS n FROM memorial_notes WHERE horse_id = ?`, [row.id]))?.n || 0
    ),
    guestbookCount: Number(
      (await get(`SELECT COUNT(*) AS n FROM guestbook WHERE memorial_id = ?`, [row.id])).n
    ),
  };
  if (detail) {
    memorial.memorialNotes = await all(
      `SELECT id, author_name AS "authorName", message, created_at AS "createdAt"
       FROM memorial_notes WHERE horse_id = ? ORDER BY created_at DESC`,
      [row.id]
    );
    memorial.guestbook = await all(
      `SELECT id, display_name AS "displayName", message, created_at AS "createdAt"
       FROM guestbook WHERE memorial_id = ? ORDER BY created_at DESC`,
      [row.id]
    );
  }
  return memorial;
}

export async function listMemorials() {
  const rows = await all(`SELECT * FROM memorials WHERE removed_at IS NULL ORDER BY created_at ASC`);
  const memorials = [];
  for (const row of rows) memorials.push(await serializeMemorial(row));
  return memorials;
}

export async function getMemorial(memorialId) {
  const row = await get(`SELECT * FROM memorials WHERE id = ? AND removed_at IS NULL`, [memorialId]);
  return serializeMemorial(row, { detail: true });
}

export async function getMemorialRow(memorialId) {
  return get(`SELECT * FROM memorials WHERE id = ?`, [memorialId]);
}

export function tokenMatches(row, token) {
  return Boolean(row && token && row.edit_token && row.edit_token === token);
}

export async function nextSlot(location) {
  const limit = location === "barn" ? BARN_SLOTS : location === "pasture" ? PASTURE_SLOTS : PADDOCK_SLOTS;
  const used = new Set(
    (await all(`SELECT slot_index FROM memorials WHERE location = ?`, [location])).map((row) =>
      Number(row.slot_index)
    )
  );
  for (let i = 0; i < limit; i += 1) {
    if (!used.has(i)) return i;
  }
  return null;
}

export async function memorialCount() {
  return Number((await get(`SELECT COUNT(*) AS n FROM memorials`)).n);
}

export async function purgeExpiredRemovals() {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const expired = await all(
    `SELECT id, photo_path FROM memorials WHERE removed_at IS NOT NULL AND removed_at < ?`,
    [cutoff]
  );
  for (const row of expired) {
    const photos = await all(`SELECT photo_path FROM memorial_photos WHERE memorial_id = ?`, [row.id]);
    await run(`DELETE FROM gifts WHERE memorial_id = ?`, [row.id]);
    await run(`DELETE FROM memorial_photos WHERE memorial_id = ?`, [row.id]);
    await run(`DELETE FROM photo_packs WHERE memorial_id = ?`, [row.id]);
    await run(`DELETE FROM memorial_videos WHERE memorial_id = ?`, [row.id]);
    await run(`DELETE FROM tributes WHERE memorial_id = ?`, [row.id]);
    await run(`DELETE FROM guestbook WHERE memorial_id = ?`, [row.id]);
    await run(`DELETE FROM memorial_notes WHERE horse_id = ?`, [row.id]);
    await run(`DELETE FROM memorials WHERE id = ?`, [row.id]);
    row.photoPaths = [row.photo_path, ...photos.map((photo) => photo.photo_path)].filter(Boolean);
  }
  return expired;
}

export async function giftCount() {
  return Number((await get(`SELECT COUNT(*) AS n FROM gifts`)).n);
}

export { get, run };

// Apply a purchased portrait frame upgrade to a memorial.
export async function applyFrameUpgrade(memorialId, frameStyle, frameColor = null) {
  if (!["gold", "silver", "custom"].includes(frameStyle)) return;
  const color = frameStyle === "custom" && isValidFrameColor(frameColor) ? frameColor.toLowerCase() : null;
  if (frameStyle === "custom" && !color) return;
  await run(`UPDATE memorials SET frame_style = ?, frame_color = ? WHERE id = ?`, [frameStyle, color, memorialId]);
}

// Give every memorial a permanent sequential stall number (signup order), with
// Sir Henry Roach as Stall 1 and Chase as Stall 2, and put those two in the first
// two barn stalls. Safe to run on every startup: once numbered, nothing changes,
// and numbers are never reused (removed memorials keep theirs).
export async function assignStallNumbers() {
  const rows = await all(
    `SELECT id, horse_name, barn_name, location, slot_index, stall_number, created_at FROM memorials ORDER BY created_at ASC, id ASC`
  );
  const norm = (v) => String(v || "").trim().toLowerCase();
  const henry = rows.find((r) => norm(r.horse_name) === "sir henry roach") ||
    rows.find((r) => norm(r.barn_name) === "henry" && norm(r.horse_name).includes("henry"));
  const chase = rows.find((r) => norm(r.horse_name) === "chase" && r !== henry);

  const taken = new Set(rows.filter((r) => r.stall_number != null).map((r) => Number(r.stall_number)));
  let next = Math.max(0, ...taken) + 1;
  const updates = [];
  const claim = (row, wanted) => {
    if (!row || row.stall_number != null) return;
    let n = wanted;
    if (n == null || taken.has(n)) n = next;
    taken.add(n);
    next = Math.max(next, n + 1);
    row.stall_number = n;
    updates.push([row.id, n]);
  };
  claim(henry, 1);
  claim(chase, 2);
  for (const row of rows) claim(row, null);
  for (const [rowId, n] of updates) {
    await run(`UPDATE memorials SET stall_number = ? WHERE id = ?`, [n, rowId]);
  }
  if (updates.length) {
    console.log(`[stall-numbers] numbered ${updates.length} memorial(s): ${JSON.stringify(updates)}`);
  }

  // Physical placement: Henry in barn stall 1 (slot 0), Chase in barn stall 2 (slot 1).
  if (henry && henry.location === "barn") await moveToSlot(henry, "barn", 0);
  if (chase && chase.location === "barn") await moveToSlot(chase, "barn", 1);
}

async function moveToSlot(row, location, target) {
  const current = await get(`SELECT slot_index FROM memorials WHERE id = ?`, [row.id]);
  const from = Number(current?.slot_index);
  if (from === target) return;
  const occupant = await get(`SELECT id, slot_index FROM memorials WHERE location = ? AND slot_index = ?`, [location, target]);
  // Park the moving horse on a temporary negative slot so the UNIQUE(location, slot_index) holds.
  await run(`UPDATE memorials SET slot_index = ? WHERE id = ?`, [-1 - target, row.id]);
  if (occupant) {
    await run(`UPDATE memorials SET slot_index = ? WHERE id = ?`, [from, occupant.id]);
  }
  await run(`UPDATE memorials SET slot_index = ? WHERE id = ?`, [target, row.id]);
  console.log(`[stall-numbers] moved ${row.horse_name} from ${location} slot ${from} to slot ${target}${occupant ? ` (swapped with ${occupant.id})` : ""}`);
}

