-- $1.99 Leave a Memorial Note: signed tribute notes shown in each horse's Memorial Notes keepsake section.
CREATE TABLE IF NOT EXISTS memorial_notes (
  id TEXT PRIMARY KEY,
  horse_id TEXT NOT NULL REFERENCES memorials(id),
  author_name TEXT NOT NULL DEFAULT 'A friend',
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memorial_notes_horse ON memorial_notes(horse_id);
ALTER TABLE checkout_orders ADD COLUMN IF NOT EXISTS note_message TEXT;
