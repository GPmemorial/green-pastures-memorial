// Anonymous, privacy-friendly visitor tracking and aggregate stats for the unlisted /stats page.
// Stores only: Eastern-time day, a daily-rotating anonymous visitor hash, and a clean referrer
// domain. No IP addresses, no user agents, no emails, and no personal data are ever stored.
import crypto from "node:crypto";
import { all, exec, get, run } from "./sql.js";
import { id, nowIso } from "./db.js";

export const TRACKING_STARTED = "Dec 21, 2026 (Eastern Time)";

const BOT_RE =
  /bot|crawl|spider|slurp|headless|lighthouse|uptime|monitor|curl|wget|python|render|phantom|puppeteer|playwright|scrapy|httpclient|axios|node-fetch|go-http|java\/|libwww|facebookexternalhit|preview|pingdom|statuscake/i;

const OWN_HOSTS = new Set([
  "greenpasturesmemorial.com",
  "www.greenpasturesmemorial.com",
  "green-pastures-memorial.onrender.com",
]);

// Per-process secret: visitor hashes cannot be reversed or correlated outside this server,
// and they rotate every Eastern day.
const PROCESS_SECRET = crypto.randomBytes(32).toString("hex");
const dailySalts = new Map();

export function easternDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

// Shift a YYYY-MM-DD string by whole days (pure calendar math, DST-safe).
export function shiftDay(day, delta) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

// The daily salt is random and kept only in the database for its own day (older salts are
// deleted), so hashes survive server restarts within a day but cannot be linked across days.
async function dailySalt(day) {
  const cached = dailySalts.get(day);
  if (cached) return cached;
  await run("DELETE FROM analytics_salts WHERE day <> ?", [day]);
  let row = await get("SELECT salt FROM analytics_salts WHERE day = ?", [day]);
  if (!row) {
    const fresh = crypto.randomBytes(16).toString("hex");
    try {
      await run("INSERT INTO analytics_salts (day, salt) VALUES (?, ?)", [day, fresh]);
    } catch {
      // Another request inserted today's salt first.
    }
    row = await get("SELECT salt FROM analytics_salts WHERE day = ?", [day]);
  }
  const salt = row?.salt || PROCESS_SECRET;
  dailySalts.clear();
  dailySalts.set(day, salt);
  return salt;
}

export function isBot(req) {
  const ua = String(req.headers["user-agent"] || "");
  if (!ua.trim()) return true;
  return BOT_RE.test(ua);
}

async function visitorKey(day, clientId, req) {
  const cid = typeof clientId === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(clientId) ? clientId : "";
  // Prefer the anonymous random ID kept in the visitor's own browser; otherwise fall back to
  // IP + user agent, which is hashed immediately and never stored.
  const basis = cid ? "c:" + cid : "n:" + String(req.ip || "") + "|" + String(req.headers["user-agent"] || "");
  return crypto
    .createHash("sha256")
    .update(day + "|" + (await dailySalt(day)) + "|" + basis)
    .digest("hex")
    .slice(0, 32);
}

function stripCommonPrefixes(host) {
  return host.replace(/^(www|m|l|lm|mobile)\./, "");
}

export function cleanReferrer(value) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return "Direct";
  let host = "";
  try {
    host = new URL(raw).hostname.toLowerCase();
  } catch {
    return "Direct";
  }
  if (!host) return "Direct";
  if (OWN_HOSTS.has(host) || host.endsWith(".greenpasturesmemorial.com")) return "Direct";
  host = stripCommonPrefixes(host);
  if (/(^|\.)facebook\.com$/.test(host) || host === "fb.me" || host === "fb.com") return "facebook.com";
  if (/(^|\.)instagram\.com$/.test(host)) return "instagram.com";
  if (/(^|\.)google\.[a-z.]+$/.test(host)) return "google.com";
  if (/(^|\.)bing\.com$/.test(host)) return "bing.com";
  if (/(^|\.)yahoo\.[a-z.]+$/.test(host)) return "yahoo.com";
  if (/(^|\.)duckduckgo\.com$/.test(host)) return "duckduckgo.com";
  if (host === "t.co" || /(^|\.)(twitter|x)\.com$/.test(host)) return "x.com";
  if (/(^|\.)pinterest\.[a-z.]+$/.test(host)) return "pinterest.com";
  if (/(^|\.)tiktok\.com$/.test(host)) return "tiktok.com";
  if (/(^|\.)reddit\.com$/.test(host)) return "reddit.com";
  if (/(^|\.)youtube\.com$/.test(host) || host === "youtu.be") return "youtube.com";
  return host.replace(/[^a-z0-9.-]/g, "").slice(0, 80) || "Direct";
}

