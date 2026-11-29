// Engram server: one process owns the Relate store and serves both surfaces.
//   npm run mcp    MCP tools on stdio (for a coding agent) + the view API over HTTP
//   npm run view   the view API over HTTP only (no agent needed)
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readBrainState } from "../graph/brainState.js";
import { openStore } from "../graph/db.js";
import { ensureSchema } from "../graph/schema.js";
import { findGap, logExposure, newContext, nextQuestion, recordAnswer } from "../memory/engine.js";
import type { Grade } from "../memory/fsrs.js";
import { isEmpty, loadCurriculum } from "../seed/curriculum.js";
import { startHttp } from "./http.js";

const viewOnly = process.argv.includes("--view");

const { db, conn, path } = openStore();
ensureSchema(conn);
if (isEmpty(conn)) loadCurriculum(conn); // a new store starts with the backend curriculum, all unlearned

const shutdown = () => {
  db.checkpoint();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startHttp(conn);
// stdout carries the MCP protocol. Log to stderr only.
console.error(`engram: store ${path}`);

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
        "Read what the developer knows: every concept with its current probability of recall (0 to 1), weakest first, " +
        "plus how many connections exist and how many are fused. Read-only. Call it at the start of a session and " +
        "before explaining something, to match the explanation to what they already know. Concept ids from this list " +
        "are what the other tools take.",
      inputSchema: {},
    },
    async () => {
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
      return reply({
        at: state.at,
        concepts: concepts.length,
        learned: state.nodes.filter((node) => node.stability !== null).length,
        connections: connections.length,
        fused: connections.filter((edge) => edge.fused).length,
        states: "new = never met, exposed = explained but never recalled, learning, consolidated = stable for 3+ weeks",
        list: concepts,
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

  await server.connect(new StdioServerTransport());
  console.error("engram: MCP server ready on stdio");
}
