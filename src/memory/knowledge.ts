/**
 * Recording what the developer learned, and reading it back when it is needed.
 * The agent decides the content (names, definitions, what requires what, which field).
 * This file decides the storage: nodes, edges, ids, duplicates, and where things live in the brain.
 */
import { randomUUID } from "node:crypto";
import { DEFAULT_TOPIC, ensureDomain, ensureTopic, keyOf, listDomains, pruneEmptyAreas } from "../graph/areas.js";
import { DUE_BELOW, SOLID_DAYS, recallExpr, recallParams } from "../graph/recall.js";
import { openMisconceptions, saveQuestion } from "./assessment.js";
import {
  type Context,
  addPrerequisites,
  createConcept,
  ensureSession,
  findConcept,
  round,
  suggest,
  transaction,
  writeExposure,
} from "./engine.js";

const MAX_CONCEPTS = 20;
const MAX_NAME = 80;
const MAX_SUMMARY = 400;
const MAX_NOTE = 4000;

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function writeNote(ctx: Context, input: { text: string; kind: "note" | "summary"; about: string[] }, now: Date) {
  const id = randomUUID();
  ctx.conn.query(
    `MATCH (s:Session {id: $session})
     CREATE (s)-[:HAS]->(:Note {id: $id, at: datetime($at), kind: $kind, text: $text})`,
    { session: ctx.sessionId, id, at: now.toISOString(), kind: input.kind, text: input.text },
  );
  ctx.conn.query("UNWIND $about AS concept MATCH (n:Note {id: $id}), (c:Concept {id: concept}) MERGE (n)-[:ABOUT]->(c)", {
    id,
    about: input.about,
  });
  if (ctx.project?.trim()) {
    ctx.conn.query("MATCH (n:Note {id: $id}), (p:Project {key: $key}) MERGE (n)-[:IN_PROJECT]->(p)", { id, key: keyOf(ctx.project) });
  }
  return id;
}

// ---------------------------------------------------------------------------------------
// remember
// ---------------------------------------------------------------------------------------

export type RememberInput = {
  domain: string;
  topic?: string;
  project?: string;
  concepts: { name: string; summary: string; requires?: string[]; question?: string; key_points?: string[] }[];
  note?: string;
};

/**
 * The developer asked to record what they just learned. Every concept appears in the brain as a
 * faint node in the lobe of its domain; concepts the brain already has are reused, not duplicated.
 * Nothing here strengthens memory: that takes recall.
 */
