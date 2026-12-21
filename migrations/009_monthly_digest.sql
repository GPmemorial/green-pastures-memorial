-- Monthly tribute summary emails: stall-owner opt-out flag + one-click unsubscribe token,
-- and a log that guarantees each stall is emailed at most once per month.
ALTER TABLE memorials ADD COLUMN IF NOT EXISTS email_opt_out INTEGER NOT NULL DEFAULT 0;
ALTER TABLE memorials ADD COLUMN IF NOT EXISTS email_opt_out_token TEXT;
CREATE TABLE IF NOT EXISTS monthly_digest_log (
  memorial_id TEXT NOT NULL,
  month_key TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  summary_json TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (memorial_id, month_key)
);
CREATE INDEX IF NOT EXISTS idx_memorials_opt_out_token ON memorials(email_opt_out_token);
