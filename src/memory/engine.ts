/**
 * The four operations that change or question the brain. The MCP tools and the replay
 * script both call these. Memory values are computed here, never by the agent.
 */
import { randomUUID } from "node:crypto";
import type { Connection } from "@relate/relate";
import { CONSOLIDATED_DAYS, DUE_BELOW, FUSE_THRESHOLD, SOLID_DAYS, recallExpr, recallParams } from "../graph/recall.js";
import { type Grade, type Memory, recallStability, retrievability, review } from "./fsrs.js";

export type Context = { conn: Connection; sessionId: string; agent: string };

export function newContext(conn: Connection, agent = "unknown"): Context {
  return { conn, sessionId: randomUUID(), agent };
}

/** A prerequisite one hop away gets half the credit of a direct recall, two hops a quarter. */
const CREDIT_PER_HOP = 0.5;
const CREDIT_MAX_HOPS = 2;
/** How far one joint recall moves a connection towards full strength. */
const ASSOCIATE_RATE = 0.45;
const ASSOCIATE_RATE_IMPLIED = 0.25;

const DAY_MS = 86_400_000;
const round = (value: number, digits = 2) => Number(value.toFixed(digits));
const daysBetween = (from: string | null, to: Date) => (from ? Math.max(0, (to.getTime() - Date.parse(from)) / DAY_MS) : 0);
const stateFor = (stability: number) => (stability >= CONSOLIDATED_DAYS ? "consolidated" : "learning");

function ensureSession(ctx: Context, now: Date) {
  ctx.conn.query(
    "MERGE (s:Session {id: $id}) ON CREATE SET s.startedAt = datetime($at), s.agent = $agent",
    { id: ctx.sessionId, at: now.toISOString(), agent: ctx.agent },
  );
}

function transaction<T>(conn: Connection, work: () => T): T {
  conn.begin();
  try {
    const result = work();
    conn.commit();
    return result;
  } catch (error) {
    conn.rollback();
    throw error;
  }
}

type ConceptRow = {
  id: string;
  name: string;
  summary: string;
  region: string;
  state: string;
  stability: number | null;
  difficulty: number | null;
  lastReviewedAt: string | null;
};

function findConcept(conn: Connection, idOrName: string): ConceptRow | null {
  const rows = conn.query(
    `MATCH (c:Concept)-[:IN_REGION]->(r:Region)
     WHERE c.id = $key OR toLower(c.name) = toLower($key)
     RETURN c.id AS id, c.name AS name, c.summary AS summary, r.name AS region, c.state AS state,
            c.stability AS stability, c.difficulty AS difficulty, toString(c.lastReviewedAt) AS lastReviewedAt
     LIMIT 1`,
    { key: idOrName.trim() },
  ).rows;
  return (rows[0] as ConceptRow | undefined) ?? null;
}