export function remember(ctx: Context, input: RememberInput, now = new Date()) {
  const { conn } = ctx;
  const fail = (error: string) => ({ ok: false as const, error, domains: listDomains(conn).map((domain) => domain.name) });

  if (!input.domain?.trim()) return fail("domain is required: the broad field these concepts belong to.");
  if (!input.concepts?.length) return fail("concepts is empty: pass at least one concept with a name and a summary.");
  if (input.concepts.length > MAX_CONCEPTS) return fail(`At most ${MAX_CONCEPTS} concepts per call. Split the rest into another call.`);
  for (const concept of input.concepts) {
    if (!concept.name?.trim() || !concept.summary?.trim()) return fail("Every concept needs a name and a one-sentence summary.");
    if (concept.name.length > MAX_NAME) return fail(`Concept name too long (max ${MAX_NAME} characters): "${clip(concept.name, 40)}"`);
  }
  if (input.project?.trim()) ctx.project = input.project.trim();

  return transaction(conn, () => {
    const domain = ensureDomain(conn, input.domain);
    if (!domain.ok) {
      // Nothing was written yet, so there is nothing to undo.
      return { ok: false as const, error: domain.error, domains: domain.domains };
    }
    const topic = ensureTopic(conn, domain.name, input.topic ?? DEFAULT_TOPIC);
    ensureSession(ctx, now);

    // 1. Find or create every concept. A name already in the brain is the same concept, wherever it lives.
    const batch = new Map<string, string>();
    const created: { id: string; name: string }[] = [];
    const reused: { id: string; name: string; domain: string; topic: string; state: string }[] = [];
    const similar: { name: string; alreadyThere: unknown[] }[] = [];
    for (const concept of input.concepts) {
      if (batch.has(keyOf(concept.name))) continue;
      const existing = findConcept(conn, concept.name);
      if (existing) {
        batch.set(keyOf(concept.name), existing.id);
        reused.push({ id: existing.id, name: existing.name, domain: existing.domain, topic: existing.topic, state: existing.state });
        continue;
      }
      // A lookalike shares at least half of the new name's words: "Similarity search" for "Vector search",
      // but not "Relational model" for "Model Context Protocol".
      const words = significant(concept.name).filter((word) => word.length >= 3);
      const lookalikes = suggest(conn, concept.name).filter((other) => {
        const theirs = new Set(significant(String(other.name)));
        return words.length > 0 && words.filter((word) => theirs.has(word)).length / words.length >= 0.5;
      });
      const id = createConcept(ctx, { name: concept.name, summary: clip(concept.summary.trim(), MAX_SUMMARY), domain: domain.name, topic: topic.name });
      batch.set(keyOf(concept.name), id);
      created.push({ id, name: concept.name.trim() });
      if (lookalikes.length) similar.push({ name: concept.name.trim(), alreadyThere: lookalikes });
    }

    // Concepts created together in this call are siblings, not duplicates of each other.
    const fresh = new Set(created.map((concept) => concept.id));
    const duplicates = similar
      .map((entry) => ({ ...entry, alreadyThere: (entry.alreadyThere as { id: unknown }[]).filter((other) => !fresh.has(String(other.id))) }))
      .filter((entry) => entry.alreadyThere.length > 0);

    // 2. Prerequisites: a reference may name a concept of this call or one already in the brain.
    const unresolved: string[] = [];
    const loops: string[] = [];
    for (const concept of input.concepts) {
      const id = batch.get(keyOf(concept.name))!;
      const required: string[] = [];
      for (const reference of concept.requires ?? []) {
        const target = batch.get(keyOf(reference)) ?? findConcept(conn, reference)?.id;
        if (target) required.push(target);
        else unresolved.push(`${concept.name} -> ${reference}`);
      }
      for (const skipped of addPrerequisites(conn, id, required)) loops.push(`${concept.name} -> ${skipped}`);
    }

    // A question with its key points, written while the explanation is fresh, is kept for the first test.
    for (const concept of input.concepts) {
      const keyPoints = (concept.key_points ?? []).filter((point) => point?.trim()).slice(0, 6);
      if (concept.question?.trim() && keyPoints.length) {
        saveQuestion(conn, batch.get(keyOf(concept.name))!, concept.question, keyPoints, now.toISOString());
        // saveQuestion counts an asking; this one was only written down.
        conn.query(
          "MATCH (:Concept {id: $id})-[:HAS_QUESTION]->(q:Question {key: $key}) SET q.asked = q.asked - 1",
          { id: batch.get(keyOf(concept.name))!, key: keyOf(concept.question).slice(0, 200) },
        );
      }
    }

    // 3. The developer met these concepts now.
    const ids = [...new Set(batch.values())];
    for (const id of ids) writeExposure(ctx, id, "recorded on request", now);
    const noteId = input.note?.trim() ? writeNote(ctx, { text: clip(input.note.trim(), MAX_NOTE), kind: "note", about: ids }, now) : null;

    return {
      ok: true as const,
      domain: { name: domain.name, lobe: domain.lobe, isNew: domain.created },
      topic: { name: topic.name, isNew: topic.created },
      created,
      reused,
      noteSaved: noteId !== null,
      project: ctx.project ?? null,
      ...(unresolved.length ? { unresolvedPrerequisites: unresolved } : {}),
      ...(loops.length ? { skippedBecauseOfLoop: loops } : {}),
      ...(duplicates.length
        ? { possibleDuplicates: duplicates, hint: "If a new concept is the same as one already there, merge them with reorganize." }
        : {}),
      next: "These are faint nodes now. They become memory when the developer recalls them: call next_question.",
    };
  });
}

