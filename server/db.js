import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "data");
fs.mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(path.join(dataDir, "greenpastures.db"));

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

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

  CREATE INDEX IF NOT EXISTS idx_tributes_memorial ON tributes(memorial_id);
  CREATE INDEX IF NOT EXISTS idx_guestbook_memorial ON guestbook(memorial_id);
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

  CREATE INDEX IF NOT EXISTS idx_gifts_memorial ON gifts(memorial_id);
  CREATE INDEX IF NOT EXISTS idx_memorial_photos ON memorial_photos(memorial_id);
`);

function ensureColumn(table, column, ddl) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((entry) => entry.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
}

ensureColumn("memorials", "email", "email TEXT");
ensureColumn("memorials", "email_updates", "email_updates INTEGER NOT NULL DEFAULT 0");
ensureColumn("memorials", "edit_token", "edit_token TEXT");
ensureColumn("memorials", "removed_at", "removed_at TEXT");
ensureColumn("memorials", "extra_photo_limit", "extra_photo_limit INTEGER NOT NULL DEFAULT 0");

export const BARN_SLOTS = 16;
export const PADDOCK_SLOTS = 12;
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

function extraPhotosFor(memorialId) {
  return db
    .prepare(
      `SELECT id, photo_path AS photoPath, sort_order AS sortOrder
       FROM memorial_photos WHERE memorial_id = ? ORDER BY sort_order ASC, created_at ASC`
    )
    .all(memorialId)
    .map((row) => ({
      id: row.id,
      url: `/uploads/${row.photoPath}`,
      sortOrder: row.sortOrder,
    }));
}

function giftsFor(memorialId) {
  return db
    .prepare(
      `SELECT id, item_id AS itemId, gifter_name AS gifterName, price_cents AS priceCents, created_at AS createdAt
       FROM gifts WHERE memorial_id = ? ORDER BY created_at DESC`
    )
    .all(memorialId);
}

function tributeCounts(memorialId) {
  const rows = db
    .prepare(
      `SELECT kind, COUNT(*) AS n FROM tributes WHERE memorial_id = ? GROUP BY kind`
    )
    .all(memorialId);
  const counts = { lantern: 0, carrot: 0, apple: 0, wildflower: 0 };
  for (const row of rows) counts[row.kind] = Number(row.n);
  return counts;
}

export function serializeMemorial(row, { detail = false } = {}) {
  if (!row) return null;
  const memorial = {
    id: row.id,
    horseName: row.horse_name,
    barnName: row.barn_name,
    birthYear: row.birth_year,
    passingYear: row.passing_year,
    tribute: row.tribute,
    photoUrl: row.photo_path ? `/uploads/${row.photo_path}` : null,
    portraitSeed: row.portrait_seed,
    location: row.location,
    slotIndex: row.slot_index,
    doorStyle: row.door_style,
    goldenGlow: Boolean(row.golden_glow),
    createdAt: row.created_at,
    tributes: tributeCounts(row.id),
    gifts: giftsFor(row.id),
    extraPhotoLimit: Number(row.extra_photo_limit || 0),
    extraPhotos: extraPhotosFor(row.id),
    guestbookCount: Number(
      db
        .prepare(`SELECT COUNT(*) AS n FROM guestbook WHERE memorial_id = ?`)
        .get(row.id).n
    ),
  };
  if (detail) {
    memorial.guestbook = db
      .prepare(
        `SELECT id, display_name AS displayName, message, created_at AS createdAt
         FROM guestbook WHERE memorial_id = ? ORDER BY created_at DESC`
      )
      .all(row.id);
  }
  return memorial;
}

export function listMemorials() {
  return db
    .prepare(`SELECT * FROM memorials WHERE removed_at IS NULL ORDER BY created_at ASC`)
    .all()
    .map((row) => serializeMemorial(row));
}

export function getMemorial(memorialId) {
  const row = db
    .prepare(`SELECT * FROM memorials WHERE id = ? AND removed_at IS NULL`)
    .get(memorialId);
  return serializeMemorial(row, { detail: true });
}

export function getMemorialRow(memorialId) {
  return db.prepare(`SELECT * FROM memorials WHERE id = ?`).get(memorialId);
}

export function tokenMatches(row, token) {
  return Boolean(row && token && row.edit_token && row.edit_token === token);
}

export function nextSlot(location) {
  const limit = location === "barn" ? BARN_SLOTS : PADDOCK_SLOTS;
  const used = new Set(
    db
      .prepare(`SELECT slot_index FROM memorials WHERE location = ?`)
      .all(location)
      .map((row) => row.slot_index)
  );
  for (let i = 0; i < limit; i += 1) {
    if (!used.has(i)) return i;
  }
  return null;
}

export function memorialCount() {
  return Number(db.prepare(`SELECT COUNT(*) AS n FROM memorials`).get().n);
}

export function purgeExpiredRemovals() {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const expired = db
    .prepare(`SELECT id, photo_path FROM memorials WHERE removed_at IS NOT NULL AND removed_at < ?`)
    .all(cutoff);
  const removeGifts = db.prepare(`DELETE FROM gifts WHERE memorial_id = ?`);
  const removePhotos = db.prepare(`DELETE FROM memorial_photos WHERE memorial_id = ?`);
  const removePacks = db.prepare(`DELETE FROM photo_packs WHERE memorial_id = ?`);
  const removeTributes = db.prepare(`DELETE FROM tributes WHERE memorial_id = ?`);
  const removeNotes = db.prepare(`DELETE FROM guestbook WHERE memorial_id = ?`);
  const removeMemorial = db.prepare(`DELETE FROM memorials WHERE id = ?`);
  for (const row of expired) {
    removeGifts.run(row.id);
    removePhotos.run(row.id);
    removePacks.run(row.id);
    removeTributes.run(row.id);
    removeNotes.run(row.id);
    removeMemorial.run(row.id);
  }
  return expired;
}

export function giftCount() {
  return Number(db.prepare(`SELECT COUNT(*) AS n FROM gifts`).get().n);
}
