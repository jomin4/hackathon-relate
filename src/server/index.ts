import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { openStore } from "../graph/db.js";

const { db, conn, path } = openStore();

const server = new McpServer(
  { name: "engram", version: "0.1.0" },
  {
    instructions:
      "Engram keeps what the developer has learned as a graph and shows it as a 3D brain. " +
      "Call brain_state before explaining a backend concept, so you can match the explanation to what the developer already knows.",
  },
);

server.registerTool(
  "brain_state",
  {
    title: "Brain state",
    description:
      "Summarize what the developer knows: how many concepts and connections the brain holds. " +
      "Read-only. Call it at the start of a session.",
    inputSchema: {},
  },
  async () => {
    const row = conn.query(
      "OPTIONAL MATCH (c:Concept) WITH count(c) AS concepts " +
        "OPTIONAL MATCH (:Concept)-[a:ASSOCIATED]-(:Concept) " +
        "RETURN concepts, count(DISTINCT a) AS connections",
    ).rows[0];
    return { content: [{ type: "text", text: JSON.stringify(row) }] };
  },
);

const shutdown = () => {
  db.checkpoint();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await server.connect(new StdioServerTransport());
// stdout carries the MCP protocol. Log to stderr only.
console.error(`engram: MCP server ready on stdio, store ${path}`);