// ---------------------------------------------------------------------------------------
// recall_context
// ---------------------------------------------------------------------------------------

const STOP = new Set(
  ("the and for with that this from into how what why are was use using add make on in of to is it or by as at an be " +
    "between when does do my our we its same keeps keep have has can will should about over under then than them they").split(" "),
);

/** Words that carry meaning. Works for any script: letters and digits are kept, the rest splits. */
function significant(text: string) {
  return [...new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 2 && !STOP.has(word)))];
}

/** The index does not stem, so "retries" would miss "Retry". Add the plain English base forms. */
function stems(word: string) {
  const forms = [word];
  if (!/^[a-z]+$/.test(word)) return forms;
  if (word.endsWith("ies") && word.length > 4) forms.push(`${word.slice(0, -3)}y`);
  else if (word.endsWith("es") && word.length > 4) forms.push(word.slice(0, -2), word.slice(0, -1));
  else if (word.endsWith("s") && !word.endsWith("ss") && word.length > 3) forms.push(word.slice(0, -1));
  if (word.endsWith("ing") && word.length > 5) forms.push(word.slice(0, -3));
  if (word.endsWith("ed") && word.length > 4) forms.push(word.slice(0, -2));
  return forms;
}

const terms = (text: string) => [...new Set(significant(text).slice(0, 16).flatMap(stems))];

/** A hit far weaker than the best one matched on a passing word, not on the subject. */
const RELEVANT_SHARE = 0.4;

function searchIds(ctx: Context, index: "concept_text" | "note_text", query: string, limit: number) {
  const cypher =
    index === "concept_text"
      ? `CALL db.index.fulltext.queryNodes('concept_text', $query) YIELD node, score
         RETURN node.id AS id, score ORDER BY score DESC LIMIT ${limit}`
      : `CALL db.index.fulltext.queryNodes('note_text', $query) YIELD node, score
         MATCH (node)-[:ABOUT]->(c:Concept)
         RETURN c.id AS id, max(score) AS score ORDER BY score DESC LIMIT ${limit}`;
  try {
    return ctx.conn.query(cypher, { query }).rows.map((row) => ({ id: String(row.id), score: Number(row.score) }));
  } catch {
    return [];
  }
}

/**
 * Core query 6. Given what the developer is about to work on, returns what they know about it:
 * the matching concepts (found by full-text search over concepts and over their notes), then, by
 * walking the graph from each match, the prerequisites that are weak, the concepts fused to it,
 * the notes they left and the projects where it came up.
 */
