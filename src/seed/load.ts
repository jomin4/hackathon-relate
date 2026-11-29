// Loads the backend curriculum into the Relate store.
//   npm run seed            create or update concepts; memory state is kept
//   npm run seed -- --demo  also write a sample learning history, so the brain is not empty
//
// The --demo state is a stand-in. It will be replaced by a replay of real tool calls.
import { rmSync } from "node:fs";
import { FUSE_THRESHOLD } from "../graph/brainState.js";
import { DEFAULT_STORE, openStore } from "../graph/db.js";
import { ensureSchema } from "../graph/schema.js";
import { CONCEPTS, REGIONS } from "./concepts.js";

const demo = process.argv.includes("--demo");
const reset = process.argv.includes("--reset") || demo;
const storePath = process.env.ENGRAM_DB ?? DEFAULT_STORE;

if (reset && storePath !== ":memory:") rmSync(storePath, { recursive: true, force: true });

const known = new Set(CONCEPTS.map((concept) => concept.id));
for (const concept of CONCEPTS) {
  for (const required of concept.requires) {
    if (!known.has(required)) throw new Error(`seed: ${concept.id} requires unknown concept ${required}`);
  }
}

const { db, conn, path } = openStore(storePath);
ensureSchema(conn);

conn.query("UNWIND $regions AS row MERGE (r:Region {name: row.name}) SET r.description = row.description", {
  regions: REGIONS,
});
conn.query(
  `UNWIND $concepts AS row
   MERGE (c:Concept {id: row.id})
   ON CREATE SET c.state = 'new', c.reps = 0, c.lapses = 0
   SET c.name = row.name, c.summary = row.summary
   WITH c, row
   MATCH (r:Region {name: row.region})
   MERGE (c)-[:IN_REGION]->(r)`,
  { concepts: CONCEPTS.map(({ requires: _requires, ...rest }) => rest) },
);
conn.query(
  `UNWIND $pairs AS pair
   MATCH (a:Concept {id: pair.from}), (b:Concept {id: pair.to})
   MERGE (a)-[q:REQUIRES]->(b)
   ON CREATE SET q.weight = 1.0`,
  { pairs: CONCEPTS.flatMap((concept) => concept.requires.map((to) => ({ from: concept.id, to }))) },
);

if (demo) writeDemoState();

db.checkpoint();
const counts = conn.query(
  `MATCH (c:Concept) WITH count(c) AS concepts
   MATCH (:Concept)-[q:REQUIRES]->(:Concept) WITH concepts, count(q) AS requires
   OPTIONAL MATCH (:Concept)-[s:ASSOCIATED]->(:Concept)
   RETURN concepts, requires, count(s) AS associated`,
).rows[0];
console.log(`seed: ${path}`);
console.log(`seed: ${counts.concepts} concepts, ${counts.requires} REQUIRES, ${counts.associated} ASSOCIATED${demo ? " (demo state)" : ""}`);

/** A fixed pseudo-random sample history: the same store on every run. */
function writeDemoState() {
  let seed = 20261129;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const now = Date.now();
  const day = 86_400_000;

  // Concepts earlier in the curriculum have been met more often.
  const depth = new Map<string, number>();
  const depthOf = (id: string): number => {
    if (depth.has(id)) return depth.get(id)!;
    const concept = CONCEPTS.find((item) => item.id === id)!;
    const value = concept.requires.length ? 1 + Math.max(...concept.requires.map(depthOf)) : 0;
    depth.set(id, value);
    return value;
  };

  const rows = [];
  for (const concept of CONCEPTS) {
    const level = depthOf(concept.id);
    const roll = random();
    if (roll < 0.12 + level * 0.07) continue; // never met: stays 'new'
    if (roll < 0.3 + level * 0.07) {
      rows.push({ id: concept.id, state: "exposed", stability: null, reps: 0, at: null });
      continue;
    }
    const reps = Math.max(1, Math.round((6 - level) * (0.5 + random())));
    const stability = Number((1.5 * Math.pow(1.9, reps) * (0.7 + random() * 0.6)).toFixed(2));
    const daysAgo = random() * Math.min(40, stability * 1.6);
    rows.push({
      id: concept.id,
      state: stability >= 21 ? "consolidated" : "learning",
      stability,
      reps,
      at: new Date(now - daysAgo * day).toISOString(),
    });
  }
  conn.query(
    `UNWIND $rows AS row
     MATCH (c:Concept {id: row.id})
     SET c.state = row.state, c.stability = row.stability, c.reps = row.reps,
         c.difficulty = 5.0,
         c.lastReviewedAt = CASE WHEN row.at IS NULL THEN null ELSE datetime(row.at) END`,
    { rows },
  );

  // Concepts recalled together: a concept and one of its prerequisites, when both are known.
  const reviewed = new Map(rows.filter((row) => row.stability !== null).map((row) => [row.id, row]));
  const pairs = [];
  for (const concept of CONCEPTS) {
    for (const required of concept.requires) {
      const a = reviewed.get(concept.id);
      const b = reviewed.get(required);
      if (!a || !b || random() < 0.1) continue;
      const together = Math.max(1, Math.min(a.reps, b.reps) - Math.floor(random() * 2));
      const strength = Number(Math.min(1, 1 - Math.pow(0.6, together) + random() * 0.06).toFixed(3));
      pairs.push({
        a: concept.id,
        b: required,
        strength,
        together,
        fusedAt: strength >= FUSE_THRESHOLD ? new Date(now - random() * 10 * day).toISOString() : null,
      });
    }
  }
  conn.query(
    `UNWIND $pairs AS pair
     MATCH (a:Concept {id: pair.a}), (b:Concept {id: pair.b})
     MERGE (a)-[s:ASSOCIATED]-(b)
     SET s.strength = pair.strength, s.coActivations = pair.together,
         s.fusedAt = CASE WHEN pair.fusedAt IS NULL THEN null ELSE datetime(pair.fusedAt) END`,
    { pairs },
  );
}
