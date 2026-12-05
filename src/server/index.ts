// Engram server: one process owns the Relate store and serves both surfaces.
//   npm run mcp    MCP tools on stdio (for a coding agent) + the view API over HTTP
//   npm run view   the view API over HTTP only (no agent needed)
//   npm run view -- data/other.rl --open   view another brain file and open the browser
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readBrainState } from "../graph/brainState.js";
import { DEFAULT_STORE, openStore, resolveStore } from "../graph/db.js";
import { DUE_BELOW } from "../graph/recall.js";
import { SCHEMA_VERSION, ensureSchema, storedVersion } from "../graph/schema.js";
import { findGap, logExposure, newContext, nextQuestion, recordAnswer } from "../memory/engine.js";
import type { Grade } from "../memory/fsrs.js";
import { recallContext, remember, reorganize, summarizeSession } from "../memory/knowledge.js";
import { readDigest } from "../hooks/digest.js";
import { hubUrl, publishBrain, readReceipt, unpublishBrain } from "../memory/publish.js";
import { addCurriculum } from "../seed/curriculum.js";
import { PACKS } from "../seed/packs.js";
import { startHttp, viewIsBuilt } from "./http.js";

const viewOnly = process.argv.includes("--view");

// A brain file can be named on the command line: npm run view -- data/my-brain.local.rl
const requested = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
if (requested && !existsSync(resolveStore(requested))) {
  // Opening would create an empty brain there, which is not what "view this file" means.
  console.error(`engram: no brain file at ${resolveStore(requested)}`);
  process.exit(1);
}

// An open store cannot be copied (the file is locked), so a copy is taken before opening.
// It is kept only if the store turns out to need a migration.
const target = resolveStore(requested ?? process.env.ENGRAM_DB ?? DEFAULT_STORE);
let safetyCopy: string | null = null;
if (target !== ":memory:" && existsSync(target) && statSync(target).isFile()) {
  try {
    copyFileSync(target, `${target}.opening.tmp`);
    safetyCopy = `${target}.opening.tmp`;
  } catch (error) {
    console.error(`engram: no safety copy of the store (${(error as Error).message})`);
  }
}

const { db, conn, path } = openStore(target);
if (safetyCopy) {
  const version = storedVersion(conn);
  const backup = `${path}.v${version}.bak`;
  if (version < SCHEMA_VERSION && !existsSync(backup)) {
    renameSync(safetyCopy, backup);
    console.error(`engram: store is from schema ${version}; a copy is kept at ${backup}`);
  } else {
    rmSync(safetyCopy, { force: true });
  }
}
ensureSchema(conn);
// A new store is an empty brain. Concepts arrive through remember, log_exposure or add_curriculum.

