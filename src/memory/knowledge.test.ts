import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_DOMAINS } from "../graph/areas.js";
import { readBrainState } from "../graph/brainState.js";
import { openStore } from "../graph/db.js";
import { ensureSchema, migrate } from "../graph/schema.js";
import { addCurriculum } from "../seed/curriculum.js";
import { findGap, newContext, nextQuestion, recordAnswer } from "./engine.js";
import { recallContext, remember, reorganize, summarizeSession } from "./knowledge.js";

const DAY = 86_400_000;
const T0 = new Date("2026-11-01T09:00:00Z");
const day = (n: number) => new Date(T0.getTime() + n * DAY);

function emptyBrain() {
  const { conn } = openStore(":memory:");
  ensureSchema(conn);
  return newContext(conn, "test");
}
const one = (ctx: ReturnType<typeof emptyBrain>, cypher: string, params = {}) => ctx.conn.query(cypher, params).rows[0];

const RAG = {
  domain: "AI",
  topic: "Retrieval",
  project: "docs-bot",
  concepts: [
    { name: "Embedding", summary: "A vector that places text so similar meanings are close." },
    { name: "Vector search", summary: "Finding the stored embeddings nearest to a query.", requires: ["Embedding"] },
    { name: "RAG", summary: "Retrieving text and putting it in the prompt before answering.", requires: ["Vector search"] },
  ],
  note: "For the docs bot we chose 400-token chunks with overlap because answers were cut mid-sentence.",
};

test("a new brain is empty, and next_question says how to fill it", () => {
  const ctx = emptyBrain();
  const state = readBrainState(ctx.conn, T0);
  assert.equal(state.nodes.length, 0);
  assert.equal(state.domains.length, 0);
  const next = nextQuestion(ctx, {}, T0);
  assert.equal(next.mode, "none");
});

test("remember stores concepts as a graph: domain, topic, prerequisites, note and project", () => {
  const ctx = emptyBrain();
  const result = remember(ctx, RAG, T0);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.created.length, 3);
  assert.deepEqual(result.domain, { name: "AI", lobe: "frontal", isNew: true });

  const row = one(
    ctx,
    `MATCH (c:Concept {name: 'RAG'})-[:IN_TOPIC]->(t:Topic)-[:IN_DOMAIN]->(d:Domain)
     MATCH (c)-[:REQUIRES]->(p:Concept)-[:REQUIRES]->(q:Concept)
     RETURN c.state AS state, c.stability AS stability, t.name AS topic, d.name AS domain, p.name AS p, q.name AS q`,
  );
  assert.equal(row.state, "exposed", "recorded concepts are faint: recording is not recalling");
  assert.equal(row.stability, null);
  assert.deepEqual([row.domain, row.topic, row.p, row.q], ["AI", "Retrieval", "Vector search", "Embedding"]);

  const note = one(
    ctx,
    "MATCH (n:Note)-[:ABOUT]->(c:Concept) MATCH (n)-[:IN_PROJECT]->(p:Project) RETURN count(DISTINCT c) AS about, p.name AS project",
  );
  assert.equal(Number(note.about), 3);
  assert.equal(note.project, "docs-bot");
  assert.equal(Number(one(ctx, "MATCH (:Concept)-[u:USED_IN]->(:Project) RETURN count(u) AS n").n), 3);
});

test("remember reuses a concept the brain already has instead of duplicating it", () => {
  const ctx = emptyBrain();
  remember(ctx, RAG, T0);
  const again = remember(
    ctx,
    { domain: "ai", topic: "Agents", concepts: [{ name: "embedding", summary: "Different words." }, { name: "Agent memory", summary: "Facts kept outside the context window.", requires: ["RAG"] }] },
    day(1),
  );
  assert.ok(again.ok);
  if (!again.ok) return;
  assert.equal(again.domain.isNew, false, "domain names match without regard to case");
  assert.deepEqual(again.reused.map((c) => c.name), ["Embedding"]);
  assert.deepEqual(again.created.map((c) => c.name), ["Agent memory"]);
  assert.equal(Number(one(ctx, "MATCH (c:Concept) RETURN count(c) AS n").n), 4);
  assert.equal(Number(one(ctx, "MATCH (d:Domain) RETURN count(d) AS n").n), 1);
});

test("remember accepts names in any script and refuses a prerequisite loop", () => {
  const ctx = emptyBrain();
  const result = remember(
    ctx,
    {
      domain: "요리",
      concepts: [
        { name: "마이야르 반응", summary: "고온에서 단백질과 당이 반응해 갈색과 풍미가 생긴다.", requires: ["시어링"] },
        { name: "시어링", summary: "센 불로 겉면을 빠르게 익히는 것.", requires: ["마이야르 반응"] },
      ],
    },
    T0,
  );
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.equal(result.created.length, 2);
  assert.ok(result.created.every((c) => /^[a-z0-9-]+$/.test(c.id)), "ids stay ASCII");
  assert.equal(result.skippedBecauseOfLoop?.length, 1);
  assert.equal(Number(one(ctx, "MATCH (:Concept)-[q:REQUIRES]->(:Concept) RETURN count(q) AS n").n), 1);
});

