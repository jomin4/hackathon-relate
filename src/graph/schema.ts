import type { Connection } from "@relate/relate";

/** Constraints and indexes. Safe to run on every start. */
export function ensureSchema(conn: Connection) {
  conn.query("CREATE CONSTRAINT concept_id IF NOT EXISTS FOR (c:Concept) REQUIRE c.id IS UNIQUE");
  conn.query("CREATE CONSTRAINT region_name IF NOT EXISTS FOR (r:Region) REQUIRE r.name IS UNIQUE");
  conn.query("CREATE FULLTEXT INDEX concept_text IF NOT EXISTS FOR (c:Concept) ON EACH [c.name, c.summary]");
}
