/**
 * The four operations that change or question the brain. The MCP tools and the replay
 * script both call these. Memory values are computed here, never by the agent.
 */
import { randomUUID } from "node:crypto";
import type { Connection } from "@relate/relate";
import { DEFAULT_TOPIC, ensureDomain, ensureTopic, keyOf, listDomains, slug } from "../graph/areas.js";
import { CONSOLIDATED_DAYS, DUE_BELOW, FUSE_THRESHOLD, SOLID_DAYS, recallExpr, recallParams } from "../graph/recall.js";
import {
  MAX_POINTS,
  type Point,
  gradeFromPoints,
  missedLastTime,
  openMisconceptions,
  questionsFor,
  recordMisconception,
  resolveMisconceptions,
  saveQuestion,
} from "./assessment.js";
import { type Grade, type Memory, recallStability, retrievability, review } from "./fsrs.js";

/** One connected agent session. `project` is the codebase the developer is working in, once the agent names it. */
export type Context = { conn: Connection; sessionId: string; agent: string; project?: string };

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
export const round = (value: number, digits = 2) => Number(value.toFixed(digits));
const daysBetween = (from: string | null, to: Date) => (from ? Math.max(0, (to.getTime() - Date.parse(from)) / DAY_MS) : 0);
const stateFor = (stability: number) => (stability >= CONSOLIDATED_DAYS ? "consolidated" : "learning");

export function ensureSession(ctx: Context, now: Date) {
  ctx.conn.query(
    "MERGE (s:Session {id: $id}) ON CREATE SET s.startedAt = datetime($at), s.agent = $agent",
    { id: ctx.sessionId, at: now.toISOString(), agent: ctx.agent },
  );
  if (ctx.project?.trim()) {
    ctx.conn.query(
      `MATCH (s:Session {id: $id})
       MERGE (p:Project {key: $key}) ON CREATE SET p.name = $name, p.firstSeenAt = datetime($at)
       MERGE (s)-[:IN_PROJECT]->(p)`,
      { id: ctx.sessionId, key: keyOf(ctx.project), name: ctx.project.trim(), at: now.toISOString() },
    );
  }
}

