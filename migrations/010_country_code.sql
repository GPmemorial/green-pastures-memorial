-- Optional country for each horse: 2-letter ISO 3166-1 alpha-2 code, '' = none / not shown.
-- Shows a small country flag badge to the right of the stall nameplate.
ALTER TABLE memorials ADD COLUMN IF NOT EXISTS country_code TEXT NOT NULL DEFAULT '';
