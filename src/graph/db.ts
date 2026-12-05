import { mkdirSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import relate from "@relate/relate";

const { Database } = relate;

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** The persistent store. One file is one learner's brain. */
export const DEFAULT_STORE = resolve(repoRoot, "data", "brain.rl");

/** A relative path is resolved from the repository root, not from the current directory. */
export const resolveStore = (requested: string) =>
  requested === ":memory:" || isAbsolute(requested) ? requested : resolve(repoRoot, requested);

/**
 * Open the Relate store. Set ENGRAM_DB to use another path or ":memory:".
 * Relate allows one writable open per store, so only the server opens it.
 */
export function openStore(requested: string = process.env.ENGRAM_DB ?? DEFAULT_STORE) {
  const path = resolveStore(requested);
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = Database.open(path);
  return { db, conn: db.connect(), path };
}

/**
 * Open a store for reading only. Any number of readers may open a store, also while the
 * server holds it for writing. A reader sees the store as of the last checkpoint.
 */
export function openReadOnly(requested: string) {
  const path = resolveStore(requested);
  const db = Database.open(path, { readOnly: true });
  return { db, conn: db.connect(), path };
}
