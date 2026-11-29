// Engram server: one process owns the Relate store and serves both surfaces.
//   npm run mcp    MCP tools on stdio (for a coding agent) + the view API over HTTP
//   npm run view   the view API over HTTP only (no agent needed)
//   npm run view -- data/other.rl --open   view another brain file and open the browser
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readBrainState } from "../graph/brainState.js";
import { DEFAULT_STORE, openStore, resolveStore } from "../graph/db.js";
import { DUE_BELOW } from "../graph/recall.js";
import { ensureSchema } from "../graph/schema.js";
import { findGap, logExposure, newContext, nextQuestion, recordAnswer } from "../memory/engine.js";
import type { Grade } from "../memory/fsrs.js";
import { isEmpty, loadCurriculum } from "../seed/curriculum.js";
import { startHttp, viewIsBuilt } from "./http.js";

const viewOnly = process.argv.includes("--view");

// A brain file can be named on the command line: npm run view -- data/my-brain.local.rl
const requested = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
if (requested && !existsSync(resolveStore(requested))) {
  // Opening would create an empty brain there, which is not what "view this file" means.
  console.error(`engram: no brain file at ${resolveStore(requested)}`);
  process.exit(1);
}

const { db, conn, path } = openStore(requested ?? process.env.ENGRAM_DB ?? DEFAULT_STORE);
ensureSchema(conn);
if (isEmpty(conn)) loadCurriculum(conn); // a new store starts with the backend curriculum, all unlearned

