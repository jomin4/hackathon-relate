import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Connection } from "@relate/relate";
import { readBrainState } from "../graph/brainState.js";

const webDist = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "web", "dist");

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".glb": "model/gltf-binary",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8",
};

export const DEFAULT_PORT = 4319;

/**
 * Serves the brain state to the 3D view, and the built view itself when web/dist exists.
 * Binds to loopback only.
 */
export function startHttp(conn: Connection, port: number = Number(process.env.ENGRAM_PORT ?? DEFAULT_PORT)) {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");

    if (url.pathname === "/api/brain") {
      const atParam = url.searchParams.get("at");
      const at = atParam ? new Date(atParam) : new Date();
      if (Number.isNaN(at.getTime())) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "at must be an ISO 8601 date-time" }));
        return;
      }
      try {
        const body = JSON.stringify(readBrainState(conn, at));
        res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
        res.end(body);
      } catch (error) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: String((error as Error).message) }));
      }
      return;
    }

    // Static files of the built view.
    const relative = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, "");
    let file = join(webDist, relative);
    if (!file.startsWith(webDist) || !existsSync(file) || statSync(file).isDirectory()) {
      file = join(webDist, "index.html");
    }
    if (!existsSync(file)) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("The view is not built. Run: npm run build:web\n");
      return;
    }
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });

  server.on("error", (error: NodeJS.ErrnoException) => {
    // Another Engram server may already own the port. MCP keeps working without the view.
    console.error(`engram: view server not started on port ${port} (${error.code ?? error.message})`);
  });
  server.listen(port, "127.0.0.1", () => {
    console.error(`engram: view on http://localhost:${port}`);
  });
  return server;
}
