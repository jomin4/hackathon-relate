// Engram server: one process owns the Relate store and serves both surfaces.
//   npm run mcp    MCP tools on stdio (for a coding agent) + the view API over HTTP
//   npm run view   the view API over HTTP only (no agent needed)
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { readBrainState } from "../graph/brainState.js";
import { openStore } from "../graph/db.js";
import { ensureSchema } from "../graph/schema.js";
import { startHttp } from "./http.js";

const viewOnly = process.argv.includes("--view");

const { db, conn, path } = openStore();
ensureSchema(conn);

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
        "Summarize what the developer knows: every concept with its current probability of recall (0 to 1), " +
        "weakest first. Read-only. Call it at the start of a session.",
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
        .sort((a, b) => a.recall - b.recall);
      const connections = state.edges.filter((edge) => edge.kind === "ASSOCIATED");
      const summary = {
        at: state.at,
        concepts: concepts.length,
        connections: connections.length,
        fused: connections.filter((edge) => edge.fused).length,
        list: concepts,
      };
      return { content: [{ type: "text", text: JSON.stringify(summary) }] };
    },
  );

  await server.connect(new StdioServerTransport());
  console.error("engram: MCP server ready on stdio");
}