export function recallContext(ctx: Context, input: { task: string; project?: string; limit?: number }, now = new Date()) {
  const { conn } = ctx;
  if (input.project?.trim()) ctx.project = input.project.trim();
  const words = terms(input.task ?? "");
  if (words.length === 0) return { ok: false as const, error: "task is empty: describe what the developer is about to do." };
  const limit = Math.min(Math.max(input.limit ?? 8, 1), 15);
  const query = words.join(" ");

  // 1. Search. A match in a note counts for the concepts the note is about.
  const scores = new Map<string, number>();
  for (const hit of searchIds(ctx, "concept_text", query, limit * 2)) scores.set(hit.id, hit.score);
  for (const hit of searchIds(ctx, "note_text", query, limit * 2)) scores.set(hit.id, Math.max(scores.get(hit.id) ?? 0, hit.score * 0.8));
  if (scores.size === 0) {
    // The index found nothing (or tokenised the text differently): fall back to plain containment.
    const rows = conn.query(
      `MATCH (c:Concept) WHERE any(word IN $words WHERE toLower(c.name) CONTAINS word OR toLower(c.summary) CONTAINS word)
       RETURN c.id AS id LIMIT ${limit}`,
      { words },
    ).rows;
    for (const row of rows) scores.set(String(row.id), 0.1);
  }
  const best = Math.max(0, ...scores.values());
  const ids = [...scores]
    .filter(([, score]) => score >= best * RELEVANT_SHARE)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
  if (ids.length === 0) {
    return {
      ok: true as const,
      task: input.task,
      concepts: [],
      guidance: "The brain has nothing on this yet. Explain from the ground up, and offer to record it with remember.",
    };
  }

  // 2. Walk the graph around each match.
  const rows = conn.query(
    `UNWIND $ids AS id
     MATCH (c:Concept {id: id})-[:IN_TOPIC]->(t:Topic)-[:IN_DOMAIN]->(d:Domain)
     WITH c, t, d, ${recallExpr("c")} AS recall
     OPTIONAL MATCH (c)-[:REQUIRES*1..2]->(p:Concept)
     WITH c, t, d, recall, p, ${recallExpr("p")} AS pRecall
     WITH c, t, d, recall,
          collect(DISTINCT CASE WHEN p IS NOT NULL AND (pRecall < $due OR p.stability < $solid) THEN p.name END) AS weak
     OPTIONAL MATCH (c)-[s:ASSOCIATED]-(o:Concept)
     WITH c, t, d, recall, weak, collect(DISTINCT CASE WHEN s.strength >= 0.5 THEN o.name END) AS linked
     OPTIONAL MATCH (c)-[:USED_IN]->(pr:Project)
     RETURN c.id AS id, c.name AS name, c.summary AS summary, d.name AS domain, t.name AS topic, c.state AS state,
            c.stability AS stability, recall, weak, linked, collect(DISTINCT pr.name) AS projects`,
    { ...recallParams(now), ids, due: DUE_BELOW, solid: SOLID_DAYS },
  ).rows;

  const noteRows = conn.query(
    `MATCH (n:Note)-[:ABOUT]->(c:Concept) WHERE c.id IN $ids
     OPTIONAL MATCH (n)-[:IN_PROJECT]->(p:Project)
     RETURN n.id AS id, n.kind AS kind, n.text AS text, toString(n.at) AS at, p.name AS project, collect(c.name) AS about
     ORDER BY at DESC LIMIT 6`,
    { ids },
  ).rows;

  const level = (row: (typeof rows)[number]) => {
    if (row.stability === null) return row.state === "exposed" ? ("heard" as const) : ("unknown" as const);
    return Number(row.stability) < SOLID_DAYS || Number(row.recall) < DUE_BELOW ? ("shaky" as const) : ("solid" as const);
  };
  const concepts = rows
    .map((row) => ({
      id: String(row.id),
      name: String(row.name),
      summary: String(row.summary),
      domain: String(row.domain),
      topic: String(row.topic),
      level: level(row),
      recall: round(Number(row.recall)),
      weakPrerequisites: (row.weak as (string | null)[]).filter((name): name is string => !!name),
      stronglyLinkedTo: (row.linked as (string | null)[]).filter((name): name is string => !!name),
      usedInProjects: (row.projects as (string | null)[]).filter((name): name is string => !!name),
      misconceptions: [] as { belief: string; correction: string; times: number }[],
    }))
    .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));

  const wrongBeliefs = openMisconceptions(conn, ids);
  for (const concept of concepts) {
    concept.misconceptions = (wrongBeliefs.get(concept.id) ?? []).map((item) => ({ belief: item.belief, correction: item.correction, times: item.times }));
  }
  const names = (wanted: string) => concepts.filter((concept) => concept.level === wanted).map((concept) => concept.name);
  const beliefs = concepts.flatMap((concept) => (wrongBeliefs.get(concept.id) ?? []).map((item) => `${concept.name}: "${item.belief}"`));
  const weak = [...new Set(concepts.flatMap((concept) => concept.weakPrerequisites))];
  const guidance = [
    names("solid").length ? `They know ${names("solid").join(", ")} well: build on these, do not re-explain.` : "",
    names("shaky").length ? `Shaky: ${names("shaky").join(", ")}. Give a one-line reminder before relying on them.` : "",
    names("heard").length ? `Heard of but never recalled: ${names("heard").join(", ")}. Explain briefly.` : "",
    names("unknown").length ? `In their curriculum but never met: ${names("unknown").join(", ")}. Explain from the start.` : "",
    weak.length ? `Weak prerequisites underneath: ${weak.join(", ")}.` : "",
    beliefs.length ? `They held wrong beliefs here; address them directly: ${beliefs.join("; ")}.` : "",
    noteRows.length ? "They left notes on this before: reuse those decisions instead of proposing new ones." : "",
  ].filter(Boolean);

  return {
    ok: true as const,
    task: input.task,
    project: ctx.project ?? null,
    concepts,
    notes: noteRows.map((row) => ({
      at: String(row.at).slice(0, 10),
      kind: String(row.kind),
      project: row.project === null ? null : String(row.project),
      about: row.about as string[],
      text: clip(String(row.text), 500),
    })),
    guidance: guidance.join(" "),
  };
}

