import type { Connection } from "@relate/relate";
import { ensureDomain, ensureTopic } from "../graph/areas.js";
import { PACKS, type Pack } from "./packs.js";

/**
 * Creates or updates the concepts of a pack. Memory state on existing concepts is kept.
 * A prerequisite may point into another pack; that edge is added once both are loaded.
 */
export function loadPack(conn: Connection, pack: Pack) {
  const domain = ensureDomain(conn, pack.domain.name, pack.domain.description);
  if (!domain.ok) return domain;
  const topics = new Map(pack.topics.map((topic) => [topic.name, ensureTopic(conn, domain.name, topic.name, topic.description).id]));
  for (const concept of pack.concepts) {
    if (!topics.has(concept.topic)) throw new Error(`pack ${pack.id}: ${concept.id} is in unknown topic ${concept.topic}`);
  }

  const before = Number(conn.query("MATCH (c:Concept) RETURN count(c) AS n").rows[0].n);
  conn.query(
    `UNWIND $concepts AS row
     MERGE (c:Concept {id: row.id})
     ON CREATE SET c.state = 'new', c.reps = 0, c.lapses = 0, c.name = row.name, c.summary = row.summary
     WITH c, row
     WHERE NOT (c)-[:IN_TOPIC]->(:Topic)
     MATCH (t:Topic {id: row.topic})
     MERGE (c)-[:IN_TOPIC]->(t)`,
    { concepts: pack.concepts.map((concept) => ({ id: concept.id, name: concept.name, summary: concept.summary, topic: topics.get(concept.topic)! })) },
  );
  conn.query(
    `UNWIND $pairs AS pair
     MATCH (a:Concept {id: pair.from}), (b:Concept {id: pair.to})
     MERGE (a)-[q:REQUIRES]->(b)
     ON CREATE SET q.weight = 1.0`,
    { pairs: pack.concepts.flatMap((concept) => concept.requires.map((to) => ({ from: concept.id, to }))) },
  );
  const after = Number(conn.query("MATCH (c:Concept) RETURN count(c) AS n").rows[0].n);
  return { ok: true as const, pack: pack.id, domain: domain.name, lobe: domain.lobe, concepts: pack.concepts.length, added: after - before };
}

/** Loads a pack by id inside one transaction. */
export function addCurriculum(conn: Connection, id: string) {
  const pack = PACKS[id.trim().toLowerCase()];
  if (!pack) return { ok: false as const, error: `Unknown curriculum "${id}".`, available: Object.keys(PACKS) };
  conn.begin();
  try {
    const result = loadPack(conn, pack);
    if (!result.ok) {
      conn.rollback();
      return result;
    }
    conn.commit();
    return result;
  } catch (error) {
    conn.rollback();
    throw error;
  }
}

/** The backend pack: what tests and older scripts mean by "the curriculum". */
export function loadCurriculum(conn: Connection) {
  const result = addCurriculum(conn, "backend");
  if (!result.ok) throw new Error(result.error);
}

export function isEmpty(conn: Connection) {
  return Number(conn.query("MATCH (c:Concept) RETURN count(c) AS n").rows[0].n) === 0;
}
