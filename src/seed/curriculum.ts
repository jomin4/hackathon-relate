import type { Connection } from "@relate/relate";
import { CONCEPTS, REGIONS } from "./concepts.js";

/** Creates or updates the curriculum. Memory state on existing concepts is kept. */
export function loadCurriculum(conn: Connection) {
  const known = new Set(CONCEPTS.map((concept) => concept.id));
  for (const concept of CONCEPTS) {
    for (const required of concept.requires) {
      if (!known.has(required)) throw new Error(`seed: ${concept.id} requires unknown concept ${required}`);
    }
  }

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
}

export function isEmpty(conn: Connection) {
  return Number(conn.query("MATCH (c:Concept) RETURN count(c) AS n").rows[0].n) === 0;
}
