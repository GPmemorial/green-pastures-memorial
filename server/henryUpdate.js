import { all, run, exec } from "./sql.js";

// One-time update for Sir Henry Roach, requested by Michelle on 2026-12-20:
// remove the "test" memorial note, set born 2007 with no passing year, and
// turn on the free Heart Horse sticker. His gifts and video are not touched.
const MARKER_TABLE = "maintenance_log";
const MARKER = "henry-test-note-born-2007-heart-horse-2026-12-20";
const HENRY_ID = "horse_637baaab6be34717";
const TEST_NOTE_ID = "note_18dfb30e83684b03";

export async function runHenryUpdateOnce() {
  try {
    await apply();
  } catch (error) {
    // Never keep the site from starting because of this update.
    console.error("[henry-update] failed", error);
  }
}

async function snapshot(label) {
  try {
    const m = await all(
      `SELECT id, horse_name, birth_year, passing_year FROM memorials WHERE id = ?`,
      [HENRY_ID]
    );
    const notes = await all(`SELECT id, message FROM memorial_notes WHERE horse_id = ?`, [HENRY_ID]);
    const gifts = await all(`SELECT id, item_id FROM gifts WHERE memorial_id = ?`, [HENRY_ID]);
    const videos = await all(`SELECT id FROM memorial_videos WHERE memorial_id = ?`, [HENRY_ID]);
    let heart = "n/a";
    try {
      heart = JSON.stringify(await all(`SELECT is_heart_horse FROM memorials WHERE id = ?`, [HENRY_ID]));
    } catch {}
    console.log(
      `[henry-update] ${label} memorial ${JSON.stringify(m)} heart ${heart} notes ${JSON.stringify(notes)} gifts ${JSON.stringify(gifts)} videos ${JSON.stringify(videos)}`
    );
  } catch (error) {
    console.error("[henry-update] snapshot failed", error.message);
  }
}

async function apply() {
  await run(
    `CREATE TABLE IF NOT EXISTS ${MARKER_TABLE} (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL, details TEXT NOT NULL DEFAULT '')`
  );
  const done = await all(`SELECT name FROM ${MARKER_TABLE} WHERE name = ?`, [MARKER]);
  if (done.length) {
    console.log("[henry-update] already applied; skipping");
    await snapshot("current");
    return;
  }
  await snapshot("before");

  // Heart Horse column (same definition as the Heart Horse feature: INTEGER NOT NULL DEFAULT 0).
  const pgCols = await all(
    "SELECT column_name AS name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'memorials'"
  ).catch(() => null);
  const cols = pgCols || (await all("PRAGMA table_info(memorials)"));
  if (!cols.some((c) => c.name === "is_heart_horse")) {
    await exec("ALTER TABLE memorials ADD COLUMN is_heart_horse INTEGER NOT NULL DEFAULT 0");
  }

  const henry = await all(`SELECT id FROM memorials WHERE id = ? AND horse_name = ?`, [HENRY_ID, "Sir Henry Roach"]);
  if (!henry.length) {
    console.log("[henry-update] Sir Henry Roach not found; nothing changed");
    return;
  }

  const note = await run(
    `DELETE FROM memorial_notes WHERE id = ? AND horse_id = ? AND LOWER(TRIM(message)) = 'test'`,
    [TEST_NOTE_ID, HENRY_ID]
  );
  const dates = await run(
    `UPDATE memorials SET birth_year = '2007', passing_year = '' WHERE id = ? AND horse_name = ?`,
    [HENRY_ID, "Sir Henry Roach"]
  );
  const heart = await run(
    `UPDATE memorials SET is_heart_horse = 1 WHERE id = ? AND horse_name = ?`,
    [HENRY_ID, "Sir Henry Roach"]
  );
  const details = { noteDeleted: note.changes, datesUpdated: dates.changes, heartHorseSet: heart.changes };
  await run(`INSERT INTO ${MARKER_TABLE} (name, applied_at, details) VALUES (?, ?, ?)`, [
    MARKER,
    new Date().toISOString(),
    JSON.stringify(details),
  ]);
  console.log(`[henry-update] applied ${JSON.stringify(details)}`);
  await snapshot("after");
}
