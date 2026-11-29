// Writes the sample brains the hub gallery shows until a real hub server exists.
// Each one is a simulated learner run through the same functions the MCP tools call,
// on an in-memory Relate store, then saved as the snapshot a "publish" would upload:
// concepts, connections and memory strength, without questions, answers or notes.
//
//   npm run hub:samples    rewrites web/public/hub-data/*.json
//
// The clock is fixed, so the files only change when the engine or this script changes.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readBrainState } from "../src/graph/brainState.js";
import { openStore } from "../src/graph/db.js";
import { ensureSchema } from "../src/graph/schema.js";
import { logExposure, newContext, nextQuestion, recordAnswer } from "../src/memory/engine.js";
import type { Grade } from "../src/memory/fsrs.js";
import { addCurriculum } from "../src/seed/curriculum.js";

const DAY = 86_400_000;
const TODAY = new Date("2026-11-30T09:00:00Z");
const out = resolve(dirname(fileURLToPath(import.meta.url)), "..", "web", "public", "hub-data");

type Learner = {
  id: string;
  name: string;
  tagline: string;
  seed: number;
  /** How long they have been studying, and how often they skip a day. */
  days: number;
  dayOff: number;
  stepsPerSession: number;
  newPerSession: number;
  newInTotal: number;
  /** The study paths in their brain. */
  packs: string[];
  /** Domains or topics they study, in rotation. Empty means whatever the graph picks. */
  regions: string[];
  /** Added to the chance of recalling: a careful learner is above zero. */
  skill: number;
  /** Days since they last opened a session: an abandoned brain fades. */
  idleDays: number;
};

const LEARNERS: Learner[] = [
  { id: "nova", name: "Nova", tagline: "Twelve weeks across backend, AI and frontend", seed: 11, days: 84, dayOff: 0.2, stepsPerSession: 9, newPerSession: 2, newInTotal: 84, packs: ["backend", "ai", "frontend"], regions: ["Backend", "AI", "Frontend"], skill: 0.05, idleDays: 0 },
  { id: "quark", name: "Quark", tagline: "Databases first, everything else later", seed: 23, days: 42, dayOff: 0.3, stepsPerSession: 7, newPerSession: 2, newInTotal: 22, packs: ["backend"], regions: ["Database"], skill: 0, idleDays: 1 },
  { id: "lumen", name: "Lumen", tagline: "Building a RAG bot at work", seed: 37, days: 35, dayOff: 0.25, stepsPerSession: 7, newPerSession: 2, newInTotal: 18, packs: ["ai"], regions: [], skill: 0.05, idleDays: 0 },
  { id: "ember", name: "Ember", tagline: "Started React two weeks ago", seed: 41, days: 14, dayOff: 0.35, stepsPerSession: 5, newPerSession: 2, newInTotal: 13, packs: ["frontend"], regions: [], skill: -0.05, idleDays: 0 },
  { id: "atlas", name: "Atlas", tagline: "Backend engineer learning agents", seed: 59, days: 49, dayOff: 0.3, stepsPerSession: 7, newPerSession: 2, newInTotal: 34, packs: ["backend", "ai"], regions: ["Concurrency", "AI", "Database"], skill: -0.05, idleDays: 2 },
  { id: "sable", name: "Sable", tagline: "Has not reviewed in a month", seed: 67, days: 40, dayOff: 0.3, stepsPerSession: 7, newPerSession: 2, newInTotal: 30, packs: ["backend", "frontend"], regions: [], skill: 0, idleDays: 30 },
  { id: "juno", name: "Juno", tagline: "Full-stack interview prep", seed: 73, days: 28, dayOff: 0.15, stepsPerSession: 9, newPerSession: 3, newInTotal: 40, packs: ["backend", "frontend"], regions: ["Architecture", "Frontend", "Network", "Database"], skill: 0.1, idleDays: 0 },
  { id: "pixel", name: "Pixel", tagline: "Ten minutes a day, every day", seed: 89, days: 70, dayOff: 0.05, stepsPerSession: 4, newPerSession: 1, newInTotal: 44, packs: ["ai", "frontend", "backend"], regions: ["AI", "Frontend", "Backend"], skill: 0.05, idleDays: 0 },
  { id: "orbit", name: "Orbit", tagline: "First session", seed: 97, days: 2, dayOff: 0, stepsPerSession: 6, newPerSession: 3, newInTotal: 6, packs: ["ai"], regions: [], skill: 0, idleDays: 0 },
];