// ---------------------------------------------------------------------------------------
// summarize_session
// ---------------------------------------------------------------------------------------

/**
 * What happened in this session: concepts explained, answers given, connections that grew.
 * With `summary`, also saves it as a note about every concept the session touched.
 */
export function summarizeSession(ctx: Context, input: { summary?: string; project?: string } = {}, now = new Date()) {
  const { conn } = ctx;
  if (input.project?.trim()) ctx.project = input.project.trim();
  const session = { id: ctx.sessionId };

  const explained = conn.query(
    "MATCH (:Session {id: $id})-[:HAS]->(:Exposure)-[:OF]->(c:Concept) RETURN DISTINCT c.id AS id, c.name AS name, c.state AS state ORDER BY name",
    session,
  ).rows;
  const answers = conn.query(
    `MATCH (:Session {id: $id})-[:HAS]->(r:Review)-[:OF]->(c:Concept)
     RETURN c.id AS id, c.name AS name, r.rating AS rating, r.stabilityAfter AS stability, toString(r.at) AS at ORDER BY at`,
    session,
  ).rows;
  const credited = conn.query(
    "MATCH (:Session {id: $id})-[:HAS]->(:Review)-[k:CREDITED]->(c:Concept) RETURN c.name AS name, count(k) AS times ORDER BY times DESC, name",
    session,
  ).rows;
  const fused = conn.query(
    `MATCH (s:Session {id: $id})
     MATCH (a:Concept)-[link:ASSOCIATED]->(b:Concept)
     WHERE link.fusedAt IS NOT NULL AND link.fusedAt >= s.startedAt
     RETURN a.name AS a, b.name AS b`,
    session,
  ).rows;
  const notes = Number(conn.query("MATCH (:Session {id: $id})-[:HAS]->(n:Note) RETURN count(n) AS n", session).rows[0].n);
  const beliefs = conn.query(
    `MATCH (s:Session {id: $id})
     MATCH (c:Concept)-[:HAS_MISCONCEPTION]->(m:Misconception)
     WHERE m.lastSeenAt >= s.startedAt
     RETURN c.name AS concept, m.belief AS belief, m.resolvedAt IS NOT NULL AS corrected ORDER BY concept`,
    session,
  ).rows;

  const touched = [...new Set([...explained, ...answers].map((row) => String(row.id)))];
  let saved = false;
  if (input.summary?.trim() && touched.length > 0) {
    transaction(conn, () => {
      ensureSession(ctx, now);
      writeNote(ctx, { text: clip(input.summary!.trim(), MAX_NOTE), kind: "summary", about: touched }, now);
    });
    saved = true;
  }

  return {
    ok: true as const,
    project: ctx.project ?? null,
    explained: explained.map((row) => ({ name: String(row.name), state: String(row.state) })),
    answers: answers.map((row) => ({ name: String(row.name), rating: Number(row.rating), stableForDays: round(Number(row.stability)) })),
    forgotten: answers.filter((row) => Number(row.rating) === 1).map((row) => String(row.name)),
    creditedPrerequisites: credited.map((row) => String(row.name)),
    fused: fused.map((row) => `${row.a} + ${row.b}`),
    misconceptions: beliefs.map((row) => ({ concept: String(row.concept), belief: String(row.belief), corrected: !!row.corrected })),
    notesSaved: notes + (saved ? 1 : 0),
    summarySaved: saved,
    message:
      touched.length === 0
        ? "Nothing was recorded in this session yet. Use remember to record what the developer learned."
        : saved
          ? "Summary saved as a note on every concept of this session."
          : "Tell the developer this in a few lines. To keep the summary, call again with summary.",
  };
}

