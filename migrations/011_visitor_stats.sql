-- Anonymous, privacy-friendly visitor stats (no IP addresses, no personal data).
-- visitor_key is a daily-rotating SHA-256 hash, so visitors cannot be linked across days.
CREATE TABLE IF NOT EXISTS site_visits (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  visitor_key TEXT NOT NULL,
  referrer TEXT NOT NULL DEFAULT 'Direct',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_site_visits_day ON site_visits(day);
CREATE INDEX IF NOT EXISTS idx_site_visits_day_visitor ON site_visits(day, visitor_key);

CREATE TABLE IF NOT EXISTS memorial_views (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  memorial_id TEXT NOT NULL,
  visitor_key TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memorial_views_day ON memorial_views(day);
CREATE INDEX IF NOT EXISTS idx_memorial_views_day_visitor ON memorial_views(day, visitor_key);

-- Random per-day salt for anonymous visitor hashes; only the current day's salt is kept.
CREATE TABLE IF NOT EXISTS analytics_salts (
  day TEXT PRIMARY KEY,
  salt TEXT NOT NULL
);
