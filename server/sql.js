import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "data");

let sqlite = null;
let pool = null;

export function storageMode() {
  return pool ? "postgres" : "sqlite";
}

export function usesPostgres() {
  return Boolean(pool);
}

function publishedRuntime() {
  return Boolean(process.env.CURSOR_APP_ID || process.env.CURSOR_APP_DB_INSTALLATION_ID);
}

function toPostgres(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => {
    index += 1;
    return `$${index}`;
  });
}

export async function initStore() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    if (publishedRuntime()) {
      throw new Error("DATABASE_URL is required for the published memorial database.");
    }
    fs.mkdirSync(dataDir, { recursive: true });
    sqlite = new DatabaseSync(path.join(dataDir, "greenpastures.db"));
    sqlite.exec("PRAGMA journal_mode = WAL;");
    sqlite.exec("PRAGMA foreign_keys = ON;");
    return;
  }

  pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: /sslmode=require|neon\.tech|amazonaws\.com/.test(databaseUrl)
      ? { rejectUnauthorized: false }
      : undefined,
  });
  const migrationDir = path.join(root, "migrations");
  const files = fs
    .readdirSync(migrationDir)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await pool.query(fs.readFileSync(path.join(migrationDir, file), "utf8"));
  }
}

export async function all(sql, params = []) {
  if (pool) {
    const result = await pool.query(toPostgres(sql), params);
    return result.rows;
  }
  return sqlite.prepare(sql).all(...params);
}

export async function get(sql, params = []) {
  if (pool) {
    const result = await pool.query(toPostgres(sql), params);
    return result.rows[0] || null;
  }
  return sqlite.prepare(sql).get(...params) || null;
}

export async function run(sql, params = []) {
  if (pool) {
    const result = await pool.query(toPostgres(sql), params);
    return { changes: result.rowCount || 0 };
  }
  const result = sqlite.prepare(sql).run(...params);
  return { changes: result.changes || 0 };
}

export async function exec(sql) {
  if (pool) {
    await pool.query(sql);
    return;
  }
  sqlite.exec(sql);
}

export async function closeStore() {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (sqlite) {
    sqlite.close();
    sqlite = null;
  }
}
