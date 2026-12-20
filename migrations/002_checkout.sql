CREATE TABLE IF NOT EXISTS checkout_orders (
  id TEXT PRIMARY KEY,
  stripe_session_id TEXT UNIQUE,
  kind TEXT NOT NULL,
  memorial_id TEXT NOT NULL REFERENCES memorials(id),
  item_id TEXT NOT NULL,
  gifter_name TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  fulfilled_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_checkout_orders_session ON checkout_orders(stripe_session_id);
