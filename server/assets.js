import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { get, run, usesPostgres } from "./sql.js";

function nowIso() {
  return new Date().toISOString();
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const uploadsDir = path.join(root, "uploads");

function ensureUploadsDir() {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

function safeName(name) {
  const base = path.basename(String(name || ""));
  if (!base || base !== name || base.includes("..")) return null;
  return base;
}

export async function saveAsset(filename, bytes, contentType) {
  const name = safeName(filename);
  if (!name) throw new Error("The photo could not be saved.");
  if (usesPostgres()) {
    await run(
      `INSERT INTO assets (id, content_type, bytes, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET content_type = EXCLUDED.content_type, bytes = EXCLUDED.bytes`,
      [name, contentType || "image/jpeg", bytes, nowIso()]
    );
    return name;
  }
  ensureUploadsDir();
  await fs.promises.writeFile(path.join(uploadsDir, name), bytes);
  return name;
}

export async function readAsset(filename) {
  const name = safeName(filename);
  if (!name) return null;
  if (usesPostgres()) {
    const row = await get(`SELECT content_type, bytes FROM assets WHERE id = ?`, [name]);
    if (!row) return null;
    return { contentType: row.content_type, bytes: row.bytes };
  }
  const filePath = path.join(uploadsDir, name);
  if (!fs.existsSync(filePath)) return null;
  return {
    contentType: null,
    bytes: await fs.promises.readFile(filePath),
    filePath,
  };
}

export async function deleteAsset(filename) {
  const name = safeName(filename);
  if (!name) return;
  if (usesPostgres()) {
    await run(`DELETE FROM assets WHERE id = ?`, [name]);
    return;
  }
  await fs.promises.unlink(path.join(uploadsDir, name)).catch(() => {});
}