// ---------------------------------------------------------------------------------------
// reorganize
// ---------------------------------------------------------------------------------------

export type Change =
  | { op: "move"; concept: string; domain: string; topic?: string }
  | { op: "rename"; concept: string; name?: string; summary?: string }
  | { op: "merge"; from: string; into: string };

/** Moves every relationship of one kind from the duplicate onto the concept that stays. */
function mergeConcepts(ctx: Context, fromId: string, intoId: string) {
  const { conn } = ctx;
  const pair = { from: fromId, into: intoId };
  // Prerequisite edges, both directions. A loop onto itself is dropped.
  conn.query(
    `MATCH (a:Concept {id: $from})-[old:REQUIRES]->(x:Concept), (b:Concept {id: $into}) WHERE x.id <> $into
     MERGE (b)-[q:REQUIRES]->(x) ON CREATE SET q.weight = coalesce(old.weight, 1.0)`,
    pair,
  );
  conn.query(
    `MATCH (x:Concept)-[old:REQUIRES]->(a:Concept {id: $from}), (b:Concept {id: $into}) WHERE x.id <> $into
     MERGE (x)-[q:REQUIRES]->(b) ON CREATE SET q.weight = coalesce(old.weight, 1.0)`,
    pair,
  );
  // Connections keep the stronger of the two strengths.
  conn.query(
    `MATCH (a:Concept {id: $from})-[old:ASSOCIATED]-(x:Concept), (b:Concept {id: $into}) WHERE x.id <> $into
     MERGE (b)-[s:ASSOCIATED]-(x)
     ON CREATE SET s.strength = old.strength, s.coActivations = old.coActivations, s.fusedAt = old.fusedAt, s.lastAt = old.lastAt
     ON MATCH SET s.strength = CASE WHEN old.strength > s.strength THEN old.strength ELSE s.strength END,
                  s.coActivations = s.coActivations + old.coActivations,
                  s.fusedAt = coalesce(s.fusedAt, old.fusedAt)`,
    pair,
  );
  // History: reviews, exposures, notes, credit, projects.
  conn.query("MATCH (r:Review)-[old:OF]->(:Concept {id: $from}), (b:Concept {id: $into}) CREATE (r)-[:OF]->(b) DELETE old", pair);
  conn.query("MATCH (e:Exposure)-[old:OF]->(:Concept {id: $from}), (b:Concept {id: $into}) CREATE (e)-[:OF]->(b) DELETE old", pair);
  conn.query("MATCH (n:Note)-[old:ABOUT]->(:Concept {id: $from}), (b:Concept {id: $into}) MERGE (n)-[:ABOUT]->(b) DELETE old", pair);
  conn.query(
    `MATCH (r:Review)-[old:CREDITED]->(:Concept {id: $from}), (b:Concept {id: $into})
     CREATE (r)-[:CREDITED {fraction: old.fraction, hops: old.hops, stabilityBefore: old.stabilityBefore, stabilityAfter: old.stabilityAfter}]->(b)
     DELETE old`,
    pair,
  );
  conn.query("MATCH (:Concept {id: $from})-[:USED_IN]->(p:Project), (b:Concept {id: $into}) MERGE (b)-[:USED_IN]->(p)", pair);
  // Memory: the stronger memory wins; counts add up.
  conn.query(
    `MATCH (a:Concept {id: $from}), (b:Concept {id: $into})
     WITH a, b, a.stability IS NOT NULL AND (b.stability IS NULL OR a.stability > b.stability) AS takeA
     SET b.reps = coalesce(b.reps, 0) + coalesce(a.reps, 0),
         b.lapses = coalesce(b.lapses, 0) + coalesce(a.lapses, 0),
         b.stability = CASE WHEN takeA THEN a.stability ELSE b.stability END,
         b.difficulty = CASE WHEN takeA THEN a.difficulty ELSE b.difficulty END,
         b.lastReviewedAt = CASE WHEN takeA THEN a.lastReviewedAt ELSE b.lastReviewedAt END,
         b.state = CASE WHEN takeA THEN a.state WHEN b.state = 'new' AND a.state = 'exposed' THEN 'exposed' ELSE b.state END`,
    pair,
  );
  conn.query("MATCH (a:Concept {id: $from}) DETACH DELETE a", pair);
}

