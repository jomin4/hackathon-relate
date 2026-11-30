// The Engram hub: a small server where people share their brains.
//   npm run hub             http://localhost:4400, store data/hub.local.rl
//   ENGRAM_HUB_PORT, ENGRAM_HUB_DB change the port and the store.
//
// It owns its own Relate store (one process, one writer) and serves:
//   GET    /api/hub/brains              the gallery
//   GET    /api/hub/brains/<id>         one brain's snapshot
//   POST   /api/hub/brains              publish  { name, tagline, snapshot, key? }  -> { id, key, url }
//   DELETE /api/hub/brains/<id>         unpublish, header x-engram-key
//   GET    /api/hub/search?q=           who knows this concept, and what they learned next
//   GET    /api/hub/compare?a=&b=       what two brains share
// and the built web view (the gallery is at /hub).
import { existsSync, readFileSync, statSync } from "node:fs";
import { type IncomingMessage, type ServerResponse, createServer } from "node:http";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Connection } from "@relate/relate";
import { openStore } from "../graph/db.js";
import { LIMITS, compare, ensureHubSchema, hubStats, listBrains, publish, readBrain, unpublish, whoKnows } from "./store.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const webDist = join(root, "web", "dist");
const samplesDir = join(root, "web", "public", "hub-data");

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".glb": "model/gltf-binary",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8",
};

/** The gallery should not be empty on first start: load the sample brains, marked as samples. */
export function seedSamples(conn: Connection) {
  if (listBrains(conn).length > 0 || !existsSync(join(samplesDir, "index.json"))) return 0;
  const index = JSON.parse(readFileSync(join(samplesDir, "index.json"), "utf8")) as { id: string; name: string; tagline: string; publishedAt: string }[];
  let loaded = 0;
  for (const entry of index) {
    const file = join(samplesDir, `${entry.id}.json`);
    if (!existsSync(file)) continue;
    const result = publish(conn, { name: entry.name, tagline: entry.tagline, snapshot: JSON.parse(readFileSync(file, "utf8")), sample: true }, new Date(entry.publishedAt));
    if (result.ok) loaded++;
  }
  return loaded;
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((done, fail) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > LIMITS.bytes) {
        fail(Object.assign(new Error("Upload too large."), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        done(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        fail(Object.assign(new Error("The body is not JSON."), { status: 400 }));
      }
    });
    req.on("error", fail);
  });
}

/** At most this many writes per address per minute. A shared space needs a floor against flooding. */
const WRITES_PER_MINUTE = 12;

export function startHub(conn: Connection, options: { port?: number; host?: string; publicUrl?: string } = {}) {
  const writes = new Map<string, { count: number; reset: number }>();
  const allowed = (req: IncomingMessage) => {
    const address = req.socket.remoteAddress ?? "unknown";
    const now = Date.now();
    const slot = writes.get(address);
    if (!slot || slot.reset < now) {
      writes.set(address, { count: 1, reset: now + 60_000 });
      return true;
    }
    slot.count++;
    return slot.count <= WRITES_PER_MINUTE;
  };

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;
    try {
      if (path === "/api/hub/brains" && req.method === "GET") return send(res, 200, listBrains(conn));
      if (path === "/api/hub/stats" && req.method === "GET") return send(res, 200, hubStats(conn));
      if (path === "/api/hub/search" && req.method === "GET") return send(res, 200, whoKnows(conn, url.searchParams.get("q") ?? ""));
      if (path === "/api/hub/compare" && req.method === "GET") {
        const result = compare(conn, url.searchParams.get("a") ?? "", url.searchParams.get("b") ?? "");
        return result ? send(res, 200, result) : send(res, 404, { error: "Both brains must exist." });
      }

      if (path === "/api/hub/brains" && req.method === "POST") {
        if (!allowed(req)) return send(res, 429, { error: "Too many uploads. Try again in a minute." });
        const body = (await readBody(req)) as { name?: string; tagline?: string; snapshot?: unknown; key?: string };
        const result = publish(conn, { name: String(body.name ?? ""), tagline: body.tagline, snapshot: body.snapshot, key: body.key });
        if (!result.ok) return send(res, result.status, { error: result.error });
        const base = options.publicUrl ?? `http://${req.headers.host ?? "localhost"}`;
        return send(res, result.created ? 201 : 200, { id: result.id, key: result.key, created: result.created, url: `${base}/hub/${result.id}`, entry: result.entry });
      }

      const one = /^\/api\/hub\/brains\/([^/]+)$/.exec(path);
      if (one && req.method === "GET") {
        const brain = readBrain(conn, decodeURIComponent(one[1]));
        return brain ? send(res, 200, brain.state) : send(res, 404, { error: "No such shared brain." });
      }
      if (one && req.method === "DELETE") {
        if (!allowed(req)) return send(res, 429, { error: "Too many requests. Try again in a minute." });
        const result = unpublish(conn, decodeURIComponent(one[1]), String(req.headers["x-engram-key"] ?? ""));
        return result.ok ? send(res, 200, { id: result.id, removed: true }) : send(res, result.status, { error: result.error });
      }
      if (path.startsWith("/api/")) return send(res, 404, { error: "Not found." });
    } catch (error) {
      const status = (error as { status?: number }).status ?? 500;
      return send(res, status, { error: status === 500 ? "The hub failed to handle this request." : (error as Error).message });
    }

    // The built web view. The hub has no "own brain", so its front page is the gallery.
    if (path === "/") {
      res.writeHead(302, { location: "/hub" });
      res.end();
      return;
    }
    const relative = normalize(decodeURIComponent(path)).replace(/^([/\\])+/, "");
    let file = join(webDist, relative);
    if (!file.startsWith(webDist) || !existsSync(file) || statSync(file).isDirectory()) file = join(webDist, "index.html");
    if (!existsSync(file)) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("The view is not built. Run: npm run build:web\n");
      return;
    }
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });

  return new Promise<{ port: number; close: () => void }>((done, fail) => {
    server.on("error", fail);
    server.listen(options.port ?? 4400, options.host ?? "127.0.0.1", () => {
      const address = server.address();
      done({ port: typeof address === "object" && address ? address.port : (options.port ?? 4400), close: () => server.close() });
    });
  });
}

// Run directly: npm run hub
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { db, conn, path } = openStore(process.env.ENGRAM_HUB_DB ?? "data/hub.local.rl");
  ensureHubSchema(conn);
  const seeded = seedSamples(conn);
  db.checkpoint();
  const stop = () => {
    db.checkpoint();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  // Checkpoint after writes settle, so a crash loses little.
  setInterval(() => db.checkpoint(), 30_000).unref();

  // HOST=0.0.0.0 on a hosting platform; loopback by default so a laptop does not expose it.
  const hub = await startHub(conn, {
    port: Number(process.env.PORT ?? process.env.ENGRAM_HUB_PORT ?? 4400),
    host: process.env.ENGRAM_HUB_HOST ?? "127.0.0.1",
    publicUrl: process.env.ENGRAM_HUB_PUBLIC_URL,
  });
  const stats = hubStats(conn);
  console.log(`hub: store ${path}`);
  if (seeded) console.log(`hub: loaded ${seeded} sample brains`);
  console.log(`hub: ${stats.brains} brains, ${stats.sharedConcepts} shared concepts`);
  console.log(`hub: http://localhost:${hub.port}/hub`);
  if (!existsSync(join(webDist, "index.html"))) console.log("hub: the view is not built. Run: npm run build:web");
}
