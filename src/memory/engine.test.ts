import assert from "node:assert/strict";
import { test } from "node:test";
import { openStore } from "../graph/db.js";
import { FUSE_THRESHOLD } from "../graph/recall.js";
import { ensureSchema } from "../graph/schema.js";
import { loadCurriculum } from "../seed/curriculum.js";
import { findGap, logExposure, newContext, nextQuestion, recordAnswer } from "./engine.js";
import { lapseStability, retrievability, review } from "./fsrs.js";

const DAY = 86_400_000;
const T0 = new Date("2026-11-01T09:00:00Z");
const day = (n: number) => new Date(T0.getTime() + n * DAY);

function freshBrain() {
  const { conn } = openStore(":memory:");
  ensureSchema(conn);
  loadCurriculum(conn);
  return newContext(conn, "test");
}

const one = (ctx: ReturnType<typeof freshBrain>, cypher: string, params = {}) => ctx.conn.query(cypher, params).rows[0];

test("FSRS: recall is 90% when the elapsed time equals the stability", () => {
  assert.ok(Math.abs(retrievability(10, 10) - 0.9) < 1e-9);
});

test("FSRS: a good review raises stability, forgetting never does", () => {
  const first = review(null, 3, 0);
  const second = review(first, 3, first.stability);
  assert.ok(second.stability > first.stability);
  assert.ok(lapseStability(second, 0.5) <= second.stability);
});

test("log_exposure turns a new concept into an exposed one without memory strength", () => {
  const ctx = freshBrain();
  const result = logExposure(ctx, { concept: "db-index", context: "explained while tuning a query" }, T0);
  assert.equal(result.ok, true);
  const row = one(ctx, "MATCH (c:Concept {id: 'db-index'}) RETURN c.state AS state, c.stability AS stability");
  assert.equal(row.state, "exposed");
  assert.equal(row.stability, null);
  assert.equal(Number(one(ctx, "MATCH (:Session)-[:HAS]->(e:Exposure)-[:OF]->(:Concept {id:'db-index'}) RETURN count(e) AS n").n), 1);
});

test("log_exposure creates a concept the brain does not have, and refuses one without a region", () => {
  const ctx = freshBrain();
  const refused = logExposure(ctx, { concept: "Write-ahead log" }, T0);
  assert.equal(refused.ok, false);
  const created = logExposure(
    ctx,
    { concept: "Write-ahead log", domain: "Backend", topic: "Database", summary: "Changes are logged before they are applied.", requires: ["db-transaction"] },
    T0,
  );
  assert.equal(created.ok && created.created, true);
  const row = one(ctx, "MATCH (c:Concept {name: 'Write-ahead log'})-[:REQUIRES]->(p) RETURN p.id AS p, c.state AS state");
  assert.equal(row.p, "db-transaction");
  assert.equal(row.state, "exposed");
});

test("record_answer writes a review and gives the concept a memory", () => {
  const ctx = freshBrain();
  const result = recordAnswer(ctx, { concept: "db-relational-model", rating: 3, question: "What is a foreign key?" }, T0);
  assert.equal(result.ok, true);
  const row = one(ctx, "MATCH (r:Review)-[:OF]->(c:Concept {id:'db-relational-model'}) RETURN c.stability AS s, c.reps AS reps, c.state AS state, r.rating AS rating");
  assert.ok(Number(row.s) > 0);
  assert.equal(Number(row.reps), 1);
  assert.equal(row.state, "learning");
  assert.equal(Number(row.rating), 3);
});

test("record_answer passes partial credit down REQUIRES edges, halving per hop", () => {
  const ctx = freshBrain();
  // db-btree -> db-index -> db-relational-model
  recordAnswer(ctx, { concept: "db-relational-model", rating: 3 }, day(0));
  recordAnswer(ctx, { concept: "db-index", rating: 3 }, day(0));
  const before = one(ctx, "MATCH (c:Concept {id:'db-relational-model'}) RETURN c.stability AS s").s as number;

  const result = recordAnswer(ctx, { concept: "db-btree", rating: 3 }, day(6));
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const byId = Object.fromEntries(result.credited.map((c) => [c.id, c]));
  assert.equal(byId["db-index"].fraction, 0.5);
  assert.equal(byId["db-relational-model"].fraction, 0.25);

  const after = one(ctx, "MATCH (c:Concept {id:'db-relational-model'}) RETURN c.stability AS s").s as number;
  assert.ok(after > before, "the prerequisite two hops away got more stable");
  const edge = one(ctx, "MATCH (:Review)-[k:CREDITED]->(:Concept {id:'db-relational-model'}) RETURN k.fraction AS f, k.hops AS hops");
  assert.equal(edge.f, 0.25);
  assert.equal(Number(edge.hops), 2);
});

test("record_answer gives no credit to prerequisites that were never learned, and none on a wrong answer", () => {
  const ctx = freshBrain();
  const unlearned = recordAnswer(ctx, { concept: "db-index", rating: 3 }, day(0));
  assert.ok(unlearned.ok && unlearned.credited.length === 0);
  recordAnswer(ctx, { concept: "db-relational-model", rating: 3 }, day(0));
  const wrong = recordAnswer(ctx, { concept: "db-index", rating: 1 }, day(5));
  assert.ok(wrong.ok && wrong.credited.length === 0);
});

