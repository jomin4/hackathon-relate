/**
 * Making a grade trustworthy, and keeping what a wrong answer revealed.
 *
 * Every memory value comes from the grade of an answer, so a grade that is only the agent's
 * impression puts noise into everything downstream. Here the agent judges small things it can
 * judge well (was this key point in the answer, yes or no) and the code turns them into the grade.
 *
 *   (Concept)-[:HAS_QUESTION]->(Question {text, keyPoints, asked})
 *   (Concept)-[:HAS_MISCONCEPTION]->(Misconception {belief, correction, times, resolvedAt})
 */
import { randomUUID } from "node:crypto";
import type { Connection } from "@relate/relate";
import { keyOf } from "../graph/areas.js";
import type { Grade } from "./fsrs.js";

export const MAX_POINTS = 6;
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export type Point = { point: string; met: boolean };

/**
 * The grade that a checked rubric gives.
 *   every point met, no hint      3   (4 only if the agent also judged the recall instant)
 *   every point met, with a hint  2
 *   at least half the points      2
 *   fewer                         1
 * The agent's own rating can lower the result, never raise it, except from 3 to 4.
 */
export function gradeFromPoints(points: Point[], hints = 0, claimed?: number): Grade {
  const met = points.filter((point) => point.met).length;
  const share = points.length ? met / points.length : 0;
  const derived: Grade = share === 1 ? (hints > 0 ? 2 : 3) : share >= 0.5 ? 2 : 1;
  if (claimed === undefined) return derived;
  if (derived === 3 && claimed === 4) return 4;
  return Math.min(derived, claimed) as Grade;
}

/** Remembers a question and what a good answer contains, so the same concept can be asked the same way again. */
export function saveQuestion(conn: Connection, conceptId: string, text: string, keyPoints: string[], at: string) {
  const key = keyOf(text).slice(0, 200);
  if (!key || keyPoints.length === 0) return;
  conn.query(
    `MATCH (c:Concept {id: $concept})
     MERGE (c)-[:HAS_QUESTION]->(q:Question {key: $key})
     ON CREATE SET q.id = $id, q.text = $text, q.createdAt = datetime($at), q.asked = 0
     SET q.keyPoints = $keyPoints, q.asked = q.asked + 1, q.lastAskedAt = datetime($at)`,
    { concept: conceptId, key, id: randomUUID(), text: clip(text.trim(), 600), at, keyPoints: keyPoints.map((point) => clip(point.trim(), 200)) },
  );
}

/** The stored questions of a concept, least asked first, so they rotate. */
export function questionsFor(conn: Connection, conceptId: string) {
  return conn
    .query(
      `MATCH (:Concept {id: $concept})-[:HAS_QUESTION]->(q:Question)
       RETURN q.text AS text, q.keyPoints AS keyPoints, q.asked AS asked
       ORDER BY q.asked ASC, q.lastAskedAt ASC LIMIT 3`,
      { concept: conceptId },
    )
    .rows.map((row) => ({ text: String(row.text), keyPoints: (row.keyPoints as string[]) ?? [], asked: Number(row.asked) }));
}

/** The key points the developer missed the last time this concept was graded with a rubric. */
export function missedLastTime(conn: Connection, conceptId: string): string[] {
  const row = conn.query(
    `MATCH (r:Review)-[:OF]->(:Concept {id: $concept}) WHERE r.points IS NOT NULL
     RETURN r.points AS points ORDER BY r.at DESC LIMIT 1`,
    { concept: conceptId },
  ).rows[0];
  if (!row) return [];
  try {
    return (JSON.parse(String(row.points)) as Point[]).filter((point) => !point.met).map((point) => point.point);
  } catch {
    return [];
  }
}

/** A wrong belief the answer revealed. Seeing it again counts up and reopens it. */
export function recordMisconception(conn: Connection, conceptId: string, input: { belief: string; correction?: string }, at: string) {
  const belief = clip(input.belief.trim(), 300);
  const key = keyOf(belief).slice(0, 200);
  if (!key) return null;
  const row = conn.query(
    `MATCH (c:Concept {id: $concept})
     MERGE (c)-[:HAS_MISCONCEPTION]->(m:Misconception {key: $key})
     ON CREATE SET m.id = $id, m.belief = $belief, m.firstSeenAt = datetime($at), m.times = 0
     SET m.times = m.times + 1, m.lastSeenAt = datetime($at), m.resolvedAt = null,
         m.correction = CASE WHEN $correction = '' THEN coalesce(m.correction, '') ELSE $correction END
     RETURN m.id AS id, m.times AS times`,
    { concept: conceptId, key, id: randomUUID(), belief, at, correction: clip((input.correction ?? "").trim(), 300) },
  ).rows[0];
  return { id: String(row.id), belief, times: Number(row.times) };
}

/** Marks misconceptions as corrected. Each reference is an id or the belief text. */
export function resolveMisconceptions(conn: Connection, conceptId: string, references: string[], at: string) {
  const resolved: string[] = [];
  for (const reference of references) {
    const row = conn.query(
      `MATCH (:Concept {id: $concept})-[:HAS_MISCONCEPTION]->(m:Misconception)
       WHERE m.resolvedAt IS NULL AND (m.id = $reference OR m.key = $key)
       SET m.resolvedAt = datetime($at)
       RETURN m.belief AS belief LIMIT 1`,
      { concept: conceptId, reference: reference.trim(), key: keyOf(reference).slice(0, 200), at },
    ).rows[0];
    if (row) resolved.push(String(row.belief));
  }
  return resolved;
}

export type OpenMisconception = { id: string; belief: string; correction: string; times: number };

/** Wrong beliefs about these concepts that were not corrected yet, by concept id. */
export function openMisconceptions(conn: Connection, conceptIds: string[]): Map<string, OpenMisconception[]> {
  const found = new Map<string, OpenMisconception[]>();
  if (conceptIds.length === 0) return found;
  const rows = conn.query(
    `MATCH (c:Concept)-[:HAS_MISCONCEPTION]->(m:Misconception)
     WHERE c.id IN $ids AND m.resolvedAt IS NULL
     RETURN c.id AS concept, m.id AS id, m.belief AS belief, coalesce(m.correction, '') AS correction, m.times AS times
     ORDER BY m.times DESC, m.lastSeenAt DESC`,
    { ids: conceptIds },
  ).rows;
  for (const row of rows) {
    const list = found.get(String(row.concept)) ?? [];
    list.push({ id: String(row.id), belief: String(row.belief), correction: String(row.correction), times: Number(row.times) });
    found.set(String(row.concept), list);
  }
  return found;
}
