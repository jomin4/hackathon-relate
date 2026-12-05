/**
 * The hub: brains that people chose to share, kept as one graph in its own Relate store.
 *
 *   (Member)-[:PUBLISHED]->(Brain)-[:KNOWS {state, recall}]->(SharedConcept)-[:REQUIRES]->(SharedConcept)
 *
 * A SharedConcept is one node per concept name across all brains, so the hub can answer questions
 * no single brain can: who knows this, what did they learn after it, what do two people share.
 * A brain's full snapshot (what the 3D view draws) is stored on its Brain node.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Connection } from "@relate/relate";
import { keyOf, slug } from "../graph/areas.js";
import type { BrainState } from "../graph/brainState.js";

export const LIMITS = { nodes: 1500, edges: 8000, name: 40, tagline: 120, text: 400, bytes: 2_000_000 };

export type HubEntry = {
  id: string;
  name: string;
  tagline: string;
  sample: boolean;
  publishedAt: string;
  concepts: number;
  learned: number;
  consolidated: number;
  recall: number;
  connections: number;
  fused: number;
  domains: { name: string; color: string; concepts: number; learned: number }[];
};

export function ensureHubSchema(conn: Connection) {
  conn.query("CREATE CONSTRAINT hub_brain_id IF NOT EXISTS FOR (b:Brain) REQUIRE b.id IS UNIQUE");
  conn.query("CREATE CONSTRAINT hub_member_handle IF NOT EXISTS FOR (m:Member) REQUIRE m.handle IS UNIQUE");
  conn.query("CREATE CONSTRAINT hub_concept_key IF NOT EXISTS FOR (c:SharedConcept) REQUIRE c.key IS UNIQUE");
  conn.query("CREATE FULLTEXT INDEX hub_concept_text IF NOT EXISTS FOR (c:SharedConcept) ON EACH [c.name]");
}

const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");
const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const clip = (value: unknown, max: number) => String(value ?? "").slice(0, max);
const unit = (value: unknown) => Math.min(1, Math.max(0, Number(value) || 0));

/**
 * Checks an uploaded snapshot and rebuilds it from the fields the hub keeps. Anything else in
 * the upload is dropped, so a snapshot can never carry notes, questions or answers.
 */
export function sanitize(input: unknown): { ok: true; state: BrainState } | { ok: false; error: string } {
  const raw = input as Partial<BrainState> | null;
  if (!raw || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges) || !Array.isArray(raw.domains)) {
    return { ok: false, error: "snapshot must have domains, nodes and edges." };
  }
  if (raw.nodes.length === 0) return { ok: false, error: "The brain is empty: there is nothing to share yet." };
  if (raw.nodes.length > LIMITS.nodes || raw.edges.length > LIMITS.edges) {
    return { ok: false, error: `snapshot too large (max ${LIMITS.nodes} concepts, ${LIMITS.edges} connections).` };
  }
  const domains = raw.domains.slice(0, 8).map((domain, index) => ({
    name: clip(domain.name, LIMITS.name),
    description: "",
    lobe: clip(domain.lobe, 20),
    color: /^#[0-9a-fA-F]{6}$/.test(String(domain.color)) ? String(domain.color) : "#7d8bb0",
    order: index,
    topics: (Array.isArray(domain.topics) ? domain.topics : []).slice(0, 40).map((topic) => clip(topic, LIMITS.name)),
  }));
  const ids = new Set<string>();
  const nodes = raw.nodes.map((node) => {
    const id = clip(node.id, 80);
    ids.add(id);
    const stability = node.stability === null || node.stability === undefined ? null : Math.max(0, Number(node.stability) || 0);
    return {
      id,
      name: clip(node.name, 80),
      summary: clip(node.summary, LIMITS.text),
      domain: clip(node.domain, LIMITS.name),
      topic: clip(node.topic, LIMITS.name),
      state: ["new", "exposed", "learning", "consolidated"].includes(String(node.state)) ? String(node.state) : "new",
      stability,
      reps: Math.max(0, Math.floor(Number(node.reps) || 0)),
      lastReviewedAt: node.lastReviewedAt ? clip(node.lastReviewedAt, 40) : null,
      retrievability: stability === null ? 0 : unit(node.retrievability),
      // Wrong beliefs are private: a shared brain never says how many its owner has.
      misconceptions: 0,
    };
  });
  if (ids.size !== nodes.length) return { ok: false, error: "snapshot has duplicate concept ids." };
  const edges = raw.edges
    .filter((edge) => ids.has(String(edge.source)) && ids.has(String(edge.target)) && (edge.kind === "REQUIRES" || edge.kind === "ASSOCIATED"))
    .map((edge) => ({ source: String(edge.source), target: String(edge.target), kind: edge.kind, strength: unit(edge.strength), fused: edge.kind === "ASSOCIATED" && !!edge.fused }));
  const at = Number.isNaN(Date.parse(String(raw.at))) ? new Date().toISOString() : new Date(String(raw.at)).toISOString();
  return { ok: true, state: { at, domains, nodes, edges } };
}

