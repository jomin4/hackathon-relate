// Starts the Engram MCP server on an in-memory store and drives one short session
// through all six tools over stdio, the way a coding agent would.
// Run: npm run smoke
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [resolve(root, "node_modules", "tsx", "dist", "cli.mjs"), resolve(root, "src", "server", "index.ts")],
  env: { ...(process.env as Record<string, string>), ENGRAM_DB: ":memory:", ENGRAM_PORT: "0", ENGRAM_NO_OPEN: "1" },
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
check(tools.length === 6, "six tools are registered");

const { prompts } = await client.listPrompts();
check(prompts.map((p) => p.name).sort().join(",") === "brain,quiz,status", "three prompts are registered: brain, quiz, status");

const start = await call("brain_state");
check(start.concepts > 50 && start.learned === 0, `a new store holds the curriculum, nothing learned (${start.concepts} concepts)`);

const first = await call("next_question", { region: "Network" });
check(first.mode === "introduce", `next_question introduces a concept with no prerequisites: ${first.concept.name}`);

const exposed = await call("log_exposure", { concept: first.concept.id, context: "smoke test" });
check(exposed.ok && exposed.concept.state === "exposed", "log_exposure marks it exposed");

const tcp = await call("record_answer", { concept: "net-tcp", rating: 3, question: "What does TCP guarantee?", answer: "Ordered, reliable delivery." });
check(tcp.ok && tcp.stabilityDays.after > 0, `record_answer gives TCP a memory (stable ${tcp.stabilityDays.after} days)`);

const http = await call("record_answer", { concept: "net-http", rating: 3, also_recalled: ["net-tcp"] });
check(http.credited.some((c: { id: string }) => c.id === "net-tcp"), "credit flows from HTTP down to TCP");
check(http.connections.some((c: { id: string }) => c.id === "net-tcp"), "HTTP and TCP grow a connection");

const gap = await call("find_gap", { concept: "net-https" });
check(gap.ok && gap.gaps[0]?.concept.id === "net-tls", `find_gap names the unlearned prerequisite: ${gap.gaps[0]?.path}`);

const network = await call("brain_state", { region: "Network" });
check(network.list.length > 5 && network.list.every((c: { region: string }) => c.region === "Network"), "brain_state lists one region on request");

const view = await call("open_brain", { concept: "net-http" });
check(/^http:\/\/localhost:\d+\/\?focus=net-http$/.test(view.url) && view.opened === false, `open_brain returns the view URL: ${view.url}`);

const end = await call("brain_state");
check(end.learned === 2 && end.connections === 1, "brain_state reflects the session");

await client.close();
console.log("smoke: ok");
