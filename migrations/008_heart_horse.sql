-- Free "Heart Horse" heart sticker on the stall / fence post sign.
ALTER TABLE memorials ADD COLUMN IF NOT EXISTS is_heart_horse INTEGER NOT NULL DEFAULT 0;