function describe(id: string, name: string, tagline: string, sample: boolean, state: BrainState, publishedAt: string): HubEntry {
  const learned = state.nodes.filter((node) => node.stability !== null);
  const connections = state.edges.filter((edge) => edge.kind === "ASSOCIATED");
  return {
    id,
    name,
    tagline,
    sample,
    publishedAt,
    concepts: state.nodes.length,
    learned: learned.length,
    consolidated: state.nodes.filter((node) => node.state === "consolidated").length,
    recall: learned.length ? Number((learned.reduce((sum, node) => sum + node.retrievability, 0) / learned.length).toFixed(2)) : 0,
    connections: connections.length,
    fused: connections.filter((edge) => edge.fused).length,
    domains: state.domains.map((domain) => ({
      name: domain.name,
      color: domain.color,
      concepts: state.nodes.filter((node) => node.domain === domain.name).length,
      learned: learned.filter((node) => node.domain === domain.name).length,
    })),
  };
}

export type PublishInput = { name: string; tagline?: string; snapshot: unknown; key?: string; sample?: boolean };

/**
 * Publishes a brain, or replaces the one already published under that name.
 * The first publish returns a secret key; replacing or removing the brain needs it.
 */
export function publish(conn: Connection, input: PublishInput, now = new Date()) {
  const name = clip(input.name, LIMITS.name).trim();
  if (name.length < 2) return { ok: false as const, status: 400, error: "name must be at least 2 characters." };
  const checked = sanitize(input.snapshot);
  if (!checked.ok) return { ok: false as const, status: 400, error: checked.error };
  const id = slug(name);
  const state = checked.state;

  const existing = conn.query("MATCH (m:Member)-[:PUBLISHED]->(b:Brain {id: $id}) RETURN m.keyHash AS keyHash", { id }).rows[0];
  let key = input.key;
  if (existing) {
    if (!key || !sameHash(String(existing.keyHash), hashKey(key))) {
      return { ok: false as const, status: 403, error: `The name "${name}" is taken by another brain. Choose another name.` };
    }
  } else {
    key = randomBytes(24).toString("base64url");
  }

  const entry = describe(id, name, clip(input.tagline, LIMITS.tagline).trim(), !!input.sample, state, now.toISOString());
  // What this person knows, as rows for the shared graph. Concepts they never met are not "known".
  const known = state.nodes
    .filter((node) => node.state !== "new")
    .map((node) => ({ key: keyOf(node.name), name: node.name, field: node.domain, state: node.state, recall: Number(node.retrievability.toFixed(3)) }));
  const byId = new Map(state.nodes.map((node) => [node.id, node]));
  const knownKeys = new Set(known.map((row) => row.key));
  const requires = state.edges
    .filter((edge) => edge.kind === "REQUIRES")
    .map((edge) => ({ from: keyOf(byId.get(edge.source)!.name), to: keyOf(byId.get(edge.target)!.name) }))
    .filter((pair) => knownKeys.has(pair.from) && knownKeys.has(pair.to) && pair.from !== pair.to);

  conn.begin();
  try {
    conn.query(
      `MERGE (m:Member {handle: $id}) ON CREATE SET m.keyHash = $keyHash, m.joinedAt = datetime($at)
       MERGE (m)-[:PUBLISHED]->(b:Brain {id: $id})
       SET b.name = $name, b.publishedAt = datetime($at), b.sample = $sample, b.entry = $entry, b.snapshot = $snapshot`,
      { id, keyHash: hashKey(key!), at: entry.publishedAt, name, sample: entry.sample, entry: JSON.stringify(entry), snapshot: JSON.stringify(state) },
    );
    conn.query("MATCH (:Brain {id: $id})-[k:KNOWS]->(:SharedConcept) DELETE k", { id });
    conn.query(
      `UNWIND $known AS row
       MERGE (c:SharedConcept {key: row.key}) ON CREATE SET c.name = row.name, c.field = row.field
       WITH c, row
       MATCH (b:Brain {id: $id})
       CREATE (b)-[:KNOWS {state: row.state, recall: row.recall}]->(c)`,
      { id, known },
    );
    conn.query(
      `UNWIND $requires AS pair
       MATCH (a:SharedConcept {key: pair.from}), (b:SharedConcept {key: pair.to})
       MERGE (a)-[:REQUIRES]->(b)`,
      { requires },
    );
    conn.query("MATCH (c:SharedConcept) WHERE NOT (c)<-[:KNOWS]-(:Brain) DETACH DELETE c");
    conn.commit();
  } catch (error) {
    conn.rollback();
    throw error;
  }
  return { ok: true as const, id, key: key!, created: !existing, entry };
}

