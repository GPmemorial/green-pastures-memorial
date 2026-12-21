-- Memory Video add-on ($3.99): short phone clips stored with each memorial.
ALTER TABLE memorials ADD COLUMN IF NOT EXISTS video_limit INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS memorial_videos (
  id TEXT PRIMARY KEY,
  memorial_id TEXT NOT NULL REFERENCES memorials(id),
  mime_type TEXT NOT NULL,
  bytes BYTEA NOT NULL,
  byte_size INTEGER NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memorial_videos ON memorial_videos(memorial_id);
