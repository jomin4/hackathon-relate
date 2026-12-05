import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { openStore } from "../graph/db.js";
import { ensureSchema } from "../graph/schema.js";
import { newContext, recordAnswer } from "../memory/engine.js";
import { remember } from "../memory/knowledge.js";
import { startHttpServer } from "../server/http.js";
import { CAPTURE_AFTER_CHARS, decideCapture, newCaptureState } from "./capture.js";
import { digestText, readDigest } from "./digest.js";

const DAY = 86_400_000;
const T0 = new Date("2026-11-10T09:00:00Z");
const day = (n: number) => new Date(T0.getTime() + n * DAY);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

function seed(conn: ReturnType<typeof openStore>["conn"]) {
  ensureSchema(conn);
  const ctx = newContext(conn, "test");
  remember(ctx, { domain: "AI", concepts: [{ name: "Embedding", summary: "A vector for text." }, { name: "RAG", summary: "Retrieve, then answer.", requires: ["Embedding"] }] }, day(0));
  for (const offset of [0, 1, 2]) recordAnswer(ctx, { concept: "Embedding", points: [{ point: "a vector", met: true }] }, day(offset));
  recordAnswer(ctx, { concept: "RAG", points: [{ point: "retrieve first", met: false }], misconception: { belief: "RAG retrains the model" } }, day(2));
  return ctx;
}

test("the digest reports what is fading, the streak and open misconceptions", () => {
  const { conn } = openStore(":memory:");
  seed(conn);

  const sameDay = readDigest(conn, day(2));
  assert.deepEqual([sameDay.concepts, sameDay.learned, sameDay.streak, sameDay.reviewedToday], [2, 2, 3, true]);
  assert.deepEqual(sameDay.misconceptions, [{ concept: "RAG", belief: "RAG retrains the model" }]);

  const nextDay = readDigest(conn, day(3));
  assert.equal(nextDay.streak, 3, "yesterday's answers still hold the streak");
  assert.equal(nextDay.reviewedToday, false);
  assert.ok(nextDay.fading.some((item) => item.name === "RAG"), "the failed concept is fading a day later");
  const text = digestText(nextDay);
  assert.match(text, /Streak: 3 day\(s\)\. No answer yet today/);
  assert.match(text, /Open misconception on RAG/);
  assert.ok(text.length < 2000, "short enough to sit in every session");

  const later = readDigest(conn, day(9));
  assert.equal(later.streak, 0);
  assert.equal(later.daysSinceLastReview, 7);
});

test("with no server running, the hook reads a copy of the brain file", () => {
  // The demo brain in the repository is not held by any process during tests.
  const result = spawnSync(
    process.execPath,
    [join(root, "node_modules", "tsx", "dist", "cli.mjs"), join(root, "src", "hooks", "run.ts"), "stop", "--db", "data/brain.rl"],
    { input: JSON.stringify({ session_id: "copy-test", last_assistant_message: "x".repeat(CAPTURE_AFTER_CHARS + 1) }), encoding: "utf8", env: { ...process.env, CLAUDE_PLUGIN_DATA: mkdtempSync(join(tmpdir(), "engram-hook-copy-")) }, timeout: 60_000 },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.equal((JSON.parse(result.stdout) as { decision: string }).decision, "block");
});

test("the digest of an empty brain says how to start", () => {
  const { conn } = openStore(":memory:");
  ensureSchema(conn);
  assert.match(digestText(readDigest(conn, T0)), /brain is empty/);
});

test("capture asks once after enough explaining, and not when the agent records by itself", () => {
  let state = newCaptureState(T0, 10);
  const stop = (chars: number, recordedNow = 10, stopHookActive = false) => {
    const decision = decideCapture(state, { stopHookActive, lastMessageChars: chars, recordedNow });
    state = decision.state;
    return decision.ask;
  };
  assert.equal(stop(800), false, "a short reply is not worth an interruption");
  assert.equal(stop(CAPTURE_AFTER_CHARS), true, "after a lot of explaining with nothing recorded, ask");
  assert.equal(stop(5000, 10, true), false, "never ask while already continuing because of the hook");
  assert.equal(stop(CAPTURE_AFTER_CHARS, 12), false, "the agent recorded something: start counting again");
  assert.equal(stop(CAPTURE_AFTER_CHARS - 1), false);
  assert.equal(stop(10), true);
  assert.equal(stop(CAPTURE_AFTER_CHARS), true);
  assert.equal(stop(CAPTURE_AFTER_CHARS), false, "three asks in one session is the limit");
});

test("the hook script: prints the digest at session start and blocks a stop when nothing was recorded", async () => {
  const dir = mkdtempSync(join(tmpdir(), "engram-hook-test-"));
  const file = join(dir, "brain.rl");
  try {
    const { db, conn } = openStore(file);
    seed(conn);
    db.checkpoint();
    // The store stays open for writing here, as it is while the MCP server runs: the hook must ask
    // the server instead of opening the file. The server leaves its port next to the brain.
    const server = (await startHttpServer(conn, 0))!;
    writeFileSync(`${file}.server.json`, JSON.stringify({ port: server.port, pid: process.pid }));

    // Not spawnSync: this process must stay free to answer the hook's request.
    const run = (event: string, input: object, env: Record<string, string> = {}) =>
      new Promise<{ status: number | null; stdout: string; stderr: string }>((done) => {
        const child = spawn(process.execPath, [join(root, "node_modules", "tsx", "dist", "cli.mjs"), join(root, "src", "hooks", "run.ts"), event, "--db", file], {
          env: { ...process.env, CLAUDE_PLUGIN_DATA: dir, ...env },
        });
        let stdout = "";
        let stderr = "";
        child.stdout.on("data", (chunk) => (stdout += chunk));
        child.stderr.on("data", (chunk) => (stderr += chunk));
        child.on("close", (status) => done({ status, stdout, stderr }));
        child.stdin.end(JSON.stringify(input));
      });

    const start = await run("session-start", { session_id: "s1", source: "startup" });
    assert.equal(start.status, 0, start.stderr);
    const output = JSON.parse(start.stdout) as { hookSpecificOutput: { hookEventName: string; additionalContext: string } };
    assert.equal(output.hookSpecificOutput.hookEventName, "SessionStart");
    assert.match(output.hookSpecificOutput.additionalContext, /2 concepts in AI/);

    assert.equal((await run("session-start", { session_id: "s1", agent_type: "Explore" })).stdout, "", "subagents are left alone");

    const long = "x".repeat(CAPTURE_AFTER_CHARS + 10);
    assert.equal((await run("stop", { session_id: "s1", last_assistant_message: "ok" })).stdout, "");
    const blocked = JSON.parse((await run("stop", { session_id: "s1", last_assistant_message: long })).stdout) as { decision: string; reason: string };
    assert.equal(blocked.decision, "block");
    assert.match(blocked.reason, /call remember once/);
    assert.equal((await run("stop", { session_id: "s1", stop_hook_active: true, last_assistant_message: long })).stdout, "");
    assert.equal((await run("stop", { session_id: "s2", last_assistant_message: long }, { ENGRAM_CAPTURE: "off" })).stdout, "", "can be turned off");

    const none = spawnSync(process.execPath, [join(root, "node_modules", "tsx", "dist", "cli.mjs"), join(root, "src", "hooks", "run.ts"), "session-start", "--db", join(dir, "nope.rl")], { input: "{}", encoding: "utf8" });
    assert.deepEqual([none.status, none.stdout], [0, ""], "no brain file: stay silent, never fail the session");
    await server.close();
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
});