export function unpublish(conn: Connection, id: string, key: string) {
  const existing = conn.query("MATCH (m:Member)-[:PUBLISHED]->(b:Brain {id: $id}) RETURN m.keyHash AS keyHash", { id }).rows[0];
  if (!existing) return { ok: false as const, status: 404, error: "No such shared brain." };
  if (!key || !sameHash(String(existing.keyHash), hashKey(key))) return { ok: false as const, status: 403, error: "That key does not own this brain." };
  conn.begin();
  try {
    conn.query("MATCH (m:Member {handle: $id}) OPTIONAL MATCH (m)-[:PUBLISHED]->(b:Brain) DETACH DELETE b, m", { id });
    conn.query("MATCH (c:SharedConcept) WHERE NOT (c)<-[:KNOWS]-(:Brain) DETACH DELETE c");
    conn.commit();
  } catch (error) {
    conn.rollback();
    throw error;
  }
  return { ok: true as const, id };
}

/** Removes a brain without its owner's key. For the hub operator only: the server checks the admin key. */
export function removeBrain(conn: Connection, id: string) {
  const existing = conn.query("MATCH (b:Brain {id: $id}) RETURN b.id AS id", { id }).rows[0];
  if (!existing) return { ok: false as const, status: 404, error: "No such shared brain." };
  conn.begin();
  try {
    conn.query("MATCH (m:Member {handle: $id}) OPTIONAL MATCH (m)-[:PUBLISHED]->(b:Brain) DETACH DELETE b, m", { id });
    conn.query("MATCH (c:SharedConcept) WHERE NOT (c)<-[:KNOWS]-(:Brain) DETACH DELETE c");
    conn.commit();
  } catch (error) {
    conn.rollback();
    throw error;
  }
  return { ok: true as const, id };
}

export function listBrains(conn: Connection): HubEntry[] {
  return conn
    .query("MATCH (b:Brain) RETURN b.entry AS entry ORDER BY b.sample ASC, b.publishedAt DESC")
    .rows.map((row) => JSON.parse(String(row.entry)) as HubEntry);
}