export function transaction<T>(conn: Connection, work: () => T): T {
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

export type ConceptRow = {
  id: string;
  name: string;
  summary: string;
  domain: string;
  topic: string;
  state: string;
  stability: number | null;
  difficulty: number | null;
  lastReviewedAt: string | null;
};

export function findConcept(conn: Connection, idOrName: string): ConceptRow | null {
  const rows = conn.query(
    `MATCH (c:Concept)-[:IN_TOPIC]->(t:Topic)-[:IN_DOMAIN]->(d:Domain)
     WHERE c.id = $key OR toLower(c.name) = toLower($key)
     RETURN c.id AS id, c.name AS name, c.summary AS summary, d.name AS domain, t.name AS topic, c.state AS state,
            c.stability AS stability, c.difficulty AS difficulty, toString(c.lastReviewedAt) AS lastReviewedAt
     LIMIT 1`,
    { key: idOrName.trim() },
  ).rows;
  return (rows[0] as ConceptRow | undefined) ?? null;
}

/**
 * Creates a concept the brain does not have, unlearned, inside a topic. The caller runs the transaction
 * and has made sure the domain exists. Returns the new id.
 */
export function createConcept(ctx: Context, input: { name: string; summary: string; domain: string; topic?: string }) {
  const { conn } = ctx;
  const topic = ensureTopic(conn, input.domain, input.topic ?? DEFAULT_TOPIC);
  const base = `${slug(input.domain).slice(0, 12)}-${slug(input.name)}`;
  let id = base;
  for (let n = 2; conn.query("MATCH (c:Concept {id: $id}) RETURN c.id AS id", { id }).rows.length > 0; n++) id = `${base}-${n}`;
  conn.query(
    `MATCH (t:Topic {id: $topic})
     CREATE (c:Concept {id: $id, name: $name, summary: $summary, state: 'new', reps: 0, lapses: 0, addedBy: $agent})-[:IN_TOPIC]->(t)`,
    { topic: topic.id, id, name: input.name.trim(), summary: input.summary.trim(), agent: ctx.agent },
  );
  return id;
}

/**
 * Adds prerequisite edges from a concept. A reference that would close a loop is refused:
 * a loop would leave every concept on it waiting for the others.
 */
export function addPrerequisites(conn: Connection, id: string, requiredIds: string[]) {
  const skipped: string[] = [];
  for (const required of new Set(requiredIds)) {
    if (required === id) continue;
    const loop = conn.query(
      "MATCH path = (:Concept {id: $required})-[:REQUIRES*1..8]->(:Concept {id: $id}) RETURN count(path) AS n",
      { id, required },
    ).rows[0];
    if (Number(loop.n) > 0) {
      skipped.push(required);
      continue;
    }
    conn.query(
      "MATCH (c:Concept {id: $id}), (p:Concept {id: $required}) MERGE (c)-[q:REQUIRES]->(p) ON CREATE SET q.weight = 1.0",
      { id, required },
    );
  }
  return skipped;
}

/** Writes one Exposure of a concept in this session and turns a new concept into an exposed one. */
export function writeExposure(ctx: Context, conceptId: string, context: string, now: Date) {
  ctx.conn.query(
    `MATCH (s:Session {id: $session}), (c:Concept {id: $id})
     CREATE (s)-[:HAS]->(e:Exposure {id: $exposure, at: datetime($at), context: $context})-[:OF]->(c)
     SET c.state = CASE WHEN c.state = 'new' THEN 'exposed' ELSE c.state END`,
    { session: ctx.sessionId, id: conceptId, exposure: randomUUID(), at: now.toISOString(), context },
  );
  if (ctx.project?.trim()) {
    ctx.conn.query(
      "MATCH (c:Concept {id: $id}), (p:Project {key: $key}) MERGE (c)-[:USED_IN]->(p)",
      { id: conceptId, key: keyOf(ctx.project) },
    );
  }
}

export function suggest(conn: Connection, text: string) {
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
  domain?: string;
  topic?: string;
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
    if (!input.domain || !input.summary) {
      return {
        ok: false as const,
        error: `Unknown concept "${input.concept}". Pass an existing id, or add domain and summary to create it.`,
        suggestions: suggest(conn, input.concept),
        domains: listDomains(conn).map((domain) => domain.name),
      };
    }
    const made = transaction(conn, () => {
      const domain = ensureDomain(conn, input.domain!);
      if (!domain.ok) return domain;
      const id = createConcept(ctx, { name: input.concept, summary: input.summary!, domain: domain.name, topic: input.topic });
      const requires = (input.requires ?? []).map((key) => findConcept(conn, key)?.id).filter((found): found is string => !!found);
      addPrerequisites(conn, id, requires);
      return { ok: true as const, id };
    });
    if (!made.ok) return { ok: false as const, error: made.error, suggestions: [], domains: made.domains };
    concept = findConcept(conn, made.id)!;
    created = true;
  }

  transaction(conn, () => {
    ensureSession(ctx, now);
    writeExposure(ctx, concept!.id, input.context ?? "", now);
  });

  const state = concept.state === "new" ? "exposed" : concept.state;
  return {
    ok: true as const,
    concept: { id: concept.id, name: concept.name, domain: concept.domain, topic: concept.topic, state },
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
  /**
   * 1 forgot, 2 recalled with difficulty, 3 recalled, 4 recalled easily.
   * With `points` it is optional and can only lower the grade the points give (or lift 3 to 4).
   */
  rating?: Grade;
  question?: string;
  answer?: string;
  /** The rubric: each thing a good answer contains, and whether this answer had it. */
  points?: Point[];
  /** How many hints the developer needed before answering. */
  hints?: number;
  /** A wrong belief the answer revealed. */
  misconception?: { belief: string; correction?: string };
  /** Misconceptions (id or text) that this answer shows are corrected. */
  resolved?: string[];
  /** Other concepts the developer brought up correctly in the same answer. */
  alsoRecalled?: string[];
};

/**
 * The developer answered a question about a concept.
 * 1. Derives the grade from the checked rubric when there is one, and updates the concept's memory (FSRS).
 * 2. On success, passes partial credit down REQUIRES edges to prerequisites that were already learned.
 * 3. Strengthens the connection between concepts recalled together, and fuses it past the threshold.
 * 4. Keeps the question with its key points, and any wrong belief the answer revealed.
 */
export function recordAnswer(ctx: Context, input: AnswerInput, now = new Date()) {
  const { conn } = ctx;
  const concept = findConcept(conn, input.concept);
  if (!concept) {
    return { ok: false as const, error: `Unknown concept "${input.concept}".`, suggestions: suggest(conn, input.concept) };
  }
  const points = (input.points ?? []).filter((point) => point?.point?.trim()).slice(0, MAX_POINTS);
  const byRubric = points.length > 0;
  if (!byRubric && ![1, 2, 3, 4].includes(input.rating as number)) {
    return { ok: false as const, error: "Pass points (the rubric, checked) or a rating of 1, 2, 3 or 4.", suggestions: [] };
  }
  if (input.rating !== undefined && ![1, 2, 3, 4].includes(input.rating)) {
    return { ok: false as const, error: "rating must be 1, 2, 3 or 4.", suggestions: [] };
  }
  const hints = Math.max(0, Math.floor(input.hints ?? 0));
  const rating: Grade = byRubric ? gradeFromPoints(points, hints, input.rating) : (input.rating as Grade);

  const before: Memory | null =
    concept.stability !== null ? { stability: concept.stability, difficulty: concept.difficulty ?? 5 } : null;
  const elapsed = daysBetween(concept.lastReviewedAt, now);
  const recallBefore = before ? retrievability(elapsed, before.stability) : 0;
  const after = review(before, rating, elapsed);
  const at = now.toISOString();
  const reviewId = randomUUID();
  const success = rating >= 3;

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
         recallBefore: $recallBefore, stabilityBefore: $stabilityBefore, stabilityAfter: $stability,
         gradedBy: $gradedBy, hints: $hints, points: $points
       })-[:OF]->(c)`,
      {
        session: ctx.sessionId,
        id: concept.id,
        review: reviewId,
        at,
        rating,
        gradedBy: byRubric ? "rubric" : "rating",
        hints,
        points: byRubric ? JSON.stringify(points.map((point) => ({ point: point.point.trim(), met: !!point.met }))) : null,
        question: input.question ?? "",
        answer: input.answer ?? "",
        stability: after.stability,
        difficulty: after.difficulty,
        lapse: rating === 1 ? 1 : 0,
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
    if (rating >= 2) {
      const rate = rating === 2 ? ASSOCIATE_RATE / 2 : ASSOCIATE_RATE;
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

    // 4. What the answer leaves behind: the question for next time, and wrong beliefs.
    if (byRubric && input.question?.trim()) saveQuestion(conn, concept.id, input.question, points.map((point) => point.point), at);
    const misconception = input.misconception?.belief?.trim() ? recordMisconception(conn, concept.id, input.misconception, at) : null;
    const corrected = input.resolved?.length ? resolveMisconceptions(conn, concept.id, input.resolved, at) : [];
    const stillOpen = openMisconceptions(conn, [concept.id]).get(concept.id) ?? [];
    const missed = points.filter((point) => !point.met).map((point) => point.point.trim());

    return {
      ok: true as const,
      concept: { id: concept.id, name: concept.name, state: stateFor(after.stability) },
      rating,
      graded: byRubric
        ? { by: "rubric" as const, met: points.length - missed.length, of: points.length, hints, missed }
        : {
            by: "rating" as const,
            note: "Graded on your rating alone. Next time pass points: two to four things a good answer contains, each marked met or not.",
          },
      ...(misconception ? { misconceptionRecorded: misconception } : {}),
      ...(corrected.length ? { misconceptionsCorrected: corrected } : {}),
      ...(stillOpen.length ? { openMisconceptions: stillOpen.map((item) => item.belief) } : {}),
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
      next:
        rating === 1
          ? "The developer forgot this. Call find_gap to see which prerequisite is weakest."
          : missed.length
            ? `Tell the developer what was missing: ${missed.join("; ")}. Then call next_question.`
            : "Call next_question for the next thing to ask.",
    };
  });
}

// ---------------------------------------------------------------------------------------
// next_question
// ---------------------------------------------------------------------------------------

const RUBRIC =
  "Ask ONE question that makes the developer recall the concept from memory. Do not reveal the answer or the key points first. " +
  "Before you read the answer, fix the rubric: two to four key points a good answer contains (use the stored ones when given). " +
  "Then call record_answer with question, answer and points, each point marked met true or false. The server turns the points into the grade; " +
  "you do not choose it. Pass hints if you gave any. Pass rating 4 only when every point was met instantly. " +
  "If the answer shows a wrong belief, pass it as misconception. List in also_recalled other concepts the answer used correctly.";

/**
 * Core query 1. Picks what to ask now:
 * a learned concept that is fading, preferring the one whose recall also refreshes the most fading prerequisites;
 * then a concept that was explained but never tested; then a new concept whose prerequisites are all solid
 * (learned, and stable for at least SOLID_DAYS: a prerequisite recalled only with difficulty does not open the next concept).
 */
export function nextQuestion(ctx: Context, input: { area?: string } = {}, now = new Date()) {
  const rows = ctx.conn.query(
    `MATCH (c:Concept)-[:IN_TOPIC]->(reg:Topic)-[:IN_DOMAIN]->(dom:Domain)
     WHERE $area IS NULL OR toLower(reg.name) = $area OR toLower(dom.name) = $area
     WITH c, reg, dom, ${recallExpr("c")} AS recall
     OPTIONAL MATCH (c)-[:REQUIRES]->(d:Concept)
     WITH c, reg, dom, recall, collect(d) AS direct
     WITH c, reg, dom, recall,
          [x IN direct | x.name] AS prerequisites,
          [x IN direct WHERE x.stability IS NULL OR x.stability < $solid | x.name] AS missing
     WITH c, reg, dom, recall, prerequisites,
          CASE WHEN c.stability IS NOT NULL AND recall < $due THEN 'review'
               WHEN c.stability IS NULL AND c.state = 'exposed' AND size(missing) = 0 THEN 'first_test'
               WHEN c.stability IS NULL AND c.state = 'new' AND size(missing) = 0 THEN 'introduce'
               ELSE null END AS mode
     WHERE mode IS NOT NULL
     OPTIONAL MATCH (c)-[:REQUIRES*1..${CREDIT_MAX_HOPS}]->(p:Concept)
     WHERE p.stability IS NOT NULL AND ${recallExpr("p")} < $due
     WITH c, reg, dom, recall, prerequisites, mode, collect(DISTINCT p.name) AS covers
     RETURN c.id AS id, c.name AS name, c.summary AS summary, reg.name AS topic, dom.name AS domain, c.state AS state,
            recall, mode, prerequisites, covers
     ORDER BY CASE mode WHEN 'review' THEN 0 WHEN 'first_test' THEN 1 ELSE 2 END,
              size(covers) DESC, recall ASC, size(prerequisites) ASC, id ASC
     LIMIT 3`,
    { ...recallParams(now), due: DUE_BELOW, solid: SOLID_DAYS, area: input.area ? keyOf(input.area) : null },
  ).rows;

  if (rows.length === 0) {
    return {
      ok: true as const,
      mode: "none" as const,
      message:
        "Nothing is due and nothing new is ready. If the brain is empty, record what the developer learns with remember, " +
        "or load a ready-made path with add_curriculum.",
    };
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
      concept: { id: String(row.id), name: String(row.name), summary: String(row.summary), domain: String(row.domain), topic: String(row.topic) },
      recall,
      prerequisites: row.prerequisites as string[],
      alsoRefreshes: covers,
      reason,
    };
  };

  const [first, ...rest] = rows.map(describe);
  // What the brain already holds for asking this concept well.
  const stored = questionsFor(ctx.conn, first.concept.id);
  const missed = missedLastTime(ctx.conn, first.concept.id);
  const wrongBeliefs = openMisconceptions(ctx.conn, [first.concept.id]).get(first.concept.id) ?? [];
  return {
    ok: true as const,
    ...first,
    ...(stored.length
      ? { storedQuestion: { text: stored[0].text, keyPoints: stored[0].keyPoints, askedTimes: stored[0].asked }, otherQuestions: stored.slice(1).map((q) => q.text) }
      : { storedQuestion: null }),
    ...(missed.length ? { missedLastTime: missed } : {}),
    ...(wrongBeliefs.length
      ? {
          openMisconceptions: wrongBeliefs,
          misconceptionHint:
            "They held these wrong beliefs before. Ask so that the answer shows whether each one is gone; if it is, pass its id in resolved.",
        }
      : {}),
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

  const wrongBeliefs = openMisconceptions(ctx.conn, [concept.id]).get(concept.id) ?? [];
  return {
    ok: true as const,
    concept: { id: concept.id, name: concept.name },
    ...(wrongBeliefs.length ? { openMisconceptions: wrongBeliefs.map((item) => ({ belief: item.belief, correction: item.correction, times: item.times })) } : {}),
    gaps: weak,
    message:
      !hasPrerequisites
        ? "This concept has no prerequisites. The gap is in the concept itself: explain it again, then test it."
        : weak.length === 0
          ? "Every prerequisite is well remembered. The gap is in the concept itself: explain it again, then test it."
          : `Weakest prerequisite: ${weak[0].concept.name} (${weak[0].why}). Go back to it first, then return to ${concept.name}.`,
  };
}
