import "server-only";
import fs from "fs";
import path from "path";
import type { DB } from "../types";
import { seed } from "./seed";

/**
 * Zero-config persistence: a single JSON file (default ./data/db.json),
 * auto-seeded on first access. All reads/writes are synchronous so a mutation
 * (load → change → save) is atomic within the Node process. Writes go to a temp
 * file then rename, so a crash never leaves a half-written database.
 *
 * For multi-instance / serverless production, swap these two functions for the
 * Supabase implementation described in supabase/migrations.
 */
const DB_PATH = process.env.DATA_FILE || path.join(process.cwd(), "data", "db.json");

function save(db: DB) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const tmp = `${DB_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH);
}

export function readDb(): DB {
  if (!fs.existsSync(DB_PATH)) {
    const db = seed();
    save(db);
    return db;
  }
  return JSON.parse(fs.readFileSync(DB_PATH, "utf8")) as DB;
}

/** Run `fn` against the DB and persist only if it doesn't throw. */
export function mutate<T>(fn: (db: DB) => T): T {
  const db = readDb();
  const result = fn(db);
  save(db);
  return result;
}