test("each new domain takes the next lobe, and a ninth is refused", () => {
  const ctx = emptyBrain();
  const lobes: string[] = [];
  for (let i = 0; i < MAX_DOMAINS; i++) {
    const result = remember(ctx, { domain: `Field ${i}`, concepts: [{ name: `Concept ${i}`, summary: "A thing." }] }, T0);
    assert.ok(result.ok);
    if (result.ok) lobes.push(result.domain.lobe);
  }
  assert.equal(new Set(lobes).size, MAX_DOMAINS);
  const ninth = remember(ctx, { domain: "One too many", concepts: [{ name: "Extra", summary: "A thing." }] }, T0);
  assert.equal(ninth.ok, false);
  assert.equal(Number(one(ctx, "MATCH (c:Concept {name: 'Extra'}) RETURN count(c) AS n").n), 0);
});

test("a recorded concept is tested next, and recalling it makes it memory", () => {
  const ctx = emptyBrain();
  remember(ctx, RAG, T0);
  const next = nextQuestion(ctx, { area: "AI" }, T0);
  assert.ok(next.mode === "first_test" && next.concept.name === "Embedding", "the one without prerequisites comes first");
  recordAnswer(ctx, { concept: "Embedding", rating: 3 }, T0);
  const after = nextQuestion(ctx, { area: "retrieval" }, T0);
  assert.ok(after.mode === "first_test" && after.concept.name === "Vector search");
});

test("recall_context finds concepts by text, then reads weak prerequisites and notes from the graph", () => {
  const ctx = emptyBrain();
  remember(ctx, RAG, day(0));
  recordAnswer(ctx, { concept: "Embedding", rating: 3 }, day(0));
  recordAnswer(ctx, { concept: "Vector search", rating: 3 }, day(0));
  recordAnswer(ctx, { concept: "RAG", rating: 3 }, day(0));

  // A month later nothing was reviewed: the prerequisites have faded.
  const result = recallContext(newContext(ctx.conn, "other-session"), { task: "improve RAG retrieval for the support bot", project: "support-bot" }, day(30));
  assert.ok(result.ok);
  if (!result.ok || !("notes" in result)) return assert.fail("expected matches");
  const rag = result.concepts.find((c) => c.name === "RAG");
  assert.ok(rag, "RAG is found");
  assert.equal(rag!.level, "shaky");
  assert.deepEqual([...rag!.weakPrerequisites].sort(), ["Embedding", "Vector search"]);
  assert.deepEqual(rag!.usedInProjects, ["docs-bot"]);
  assert.ok((result.notes ?? []).some((note) => note.project === "docs-bot" && note.text.includes("400-token")), "the note from the earlier project comes back");
  assert.match(result.guidance, /Shaky/);
});

test("recall_context matches the text of a note, not only concept names", () => {
  const ctx = emptyBrain();
  remember(ctx, RAG, T0);
  const result = recallContext(ctx, { task: "answers cut mid-sentence overlap" }, T0);
  assert.ok(result.ok && result.concepts.length > 0, "found through the note");
  const nothing = recallContext(ctx, { task: "kubernetes ingress" }, T0);
  assert.ok(nothing.ok && nothing.concepts.length === 0);
});

test("summarize_session reports the session and saves the summary as a note", () => {
  const ctx = emptyBrain();
  assert.match(summarizeSession(ctx, {}, T0).message, /Nothing was recorded/);
  remember(ctx, RAG, T0);
  recordAnswer(ctx, { concept: "Embedding", rating: 3 }, T0);
  recordAnswer(ctx, { concept: "Vector search", rating: 1 }, T0);
  const result = summarizeSession(ctx, { summary: "Learned how RAG is built from embeddings and vector search." }, T0);
  assert.equal(result.explained.length, 3);
  assert.equal(result.answers.length, 2);
  assert.deepEqual(result.forgotten, ["Vector search"]);
  assert.equal(result.summarySaved, true);
  const note = one(ctx, "MATCH (n:Note {kind: 'summary'})-[:ABOUT]->(c:Concept) RETURN count(c) AS about");
  assert.equal(Number(note.about), 3);
});