// Where this server can be reached, written next to the brain so the hooks can find it.
const runtimeFile = path === ":memory:" ? null : `${path}.server.json`;
const shutdown = () => {
  db.checkpoint();
  if (runtimeFile) rmSync(runtimeFile, { force: true });
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// stdout carries the MCP protocol. Log to stderr only.
console.error(`engram: store ${path}`);
const port = await startHttp(conn, undefined, hubUrl());
if (runtimeFile && port !== null) writeFileSync(runtimeFile, JSON.stringify({ port, pid: process.pid, startedAt: new Date().toISOString() }));

/** Opens the default browser. Never throws: on failure the URL is still returned to the caller. */
function openBrowser(url: string) {
  if (process.env.ENGRAM_NO_OPEN) return false;
  const [command, args]: [string, string[]] =
    process.platform === "win32"
      ? ["rundll32", ["url.dll,FileProtocolHandler", url]]
      : process.platform === "darwin"
        ? ["open", [url]]
        : ["xdg-open", [url]];
  try {
    const child = spawn(command, args, { detached: true, stdio: "ignore" });
    child.on("error", () => {});
    child.unref();
    return true;
  } catch {
    return false;
  }
}

if (viewOnly && port !== null) {
  if (!viewIsBuilt()) console.error("engram: the 3D view is not built. Run: npm run build:web");
  else if (process.argv.includes("--open")) openBrowser(`http://localhost:${port}`);
}

if (!viewOnly) {
  const server = new McpServer(
    { name: "engram", version: "0.2.0" },
    {
      instructions: [
        "Engram is the developer's own memory of what they learn with you, kept as a graph in Relate and shown as a 3D brain.",
        "It models what the PERSON remembers, not what you remember. It covers any field: programming, AI, design, a language, anything.",
        "You decide the content (concept names, one-sentence definitions, what requires what, which field). The server decides the storage. You never write queries or set memory values.",
        "",
        "When to call what:",
        "- They ask you to record, save or note what they learned: call remember with the concepts of the conversation.",
        "- They ask to wrap up or summarize the session: call summarize_session, tell them the result, then call it again with your summary to save it.",
        "- Before you explain something or start a task in their project: call recall_context with the task. Build on what they know, remind them of what is shaky, reuse the notes they left.",
        "- Start of a session: call brain_state to see the fields and what is fading.",
        "- Right after you explain one concept in passing: call log_exposure.",
        "- They want to practise, or at a natural pause: call next_question, ask the question it describes, wait for their answer, then call record_answer with an honest grade.",
        "- After a wrong answer: call find_gap and go back to the weakest prerequisite it names. If the answer showed a wrong belief, pass it as misconception.",
        "- They ask to see their brain: call open_brain.",
        "- They ask to tidy up, or remember reports possible duplicates: call reorganize.",
        "- They want a ready-made path to study: call add_curriculum.",
        "- They ask to share or publish their brain: call publish_brain. Only when they ask: it uploads a snapshot to a hub other people can see.",
        "",
        "Rules:",
        "- Before remember, look at brain_state: reuse an existing domain and topic when one fits. A domain is a broad field and owns a lobe of the brain; there is room for eight.",
        "- Reading an explanation does not strengthen memory. Only recalling does, so ask before you tell.",
        "- Pass project (the repository or folder name) to remember and recall_context when you work in a codebase, so knowledge is linked to where it was used.",
        "- Record only what was actually discussed. Do not pad the brain with concepts the developer did not meet.",
        "- Grade with a rubric: fix two to four key points before you read the answer, mark each met or not, and let the server derive the grade.",
        "- After record_answer, tell the developer what changed: missed points, credited prerequisites and fused connections.",
      ].join("\n"),
    },
  );

  const ctx = newContext(conn);
  const reply = (value: unknown) => {
    ctx.agent = server.server.getClientVersion()?.name ?? ctx.agent;
    db.checkpoint();
    return { content: [{ type: "text" as const, text: JSON.stringify(value) }] };
  };
  const AREA = "A domain or topic name from brain_state, e.g. Backend or Retrieval.";

  server.registerTool(
    "brain_state",
    {
      title: "Brain state",
      description:
        "Read what the developer knows. Without arguments: totals, every domain with its lobe, topics and counts, and " +
        "the learned concepts that are fading (probability of recall below 90%), weakest first. With area: every " +
        "concept in that domain or topic with its id, state and probability of recall (0 to 1). Read-only. Call it at " +
        "the start of a session, and before remember to reuse existing domains and topics.",
      inputSchema: { area: z.string().optional().describe(AREA) },
    },
    async ({ area }) => {
      const state = readBrainState(conn);
      const concepts = state.nodes
        .map((node) => ({
          id: node.id,
          name: node.name,
          domain: node.domain,
          topic: node.topic,
          state: node.state,
          recall: Number(node.retrievability.toFixed(2)),
        }))
        .sort((a, b) => a.recall - b.recall || a.id.localeCompare(b.id));
      const connections = state.edges.filter((edge) => edge.kind === "ASSOCIATED");
      const learned = concepts.filter((concept) => concept.state === "learning" || concept.state === "consolidated");
      const fading = learned.filter((concept) => concept.recall < DUE_BELOW);
      const shared = readReceipt(path);
      const digest = readDigest(conn);
      const wanted = area?.trim().toLowerCase();
      const inArea = (concept: (typeof concepts)[number]) => concept.domain.toLowerCase() === wanted || concept.topic.toLowerCase() === wanted;
      if (wanted && !concepts.some(inArea)) {
        return reply({ ok: false, error: `No domain or topic named "${area}".`, domains: state.domains.map((domain) => ({ name: domain.name, topics: domain.topics })) });
      }
      return reply({
        at: state.at,
        concepts: concepts.length,
        learned: learned.length,
        connections: connections.length,
        fused: connections.filter((edge) => edge.fused).length,
        states: "new = never met, exposed = recorded or explained but never recalled, learning, consolidated = stable for 3+ weeks",
        shared: shared ? { as: shared.name, url: shared.url, at: shared.publishedAt } : null,
        habit: { streakDays: digest.streak, answeredToday: digest.reviewedToday, daysSinceLastAnswer: digest.daysSinceLastReview, dueWithinThreeDays: digest.dueSoon },
        openMisconceptions: digest.misconceptions,
        domains: state.domains.map((domain) => ({
          name: domain.name,
          lobe: domain.lobe,
          topics: domain.topics,
          concepts: concepts.filter((concept) => concept.domain === domain.name).length,
          learned: learned.filter((concept) => concept.domain === domain.name).length,
          fading: fading.filter((concept) => concept.domain === domain.name).length,
        })),
        ...(wanted
          ? { list: concepts.filter(inArea) }
          : {
              fading: fading.slice(0, 10),
              fadingTotal: fading.length,
              note:
                concepts.length === 0
                  ? "The brain is empty. Record what the developer learns with remember, or load a path with add_curriculum."
                  : "Pass area to list every concept of a domain or topic with its id.",
            }),
      });
    },
  );

  server.registerTool(
    "remember",
    {
      title: "Record what was learned",
      description:
        "Call when the developer asks you to record, save or note what they learned. Pass the concepts of the " +
        "conversation: each with a short name and a one-sentence definition in your own words, and requires for the " +
        "concepts it builds on (names from this call or already in the brain). The server stores them as graph nodes " +
        "in the lobe of the domain, reuses concepts that already exist, and links the note and the project. New " +
        "concepts appear as faint nodes: they become memory only through next_question and record_answer. " +
        "Check brain_state first and reuse an existing domain and topic when one fits.",
      inputSchema: {
        domain: z.string().describe("The broad field, e.g. Backend, AI, Frontend, Statistics. Reuse an existing one when it fits."),
        topic: z.string().optional().describe("A group inside the domain, e.g. Retrieval. Reuse an existing one when it fits."),
        concepts: z
          .array(
            z.object({
              name: z.string().describe("Short canonical name, e.g. 'Vector search'."),
              summary: z.string().describe("One sentence that defines it."),
              requires: z.array(z.string()).optional().describe("Names or ids of the concepts it builds on."),
              question: z.string().optional().describe("One question that tests recall of this concept. Kept for the first review."),
              key_points: z.array(z.string()).max(6).optional().describe("Two to four things a good answer to that question contains."),
            }),
          )
          .min(1)
          .max(20),
        note: z.string().optional().describe("What the developer wants kept in their own context: the decision, the example, where it came up."),
        project: z.string().optional().describe("Repository or folder name the developer is working in."),
      },
    },
    async (input) => reply(remember(ctx, input)),
  );

  server.registerTool(
    "recall_context",
    {
      title: "What do they know about this?",
      description:
        "Call before you explain something or start a task. Searches the developer's concepts and notes for the " +
        "task, then follows the graph from each match: weak prerequisites underneath, concepts strongly linked to " +
        "it, notes they left, and projects where it came up. Returns each concept with a level (solid, shaky, heard, " +
        "unknown) and guidance on how to pitch your explanation. Read-only.",
      inputSchema: {
        task: z.string().describe("What the developer is about to do or asked about, in a sentence or a few keywords."),
        project: z.string().optional().describe("Repository or folder name the developer is working in."),
        limit: z.number().int().min(1).max(15).optional().describe("How many concepts to return. Default 8."),
      },
    },
    async (input) => reply(recallContext(ctx, input)),
  );

  server.registerTool(
    "summarize_session",
    {
      title: "Summarize this session",
      description:
        "Call when the developer asks to wrap up or summarize. Returns what happened in this session: concepts " +
        "recorded or explained, answers and grades, prerequisites that got credit, connections that fused. Pass " +
        "summary to also save your written summary as a note on every concept of the session.",
      inputSchema: {
        summary: z.string().optional().describe("Your summary for the developer, a few sentences. Saved as a note."),
        project: z.string().optional().describe("Repository or folder name the developer is working in."),
      },
    },
    async (input) => reply(summarizeSession(ctx, input)),
  );

  server.registerTool(
    "reorganize",
    {
      title: "Tidy the brain",
      description:
        "Call when the developer asks to tidy up, or when remember reported a possible duplicate and you are sure. " +
        "Each change is one of: move a concept to another domain or topic; rename a concept or rewrite its summary; " +
        "merge a duplicate into the concept that should stay (history and the stronger memory are kept). All changes " +
        "of a call succeed together or none do. Empty topics and domains are removed, which frees their lobe.",
      inputSchema: {
        changes: z
          .array(
            z.discriminatedUnion("op", [
              z.object({ op: z.literal("move"), concept: z.string(), domain: z.string(), topic: z.string().optional() }),
              z.object({ op: z.literal("rename"), concept: z.string(), name: z.string().optional(), summary: z.string().optional() }),
              z.object({ op: z.literal("merge"), from: z.string().describe("The duplicate, removed."), into: z.string().describe("The concept that stays.") }),
            ]),
          )
          .min(1)
          .max(30),
      },
    },
    async (input) => reply(reorganize(ctx, input)),
  );

  server.registerTool(
    "add_curriculum",
    {
      title: "Load a study path",
      description:
        `Call when the developer wants a ready-made path to study. Adds a set of unlearned concepts with their ` +
        `prerequisites as one domain, so next_question can teach them in order. Available: ${Object.keys(PACKS).join(", ")}. ` +
        "Concepts already in the brain keep their memory.",
      inputSchema: { pack: z.string().describe(`One of: ${Object.keys(PACKS).join(", ")}.`) },
    },
    async ({ pack }) => reply(addCurriculum(conn, pack)),
  );

  server.registerTool(
    "publish_brain",
    {
      title: "Share the brain",
      description:
        "Call ONLY when the developer asks to share or publish their brain. Uploads a snapshot to the Engram hub, " +
        "where anyone with the link can look at it in 3D: concept names and definitions, how they connect, and how " +
        "well each is remembered. Notes, questions, answers and project names are never uploaded. The first time, ask " +
        "the developer for the display name to list it under and pass it as name; later calls replace the shared " +
        "snapshot. Pass domains to share only some fields. Returns the URL: give it to the developer.",
      inputSchema: {
        name: z.string().optional().describe("Display name on the hub. Required the first time; ask the developer, do not invent one."),
        tagline: z.string().optional().describe("One short line shown under the name, e.g. what they are studying."),
        domains: z.array(z.string()).optional().describe("Share only these domains. Default: all of them."),
      },
    },
    async (input) => reply(await publishBrain(conn, path, input)),
  );

  server.registerTool(
    "unpublish_brain",
    {
      title: "Stop sharing the brain",
      description:
        "Call when the developer asks to stop sharing or to remove their brain from the hub. Deletes the shared " +
        "snapshot there. The brain on this machine is not changed.",
      inputSchema: {},
    },
    async () => reply(await unpublishBrain(path)),
  );

  server.registerTool(
    "open_brain",
    {
      title: "Open the brain",
      description:
        "Show the developer their brain: opens the 3D view in their default browser and returns its URL. Call it " +
        "when they ask to see or look at their brain, or to show where a concept sits. Pass concept to turn the " +
        "view to that concept and highlight it, or area to highlight a domain or topic. Changes nothing in memory. " +
        "If the browser did not open, give the developer the URL.",
      inputSchema: {
        concept: z.string().optional().describe("Concept id or name to turn to and highlight."),
        area: z.string().optional().describe(AREA),
      },
    },
    async ({ concept, area }) => {
      if (port === null) {
        return reply({ ok: false, error: "The view server is not running: no free port. Close other Engram servers and reconnect." });
      }
      const state = readBrainState(conn);
      const url = new URL(`http://localhost:${port}/`);
      let focus: unknown = null;
      if (concept) {
        const key = concept.trim().toLowerCase();
        const node = state.nodes.find((n) => n.id === key || n.name.toLowerCase() === key);
        if (!node) return reply({ ok: false, error: `Unknown concept "${concept}". Use an id from brain_state.` });
        focus = { id: node.id, name: node.name };
        url.searchParams.set("focus", node.id);
      } else if (area) {
        const key = area.trim().toLowerCase();
        const node = state.nodes.find((n) => n.domain.toLowerCase() === key || n.topic.toLowerCase() === key);
        if (!node) return reply({ ok: false, error: `No domain or topic named "${area}".` });
        const name = node.domain.toLowerCase() === key ? node.domain : node.topic;
        focus = { area: name };
        url.searchParams.set("area", name);
      }
      const built = viewIsBuilt();
      const opened = built && openBrowser(url.href);
      const connections = state.edges.filter((edge) => edge.kind === "ASSOCIATED");
      return reply({
        ok: built,
        url: url.href,
        opened,
        focus,
        learned: state.nodes.filter((n) => n.stability !== null).length,
        concepts: state.nodes.length,
        connections: connections.length,
        fused: connections.filter((edge) => edge.fused).length,
        note: !built
          ? "The 3D view is not built. Ask the developer to run `npm run build:web` in the Engram folder, then call open_brain again."
          : opened
            ? "The view opened in the browser. It updates by itself as answers are recorded."
            : "The browser was not opened. Give the developer the URL.",
      });
    },
  );

  server.registerTool(
    "log_exposure",
    {
      title: "Log an explanation",
      description:
        "Call right after you explained one concept to the developer in passing. The concept appears in their brain " +
        "as a faint node. This does not strengthen memory: only record_answer does. For a concept the brain already " +
        "has, pass its id or name. For one it does not have, also pass domain and summary to create it. To record " +
        "several concepts with a note, use remember instead.",
      inputSchema: {
        concept: z.string().describe("Concept id (from brain_state) or name."),
        context: z.string().optional().describe("One sentence on where it came up, e.g. the task being worked on."),
        domain: z.string().optional().describe("Only for a new concept: its broad field."),
        topic: z.string().optional().describe("Only for a new concept: its group inside the domain."),
        summary: z.string().optional().describe("Only for a new concept: one sentence that defines it."),
        requires: z.array(z.string()).optional().describe("Only for a new concept: ids or names of its prerequisites."),
      },
    },
    async (input) => reply(logExposure(ctx, input)),
  );

  server.registerTool(
    "next_question",
    {
      title: "Next question",
      description:
        "Ask the graph what to quiz the developer on now. It picks a fading concept, preferring the one whose recall " +
        "also refreshes the most fading prerequisites; then a recorded-but-untested concept; then a new concept " +
        "whose prerequisites are all solid. Returns the concept, the reason, and how to grade. You write the " +
        "question yourself unless a stored one is returned; then use it and its key points as the rubric. Also returns " +
        "the key points missed last time and any open misconception to probe. Do not give the answer before the " +
        "developer replies.",
      inputSchema: { area: z.string().optional().describe(`Limit to one domain or topic. ${AREA}`) },
    },
    async (input) => reply(nextQuestion(ctx, input)),
  );

  server.registerTool(
    "record_answer",
    {
      title: "Record an answer",
      description:
        "Call after the developer answered a question about a concept. Pass the rubric you fixed before reading the " +
        "answer as points: two to four things a good answer contains, each marked met true or false. The server " +
        "derives the grade from the points (all met = 3, all met with a hint or at least half = 2, fewer = 1), " +
        "updates the concept's memory, passes partial credit to learned prerequisites, strengthens connections " +
        "between concepts recalled together, and keeps the question for next time. rating is optional with points: " +
        "it can lower the grade, or lift a clean 3 to 4 when the recall was instant. If the answer shows a wrong " +
        "belief, pass it as misconception so it is addressed at the next review. You do not set memory values.",
      inputSchema: {
        concept: z.string().describe("Concept id or name that the question was about."),
        question: z.string().optional().describe("The question you asked. Kept with its key points for next time."),
        answer: z.string().optional().describe("The developer's answer, shortened."),
        points: z
          .array(z.object({ point: z.string().describe("One thing a good answer contains."), met: z.boolean().describe("Was it in the answer?") }))
          .max(6)
          .optional()
          .describe("The rubric, checked point by point. Fix the points before you read the answer."),
        hints: z.number().int().min(0).optional().describe("How many hints the developer needed."),
        rating: z.number().int().min(1).max(4).optional().describe("Without points: 1 forgot, 2 hard, 3 good, 4 easy. With points: only to lower the grade, or 4 for instant full recall."),
        misconception: z
          .object({
            belief: z.string().describe("The wrong belief, as a short statement, e.g. 'a missing resource returns 403'."),
            correction: z.string().optional().describe("What is true instead, in one sentence."),
          })
          .optional(),
        resolved: z.array(z.string()).optional().describe("Ids or texts of open misconceptions this answer shows are corrected."),
        also_recalled: z.array(z.string()).optional().describe("Ids of other concepts the developer correctly used in the same answer."),
      },
    },
    async (input) =>
      reply(
        recordAnswer(ctx, {
          concept: input.concept,
          rating: input.rating as Grade | undefined,
          question: input.question,
          answer: input.answer,
          points: input.points,
          hints: input.hints,
          misconception: input.misconception,
          resolved: input.resolved,
          alsoRecalled: input.also_recalled,
        }),
      ),
  );

  server.registerTool(
    "find_gap",
    {
      title: "Find the gap",
      description:
        "Call after a wrong answer. Walks the prerequisite edges below the concept and returns the weak " +
        "prerequisites (never learned, fading, or fragile), each with the path that leads to it. Go back to the " +
        "first one before returning to the concept. Read-only.",
      inputSchema: { concept: z.string().describe("Concept id or name the developer got wrong.") },
    },
    async (input) => reply(findGap(ctx, input)),
  );

  // Prompts show up as slash commands in MCP clients (in Claude Code: /mcp__engram__quiz).
  const prompt = (text: string) => ({ messages: [{ role: "user" as const, content: { type: "text" as const, text } }] });

  server.registerPrompt(
    "remember",
    {
      title: "Record what I learned",
      description: "Saves the concepts of this conversation into your brain.",
      argsSchema: { focus: z.string().optional().describe("What to record, if not everything") },
    },
    ({ focus }) =>
      prompt(
        [
          `Record what I learned in this conversation${focus ? ` about ${focus}` : ""} into Engram.`,
          "1. Call brain_state to see my existing domains and topics.",
          "2. Pick the concepts I actually met here. For each write a short name and a one-sentence definition, and list what it builds on.",
          "3. Call remember once per domain, reusing an existing domain and topic when one fits. Put my decisions and examples in note.",
          "4. Tell me in a few lines what was added, what was already there, and where it sits in my brain.",
          "Do not quiz me now.",
        ].join("\n"),
      ),
  );

  server.registerPrompt(
    "quiz",
    {
      title: "Quiz me",
      description: "A short recall session: Engram picks what is fading, you answer, your brain updates.",
      argsSchema: { area: z.string().optional().describe("A domain or topic to stay in") },
    },
    ({ area }) =>
      prompt(
        [
          `Run a recall session with Engram${area ? ` on ${area}` : ""}. Five questions at most.`,
          "For each question:",
          `1. Call next_question${area ? ` with area "${area}"` : ""}.`,
          "2. If the mode is introduce, explain the concept in three or four sentences, call log_exposure, then continue.",
          "3. Ask me ONE question that makes me recall the concept. Do not show the answer. Stop and wait for my reply.",
          "4. Grade my reply honestly from 1 to 4 and call record_answer. List in also_recalled the ids of other concepts I used correctly.",
          "5. Tell me in one or two lines what changed: the new stability, any credited prerequisites, any fused connection. Then give the correct answer briefly if I missed something.",
          "6. If I got it wrong (rating 1), call find_gap and make the next question about the weakest prerequisite it names.",
          "Stop when next_question says nothing is due, or after five questions, and summarize the session.",
        ].join("\n"),
      ),
  );

  server.registerPrompt(
    "status",
    {
      title: "How is my brain?",
      description: "A plain summary of what you know, what is fading, and what to study next.",
    },
    () =>
      prompt(
        [
          "Call brain_state and next_question, then tell me in a short summary:",
          "- my domains, how many concepts I have learned and how many connections are fused,",
          "- the three concepts closest to being forgotten, with their recall percentage,",
          "- what Engram would ask next and why.",
          "Do not start a quiz. Do not call record_answer or log_exposure.",
        ].join("\n"),
      ),
  );

  server.registerPrompt(
    "brain",
    {
      title: "Show my brain",
      description: "Opens the 3D view of your brain in the browser.",
      argsSchema: { concept: z.string().optional().describe("A concept to turn to and highlight") },
    },
    ({ concept }) =>
      prompt(
        [
          `Call open_brain${concept ? ` with concept "${concept}"` : ""} to open my brain in the browser.`,
          "Then tell me in two lines what I am looking at: how many concepts are learned and how many connections are fused.",
          "If the browser did not open, give me the URL. Do not start a quiz.",
        ].join("\n"),
      ),
  );

  await server.connect(new StdioServerTransport());
  console.error("engram: MCP server ready on stdio");
}