const shutdown = () => {
  db.checkpoint();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// stdout carries the MCP protocol. Log to stderr only.
console.error(`engram: store ${path}`);
const port = await startHttp(conn);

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
    { name: "engram", version: "0.1.0" },
    {
      instructions: [
        "Engram is the developer's memory of backend concepts, kept as a graph and shown as a 3D brain.",
        "It models what the person remembers, not what you remember.",
        "- Start of a session: call brain_state to see what they know and what is fading.",
        "- Right after you explain a backend concept to them: call log_exposure.",
        "- When they want to practise, or at a natural pause: call next_question, ask the question it describes, wait for their answer, then call record_answer with an honest grade.",
        "- After a wrong answer: call find_gap and go back to the weakest prerequisite it names.",
        "- When they ask to see their brain: call open_brain. It opens the 3D view in their browser.",
        "Reading an explanation does not strengthen memory. Only recalling does, so ask before you tell.",
        "Tell the developer what changed in their brain after record_answer: credited prerequisites and fused connections.",
      ].join("\n"),
    },
  );

  const ctx = newContext(conn);
  const reply = (value: unknown) => {
    ctx.agent = server.server.getClientVersion()?.name ?? ctx.agent;
    db.checkpoint();
    return { content: [{ type: "text" as const, text: JSON.stringify(value) }] };
  };

  server.registerTool(
    "brain_state",
    {
      title: "Brain state",
      description:
        "Read what the developer knows. Without arguments: totals, a count per region, and the learned concepts " +
        "that are fading (probability of recall below 90%), weakest first. With region: every concept in that " +
        "region with its id, state and probability of recall (0 to 1). Read-only. Call it at the start of a session " +
        "and before explaining something, to match the explanation to what they already know. Concept ids from " +
        "here are what the other tools take.",
      inputSchema: {
        region: z.string().optional().describe("List every concept in one region: Database, Network, Concurrency or Architecture."),
      },
    },
    async ({ region }) => {
      const state = readBrainState(conn);
      const concepts = state.nodes
        .map((node) => ({
          id: node.id,
          name: node.name,
          region: node.region,
          state: node.state,
          recall: Number(node.retrievability.toFixed(2)),
        }))
        .sort((a, b) => a.recall - b.recall || a.id.localeCompare(b.id));
      const connections = state.edges.filter((edge) => edge.kind === "ASSOCIATED");
      const learned = concepts.filter((concept) => concept.state === "learning" || concept.state === "consolidated");
      const fading = learned.filter((concept) => concept.recall < DUE_BELOW);
      const regions = [...new Set(concepts.map((concept) => concept.region))].sort();
      if (region && !regions.includes(region)) return reply({ ok: false, error: `Unknown region "${region}".`, regions });
      return reply({
        at: state.at,
        concepts: concepts.length,
        learned: learned.length,
        connections: connections.length,
        fused: connections.filter((edge) => edge.fused).length,
        states: "new = never met, exposed = explained but never recalled, learning, consolidated = stable for 3+ weeks",
        regions: regions.map((name) => ({
          name,
          concepts: concepts.filter((concept) => concept.region === name).length,
          learned: learned.filter((concept) => concept.region === name).length,
          fading: fading.filter((concept) => concept.region === name).length,
        })),
        ...(region
          ? { list: concepts.filter((concept) => concept.region === region) }
          : {
              fading: fading.slice(0, 10),
              fadingTotal: fading.length,
              note: "Pass region to list every concept in it with its id.",
            }),
      });
    },
  );

  server.registerTool(
    "open_brain",
    {
      title: "Open the brain",
      description:
        "Show the developer their brain: opens the 3D view in their default browser and returns its URL. Call it " +
        "when they ask to see or look at their brain, or to show where a concept sits. Pass concept to turn the " +
        "view to that concept and highlight it, or region to highlight a whole region. Changes nothing in memory. " +
        "If the browser did not open, give the developer the URL.",
      inputSchema: {
        concept: z.string().optional().describe("Concept id or name to turn to and highlight."),
        region: z.string().optional().describe("Region to highlight: Database, Network, Concurrency or Architecture."),
      },
    },
    async ({ concept, region }) => {
      if (port === null) {
        return reply({ ok: false, error: "The view server is not running: no free port. Close other Engram servers and reconnect." });
      }
      const state = readBrainState(conn);
      const url = new URL(`http://localhost:${port}/`);
      let focus: { id: string; name: string } | undefined;
      if (concept) {
        const key = concept.trim().toLowerCase();
        const node = state.nodes.find((n) => n.id === key || n.name.toLowerCase() === key);
        if (!node) return reply({ ok: false, error: `Unknown concept "${concept}". Use an id from brain_state.` });
        focus = { id: node.id, name: node.name };
        url.searchParams.set("focus", node.id);
      } else if (region) {
        if (!state.nodes.some((n) => n.region === region)) return reply({ ok: false, error: `Unknown region "${region}".` });
        url.searchParams.set("region", region);
      }
      const built = viewIsBuilt();
      const opened = built && openBrowser(url.href);
      const connections = state.edges.filter((edge) => edge.kind === "ASSOCIATED");
      return reply({
        ok: built,
        url: url.href,
        opened,
        focus: focus ?? (region ? { region } : null),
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
        "Call right after you explained a backend concept to the developer. The concept appears in their brain as a " +
        "faint node. This does not strengthen memory: only record_answer does. For a concept the brain already has, " +
        "pass its id or name. For one it does not have, also pass region and summary to create it.",
      inputSchema: {
        concept: z.string().describe("Concept id (from brain_state) or name."),
        context: z.string().optional().describe("One sentence on where it came up, e.g. the task being worked on."),
        region: z.string().optional().describe("Only for a new concept: Database, Network, Concurrency or Architecture."),
        summary: z.string().optional().describe("Only for a new concept: one sentence that defines it."),
        requires: z.array(z.string()).optional().describe("Only for a new concept: ids of its prerequisites."),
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
        "also refreshes the most fading prerequisites; then an explained-but-untested concept; then a new concept " +
        "whose prerequisites are all learned. Returns the concept, the reason, and how to grade. You write the " +
        "question yourself. Do not give the answer before the developer replies.",
      inputSchema: {
        region: z.string().optional().describe("Limit to one region: Database, Network, Concurrency or Architecture."),
      },
    },
    async (input) => reply(nextQuestion(ctx, input)),
  );

  server.registerTool(
    "record_answer",
    {
      title: "Record an answer",
      description:
        "Call after the developer answered a question about a concept. Updates that concept's memory, passes partial " +
        "credit to its already-learned prerequisites, and strengthens connections between concepts recalled together; " +
        "a connection that passes the threshold fuses into long-term memory. Grade honestly: 1 = could not recall, " +
        "2 = recalled with real difficulty or gaps, 3 = recalled correctly, 4 = recalled instantly and fully. " +
        "You do not set memory values; the server computes them.",
      inputSchema: {
        concept: z.string().describe("Concept id or name that the question was about."),
        rating: z.number().int().min(1).max(4).describe("1 forgot, 2 hard, 3 good, 4 easy."),
        question: z.string().optional().describe("The question you asked."),
        answer: z.string().optional().describe("The developer's answer, shortened."),
        also_recalled: z
          .array(z.string())
          .optional()
          .describe("Ids of other concepts the developer correctly used in the same answer."),
      },
    },
    async (input) =>
      reply(
        recordAnswer(ctx, {
          concept: input.concept,
          rating: input.rating as Grade,
          question: input.question,
          answer: input.answer,
          alsoRecalled: input.also_recalled,
        }),
      ),
  );

  server.registerTool(
    "find_gap",
    {
      title: "Find the gap",
      description:
        "Call after a wrong answer. Walks the prerequisite edges below the concept and returns the weakest " +
        "prerequisites, each with the path that leads to it. Go back to the first one before returning to the " +
        "concept. Read-only.",
      inputSchema: { concept: z.string().describe("Concept id or name the developer got wrong.") },
    },
    async (input) => reply(findGap(ctx, input)),
  );

  // Prompts show up as slash commands in MCP clients (in Claude Code: /mcp__engram__quiz).
  const prompt = (text: string) => ({ messages: [{ role: "user" as const, content: { type: "text" as const, text } }] });

  server.registerPrompt(
    "quiz",
    {
      title: "Quiz me",
      description: "A short recall session: Engram picks what is fading, you answer, your brain updates.",
      argsSchema: { region: z.string().optional().describe("Database, Network, Concurrency or Architecture") },
    },
    ({ region }) =>
      prompt(
        [
          `Run a recall session with Engram${region ? ` on ${region}` : ""}. Five questions at most.`,
          "For each question:",
          `1. Call next_question${region ? ` with region "${region}"` : ""}.`,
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
          "- how many concepts I have learned and how many connections are fused,",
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