export function readBrain(conn: Connection, id: string): { entry: HubEntry; state: BrainState } | null {
  const row = conn.query("MATCH (b:Brain {id: $id}) RETURN b.entry AS entry, b.snapshot AS snapshot", { id }).rows[0];
  return row ? { entry: JSON.parse(String(row.entry)), state: JSON.parse(String(row.snapshot)) } : null;
}

/**
 * Who knows this? Finds shared concepts by name, then for each one the brains that hold it and
 * how well, and what people who know it went on to learn (the concepts that require it).
 */
export function whoKnows(conn: Connection, text: string) {
  const words = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 2).slice(0, 8);
  if (words.length === 0) return { query: text, concepts: [] };
  let keys: string[] = [];
  try {
    keys = conn
      .query(
        `CALL db.index.fulltext.queryNodes('hub_concept_text', $query) YIELD node, score
         RETURN node.key AS key ORDER BY score DESC LIMIT 6`,
        { query: words.join(" ") },
      )
      .rows.map((row) => String(row.key));
  } catch {
    keys = [];
  }
  if (keys.length === 0) {
    keys = conn
      .query("MATCH (c:SharedConcept) WHERE any(word IN $words WHERE c.key CONTAINS word) RETURN c.key AS key LIMIT 6", { words })
      .rows.map((row) => String(row.key));
  }
  const concepts = keys.map((key) => {
    const brains = conn.query(
      `MATCH (b:Brain)-[k:KNOWS]->(c:SharedConcept {key: $key})
       RETURN c.name AS concept, b.id AS id, b.name AS name, k.state AS state, k.recall AS recall
       ORDER BY recall DESC, name`,
      { key },
    ).rows;
    const leadsTo = conn.query(
      `MATCH (:SharedConcept {key: $key})<-[:REQUIRES]-(next:SharedConcept)<-[:KNOWS]-(b:Brain)
       RETURN next.name AS name, count(DISTINCT b) AS brains ORDER BY brains DESC, name LIMIT 5`,
      { key },
    ).rows;
    return {
      name: String(brains[0]?.concept ?? key),
      brains: brains.map((row) => ({ id: String(row.id), name: String(row.name), state: String(row.state), recall: Number(row.recall) })),
      leadsTo: leadsTo.map((row) => ({ name: String(row.name), brains: Number(row.brains) })),
    };
  });
  return { query: text, concepts: concepts.filter((concept) => concept.brains.length > 0) };
}

/** What two people share, and what each knows that the other does not. */
export function compare(conn: Connection, a: string, b: string) {
  const names = (cypher: string) => conn.query(cypher, { a, b }).rows.map((row) => String(row.name));
  const exists = conn.query("MATCH (x:Brain) WHERE x.id IN [$a, $b] RETURN count(x) AS n", { a, b }).rows[0];
  if (Number(exists.n) !== 2) return null;
  return {
    a,
    b,
    shared: names("MATCH (:Brain {id: $a})-[:KNOWS]->(c:SharedConcept)<-[:KNOWS]-(:Brain {id: $b}) RETURN c.name AS name ORDER BY name"),
    onlyA: names("MATCH (:Brain {id: $a})-[:KNOWS]->(c:SharedConcept) WHERE NOT (c)<-[:KNOWS]-(:Brain {id: $b}) RETURN c.name AS name ORDER BY name"),
    onlyB: names("MATCH (:Brain {id: $b})-[:KNOWS]->(c:SharedConcept) WHERE NOT (c)<-[:KNOWS]-(:Brain {id: $a}) RETURN c.name AS name ORDER BY name"),
  };
}

export function hubStats(conn: Connection) {
  const row = conn.query(
    "MATCH (b:Brain) WITH count(b) AS brains MATCH (c:SharedConcept) RETURN brains, count(c) AS concepts",
  ).rows[0];
  return { brains: Number(row?.brains ?? 0), sharedConcepts: Number(row?.concepts ?? 0) };
}
