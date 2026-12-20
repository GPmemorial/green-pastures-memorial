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
  email TEXT,
  email_updates INTEGER NOT NULL DEFAULT 0,
  edit_token TEXT,
  removed_at TEXT,
  extra_photo_limit INTEGER NOT NULL DEFAULT 0,
  UNIQUE (location, slot_index)
);

CREATE TABLE IF NOT EXISTS tributes (
  id TEXT PRIMARY KEY,
  memorial_id TEXT NOT NULL REFERENCES memorials(id),
  kind TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS guestbook (
  id TEXT PRIMARY KEY,
  memorial_id TEXT NOT NULL REFERENCES memorials(id),
  display_name TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS gifts (
  id TEXT PRIMARY KEY,
  memorial_id TEXT NOT NULL REFERENCES memorials(id),
  item_id TEXT NOT NULL,
  gifter_name TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  created_at TEXT NOT NULL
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
  memorial_id TEXT NOT NULL REFERENCES memorials(id),
  photo_path TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS photo_packs (
  id TEXT PRIMARY KEY,
  memorial_id TEXT NOT NULL REFERENCES memorials(id),
  pack_id TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  bytes BYTEA NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tributes_memorial ON tributes(memorial_id);
CREATE INDEX IF NOT EXISTS idx_guestbook_memorial ON guestbook(memorial_id);
CREATE INDEX IF NOT EXISTS idx_gifts_memorial ON gifts(memorial_id);
CREATE INDEX IF NOT EXISTS idx_memorial_photos ON memorial_photos(memorial_id);
