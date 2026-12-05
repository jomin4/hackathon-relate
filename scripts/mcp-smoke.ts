// Starts the Engram MCP server on an in-memory store and drives one short session
// through every tool over stdio, the way a coding agent would.
// Run: npm run smoke
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [resolve(root, "node_modules", "tsx", "dist", "cli.mjs"), resolve(root, "src", "server", "index.ts")],
  env: { ...(process.env as Record<string, string>), ENGRAM_DB: ":memory:", ENGRAM_PORT: "0", ENGRAM_NO_OPEN: "1", ENGRAM_HUB_URL: "http://127.0.0.1:9" },
});

const client = new Client({ name: "engram-smoke", version: "0.1.0" });
await client.connect(transport);

const call = async (name: string, args: Record<string, unknown> = {}) => {
  const result = await client.callTool({ name, arguments: args });
  const text = (result.content as { type: string; text: string }[])[0].text;
  return JSON.parse(text);
};
const check = (condition: unknown, message: string) => {
  if (!condition) {
    console.error("smoke: FAILED -", message);
    process.exit(1);
  }
  console.log("  ok:", message);
};

const { tools } = await client.listTools();
console.log("tools:", tools.map((tool) => tool.name).join(", "));
check(tools.length === 13, "thirteen tools are registered");

const { prompts } = await client.listPrompts();
check(prompts.map((p) => p.name).sort().join(",") === "brain,quiz,remember,status", "four prompts are registered: brain, quiz, remember, status");

const empty = await call("brain_state");
check(empty.concepts === 0 && empty.domains.length === 0, "a new store is an empty brain");

// The developer asks the agent to record what they learned.
const recorded = await call("remember", {
  domain: "AI",
  topic: "Retrieval",
  project: "docs-bot",
  concepts: [
    { name: "Embedding", summary: "A vector that places text so similar meanings are close." },
    { name: "Vector search", summary: "Finding the stored embeddings nearest to a query.", requires: ["Embedding"] },
  ],
  note: "Chunks of 400 tokens with overlap worked best for the docs bot.",
});
check(
  recorded.ok && recorded.created.length === 2 && recorded.domain.lobe === "frontal",
  `remember stores two concepts in a new domain (${recorded.domain?.name} -> ${recorded.domain?.lobe} lobe)`,
);

const untested = await call("next_question", { area: "AI" });
check(untested.mode === "first_test" && untested.concept.name === "Embedding", "next_question asks about the recorded concept that has no prerequisite");

const context = await call("recall_context", { task: "tune vector search for the docs bot" });
check(
  context.ok && context.concepts.some((c: { name: string }) => c.name === "Vector search") && context.notes.length === 1,
  "recall_context returns the concept and the note left on it",
);

const pack = await call("add_curriculum", { pack: "backend" });
check(pack.ok && pack.added > 50 && pack.lobe === "temporal", `add_curriculum loads the backend path into the next lobe (${pack.added} concepts)`);

const first = await call("next_question", { area: "Network" });
check(first.mode === "introduce", `next_question introduces a concept with no prerequisites: ${first.concept.name}`);

const exposed = await call("log_exposure", { concept: first.concept.id, context: "smoke test" });
check(exposed.ok && exposed.concept.state === "exposed", "log_exposure marks it exposed");

const tcp = await call("record_answer", {
  concept: "net-tcp",
  rating: 4, // a generous claim: the rubric below decides
  question: "What does TCP guarantee?",
  answer: "Ordered delivery.",
  points: [
    { point: "bytes arrive in order", met: true },
    { point: "lost data is retransmitted", met: false },
  ],
  misconception: { belief: "TCP guarantees delivery time", correction: "It guarantees order and retransmission, not timing." },
});
check(tcp.ok && tcp.rating === 2 && tcp.graded.by === "rubric" && tcp.graded.missed.length === 1, "record_answer derives the grade from the rubric (half the points = 2), whatever was claimed");
check(tcp.misconceptionRecorded?.times === 1, "record_answer keeps the wrong belief the answer showed");

const again = await call("next_question", { area: "Network" });
check(
  again.concept.id !== "net-tcp" || again.storedQuestion?.keyPoints.length === 2,
  "the question and its key points are kept for the next review",
);
const tcpFixed = await call("record_answer", {
  concept: "net-tcp",
  question: "What does TCP guarantee?",
  points: [
    { point: "bytes arrive in order", met: true },
    { point: "lost data is retransmitted", met: true },
  ],
  resolved: ["TCP guarantees delivery time"],
});
check(tcpFixed.ok && tcpFixed.rating === 3 && tcpFixed.misconceptionsCorrected?.length === 1, `a full answer grades 3 and closes the misconception (stable ${tcpFixed.stabilityDays.after} days)`);

const http = await call("record_answer", { concept: "net-http", rating: 3, also_recalled: ["net-tcp"] });
check(http.credited.some((c: { id: string }) => c.id === "net-tcp"), "credit flows from HTTP down to TCP");
check(http.connections.some((c: { id: string }) => c.id === "net-tcp"), "HTTP and TCP grow a connection");

const gap = await call("find_gap", { concept: "net-https" });
check(gap.ok && gap.gaps[0]?.concept.id === "net-tls", `find_gap names the unlearned prerequisite: ${gap.gaps[0]?.path}`);

const moved = await call("reorganize", { changes: [{ op: "move", concept: "Embedding", domain: "AI", topic: "Foundations" }] });
check(
  moved.ok && moved.domains.find((d: { name: string }) => d.name === "AI").topics.includes("Foundations"),
  "reorganize moves a concept to another topic",
);

const network = await call("brain_state", { area: "Network" });
check(network.list.length > 5 && network.list.every((c: { topic: string }) => c.topic === "Network"), "brain_state lists one topic on request");

const view = await call("open_brain", { concept: "net-http" });
check(/^http:\/\/localhost:\d+\/\?focus=net-http$/.test(view.url) && view.opened === false, `open_brain returns the view URL: ${view.url}`);

const summary = await call("summarize_session", { summary: "Recorded embeddings and vector search; practised TCP and HTTP." });
check(
  summary.summarySaved && summary.answers.length === 3 && summary.explained.length === 3 && summary.misconceptions.length === 1,
  "summarize_session reports the session and saves the summary",
);

// No hub is running here: sharing must fail with a clear next step, and nothing is uploaded.
const shared = await call("publish_brain", { name: "Smoke Test" });
check(shared.ok === false && /npm run hub/.test(shared.error), "publish_brain explains that no hub is running");
const unshared = await call("unpublish_brain");
check(unshared.ok === false, "unpublish_brain has nothing to remove");

const end = await call("brain_state");
check(end.learned === 2 && end.connections === 1 && end.domains.length === 2, "brain_state reflects the session: two domains, two learned, one connection");
check(end.habit.streakDays === 1 && end.habit.answeredToday === true && end.openMisconceptions.length === 0, "brain_state reports the streak and no open misconception");

await client.close();
console.log("smoke: ok");
