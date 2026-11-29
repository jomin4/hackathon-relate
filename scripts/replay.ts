// Rebuilds data/brain.rl by replaying eight weeks of study by a simulated learner.
// Every step calls the same functions the MCP tools call, with a simulated clock,
// so the store holds a real history: sessions, exposures, reviews, credit and connections.
// The learner follows three study paths (backend, AI, frontend) and, on a few days, asks the
// agent to record what came up at work: those concepts, notes and projects are in the store too.
//
//   npm run replay             rebuild the store, print one line per tool call
//   npm run replay -- --quiet  rebuild the store, print the summary only
//
// Stop the Engram server first: the store allows one writer.
import { rmSync } from "node:fs";
import { readBrainState } from "../src/graph/brainState.js";
import { DEFAULT_STORE, openStore } from "../src/graph/db.js";
import { ensureSchema } from "../src/graph/schema.js";
import { findGap, logExposure, newContext, nextQuestion, recordAnswer } from "../src/memory/engine.js";
import type { Grade } from "../src/memory/fsrs.js";
import { remember, summarizeSession } from "../src/memory/knowledge.js";
import { addCurriculum } from "../src/seed/curriculum.js";

const DAYS = 56;
const STEPS_PER_SESSION = 7;
const NEW_PER_SESSION = 2;
const NEW_IN_TOTAL = 58; // the learner has not reached the whole of the three paths yet
/** The field each session stays in, in rotation. */
const AREAS = ["Backend", "AI", "Backend", "Frontend"];

/** What the learner asked the agent to record, by days before today. */
const RECORDED: Record<number, Parameters<typeof remember>[1] & { summary: string }> = {
  40: {
    domain: "AI",
    topic: "Retrieval",
    project: "docs-bot",
    concepts: [
      { name: "Reranking", summary: "Scoring the retrieved passages again with a stronger model and keeping the best.", requires: ["Vector search"] },
      { name: "Hybrid search", summary: "Combining keyword search and vector search in one ranking.", requires: ["Vector search"] },
    ],
    note: "docs-bot: vector search alone missed exact error codes. Adding keyword search fixed it; reranking the top 20 down to 5 cut wrong answers.",
    summary: "Added hybrid search and reranking to the docs bot after vector search missed exact error codes.",
  },
  26: {
    domain: "Backend",
    topic: "Database",
    project: "orders-api",
    concepts: [
      { name: "Outbox pattern", summary: "Writing the event to a table in the same transaction, and publishing it afterwards.", requires: ["Transaction", "Message queue"] },
    ],
    note: "orders-api: an order was saved but its event was lost when the broker was down. The outbox table made the two writes one transaction.",
    summary: "Fixed lost order events in orders-api with an outbox table.",
  },
  9: {
    domain: "Frontend",
    topic: "React",
    project: "admin-console",
    concepts: [
      { name: "Server state cache", summary: "Keeping fetched data in a cache keyed by request, apart from UI state.", requires: ["State", "Fetch and promises"] },
    ],
    note: "admin-console: three components fetched the same user list. A request-keyed cache removed the duplicate requests.",
    summary: "Moved the user list in admin-console to a request-keyed cache.",
  },
};
const DAY = 86_400_000;

const quiet = process.argv.includes("--quiet");
const storePath = process.env.ENGRAM_DB ?? DEFAULT_STORE;
if (storePath !== ":memory:") rmSync(storePath, { recursive: true, force: true });

const { db, conn, path } = openStore(storePath);
ensureSchema(conn);
for (const pack of ["backend", "ai", "frontend"]) addCurriculum(conn, pack);

// Fixed seed: the same learner every run. Only the dates move with today.
let seed = 20261129;
const random = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const say = (text: string) => {
  if (!quiet) console.log(text);
};

const today = new Date();
today.setUTCHours(9, 0, 0, 0);
const tally = { sessions: 0, exposures: 0, answers: 0, forgotten: 0, credited: 0, fused: 0, recorded: 0 };

