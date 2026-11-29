// Loads curriculum packs into the Relate store.
//   npm run seed                      load the backend pack; memory state is kept
//   npm run seed -- backend ai        load the named packs
//   npm run seed -- --reset           delete the store first: an empty brain, no pack
//   npm run seed -- --reset backend   delete the store, then load the backend pack
// Stop the Engram server first: the store allows one writer.
import { rmSync } from "node:fs";
import { DEFAULT_STORE, openStore } from "../graph/db.js";
import { ensureSchema } from "../graph/schema.js";
import { addCurriculum } from "./curriculum.js";
import { PACKS } from "./packs.js";

const reset = process.argv.includes("--reset");
const named = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const packs = named.length ? named : reset ? [] : ["backend"];

const storePath = process.env.ENGRAM_DB ?? DEFAULT_STORE;
if (reset && storePath !== ":memory:") rmSync(storePath, { recursive: true, force: true });

const { db, conn, path } = openStore(storePath);
ensureSchema(conn);
for (const id of packs) {
  const result = addCurriculum(conn, id);
  if (!result.ok) {
    console.error(`seed: ${result.error} Available: ${Object.keys(PACKS).join(", ")}`);
    process.exit(1);
  }
  console.log(`seed: ${result.pack} -> domain ${result.domain} (${result.lobe} lobe), ${result.added} of ${result.concepts} concepts added`);
}
db.checkpoint();

const concepts = conn.query("MATCH (c:Concept) RETURN count(c) AS n").rows[0].n;
const requires = conn.query("MATCH (:Concept)-[q:REQUIRES]->(:Concept) RETURN count(q) AS n").rows[0].n;
console.log(`seed: ${path}`);
console.log(`seed: ${concepts} concepts, ${requires} REQUIRES`);
