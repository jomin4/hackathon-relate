// Starts the Engram MCP server on an in-memory store, lists its tools, and calls one.
// Run: npm run smoke
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [resolve(root, "node_modules", "tsx", "dist", "cli.mjs"), resolve(root, "src", "server", "index.ts")],
  env: { ...(process.env as Record<string, string>), ENGRAM_DB: ":memory:", ENGRAM_PORT: "0" },
});

const client = new Client({ name: "engram-smoke", version: "0.1.0" });
await client.connect(transport);

const { tools } = await client.listTools();
console.log("tools:", tools.map((t) => t.name).join(", "));

const result = await client.callTool({ name: "brain_state", arguments: {} });
console.log("brain_state:", JSON.stringify(result.content));

await client.close();
console.log("smoke: ok");