for (let offset = DAYS; offset >= 0; offset--) {
  const recorded = RECORDED[offset];
  if (offset > 0 && !recorded && random() < 0.3) continue; // a day off
  const ctx = newContext(conn, "replay");
  const area = AREAS[tally.sessions % AREAS.length];
  let clock = new Date(today.getTime() - offset * DAY);
  let introduced = 0;
  tally.sessions++;
  say(`\n== ${clock.toISOString().slice(0, 10)} (${area}) ==`);

  if (recorded) {
    const { summary, ...input } = recorded;
    const result = remember(ctx, input, clock);
    if (!result.ok) throw new Error(result.error);
    tally.recorded += result.created.length;
    say(`remember       ${result.created.map((c) => c.name).join(", ")}  (project ${input.project})`);
    summarizeSession(ctx, { summary }, clock);
    say(`summarize_session  saved`);
  }

  for (let step = 0; step < STEPS_PER_SESSION; step++) {
    clock = new Date(clock.getTime() + 4 * 60_000);
    // Stay in today's field; when nothing is left there, take whatever the graph picks.
    const inArea = nextQuestion(ctx, { area }, clock);
    const next = inArea.mode === "none" ? nextQuestion(ctx, {}, clock) : inArea;
    if (next.mode === "none") break;

    if (next.mode === "introduce") {
      if (introduced >= NEW_PER_SESSION || tally.exposures >= NEW_IN_TOTAL) break;
      introduced++;
      tally.exposures++;
      logExposure(ctx, { concept: next.concept.id, context: "explained by the agent during a study session" }, clock);
      say(`log_exposure   ${next.concept.name}`);
      continue;
    }

    // The simulated learner recalls with the probability the model predicts, a little pessimistic.
    const chance = next.mode === "first_test" ? 0.8 : next.recall * 0.9 + 0.05;
    const recalled = random() < chance;
    const rating: Grade = !recalled ? 1 : next.recall > 0.85 && random() < 0.3 ? 4 : random() < 0.2 ? 2 : 3;
    const learnedPrerequisites = conn.query(
      "MATCH (:Concept {id: $id})-[:REQUIRES]->(p:Concept) WHERE p.stability IS NOT NULL RETURN p.id AS id",
      { id: next.concept.id },
    ).rows.map((row) => String(row.id));
    const alsoRecalled = recalled ? learnedPrerequisites.filter(() => random() < 0.7) : [];

    const result = recordAnswer(ctx, { concept: next.concept.id, rating, alsoRecalled }, clock);
    if (!result.ok) throw new Error(result.error);
    tally.answers++;
    tally.credited += result.credited.length;
    tally.fused += result.fusedNow.length;
    const credit = result.credited.length ? `  credit -> ${result.credited.map((c) => `${c.name} x${c.fraction}`).join(", ")}` : "";
    say(`record_answer  ${next.concept.name}  rating ${rating}  stable ${result.stabilityDays.after}d${credit}`);
    for (const pair of result.fusedNow) say(`               FUSED  ${pair}`);

    if (rating === 1) {
      tally.forgotten++;
      const gap = findGap(ctx, { concept: next.concept.id }, clock);
      if (gap.ok) say(`find_gap       ${gap.message}`);
    }
  }
}

// The last thing the agent did: explain two more concepts that were not tested yet.
const closing = newContext(conn, "replay");
for (let i = 0; i < 2; i++) {
  const next = nextQuestion(closing, {}, today);
  if (next.mode !== "introduce") break;
  logExposure(closing, { concept: next.concept.id, context: "came up while reviewing a pull request" }, today);
  tally.exposures++;
  say(`log_exposure   ${next.concept.name}`);
}

db.checkpoint();

const state = readBrainState(conn);
const learned = state.nodes.filter((node) => node.stability !== null);
const connections = state.edges.filter((edge) => edge.kind === "ASSOCIATED");
console.log(`\nreplay: ${path}`);
console.log(
  `replay: ${tally.sessions} sessions, ${tally.exposures} exposures, ${tally.answers} answers (${tally.forgotten} forgotten), ` +
    `${tally.credited} credits passed to prerequisites`,
);
console.log(
  `replay: ${state.domains.map((domain) => `${domain.name} in the ${domain.lobe} lobe`).join(", ")}; ` +
    `${tally.recorded} concepts recorded on request, with notes in ${conn.query("MATCH (p:Project) RETURN count(p) AS n").rows[0].n} projects`,
);
console.log(
  `replay: ${learned.length} of ${state.nodes.length} concepts learned, ` +
    `${state.nodes.filter((node) => node.state === "consolidated").length} consolidated, ` +
    `${connections.length} connections, ${connections.filter((edge) => edge.fused).length} fused`,
);
