import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import relate from "@relate/relate";

const { Database } = relate;

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** The persistent store. One file is one learner's brain. */
export const DEFAULT_STORE = resolve(repoRoot, "data", "brain.rl");

/**
 * Open the Relate store. Set ENGRAM_DB to use another path or ":memory:".
 * Relate allows one writable open per store, so only the server opens it.
 */
export function openStore(path: string = process.env.ENGRAM_DB ?? DEFAULT_STORE) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = Database.open(path);
  return { db, conn: db.connect(), path };
}