function suggest(conn: Connection, text: string) {
  try {
    const query = text.replace(/[^\p{L}\p{N} ]+/gu, " ").trim();
    if (!query) return [];
    return conn.query(
      `CALL db.index.fulltext.queryNodes('concept_text', $query) YIELD node, score
       RETURN node.id AS id, node.name AS name ORDER BY score DESC LIMIT 5`,
      { query },
    ).rows;
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------------------
// log_exposure
// ---------------------------------------------------------------------------------------

export type ExposureInput = {
  concept: string;
  context?: string;
  /** Only for a concept the brain does not have yet. */
  region?: string;
  summary?: string;
  requires?: string[];
};

/**
 * The developer read or heard an explanation. The concept appears in the brain as a faint
 * node. Exposure does not strengthen memory; only recall does.
 */
export function logExposure(ctx: Context, input: ExposureInput, now = new Date()) {
  const { conn } = ctx;
  let concept = findConcept(conn, input.concept);
  let created = false;

  if (!concept) {
    if (!input.region || !input.summary) {
      return {
        ok: false as const,
        error: `Unknown concept "${input.concept}". Pass an existing id, or add region and summary to create it.`,
        suggestions: suggest(conn, input.concept),
        regions: conn.query("MATCH (r:Region) RETURN r.name AS name ORDER BY name").rows.map((row) => row.name),
      };
    }
    const region = conn.query("MATCH (r:Region {name: $name}) RETURN r.name AS name", { name: input.region }).rows[0];
    if (!region) {
      return {
        ok: false as const,
        error: `Unknown region "${input.region}".`,
        suggestions: [],
        regions: conn.query("MATCH (r:Region) RETURN r.name AS name ORDER BY name").rows.map((row) => row.name),
      };
    }
    const requires = (input.requires ?? []).map((key) => findConcept(conn, key)?.id).filter((id): id is string => !!id);
    const id = `${input.region.slice(0, 4).toLowerCase()}-${input.concept.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
    transaction(conn, () => {
      conn.query(
        `MATCH (r:Region {name: $region})
         MERGE (c:Concept {id: $id})
         ON CREATE SET c.name = $name, c.summary = $summary, c.state = 'new', c.reps = 0, c.lapses = 0, c.addedBy = $agent
         MERGE (c)-[:IN_REGION]->(r)`,
        { id, name: input.concept.trim(), summary: input.summary!, region: input.region!, agent: ctx.agent },
      );
      conn.query(
        `UNWIND $requires AS required
         MATCH (c:Concept {id: $id}), (p:Concept {id: required})
         MERGE (c)-[q:REQUIRES]->(p) ON CREATE SET q.weight = 1.0`,
        { id, requires },
      );
    });
    concept = findConcept(conn, id)!;
    created = true;
  }

  transaction(conn, () => {
    ensureSession(ctx, now);
    conn.query(
      `MATCH (s:Session {id: $session}), (c:Concept {id: $id})
       CREATE (s)-[:HAS]->(e:Exposure {id: $exposure, at: datetime($at), context: $context})-[:OF]->(c)
       SET c.state = CASE WHEN c.state = 'new' THEN 'exposed' ELSE c.state END`,
      { session: ctx.sessionId, id: concept!.id, exposure: randomUUID(), at: now.toISOString(), context: input.context ?? "" },
    );
  });

  const state = concept.state === "new" ? "exposed" : concept.state;
  return {
    ok: true as const,
    concept: { id: concept.id, name: concept.name, region: concept.region, state },
    created,
    note:
      state === "exposed"
        ? "Shown as a faint node. It only gets stronger when the developer recalls it: ask a question, then call record_answer."
        : "Already being learned. Exposure logged; memory strength is unchanged.",
  };
}

// ---------------------------------------------------------------------------------------
// record_answer
// ---------------------------------------------------------------------------------------

export type AnswerInput = {
  concept: string;
  /** 1 forgot, 2 recalled with difficulty, 3 recalled, 4 recalled easily. */
  rating: Grade;
  question?: string;
  answer?: string;
  /** Other concepts the developer brought up correctly in the same answer. */
  alsoRecalled?: string[];
};

/**
 * The developer answered a question about a concept.
 * 1. Updates the concept's memory (FSRS).
 * 2. On success, passes partial credit down REQUIRES edges to prerequisites that were already learned.
 * 3. Strengthens the connection between concepts recalled together, and fuses it past the threshold.
 */
export function recordAnswer(ctx: Context, input: AnswerInput, now = new Date()) {
  const { conn } = ctx;
  const concept = findConcept(conn, input.concept);
  if (!concept) {
    return { ok: false as const, error: `Unknown concept "${input.concept}".`, suggestions: suggest(conn, input.concept) };
  }
  if (![1, 2, 3, 4].includes(input.rating)) {
    return { ok: false as const, error: "rating must be 1, 2, 3 or 4.", suggestions: [] };
  }

  const before: Memory | null =
    concept.stability !== null ? { stability: concept.stability, difficulty: concept.difficulty ?? 5 } : null;
  const elapsed = daysBetween(concept.lastReviewedAt, now);
  const recallBefore = before ? retrievability(elapsed, before.stability) : 0;
  const after = review(before, input.rating, elapsed);
  const at = now.toISOString();
  const reviewId = randomUUID();
  const success = input.rating >= 3;

  return transaction(conn, () => {
    ensureSession(ctx, now);
    conn.query(
      `MATCH (s:Session {id: $session}), (c:Concept {id: $id})
       SET c.stability = $stability, c.difficulty = $difficulty, c.lastReviewedAt = datetime($at),
           c.reps = coalesce(c.reps, 0) + 1,
           c.lapses = coalesce(c.lapses, 0) + $lapse,
           c.state = $state
       CREATE (s)-[:HAS]->(r:Review {
         id: $review, at: datetime($at), rating: $rating, question: $question, answer: $answer,
         recallBefore: $recallBefore, stabilityBefore: $stabilityBefore, stabilityAfter: $stability
       })-[:OF]->(c)`,
      {
        session: ctx.sessionId,
        id: concept.id,
        review: reviewId,
        at,
        rating: input.rating,
        question: input.question ?? "",
        answer: input.answer ?? "",
        stability: after.stability,
        difficulty: after.difficulty,
        lapse: input.rating === 1 ? 1 : 0,
        state: stateFor(after.stability),
        recallBefore,
        stabilityBefore: before?.stability ?? 0,
      },
    );

    // 2. Credit flows to prerequisites: recalling a concept exercises what it is built on.
    const credited: { id: string; name: string; hops: number; fraction: number; stabilityBefore: number; stabilityAfter: number }[] = [];
    if (success) {
      const prerequisites = conn.query(
        `MATCH path = (c:Concept {id: $id})-[:REQUIRES*1..${CREDIT_MAX_HOPS}]->(p:Concept)
         WHERE p.stability IS NOT NULL AND p.id <> $id
         RETURN p.id AS id, p.name AS name, min(length(path)) AS hops, p.stability AS stability,
                p.difficulty AS difficulty, toString(p.lastReviewedAt) AS lastReviewedAt`,
        { id: concept.id },
      ).rows as unknown as (ConceptRow & { hops: number | bigint; stability: number })[];

      for (const p of prerequisites) {
        const hops = Number(p.hops);
        const fraction = Math.pow(CREDIT_PER_HOP, hops);
        const memory = { stability: p.stability, difficulty: p.difficulty ?? 5 };
        const pElapsed = daysBetween(p.lastReviewedAt, now);
        const full = recallStability(memory, retrievability(pElapsed, memory.stability), 3);
        const stabilityAfter = memory.stability + fraction * (full - memory.stability);
        // A fraction of a review also moves the last-review time forward by that fraction.
        const last = p.lastReviewedAt ? Date.parse(p.lastReviewedAt) : now.getTime();
        const lastAfter = new Date(last + fraction * (now.getTime() - last)).toISOString();
        credited.push({ id: p.id, name: p.name, hops, fraction, stabilityBefore: memory.stability, stabilityAfter });
        conn.query(
          `MATCH (r:Review {id: $review}), (p:Concept {id: $id})
           SET p.stability = $stabilityAfter, p.lastReviewedAt = datetime($lastAfter), p.state = $state,
               p.implicitReps = coalesce(p.implicitReps, 0.0) + $fraction
           CREATE (r)-[:CREDITED {fraction: $fraction, hops: $hops, stabilityBefore: $stabilityBefore, stabilityAfter: $stabilityAfter}]->(p)`,
          {
            review: reviewId,
            id: p.id,
            stabilityAfter,
            lastAfter,
            state: stateFor(stabilityAfter),
            fraction,
            hops,
            stabilityBefore: memory.stability,
          },
        );
      }
    }

    // 3. Concepts recalled together grow a connection.
    const partners = new Map<string, number>();
    if (input.rating >= 2) {
      const rate = input.rating === 2 ? ASSOCIATE_RATE / 2 : ASSOCIATE_RATE;
      for (const key of input.alsoRecalled ?? []) {
        const other = findConcept(conn, key);
        if (other && other.id !== concept.id) partners.set(other.id, rate);
      }
    }
    for (const p of credited) {
      if (p.hops === 1 && !partners.has(p.id)) partners.set(p.id, ASSOCIATE_RATE_IMPLIED);
    }
    const strengthened = [...partners].map(([other, rate]) => {
      const row = conn.query(
        `MATCH (a:Concept {id: $a}), (b:Concept {id: $b})
         MERGE (a)-[s:ASSOCIATED]-(b)
         ON CREATE SET s.strength = 0.0, s.coActivations = 0
         SET s.strength = s.strength + $rate * (1.0 - s.strength),
             s.coActivations = s.coActivations + 1,
             s.lastAt = datetime($at)
         WITH s, b, s.fusedAt IS NULL AND s.strength >= $threshold AS fusing
         SET s.fusedAt = CASE WHEN fusing THEN datetime($at) ELSE s.fusedAt END
         RETURN b.id AS id, b.name AS name, s.strength AS strength, fusing AS fusedNow, s.fusedAt IS NOT NULL AS fused`,
        { a: concept.id, b: other, rate, at, threshold: FUSE_THRESHOLD },
      ).rows[0];
      return { id: String(row.id), name: String(row.name), strength: round(Number(row.strength)), fusedNow: !!row.fusedNow, fused: !!row.fused };
    });

    return {
      ok: true as const,
      concept: { id: concept.id, name: concept.name, state: stateFor(after.stability) },
      rating: input.rating,
      recallBefore: round(recallBefore),
      stabilityDays: { before: before ? round(before.stability) : null, after: round(after.stability) },
      nextReviewInDays: round(after.stability, 1),
      credited: credited.map((p) => ({
        id: p.id,
        name: p.name,
        hops: p.hops,
        fraction: p.fraction,
        stabilityDays: { before: round(p.stabilityBefore), after: round(p.stabilityAfter) },
      })),
      connections: strengthened,
      fusedNow: strengthened.filter((s) => s.fusedNow).map((s) => `${concept.name} + ${s.name}`),
      next: input.rating === 1 ? "The developer forgot this. Call find_gap to see which prerequisite is weakest." : "Call next_question for the next thing to ask.",
    };
  });
}

// ---------------------------------------------------------------------------------------
// next_question
// ---------------------------------------------------------------------------------------

const RUBRIC =
  "Ask one question that makes the developer recall the concept from memory. Do not reveal the answer first. " +
  "Then grade: 1 = could not recall, 2 = recalled with real difficulty or gaps, 3 = recalled correctly, 4 = recalled instantly and fully. " +
  "Call record_answer with the grade, and list in also_recalled any other concepts the answer correctly used.";

/**
 * Core query 1. Picks what to ask now:
 * a learned concept that is fading, preferring the one whose recall also refreshes the most fading prerequisites;
 * then a concept that was explained but never tested; then a new concept whose prerequisites are all solid
 * (learned, and stable for at least SOLID_DAYS: a prerequisite recalled only with difficulty does not open the next concept).
 */
export function nextQuestion(ctx: Context, input: { region?: string } = {}, now = new Date()) {
  const rows = ctx.conn.query(
    `MATCH (c:Concept)-[:IN_REGION]->(reg:Region)
     WHERE $region IS NULL OR reg.name = $region
     WITH c, reg, ${recallExpr("c")} AS recall
     OPTIONAL MATCH (c)-[:REQUIRES]->(d:Concept)
     WITH c, reg, recall, collect(d) AS direct
     WITH c, reg, recall,
          [x IN direct | x.name] AS prerequisites,
          [x IN direct WHERE x.stability IS NULL OR x.stability < $solid | x.name] AS missing
     WITH c, reg, recall, prerequisites,
          CASE WHEN c.stability IS NOT NULL AND recall < $due THEN 'review'
               WHEN c.stability IS NULL AND c.state = 'exposed' AND size(missing) = 0 THEN 'first_test'
               WHEN c.stability IS NULL AND c.state = 'new' AND size(missing) = 0 THEN 'introduce'
               ELSE null END AS mode
     WHERE mode IS NOT NULL
     OPTIONAL MATCH (c)-[:REQUIRES*1..${CREDIT_MAX_HOPS}]->(p:Concept)
     WHERE p.stability IS NOT NULL AND ${recallExpr("p")} < $due
     WITH c, reg, recall, prerequisites, mode, collect(DISTINCT p.name) AS covers
     RETURN c.id AS id, c.name AS name, c.summary AS summary, reg.name AS region, c.state AS state,
            recall, mode, prerequisites, covers
     ORDER BY CASE mode WHEN 'review' THEN 0 WHEN 'first_test' THEN 1 ELSE 2 END,
              size(covers) DESC, recall ASC, size(prerequisites) ASC, id ASC
     LIMIT 3`,
    { ...recallParams(now), due: DUE_BELOW, solid: SOLID_DAYS, region: input.region ?? null },
  ).rows;

  if (rows.length === 0) {
    return { ok: true as const, mode: "none" as const, message: "Nothing is due and nothing new is ready. The brain is up to date." };
  }

  const describe = (row: (typeof rows)[number]) => {
    const covers = row.covers as string[];
    const recall = round(Number(row.recall));
    const reason =
      row.mode === "review"
        ? `Recall has fallen to ${Math.round(recall * 100)}%.` +
          (covers.length ? ` Answering it also refreshes ${covers.length} fading prerequisite(s): ${covers.join(", ")}.` : "")
        : row.mode === "first_test"
          ? "It was explained but never recalled. Its prerequisites are solid."
          : "New, and every prerequisite is solidly learned.";
    return {
      mode: row.mode as "review" | "first_test" | "introduce",
      concept: { id: String(row.id), name: String(row.name), summary: String(row.summary), region: String(row.region) },
      recall,
      prerequisites: row.prerequisites as string[],
      alsoRefreshes: covers,
      reason,
    };
  };

  const [first, ...rest] = rows.map(describe);
  return {
    ok: true as const,
    ...first,
    instructions:
      first.mode === "introduce"
        ? "Explain this concept briefly, building on the prerequisites. Call log_exposure, then ask a question about it. " + RUBRIC
        : RUBRIC,
    alternatives: rest.map((item) => ({ mode: item.mode, id: item.concept.id, name: item.concept.name, reason: item.reason })),
  };
}

// ---------------------------------------------------------------------------------------
// find_gap
// ---------------------------------------------------------------------------------------

/**
 * Core query 3. After a wrong answer: walks REQUIRES edges down from the concept and
 * returns the weak prerequisites (never learned, fading, or fragile), weakest first, each with the path that leads to it.
 */
export function findGap(ctx: Context, input: { concept: string }, now = new Date()) {
  const concept = findConcept(ctx.conn, input.concept);
  if (!concept) {
    return { ok: false as const, error: `Unknown concept "${input.concept}".`, suggestions: suggest(ctx.conn, input.concept) };
  }
  const rows = ctx.conn.query(
    `MATCH path = (c:Concept {id: $id})-[:REQUIRES*1..4]->(p:Concept)
     WITH p, path ORDER BY length(path) ASC
     WITH p, head(collect(path)) AS path
     WITH p, path, ${recallExpr("p")} AS recall
     WHERE recall < $due OR p.stability < $solid
     RETURN p.id AS id, p.name AS name, p.state AS state, recall, p.stability AS stability,
            length(path) AS hops, [n IN nodes(path) | n.name] AS chain
     ORDER BY recall ASC, stability ASC, hops ASC, id ASC
     LIMIT 3`,
    { ...recallParams(now), due: DUE_BELOW, solid: SOLID_DAYS, id: concept.id },
  ).rows;

  const weak = rows.map((row) => {
    const stability = row.stability === null ? null : Number(row.stability);
    const recall = Number(row.recall);
    return {
      concept: { id: String(row.id), name: String(row.name), state: String(row.state) },
      recall: round(recall),
      stabilityDays: stability === null ? null : round(stability),
      hops: Number(row.hops),
      path: (row.chain as string[]).join(" -> "),
      why:
        stability === null
          ? "never learned"
          : recall < DUE_BELOW
            ? `fading: recall is down to ${Math.round(recall * 100)}%`
            : `fragile: recalled only with difficulty, stable for ${round(stability, 1)} day(s)`,
    };
  });
  const hasPrerequisites =
    Number(ctx.conn.query("MATCH (:Concept {id: $id})-[:REQUIRES]->(p) RETURN count(p) AS n", { id: concept.id }).rows[0].n) > 0;

  return {
    ok: true as const,
    concept: { id: concept.id, name: concept.name },
    gaps: weak,
    message:
      !hasPrerequisites
        ? "This concept has no prerequisites. The gap is in the concept itself: explain it again, then test it."
        : weak.length === 0
          ? "Every prerequisite is well remembered. The gap is in the concept itself: explain it again, then test it."
          : `Weakest prerequisite: ${weak[0].concept.name} (${weak[0].why}). Go back to it first, then return to ${concept.name}.`,
  };
}
