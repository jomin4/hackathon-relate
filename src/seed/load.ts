// Loads the backend curriculum into the Relate store.
//   npm run seed             create or update concepts; memory state is kept
//   npm run seed -- --reset  delete the store first: an empty brain
// Stop the Engram server first: the store allows one writer.
import { rmSync } from "node:fs";
import { DEFAULT_STORE, openStore } from "../graph/db.js";
import { ensureSchema } from "../graph/schema.js";
import { loadCurriculum } from "./curriculum.js";

const storePath = process.env.ENGRAM_DB ?? DEFAULT_STORE;
if (process.argv.includes("--reset") && storePath !== ":memory:") rmSync(storePath, { recursive: true, force: true });

const { db, conn, path } = openStore(storePath);
ensureSchema(conn);
loadCurriculum(conn);
db.checkpoint();

const counts = conn.query(
  `MATCH (c:Concept) WITH count(c) AS concepts
   MATCH (:Concept)-[q:REQUIRES]->(:Concept)
   RETURN concepts, count(q) AS requires`,
).rows[0];
console.log(`seed: ${path}`);
console.log(`seed: ${counts.concepts} concepts, ${counts.requires} REQUIRES`);