test("concepts recalled together grow a connection that fuses once, past the threshold", () => {
  const ctx = freshBrain();
  recordAnswer(ctx, { concept: "net-tcp", rating: 3 }, day(0));
  let fusedEvents = 0;
  let strength = 0;
  for (let i = 1; i <= 8; i++) {
    const result = recordAnswer(ctx, { concept: "net-http", rating: 3, alsoRecalled: ["net-tcp"] }, day(i * 3));
    assert.equal(result.ok, true);
    if (!result.ok) return;
    const link = result.connections.find((c) => c.id === "net-tcp")!;
    assert.ok(link.strength >= strength, "strength never falls on a joint recall");
    strength = link.strength;
    fusedEvents += result.fusedNow.length;
  }
  assert.ok(strength >= FUSE_THRESHOLD);
  assert.equal(fusedEvents, 1, "the fusion is reported exactly once");
  const row = one(ctx, "MATCH (:Concept {id:'net-http'})-[s:ASSOCIATED]-(:Concept {id:'net-tcp'}) RETURN count(s) AS n, max(s.fusedAt) IS NOT NULL AS fused");
  assert.equal(Number(row.n), 1, "one connection, whichever direction it was written in");
  assert.equal(row.fused, true);
});

test("next_question prefers the fading concept whose recall refreshes fading prerequisites", () => {
  const ctx = freshBrain();
  for (const id of ["db-relational-model", "db-index", "db-btree", "net-tcp"]) recordAnswer(ctx, { concept: id, rating: 3 }, day(0));
  const result = nextQuestion(ctx, {}, day(30));
  assert.equal(result.ok, true);
  if (result.mode === "none") assert.fail("something should be due");
  assert.equal(result.mode, "review");
  assert.equal(result.concept.id, "db-btree");
  assert.deepEqual([...result.alsoRefreshes].sort(), ["Index", "Relational model"]);
});

test("next_question moves from review to first test to introducing a ready concept", () => {
  const ctx = freshBrain();
  const start = nextQuestion(ctx, { area: "Network" }, day(0));
  assert.ok(start.mode === "introduce", "an empty brain starts with a concept that has no prerequisites");
  if (start.mode !== "introduce") return;
  assert.equal(start.prerequisites.length, 0);

  logExposure(ctx, { concept: start.concept.id }, day(0));
  const afterExposure = nextQuestion(ctx, { area: "Network" }, day(0));
  assert.ok(afterExposure.mode === "first_test" && afterExposure.concept.id === start.concept.id);

  recordAnswer(ctx, { concept: start.concept.id, rating: 3 }, day(0));
  const later = nextQuestion(ctx, { area: "Network" }, day(0));
  assert.ok(later.mode === "introduce" && later.concept.id !== start.concept.id);
});

test("find_gap returns the weakest prerequisite with the path that leads to it", () => {
  const ctx = freshBrain();
  recordAnswer(ctx, { concept: "db-relational-model", rating: 3 }, day(0));
  // Rating 2 passes no credit down, so the oldest prerequisite keeps fading.
  recordAnswer(ctx, { concept: "db-transaction", rating: 2 }, day(20));
  recordAnswer(ctx, { concept: "db-acid", rating: 2 }, day(20));
  // db-isolation-levels -> db-acid -> db-transaction -> db-relational-model
  const result = findGap(ctx, { concept: "db-isolation-levels" }, day(21));
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.gaps[0].concept.id, "db-relational-model");
  assert.equal(result.gaps[0].path, "Isolation levels -> ACID -> Transaction -> Relational model");
  assert.equal(result.gaps[0].hops, 3);
});

test("a failed write leaves the brain unchanged", () => {
  const ctx = freshBrain();
  const result = recordAnswer(ctx, { concept: "no-such-concept", rating: 3 }, T0);
  assert.equal(result.ok, false);
  assert.equal(Number(one(ctx, "MATCH (r:Review) RETURN count(r) AS n").n), 0);
});

test("a prerequisite recalled only with difficulty does not open the next concept", () => {
  const ctx = freshBrain();
  // net-http requires net-tcp.
  recordAnswer(ctx, { concept: "net-tcp", rating: 2 }, day(0));
  const fragile = nextQuestion(ctx, { area: "Network" }, day(0));
  assert.ok(fragile.mode !== "none" && fragile.concept.id !== "net-http", "HTTP stays closed while TCP is fragile");

  recordAnswer(ctx, { concept: "net-tcp", rating: 3 }, day(1));
  const row = one(ctx, "MATCH (c:Concept {id:'net-tcp'}) RETURN c.stability AS s");
  assert.ok(Number(row.s) >= 2);
  logExposure(ctx, { concept: "net-http" }, day(1));
  const solid = nextQuestion(ctx, { area: "Network" }, day(1));
  assert.ok(solid.mode === "first_test" && solid.concept.id === "net-http", "HTTP opens once TCP is solid");
});

test("find_gap reports a fragile prerequisite even right after it was reviewed", () => {
  const ctx = freshBrain();
  recordAnswer(ctx, { concept: "net-tcp", rating: 2 }, day(0));
  const result = findGap(ctx, { concept: "net-http" }, day(0));
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.gaps[0].concept.id, "net-tcp");
  assert.match(result.gaps[0].why, /^fragile/);

  const solidCtx = freshBrain();
  recordAnswer(solidCtx, { concept: "net-tcp", rating: 3 }, day(0));
  const none = findGap(solidCtx, { concept: "net-http" }, day(0));
  assert.ok(none.ok && none.gaps.length === 0);
  assert.ok(none.ok && none.message.startsWith("Every prerequisite"));
});