// Simple in-memory rate limit per anonymous visitor hash (per minute), so a stuck or
// abusive client cannot flood the table. Nothing personal is kept here either.
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 40;
const rateBuckets = new Map();

function rateLimited(key, now = Date.now()) {
  if (rateBuckets.size > 5000) {
    for (const [k, b] of rateBuckets) if (now - b.start > RATE_WINDOW_MS) rateBuckets.delete(k);
  }
  const bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.start > RATE_WINDOW_MS) {
    rateBuckets.set(key, { start: now, count: 1 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_MAX;
}

// Records one event. Returns a short status string (for logging/tests only).
export async function recordVisit(req, body) {
  if (isBot(req)) return "bot";
  if (!body || (body.kind !== "page" && body.kind !== "memorial")) return "invalid";
  const kind = body?.kind === "memorial" ? "memorial" : "page";
  const day = easternDay();
  const key = await visitorKey(day, body?.visitorId, req);
  if (rateLimited(key)) return "limited";
  if (kind === "memorial") {
    const memorialId = typeof body?.memorialId === "string" ? body.memorialId.trim().slice(0, 64) : "";
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(memorialId)) return "invalid";
    const exists = await get("SELECT id FROM memorials WHERE id = ?", [memorialId]);
    if (!exists) return "unknown";
    // One view per visitor per horse per day keeps repeat clicks from inflating counts.
    const seen = await get("SELECT id FROM memorial_views WHERE day = ? AND visitor_key = ? AND memorial_id = ? LIMIT 1", [
      day,
      key,
      memorialId,
    ]);
    if (seen) return "duplicate";
    await run("INSERT INTO memorial_views (id, day, memorial_id, visitor_key, created_at) VALUES (?, ?, ?, ?, ?)", [
      id("mv"),
      day,
      memorialId,
      key,
      nowIso(),
    ]);
    return "memorial";
  }
  const referrer = cleanReferrer(body?.referrer);
  await run("INSERT INTO site_visits (id, day, visitor_key, referrer, created_at) VALUES (?, ?, ?, ?, ?)", [
    id("visit"),
    day,
    key,
    referrer,
    nowIso(),
  ]);
  return "page";
}

const n = (v) => Number(v || 0);

async function rangeSummary(fromDay, toDay) {
  const row = await get(
    "SELECT COUNT(*) AS visits, COUNT(DISTINCT visitor_key) AS uniques FROM site_visits WHERE day >= ? AND day <= ?",
    [fromDay, toDay]
  );
  return { uniqueVisitors: n(row?.uniques), visits: n(row?.visits) };
}

export async function statsSummary(liveNow) {
  const today = easternDay();
  const from7 = shiftDay(today, -6);
  const from30 = shiftDay(today, -29);
  const from14 = shiftDay(today, -13);

  const [todayS, week, month] = await Promise.all([
    rangeSummary(today, today),
    rangeSummary(from7, today),
    rangeSummary(from30, today),
  ]);
  const allRow = await get("SELECT COUNT(*) AS visits, COUNT(DISTINCT visitor_key) AS uniques FROM site_visits");
  const firstRow = await get("SELECT MIN(day) AS d FROM site_visits");

  const dailyRows = await all(
    "SELECT day, COUNT(*) AS visits, COUNT(DISTINCT visitor_key) AS uniques FROM site_visits WHERE day >= ? AND day <= ? GROUP BY day",
    [from14, today]
  );
  const byDay = new Map(dailyRows.map((r) => [r.day, r]));
  const daily = [];
  for (let i = 0; i < 14; i += 1) {
    const day = shiftDay(today, -i);
    const r = byDay.get(day);
    daily.push({ day, uniqueVisitors: n(r?.uniques), visits: n(r?.visits) });
  }

  const horseRows = await all(
    "SELECT mv.memorial_id AS id, m.horse_name AS name, m.barn_name AS barn, m.stall_number AS stall, m.location AS location, " +
      "COUNT(*) AS views, COUNT(DISTINCT mv.day || ':' || mv.visitor_key) AS uniques " +
      "FROM memorial_views mv JOIN memorials m ON m.id = mv.memorial_id " +
      "GROUP BY mv.memorial_id, m.horse_name, m.barn_name, m.stall_number, m.location ORDER BY COUNT(*) DESC, m.horse_name ASC LIMIT 10"
  );

  const refRows = await all(
    "SELECT referrer, COUNT(*) AS visits, COUNT(DISTINCT visitor_key) AS uniques FROM site_visits GROUP BY referrer ORDER BY COUNT(*) DESC, referrer ASC LIMIT 10"
  );

  const horses = await get("SELECT COUNT(*) AS n FROM memorials WHERE removed_at IS NULL");
  const tributes = await get("SELECT COUNT(*) AS n FROM tributes");
  const gifts = await get("SELECT COUNT(*) AS n FROM gifts");

  return {
    generatedAt: nowIso(),
    timeZone: "America/New_York",
    today,
    trackingStarted: TRACKING_STARTED,
    firstTrackedDay: firstRow?.d || null,
    liveNow: n(liveNow),
    summary: {
      today: todayS,
      last7Days: week,
      last30Days: month,
      allTime: { uniqueVisitors: n(allRow?.uniques), visits: n(allRow?.visits) },
    },
    barn: { horses: n(horses?.n), freeTributes: n(tributes?.n), paidGifts: n(gifts?.n) },
    daily,
    topHorses: horseRows.map((r) => ({
      name: r.name,
      barnName: r.barn || "",
      stallNumber: r.stall == null ? null : Number(r.stall),
      location: r.location,
      views: n(r.views),
      uniqueViewers: n(r.uniques),
    })),
    referrers: refRows.map((r) => ({ referrer: r.referrer, visits: n(r.visits), uniqueVisitors: n(r.uniques) })),
  };
}

// Runtime schema check for anonymous visitor stats (SQLite always; Postgres also covered by
// migrations/011_visitor_stats.sql).
export async function ensureAnalyticsSchema() {
  await exec(
    "CREATE TABLE IF NOT EXISTS site_visits (" +
      "id TEXT PRIMARY KEY," +
      "day TEXT NOT NULL," +
      "visitor_key TEXT NOT NULL," +
      "referrer TEXT NOT NULL DEFAULT 'Direct'," +
      "created_at TEXT NOT NULL" +
    ");" +
    "CREATE INDEX IF NOT EXISTS idx_site_visits_day ON site_visits(day);" +
    "CREATE INDEX IF NOT EXISTS idx_site_visits_day_visitor ON site_visits(day, visitor_key);" +
    "CREATE TABLE IF NOT EXISTS memorial_views (" +
      "id TEXT PRIMARY KEY," +
      "day TEXT NOT NULL," +
      "memorial_id TEXT NOT NULL," +
      "visitor_key TEXT NOT NULL," +
      "created_at TEXT NOT NULL" +
    ");" +
    "CREATE INDEX IF NOT EXISTS idx_memorial_views_day ON memorial_views(day);" +
    "CREATE INDEX IF NOT EXISTS idx_memorial_views_day_visitor ON memorial_views(day, visitor_key);" +
    "CREATE TABLE IF NOT EXISTS analytics_salts (day TEXT PRIMARY KEY, salt TEXT NOT NULL);"
  );
}
