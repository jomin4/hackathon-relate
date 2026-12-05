// Adds or removes Engram's Claude Code hooks in a settings file.
//
//   npm run hooks -- print                       show the hook entries, change nothing
//   npm run hooks -- install                     this project: .claude/settings.local.json
//   npm run hooks -- install --user              every project: ~/.claude/settings.json
//   npm run hooks -- install --project <dir>     another project's .claude/settings.local.json
//   npm run hooks -- uninstall [--user | --project <dir>]
//   --db <file>   the brain the hooks read (default: ENGRAM_DB of the engram entry in .mcp.json, else data/my-brain.local.rl)
//
// Only entries that run this repository's hook script are touched; other hooks are kept.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveStore } from "../graph/db.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const slash = (path: string) => path.replace(/\\/g, "/");
const script = slash(join(root, "src", "hooks", "run.ts"));
const tsx = slash(join(root, "node_modules", "tsx", "dist", "cli.mjs"));

const args = process.argv.slice(2);
const action = args[0] ?? "print";
const flag = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

function defaultDb() {
  try {
    const config = JSON.parse(readFileSync(join(root, ".mcp.json"), "utf8")) as { mcpServers?: Record<string, { env?: Record<string, string> }> };
    const fromConfig = config.mcpServers?.engram?.env?.ENGRAM_DB;
    if (fromConfig) return fromConfig;
  } catch {
    // no .mcp.json here
  }
  return "data/my-brain.local.rl";
}
const db = slash(resolveStore(flag("--db") ?? defaultDb()));

type Handler = { type: "command"; command: string; args: string[]; timeout: number };
type Group = { matcher?: string; hooks: Handler[] };
const handler = (event: string): Handler => ({ type: "command", command: "node", args: [tsx, script, event, "--db", db], timeout: 20 });
const ours = (group: Group) => group.hooks?.some((hook) => hook.args?.some((arg) => slash(String(arg)) === script));

/** The two entries, in the shape Claude Code's settings use. */
export const entries = (): Record<string, Group[]> => ({
  SessionStart: [{ hooks: [handler("session-start")] }],
  Stop: [{ hooks: [handler("stop")] }],
});

const target = args.includes("--user")
  ? join(homedir(), ".claude", "settings.json")
  : join(resolve(flag("--project") ?? root), ".claude", "settings.local.json");

if (action === "print") {
  console.log(JSON.stringify({ hooks: entries() }, null, 2));
  console.log(`\nBrain the hooks read: ${db}`);
  console.log(`To install: npm run hooks -- install   (writes ${target})`);
} else if (action === "install" || action === "uninstall") {
  let settings: { hooks?: Record<string, Group[]> } & Record<string, unknown> = {};
  if (existsSync(target)) {
    try {
      settings = JSON.parse(readFileSync(target, "utf8"));
    } catch {
      console.error(`hooks: ${target} is not valid JSON. Fix it first; nothing was changed.`);
      process.exit(1);
    }
  }
  const hooks = settings.hooks ?? {};
  for (const [event, groups] of Object.entries(entries())) {
    const kept = (hooks[event] ?? []).filter((group) => !ours(group));
    hooks[event] = action === "install" ? [...kept, ...groups] : kept;
    if (hooks[event].length === 0) delete hooks[event];
  }
  if (Object.keys(hooks).length) settings.hooks = hooks;
  else delete settings.hooks;
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, `${JSON.stringify(settings, null, 2)}\n`);
  console.log(`hooks: ${action === "install" ? "installed in" : "removed from"} ${target}`);
  if (action === "install") {
    console.log(`hooks: reading the brain at ${db}`);
    console.log("hooks: restart the agent session for them to load. ENGRAM_CAPTURE=off turns the record reminder off.");
  }
} else {
  console.error("hooks: use print, install or uninstall.");
  process.exit(1);
}
