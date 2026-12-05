// Claude Code hooks for Engram. Install them with: npm run hooks -- install
//
//   session-start   prints the state of the brain; Claude Code adds it to the session's context
//   stop            when a lot was explained and nothing recorded, asks the agent to record once
//
// Usage: node <tsx> src/hooks/run.ts <session-start|stop> --db <brain file>
// A hook must never break the session: every failure ends quietly with exit code 0.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openReadOnly, resolveStore } from "../graph/db.js";
import { storedVersion, SCHEMA_VERSION } from "../graph/schema.js";
import { CAPTURE_AFTER_CHARS, CAPTURE_REASON, type CaptureState, decideCapture, newCaptureState } from "./capture.js";
import { digestText, readDigest } from "./digest.js";

type HookInput = {
  session_id?: string;
  source?: string;
  agent_type?: string;
  stop_hook_active?: boolean;
  last_assistant_message?: string;
};

function readStdin(): Promise<string> {
  return new Promise((done) => {
    if (process.stdin.isTTY) return done("");
    let text = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (text += chunk));
    process.stdin.on("end", () => done(text));
    process.stdin.on("error", () => done(text));
    // A hook that waits forever would hold up the session.
    setTimeout(() => done(text), 3000).unref();
  });
}

const event = process.argv[2];
const dbFlag = process.argv.indexOf("--db");
const requested = dbFlag > 0 ? process.argv[dbFlag + 1] : process.env.ENGRAM_DB;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

type State = { digest: string; recorded: number };

/** The running Engram server holds the store, so ask it. It leaves its port next to the brain file. */
async function fromServer(path: string): Promise<State | null> {
  try {
    const { port } = JSON.parse(readFileSync(`${path}.server.json`, "utf8")) as { port: number };
    const response = await fetch(`http://127.0.0.1:${port}/api/hook/state`, { signal: AbortSignal.timeout(1500) });
    return response.ok ? ((await response.json()) as State) : null;
  } catch {
    return null;
  }
}

/** No server is running: read a copy of the file, so the store itself is never held open by a hook. */
function fromCopy(path: string): State | null {
  const dir = mkdtempSync(join(tmpdir(), "engram-read-"));
  try {
    const copy = join(dir, "brain.rl");
    copyFileSync(path, copy);
    const { conn } = openReadOnly(copy);
    if (storedVersion(conn) < SCHEMA_VERSION) return null; // the server migrates it when it opens it
    const recorded = Number(conn.query("MATCH (n) WHERE n:Exposure OR n:Review RETURN count(n) AS n").rows[0].n);
    return { digest: digestText(readDigest(conn)), recorded };
  } catch {
    return null;
  } finally {
    // The copy is still open in this process on Windows; the system clears the temp folder later.
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // left for the system
    }
  }
}

async function readState(path: string, waitForServer: boolean): Promise<State | null> {
  // At session start the MCP server may still be starting: give it a moment before reading a copy.
  for (let attempt = 0; attempt < (waitForServer ? 4 : 1); attempt++) {
    const state = await fromServer(path);
    if (state) return state;
    if (waitForServer) await sleep(500);
  }
  return fromCopy(path);
}

async function main() {
  if (!requested || process.env.ENGRAM_HOOKS === "off") return;
  const path = resolveStore(requested);
  if (!existsSync(path)) return; // no brain yet: the MCP server creates it on first use

  let input: HookInput = {};
  try {
    input = JSON.parse((await readStdin()) || "{}") as HookInput;
  } catch {
    input = {};
  }
  // Subagents work on a slice of a task; the brain belongs to the main conversation.
  if (input.agent_type) return;

  if (event === "session-start") {
    const state = await readState(path, true);
    if (state) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: state.digest } }));
    return;
  }

  if (event === "stop") {
    if (process.env.ENGRAM_CAPTURE === "off") return;
    const current = await readState(path, false);
    if (!current) return;
    const recordedNow = current.recorded;
    const dir = process.env.CLAUDE_PLUGIN_DATA || join(tmpdir(), "engram-hooks");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${(input.session_id ?? "session").replace(/[^a-zA-Z0-9_-]/g, "_")}.json`);
    let state: CaptureState = newCaptureState(new Date(), recordedNow);
    try {
      if (existsSync(file)) state = JSON.parse(readFileSync(file, "utf8")) as CaptureState;
    } catch {
      state = newCaptureState(new Date(), recordedNow);
    }
    const afterChars = Number(process.env.ENGRAM_CAPTURE_AFTER) || CAPTURE_AFTER_CHARS;
    const decision = decideCapture(
      state,
      { stopHookActive: !!input.stop_hook_active, lastMessageChars: (input.last_assistant_message ?? "").length, recordedNow },
      { afterChars, maxAsks: 3 },
    );
    writeFileSync(file, JSON.stringify(decision.state));
    if (decision.ask) process.stdout.write(JSON.stringify({ decision: "block", reason: CAPTURE_REASON }));
  }
}

main()
  .catch(() => {})
  .finally(() => process.exit(0));
