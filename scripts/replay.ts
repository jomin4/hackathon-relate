// Rebuilds data/brain.rl by replaying eight weeks of study by a simulated learner.
// Every step calls the same functions the MCP tools call, with a simulated clock,
// so the store holds a real history: sessions, exposures, reviews, credit and connections.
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
import { loadCurriculum } from "../src/seed/curriculum.js";

const DAYS = 56;
const STEPS_PER_SESSION = 7;
const NEW_PER_SESSION = 2;
const NEW_IN_TOTAL = 44; // the learner has not reached the whole curriculum yet
const DAY = 86_400_000;

const quiet = process.argv.includes("--quiet");
const storePath = process.env.ENGRAM_DB ?? DEFAULT_STORE;
if (storePath !== ":memory:") rmSync(storePath, { recursive: true, force: true });

const { db, conn, path } = openStore(storePath);
ensureSchema(conn);
loadCurriculum(conn);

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
const tally = { sessions: 0, exposures: 0, answers: 0, forgotten: 0, credited: 0, fused: 0 };

for (let offset = DAYS; offset >= 0; offset--) {
  if (offset > 0 && random() < 0.3) continue; // a day off
  const ctx = newContext(conn, "replay");
  let clock = new Date(today.getTime() - offset * DAY);
  let introduced = 0;
  tally.sessions++;
  say(`\n== ${clock.toISOString().slice(0, 10)} ==`);

  for (let step = 0; step < STEPS_PER_SESSION; step++) {
    clock = new Date(clock.getTime() + 4 * 60_000);
    const next = nextQuestion(ctx, {}, clock);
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
  `replay: ${learned.length} of ${state.nodes.length} concepts learned, ` +
    `${state.nodes.filter((node) => node.state === "consolidated").length} consolidated, ` +
    `${connections.length} connections, ${connections.filter((edge) => edge.fused).length} fused`,
);
