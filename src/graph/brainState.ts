import type { Connection } from "@relate/relate";
import { type Domain, listDomains } from "./areas.js";
import { recallExpr, recallParams } from "./recall.js";

export type BrainNode = {
  id: string;
  name: string;
  summary: string;
  /** The broad field; it owns a lobe of the brain. */
  domain: string;
  /** The cluster inside that lobe. */
  topic: string;
  state: string;
  stability: number | null;
  reps: number;
  lastReviewedAt: string | null;
  /** Probability of recall at the requested time, 0..1. */
  retrievability: number;
  /** Wrong beliefs about this concept that were not corrected yet. */
  misconceptions: number;
};

export type BrainEdge = {
  source: string;
  target: string;
  kind: "REQUIRES" | "ASSOCIATED";
  /** REQUIRES: prerequisite weight. ASSOCIATED: connection strength, 0..1. */
  strength: number;
  fused: boolean;
};

export type BrainState = { at: string; domains: Domain[]; nodes: BrainNode[]; edges: BrainEdge[] };

const num = (value: unknown) => (typeof value === "bigint" ? Number(value) : (value as number));

/**
 * Core query 5: every concept with its recall probability at `at`, plus all connections.
 * Passing a future time shows what the brain looks like without review.
 */
export function readBrainState(conn: Connection, at: Date = new Date()): BrainState {
  const nodes = conn.query(
    `MATCH (c:Concept)-[:IN_TOPIC]->(t:Topic)-[:IN_DOMAIN]->(d:Domain)
     OPTIONAL MATCH (c)-[:HAS_MISCONCEPTION]->(m:Misconception) WHERE m.resolvedAt IS NULL
     WITH c, t, d, count(m) AS misconceptions
     RETURN c.id AS id, c.name AS name, c.summary AS summary, d.name AS domain, t.name AS topic, misconceptions,
            c.state AS state, c.stability AS stability, coalesce(c.reps, 0) AS reps,
            toString(c.lastReviewedAt) AS lastReviewedAt,
            ${recallExpr("c")} AS retrievability
     ORDER BY id`,
    recallParams(at),
  ).rows.map((row) => ({ ...row, reps: num(row.reps), misconceptions: num(row.misconceptions) }) as BrainNode);

  const requires = conn.query(
    `MATCH (a:Concept)-[q:REQUIRES]->(b:Concept)
     RETURN a.id AS source, b.id AS target, coalesce(q.weight, 1.0) AS strength`,
  ).rows.map((row) => ({ ...row, kind: "REQUIRES", fused: false }) as BrainEdge);

  const associated = conn.query(
    `MATCH (a:Concept)-[s:ASSOCIATED]->(b:Concept)
     RETURN a.id AS source, b.id AS target, s.strength AS strength, s.fusedAt IS NOT NULL AS fused`,
  ).rows.map((row) => ({ ...row, kind: "ASSOCIATED" }) as BrainEdge);

  return { at: at.toISOString(), domains: listDomains(conn), nodes, edges: [...requires, ...associated] };
}