test("reorganize moves, renames and merges without losing memory or history", () => {
  const ctx = emptyBrain();
  remember(ctx, RAG, T0);
  remember(ctx, { domain: "Search", concepts: [{ name: "Similarity search", summary: "Nearest vectors to a query." }] }, T0);
  recordAnswer(ctx, { concept: "Similarity search", rating: 3 }, T0);

  const result = reorganize(ctx, {
    changes: [
      { op: "merge", from: "Similarity search", into: "Vector search" },
      { op: "rename", concept: "RAG", name: "Retrieval-augmented generation" },
      { op: "move", concept: "Embedding", domain: "AI", topic: "Foundations" },
    ],
  });
  assert.ok(result.ok, result.ok ? "" : result.error);
  if (!result.ok) return;
  assert.deepEqual(result.domains.map((d) => d.name), ["AI"], "the emptied Search domain is removed and its lobe freed");

  const merged = one(ctx, "MATCH (c:Concept {name: 'Vector search'}) OPTIONAL MATCH (r:Review)-[:OF]->(c) RETURN c.stability AS s, c.state AS state, count(r) AS reviews");
  assert.ok(Number(merged.s) > 0, "the memory of the duplicate is kept");
  assert.equal(merged.state, "learning");
  assert.equal(Number(merged.reviews), 1);
  assert.equal(Number(one(ctx, "MATCH (c:Concept) RETURN count(c) AS n").n), 3);
  assert.equal(one(ctx, "MATCH (:Concept {name: 'Embedding'})-[:IN_TOPIC]->(t) RETURN t.name AS topic").topic, "Foundations");
  assert.equal(Number(one(ctx, "MATCH (:Concept {name: 'Retrieval-augmented generation'})-[:REQUIRES]->(p) RETURN count(p) AS n").n), 1);
});

test("reorganize changes nothing when one change is invalid", () => {
  const ctx = emptyBrain();
  remember(ctx, RAG, T0);
  const result = reorganize(ctx, { changes: [{ op: "rename", concept: "RAG", name: "Renamed" }, { op: "move", concept: "No such concept", domain: "AI" }] });
  assert.equal(result.ok, false);
  assert.equal(Number(one(ctx, "MATCH (c:Concept {name: 'RAG'}) RETURN count(c) AS n").n), 1);
});

test("curriculum packs load side by side, each in its own lobe", () => {
  const ctx = emptyBrain();
  assert.ok(addCurriculum(ctx.conn, "backend").ok);
  const ai = addCurriculum(ctx.conn, "ai");
  assert.ok(ai.ok && ai.lobe === "temporal");
  assert.equal(addCurriculum(ctx.conn, "nope").ok, false);
  const state = readBrainState(ctx.conn, T0);
  assert.deepEqual(state.domains.map((d) => d.name), ["Backend", "AI"]);
  assert.ok(state.nodes.every((node) => node.domain && node.topic));
  // The engine still walks prerequisite chains inside a pack.
  recordAnswer(ctx, { concept: "ai-token", rating: 2 }, T0);
  const gap = findGap(ctx, { concept: "ai-embedding" }, T0);
  assert.ok(gap.ok && gap.gaps[0]?.concept.id === "ai-token");
});

test("a store from the first schema is migrated: regions become topics of Backend", () => {
  const { conn } = openStore(":memory:");
  conn.query("CREATE (:Region {name: 'Database', description: 'Storing data'}), (:Region {name: 'Network', description: ''})");
  conn.query(
    `MATCH (d:Region {name: 'Database'}), (n:Region {name: 'Network'})
     CREATE (:Concept {id: 'db-index', name: 'Index', summary: 's', state: 'learning', stability: 5.0, reps: 2})-[:IN_REGION]->(d),
            (:Concept {id: 'net-tcp', name: 'TCP', summary: 's', state: 'new', reps: 0})-[:IN_REGION]->(n)`,
  );
  ensureSchema(conn);
  const state = readBrainState(conn, T0);
  assert.deepEqual(state.domains.map((d) => [d.name, d.topics]), [["Backend", ["Database", "Network"]]]);
  const index = state.nodes.find((node) => node.id === "db-index")!;
  assert.deepEqual([index.domain, index.topic, index.stability], ["Backend", "Database", 5]);
  assert.equal(Number(conn.query("MATCH (r:Region) RETURN count(r) AS n").rows[0].n), 0);
  assert.equal(migrate(conn), 2, "a second start finds the current version and changes nothing");
});

test("recall_context leaves out concepts that only share a passing word, and finds plural forms", () => {
  const ctx = emptyBrain();
  addCurriculum(ctx.conn, "backend");
  const result = recallContext(ctx, { task: "add retries to the call between two services on the server" }, T0);
  assert.ok(result.ok);
  const names = result.concepts.map((c) => c.name);
  assert.ok(names.includes("Retry with backoff"), `"retries" finds "Retry": ${names.join(", ")}`);
  assert.ok(!names.includes("SQL joins"), "a concept that only shares the word 'on' is not returned");
});

test("remember reports a likely duplicate, but not siblings or names that share one common word", () => {
  const ctx = emptyBrain();
  addCurriculum(ctx.conn, "backend");
  const result = remember(
    ctx,
    {
      domain: "AI",
      concepts: [
        { name: "Model Context Protocol", summary: "A standard way for an agent to call tools on a server." },
        { name: "MCP tool", summary: "A function a server exposes." },
        { name: "MCP prompt", summary: "A ready-made instruction a server offers." },
        { name: "Row lock", summary: "Blocking other writers of a row." },
      ],
    },
    T0,
  );
  assert.ok(result.ok);
  if (!result.ok) return;
  const flagged = (result.possibleDuplicates ?? []).map((entry) => entry.name);
  assert.deepEqual(flagged, ["Row lock"], "only the concept that resembles Row locking is flagged");
});
