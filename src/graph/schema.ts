import type { Connection } from "@relate/relate";
import { ensureDomain, ensureTopic } from "./areas.js";

/**
 * Version of the graph layout.
 *   1  Concept -IN_REGION-> Region (four fixed backend regions)
 *   2  Concept -IN_TOPIC-> Topic -IN_DOMAIN-> Domain, plus Note and Project
 */
export const SCHEMA_VERSION = 2;

/** The schema version a store was written with. A store without a mark and without regions is new. */
export function storedVersion(conn: Connection) {
  const meta = conn.query("MATCH (m:Meta {id: 'engram'}) RETURN m.schemaVersion AS version").rows[0];
  if (meta) return Number(meta.version);
  return Number(conn.query("MATCH (r:Region) RETURN count(r) AS n").rows[0].n) > 0 ? 1 : SCHEMA_VERSION;
}

/** Constraints, indexes and migrations. Safe to run on every start. */
export function ensureSchema(conn: Connection) {
  conn.query("CREATE CONSTRAINT concept_id IF NOT EXISTS FOR (c:Concept) REQUIRE c.id IS UNIQUE");
  conn.query("CREATE CONSTRAINT domain_key IF NOT EXISTS FOR (d:Domain) REQUIRE d.key IS UNIQUE");
  conn.query("CREATE CONSTRAINT topic_id IF NOT EXISTS FOR (t:Topic) REQUIRE t.id IS UNIQUE");
  conn.query("CREATE CONSTRAINT project_key IF NOT EXISTS FOR (p:Project) REQUIRE p.key IS UNIQUE");
  conn.query("CREATE CONSTRAINT note_id IF NOT EXISTS FOR (n:Note) REQUIRE n.id IS UNIQUE");
  conn.query("CREATE CONSTRAINT question_id IF NOT EXISTS FOR (q:Question) REQUIRE q.id IS UNIQUE");
  conn.query("CREATE CONSTRAINT misconception_id IF NOT EXISTS FOR (m:Misconception) REQUIRE m.id IS UNIQUE");
  conn.query("CREATE FULLTEXT INDEX concept_text IF NOT EXISTS FOR (c:Concept) ON EACH [c.name, c.summary]");
  conn.query("CREATE FULLTEXT INDEX note_text IF NOT EXISTS FOR (n:Note) ON EACH [n.text]");
  migrate(conn);
}

/** Brings a store written by an older version up to SCHEMA_VERSION. Returns the version it found. */
export function migrate(conn: Connection) {
  let version = storedVersion(conn);
  const found = version;

  if (version === 1) {
    // The four backend regions become topics of one domain.
    conn.begin();
    try {
      const regions = conn.query("MATCH (r:Region) RETURN r.name AS name, coalesce(r.description, '') AS description ORDER BY name").rows;
      const domain = ensureDomain(conn, "Backend", "Building and running server-side systems");
      if (!domain.ok) throw new Error(domain.error);
      for (const region of regions) {
        const topic = ensureTopic(conn, domain.name, String(region.name), String(region.description));
        conn.query(
          `MATCH (c:Concept)-[old:IN_REGION]->(:Region {name: $region}), (t:Topic {id: $topic})
           MERGE (c)-[:IN_TOPIC]->(t)
           DELETE old`,
          { region: String(region.name), topic: topic.id },
        );
      }
      conn.query("MATCH (r:Region) DETACH DELETE r");
      conn.commit();
    } catch (error) {
      conn.rollback();
      throw error;
    }
    version = 2;
  }

  conn.query("MERGE (m:Meta {id: 'engram'}) SET m.schemaVersion = $version", { version });
  return found;
}