function simulate(learner: Learner) {
  const { conn } = openStore(":memory:");
  ensureSchema(conn);
  for (const pack of learner.packs) addCurriculum(conn, pack);

  let seed = learner.seed;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  let exposures = 0;
  let session = 0;
  for (let offset = learner.days + learner.idleDays; offset >= learner.idleDays; offset--) {
    if (offset > learner.idleDays && random() < learner.dayOff) continue;
    const ctx = newContext(conn, "hub-sample");
    const region = learner.regions.length ? learner.regions[session % learner.regions.length] : undefined;
    session++;
    let clock = new Date(TODAY.getTime() - offset * DAY);
    let introduced = 0;

    for (let step = 0; step < learner.stepsPerSession; step++) {
      clock = new Date(clock.getTime() + 4 * 60_000);
      const inArea = nextQuestion(ctx, { area: region }, clock);
      const next = inArea.mode === "none" && region ? nextQuestion(ctx, {}, clock) : inArea;
      if (next.mode === "none") break;
      if (next.mode === "introduce") {
        if (introduced >= learner.newPerSession || exposures >= learner.newInTotal) break;
        introduced++;
        exposures++;
        logExposure(ctx, { concept: next.concept.id }, clock);
        continue;
      }
      const chance = (next.mode === "first_test" ? 0.8 : next.recall * 0.9 + 0.05) + learner.skill;
      const recalled = random() < chance;
      const rating: Grade = !recalled ? 1 : next.recall > 0.85 && random() < 0.3 ? 4 : random() < 0.2 ? 2 : 3;
      const prerequisites = conn
        .query("MATCH (:Concept {id: $id})-[:REQUIRES]->(p:Concept) WHERE p.stability IS NOT NULL RETURN p.id AS id", { id: next.concept.id })
        .rows.map((row) => String(row.id));
      const result = recordAnswer(
        ctx,
        { concept: next.concept.id, rating, alsoRecalled: recalled ? prerequisites.filter(() => random() < 0.7) : [] },
        clock,
      );
      if (!result.ok) throw new Error(result.error);
    }
  }
  return readBrainState(conn, TODAY);
}

mkdirSync(out, { recursive: true });
const index = LEARNERS.map((learner) => {
  const state = simulate(learner);
  const learned = state.nodes.filter((node) => node.stability !== null);
  const connections = state.edges.filter((edge) => edge.kind === "ASSOCIATED");
  const domains = state.domains.map((domain) => ({
    name: domain.name,
    color: domain.color,
    concepts: state.nodes.filter((node) => node.domain === domain.name).length,
    learned: learned.filter((node) => node.domain === domain.name).length,
  }));
  // Numbers are rounded: the snapshot is for looking at, not for restoring a brain.
  const snapshot = {
    at: state.at,
    domains: state.domains,
    nodes: state.nodes.map((node) => ({
      ...node,
      stability: node.stability === null ? null : Number(node.stability.toFixed(2)),
      retrievability: Number(node.retrievability.toFixed(3)),
    })),
    edges: state.edges.map((edge) => ({ ...edge, strength: Number(edge.strength.toFixed(3)) })),
  };
  writeFileSync(resolve(out, `${learner.id}.json`), JSON.stringify(snapshot));
  const entry = {
    id: learner.id,
    name: learner.name,
    tagline: learner.tagline,
    sample: true,
    publishedAt: new Date(TODAY.getTime() - learner.idleDays * DAY).toISOString(),
    concepts: state.nodes.length,
    learned: learned.length,
    consolidated: state.nodes.filter((node) => node.state === "consolidated").length,
    recall: learned.length ? Number((learned.reduce((sum, node) => sum + node.retrievability, 0) / learned.length).toFixed(2)) : 0,
    connections: connections.length,
    fused: connections.filter((edge) => edge.fused).length,
    domains,
  };
  console.log(
    `hub: ${entry.id.padEnd(6)} ${String(entry.learned).padStart(2)} learned, ${String(entry.connections).padStart(2)} connections, ` +
      `${String(entry.fused).padStart(2)} fused, mean recall ${Math.round(entry.recall * 100)}%`,
  );
  return entry;
});
writeFileSync(resolve(out, "index.json"), JSON.stringify(index, null, 2) + "\n");
console.log(`hub: wrote ${index.length} sample brains to ${out}`);
