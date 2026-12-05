import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Connection } from "@relate/relate";
import { readBrainState } from "../graph/brainState.js";
import { digestText, readDigest } from "../hooks/digest.js";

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
/** If the port is taken (a second agent session, say), the next ones are tried. */
const PORT_ATTEMPTS = 10;

/** True when the built 3D view is there to be served. */
export const viewIsBuilt = () => existsSync(join(webDist, "index.html"));

/**
 * Serves the brain state to the 3D view, and the built view itself when web/dist exists.
 * Binds to loopback only. Resolves with the port it listens on, or null if none was free.
 */
export function startHttp(conn: Connection, port: number = Number(process.env.ENGRAM_PORT ?? DEFAULT_PORT), hub?: string): Promise<number | null> {
  return startHttpServer(conn, port, hub).then((started) => started?.port ?? null);
}

/** The same server, with a way to stop it. */
export function startHttpServer(conn: Connection, port: number, hub?: string): Promise<{ port: number; close: () => Promise<void> } | null> {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");

    // The "Shared brains" pages of this view read the hub through here, so the browser needs
    // no cross-origin access. Read-only: publishing goes through the publish_brain tool.
    if (url.pathname.startsWith("/api/hub/")) {
      if (!hub || req.method !== "GET") {
        res.writeHead(hub ? 405 : 404, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: hub ? "Read-only." : "No hub is configured." }));
        return;
      }
      fetch(`${hub}${url.pathname}${url.search}`, { signal: AbortSignal.timeout(10_000) })
        .then(async (upstream) => {
          res.writeHead(upstream.status, { "content-type": "application/json", "cache-control": "no-store" });
          res.end(await upstream.text());
        })
        .catch(() => {
          res.writeHead(502, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "The hub did not answer." }));
        });
      return;
    }

    // What the Claude Code hooks need. They cannot open the store themselves while this
    // process holds it for writing, so they ask here.
    if (url.pathname === "/api/hook/state") {
      try {
        const recorded = Number(conn.query("MATCH (n) WHERE n:Exposure OR n:Review RETURN count(n) AS n").rows[0].n);
        res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
        res.end(JSON.stringify({ digest: digestText(readDigest(conn)), recorded }));
      } catch (error) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: String((error as Error).message) }));
      }
      return;
    }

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

  return new Promise((done) => {
    let attempt = 0;
    const listen = () => server.listen(port === 0 ? 0 : port + attempt, "127.0.0.1");
    server.on("error", (error: NodeJS.ErrnoException) => {
      attempt += 1;
      if (error.code === "EADDRINUSE" && port !== 0 && attempt < PORT_ATTEMPTS) return listen();
      // MCP keeps working without the view.
      console.error(`engram: view server not started (${error.code ?? error.message})`);
      done(null);
    });
    server.on("listening", () => {
      const address = server.address();
      const actual = typeof address === "object" && address ? address.port : port;
      console.error(`engram: view on http://localhost:${actual}`);
      done({
        port: actual,
        close: () =>
          new Promise<void>((closed) => {
            server.close(() => closed());
            server.closeAllConnections();
          }),
      });
    });
    listen();
  });
}
