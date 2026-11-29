import type { Connection } from "@relate/relate";

/**
 * How the brain is divided.
 *   Domain  a broad field of study (Backend, AI, Cooking). Each one owns a lobe of the brain model.
 *   Topic   a group of concepts inside a domain. It shows as a cluster inside that lobe.
 * The agent names the domain and topic; this file decides where they live.
 */

/** Lobes of web/public/brain.glb, in the order new domains take them. */
export const LOBES = ["frontal", "temporal", "parietal", "occipital", "cerebellum", "insula", "cingulate", "medial"] as const;
const PALETTE = ["#ff7a7a", "#5fd38d", "#ffd166", "#6ea8ff", "#c792ea", "#4dd0e1", "#ff9f6b", "#a3d977"];
export const MAX_DOMAINS = LOBES.length;
export const DEFAULT_TOPIC = "General";

/** Case and spacing do not make a different name. */
export const keyOf = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

function fnv(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** An id-safe form of a name. A name without Latin letters or digits (Korean, say) becomes a hash. */
export function slug(text: string) {
  const ascii = keyOf(text).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return ascii.length >= 2 ? ascii.slice(0, 48) : `x${fnv(keyOf(text))}`;
}

export type Domain = { name: string; description: string; lobe: string; color: string; order: number; topics: string[] };

export function listDomains(conn: Connection): Domain[] {
  return conn
    .query(
      `MATCH (d:Domain)
       OPTIONAL MATCH (t:Topic)-[:IN_DOMAIN]->(d)
       WITH d, t ORDER BY t.name
       RETURN d.name AS name, coalesce(d.description, '') AS description, d.lobe AS lobe, d.color AS color,
              d.slot AS slot, collect(t.name) AS topics
       ORDER BY slot`,
    )
    .rows.map((row) => ({
      name: String(row.name),
      description: String(row.description),
      lobe: String(row.lobe),
      color: String(row.color),
      order: Number(row.slot),
      topics: (row.topics as string[]).filter(Boolean),
    }));
}

/**
 * Finds the domain, or creates it and gives it the next free lobe.
 * Fails when every lobe is taken: the caller should then pick an existing domain.
 */
export function ensureDomain(conn: Connection, name: string, description = "") {
  const domains = listDomains(conn);
  const existing = domains.find((domain) => keyOf(domain.name) === keyOf(name));
  if (existing) return { ok: true as const, ...existing, created: false };

  const taken = new Set(domains.map((domain) => domain.lobe));
  const order = LOBES.findIndex((lobe) => !taken.has(lobe));
  if (order < 0) {
    return {
      ok: false as const,
      error: `The brain has room for ${MAX_DOMAINS} domains and all are taken. Put this under one of the existing domains, as a topic.`,
      domains: domains.map((domain) => domain.name),
    };
  }
  const domain = { name: name.trim(), description, lobe: LOBES[order], color: PALETTE[order], order, topics: [] as string[] };
  conn.query(
    "CREATE (:Domain {key: $key, name: $name, description: $description, lobe: $lobe, color: $color, slot: $slot})",
    { key: keyOf(name), name: domain.name, description, lobe: domain.lobe, color: domain.color, slot: order },
  );
  return { ok: true as const, ...domain, created: true };
}

/** Finds or creates a topic inside a domain that already exists. */
export function ensureTopic(conn: Connection, domainName: string, topicName: string = DEFAULT_TOPIC, description = "") {
  const name = topicName.trim() || DEFAULT_TOPIC;
  const id = `${slug(domainName)}/${slug(name)}`;
  const existing = conn.query("MATCH (t:Topic {id: $id}) RETURN t.name AS name", { id }).rows[0];
  if (existing) return { id, name: String(existing.name), created: false };
  conn.query(
    `MATCH (d:Domain {key: $domain})
     CREATE (:Topic {id: $id, name: $name, description: $description})-[:IN_DOMAIN]->(d)`,
    { domain: keyOf(domainName), id, name, description },
  );
  return { id, name, created: true };
}

/** Topics without concepts and domains without topics are removed, which frees their lobe. */
export function pruneEmptyAreas(conn: Connection) {
  conn.query("MATCH (t:Topic) WHERE NOT (t)<-[:IN_TOPIC]-(:Concept) DETACH DELETE t");
  conn.query("MATCH (d:Domain) WHERE NOT (d)<-[:IN_DOMAIN]-(:Topic) DETACH DELETE d");
}