/**
 * Tidies the brain on request: move a concept to another domain or topic, rename it, or merge a
 * duplicate into the concept that should stay. Memory and history are kept. All changes of one
 * call succeed together or not at all.
 */
export function reorganize(ctx: Context, input: { changes: Change[] }) {
  const { conn } = ctx;
  if (!input.changes?.length) return { ok: false as const, error: "changes is empty." };
  if (input.changes.length > 30) return { ok: false as const, error: "At most 30 changes per call." };

  try {
    return transaction(conn, () => {
      const done: string[] = [];
      for (const change of input.changes) {
        if (change.op === "move") {
          const concept = findConcept(conn, change.concept);
          if (!concept) throw new Error(`Unknown concept "${change.concept}".`);
          const domain = ensureDomain(conn, change.domain);
          if (!domain.ok) throw new Error(domain.error);
          const topic = ensureTopic(conn, domain.name, change.topic ?? DEFAULT_TOPIC);
          conn.query(
            `MATCH (c:Concept {id: $id})-[old:IN_TOPIC]->(:Topic), (t:Topic {id: $topic})
             DELETE old
             MERGE (c)-[:IN_TOPIC]->(t)`,
            { id: concept.id, topic: topic.id },
          );
          done.push(`moved ${concept.name} to ${domain.name} / ${topic.name}`);
        } else if (change.op === "rename") {
          const concept = findConcept(conn, change.concept);
          if (!concept) throw new Error(`Unknown concept "${change.concept}".`);
          const name = change.name?.trim() || concept.name;
          const clash = findConcept(conn, name);
          if (clash && clash.id !== concept.id) throw new Error(`"${name}" already exists (${clash.id}). Merge them instead.`);
          conn.query("MATCH (c:Concept {id: $id}) SET c.name = $name, c.summary = $summary", {
            id: concept.id,
            name: clip(name, MAX_NAME),
            summary: clip(change.summary?.trim() || concept.summary, MAX_SUMMARY),
          });
          done.push(`renamed ${concept.name}${name !== concept.name ? ` to ${name}` : " (summary)"}`);
        } else if (change.op === "merge") {
          const from = findConcept(conn, change.from);
          const into = findConcept(conn, change.into);
          if (!from || !into) throw new Error(`Unknown concept "${!from ? change.from : change.into}".`);
          if (from.id === into.id) throw new Error(`"${change.from}" and "${change.into}" are already the same concept.`);
          mergeConcepts(ctx, from.id, into.id);
          done.push(`merged ${from.name} into ${into.name}`);
        } else {
          throw new Error(`Unknown op "${(change as { op: string }).op}". Use move, rename or merge.`);
        }
      }
      pruneEmptyAreas(conn);
      return {
        ok: true as const,
        done,
        domains: listDomains(conn).map((domain) => ({ name: domain.name, lobe: domain.lobe, topics: domain.topics })),
      };
    });
  } catch (error) {
    return { ok: false as const, error: `${(error as Error).message} Nothing was changed.` };
  }
}
