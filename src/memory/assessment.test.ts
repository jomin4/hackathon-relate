import assert from "node:assert/strict";
import { test } from "node:test";
import { openStore } from "../graph/db.js";
import { readBrainState } from "../graph/brainState.js";
import { ensureSchema } from "../graph/schema.js";
import { gradeFromPoints } from "./assessment.js";
import { findGap, newContext, nextQuestion, recordAnswer } from "./engine.js";
import { recallContext, remember, summarizeSession } from "./knowledge.js";

const DAY = 86_400_000;
const T0 = new Date("2026-11-01T09:00:00Z");
const day = (n: number) => new Date(T0.getTime() + n * DAY);

function brain() {
  const { conn } = openStore(":memory:");
  ensureSchema(conn);
  const ctx = newContext(conn, "test");
  remember(
    ctx,
    {
      domain: "Backend",
      topic: "Network",
      concepts: [
        { name: "HTTP", summary: "A request/response protocol." },
        {
          name: "REST",
          summary: "Modelling an API as resources acted on by HTTP methods.",
          requires: ["HTTP"],
          question: "How do you design read, create and cancel for orders, and what does a missing order return?",
          key_points: ["resource URLs like /orders/{id}", "GET to read, POST to create", "DELETE or a state change to cancel", "404 for a missing order"],
        },
      ],
    },
    T0,
  );
  return ctx;
}
const one = (ctx: ReturnType<typeof brain>, cypher: string, params = {}) => ctx.conn.query(cypher, params).rows[0];
const pts = (...met: boolean[]) => met.map((value, index) => ({ point: `point ${index + 1}`, met: value }));

test("the grade comes from the checked points, not from the agent's impression", () => {
  assert.equal(gradeFromPoints(pts(true, true, true)), 3);
  assert.equal(gradeFromPoints(pts(true, true, true), 1), 2, "a hint costs a grade");
  assert.equal(gradeFromPoints(pts(true, true, false, false)), 2, "half the points");
  assert.equal(gradeFromPoints(pts(true, false, false)), 1);
  assert.equal(gradeFromPoints(pts(false, false)), 1);
  assert.equal(gradeFromPoints(pts(true, true), 0, 4), 4, "instant full recall may be lifted to 4");
  assert.equal(gradeFromPoints(pts(true, false, false), 0, 4), 1, "a claimed 4 cannot lift a failed rubric");
  assert.equal(gradeFromPoints(pts(true, true, true), 0, 2), 2, "the agent may lower the grade");
});

test("remember keeps a question with its key points, and next_question hands it back", () => {
  const ctx = brain();
  recordAnswer(ctx, { concept: "HTTP", points: pts(true, true), question: "What is HTTP?" }, T0);
  const next = nextQuestion(ctx, {}, T0);
  if (next.mode !== "first_test") return assert.fail("REST should be tested next");
  assert.equal(next.concept.name, "REST");
  assert.ok(next.storedQuestion && next.storedQuestion.keyPoints.length === 4);
  assert.equal(next.storedQuestion!.askedTimes, 0, "writing a question down is not asking it");
});

test("record_answer with a rubric: lenient rating is overridden, missed points and the question are kept", () => {
  const ctx = brain();
  recordAnswer(ctx, { concept: "HTTP", points: pts(true, true), question: "What is HTTP?" }, T0);
  const result = recordAnswer(
    ctx,
    {
      concept: "REST",
      rating: 3, // the agent felt generous
      question: "How do you design read, create and cancel for orders, and what does a missing order return?",
      answer: "Get, Post, Post, 403?",
      points: [
        { point: "resource URLs like /orders/{id}", met: false },
        { point: "GET to read, POST to create", met: true },
        { point: "DELETE or a state change to cancel", met: false },
        { point: "404 for a missing order", met: false },
      ],
      misconception: { belief: "A missing resource returns 403", correction: "404 means not found; 403 means it exists but access is refused." },
    },
    T0,
  );
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.equal(result.rating, 1, "one point of four is a fail whatever the agent claimed");
  assert.deepEqual(result.graded, { by: "rubric", met: 1, of: 4, hints: 0, missed: ["resource URLs like /orders/{id}", "DELETE or a state change to cancel", "404 for a missing order"] });
  assert.equal(result.credited.length, 0, "a failed answer passes no credit down");
  assert.equal(result.misconceptionRecorded?.times, 1);

  const review = one(ctx, "MATCH (r:Review)-[:OF]->(:Concept {name: 'REST'}) RETURN r.gradedBy AS by, r.rating AS rating, r.points AS points");
  assert.equal(review.by, "rubric");
  assert.equal(Number(review.rating), 1);
  assert.equal(JSON.parse(String(review.points)).length, 4);
  const question = one(ctx, "MATCH (:Concept {name: 'REST'})-[:HAS_QUESTION]->(q:Question) RETURN count(q) AS n, max(q.asked) AS asked");
  assert.deepEqual([Number(question.n), Number(question.asked)], [1, 1], "the same question is reused, and now counted as asked");
});

test("a misconception stays open, is handed to the agent, and closes when an answer shows it is gone", () => {
  const ctx = brain();
  recordAnswer(ctx, { concept: "HTTP", points: pts(true, true) }, T0);
  recordAnswer(ctx, { concept: "REST", points: pts(true, false, false), misconception: { belief: "A missing resource returns 403" } }, T0);
  recordAnswer(ctx, { concept: "REST", points: pts(true, false, false), misconception: { belief: "a missing resource  returns 403" } }, day(1));
  assert.equal(Number(one(ctx, "MATCH (m:Misconception) RETURN count(m) AS n, max(m.times) AS times").times), 2, "seen again counts up, not a second node");

  assert.equal(readBrainState(ctx.conn, day(1)).nodes.find((node) => node.name === "REST")!.misconceptions, 1);
  const next = nextQuestion(ctx, {}, day(3));
  if (next.mode === "none") return assert.fail("REST should be due");
  assert.equal(next.concept.name, "REST");
  assert.equal(next.openMisconceptions?.[0].belief, "A missing resource returns 403");
  assert.deepEqual(next.missedLastTime, ["point 2", "point 3"]);
  const gap = findGap(ctx, { concept: "REST" }, day(3));
  assert.ok(gap.ok && gap.openMisconceptions?.length === 1);
  const context = recallContext(ctx, { task: "design a REST endpoint" }, day(3));
  assert.ok(context.ok && /wrong beliefs/.test(context.guidance) && context.concepts.find((c) => c.name === "REST")!.misconceptions.length === 1);

  const fixed = recordAnswer(ctx, { concept: "REST", points: pts(true, true, true), resolved: [next.openMisconceptions![0].id] }, day(3));
  assert.ok(fixed.ok && fixed.misconceptionsCorrected?.length === 1 && !fixed.openMisconceptions);
  assert.equal(readBrainState(ctx.conn, day(3)).nodes.find((node) => node.name === "REST")!.misconceptions, 0);
  const summary = summarizeSession(ctx, {}, day(3));
  assert.deepEqual(summary.misconceptions, [{ concept: "REST", belief: "A missing resource returns 403", corrected: true }]);
});

test("a rating alone still works and says the grade was not checked", () => {
  const ctx = brain();
  const result = recordAnswer(ctx, { concept: "HTTP", rating: 3 }, T0);
  assert.ok(result.ok && result.graded.by === "rating");
  assert.equal(recordAnswer(ctx, { concept: "HTTP" }, T0).ok, false, "neither points nor a rating is refused");
});
