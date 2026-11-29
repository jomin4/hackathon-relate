import type { Connection } from "@relate/relate";

/**
 * FSRS forgetting curve: R(t) = (1 + FACTOR * t / S) ^ DECAY.
 * S (stability) is the number of days until recall probability falls to 90%.
 */
export const FSRS_FACTOR = 19 / 81;
export const FSRS_DECAY = -0.5;

/** An association at or above this strength counts as fused: long-term memory. */
export const FUSE_THRESHOLD = 0.8;

export type BrainNode = {
  id: string;
  name: string;
  summary: string;
  region: string;
  state: string;
  stability: number | null;
  reps: number;
  lastReviewedAt: string | null;
  /** Probability of recall at the requested time, 0..1. */
  retrievability: number;
};

export type BrainEdge = {
  source: string;
  target: string;
  kind: "REQUIRES" | "ASSOCIATED";
  /** REQUIRES: prerequisite weight. ASSOCIATED: connection strength, 0..1. */
  strength: number;
  fused: boolean;
};

export type BrainState = { at: string; nodes: BrainNode[]; edges: BrainEdge[] };

const num = (value: unknown) => (typeof value === "bigint" ? Number(value) : (value as number));

/**
 * Core query 5: every concept with its recall probability at `at`, plus all connections.
 * Passing a future time shows what the brain looks like without review.
 */
export function readBrainState(conn: Connection, at: Date = new Date()): BrainState {
  const atIso = at.toISOString();

  const nodes = conn.query(
    `MATCH (c:Concept)-[:IN_REGION]->(r:Region)
     WITH c, r,
          CASE WHEN c.lastReviewedAt IS NULL THEN null
               ELSE duration.inSeconds(c.lastReviewedAt, datetime($at)).seconds / 86400.0 END AS days
     RETURN c.id AS id, c.name AS name, c.summary AS summary, r.name AS region,
            c.state AS state, c.stability AS stability, coalesce(c.reps, 0) AS reps,
            toString(c.lastReviewedAt) AS lastReviewedAt,
            CASE WHEN c.stability IS NULL OR days IS NULL THEN 0.0
                 WHEN days <= 0 THEN 1.0
                 ELSE (1.0 + $factor * days / c.stability) ^ $decay END AS retrievability
     ORDER BY id`,
    { at: atIso, factor: FSRS_FACTOR, decay: FSRS_DECAY },
  ).rows.map((row) => ({ ...row, reps: num(row.reps) }) as BrainNode);

  const requires = conn.query(
    `MATCH (a:Concept)-[q:REQUIRES]->(b:Concept)
     RETURN a.id AS source, b.id AS target, coalesce(q.weight, 1.0) AS strength`,
  ).rows.map((row) => ({ ...row, kind: "REQUIRES", fused: false }) as BrainEdge);

  const associated = conn.query(
    `MATCH (a:Concept)-[s:ASSOCIATED]->(b:Concept)
     RETURN a.id AS source, b.id AS target, s.strength AS strength, s.fusedAt IS NOT NULL AS fused`,
  ).rows.map((row) => ({ ...row, kind: "ASSOCIATED" }) as BrainEdge);

  return { at: atIso, nodes, edges: [...requires, ...associated] };
}
