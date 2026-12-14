// Records the demo video and the stills the README uses, by driving the real app.
//
//   npm i --no-save playwright-core     (once; uses the Chrome that is installed)
//   node scripts/demo/record.mjs        writes docs/media/raw/demo.webm, scenes.json and *.png
//   node scripts/demo/cut.mjs           cuts the video into docs/media/demo.mp4 and the GIFs
//
// Nothing here is staged footage: a fresh demo brain is built with the replay script, a real
// Engram MCP server and a real hub are started on it, and every caption describes a tool call
// that this script makes over MCP while the page is being recorded.
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const out = join(root, "docs", "media", "raw");
const work = mkdtempSync(join(tmpdir(), "engram-demo-"));
const tsx = join(root, "node_modules", "tsx", "dist", "cli.mjs");
const VIEW = 4391;
const HUB = 4491;
const SIZE = { width: 1280, height: 720 };
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

mkdirSync(out, { recursive: true });

// 1. A brain as of today, so nothing in it has faded since it was built.
const brain = join(work, "brain.rl");
console.log("demo: building a fresh brain");
const replay = spawnSync(process.execPath, [tsx, join(root, "scripts", "replay.ts"), "--quiet"], { env: { ...process.env, ENGRAM_DB: brain }, encoding: "utf8" });
if (replay.status !== 0) throw new Error(replay.stderr);

// 2. A hub with the sample brains, and the Engram server on the fresh brain.
const hub = spawn(process.execPath, [tsx, join(root, "src", "hub", "server.ts")], {
  env: { ...process.env, ENGRAM_HUB_DB: join(work, "hub.rl"), ENGRAM_HUB_PORT: String(HUB) },
  stdio: "ignore",
});
const client = new Client({ name: "demo-recorder", version: "1.0.0" });
await client.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: [tsx, join(root, "src", "server", "index.ts")],
    env: { ...process.env, ENGRAM_DB: brain, ENGRAM_PORT: String(VIEW), ENGRAM_NO_OPEN: "1", ENGRAM_HUB_URL: `http://localhost:${HUB}` },
    stderr: "ignore",
  }),
);
const call = async (name, args = {}) => JSON.parse((await client.callTool({ name, arguments: args })).content[0].text);
await sleep(2500);

// 3. The browser. The overlay (caption and the list of tool calls) exists only in the recording.
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--hide-scrollbars"] });
const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 1, recordVideo: { dir: work, size: SIZE }, colorScheme: "dark" });
await context.addInitScript(() => {
  const mount = () => {
    if (document.getElementById("demo-overlay")) return;
    const style = document.createElement("style");
    style.textContent = `
      #demo-overlay { position: fixed; inset: 0; pointer-events: none; z-index: 9999; font-family: "Segoe UI", system-ui, sans-serif; }
      #demo-caption { position: absolute; left: 50%; bottom: 34px; transform: translateX(-50%); max-width: 900px; padding: 12px 22px;
        border-radius: 12px; background: rgba(8, 10, 22, 0.86); border: 1px solid rgba(150, 170, 255, 0.28); color: #f2f4fb;
        font-size: 21px; line-height: 1.4; text-align: center; opacity: 0; transition: opacity 0.35s; }
      #demo-caption.on { opacity: 1; }
      #demo-caption.top { left: auto; right: 30px; bottom: auto; top: 26px; transform: none; max-width: 560px; text-align: left; font-size: 19px; }
      #demo-caption small { display: block; margin-top: 3px; font-size: 15px; color: #9aa4c2; }
      #demo-log { position: absolute; right: 22px; top: 22px; width: 430px; padding: 12px 14px; border-radius: 12px;
        background: rgba(8, 10, 22, 0.82); border: 1px solid rgba(150, 170, 255, 0.2); color: #c9d1e6;
        font: 13px/1.5 "Cascadia Mono", Consolas, monospace; opacity: 0; transition: opacity 0.35s; }
      #demo-log.on { opacity: 1; }
      #demo-log b { color: #ffd166; font-weight: 600; }
      #demo-log i { color: #5fd38d; font-style: normal; }
      #demo-log .who { color: #8d97b3; font-family: "Segoe UI", system-ui, sans-serif; font-size: 12px; margin-bottom: 4px; }
      #demo-log div + div { margin-top: 7px; }
      #demo-card { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
        background: #03040a; color: #f2f4fb; opacity: 0; transition: opacity 0.5s; text-align: center; }
      #demo-card.on { opacity: 1; }
      #demo-card h1 { margin: 0; font-size: 64px; font-weight: 600; letter-spacing: 0.04em; }
      #demo-card p { margin: 14px 0 0; font-size: 24px; color: #9aa4c2; max-width: 900px; }
      #demo-card em { margin-top: 26px; font-style: normal; font-size: 17px; color: #6b7592; }`;
    document.documentElement.appendChild(style);
    const overlay = document.createElement("div");
    overlay.id = "demo-overlay";
    overlay.innerHTML = '<div id="demo-log"></div><div id="demo-caption"></div><div id="demo-card"></div>';
    document.documentElement.appendChild(overlay);
    const saved = JSON.parse(sessionStorage.getItem("demo-log") || "[]");
    if (saved.length) {
      document.getElementById("demo-log").innerHTML = saved.join("");
      document.getElementById("demo-log").classList.add("on");
    }
  };
  if (document.documentElement) mount();
  document.addEventListener("DOMContentLoaded", mount);
});
const page = await context.newPage();
const started = Date.now();
const scenes = [];
const scene = (id) => scenes.push({ id, at: (Date.now() - started) / 1000 });

const caption = (text, sub = "", top = false) =>
  page.evaluate(([t, s, atTop]) => {
    const el = document.getElementById("demo-caption");
    el.innerHTML = t + (s ? `<small>${s}</small>` : "");
    el.classList.toggle("top", atTop);
    el.classList.toggle("on", !!t);
  }, [text, sub, top]);
const card = (title, text, foot = "") =>
  page.evaluate(([a, b, c]) => {
    const el = document.getElementById("demo-card");
    el.innerHTML = a ? `<h1>${a}</h1><p>${b}</p>${c ? `<em>${c}</em>` : ""}` : "";
    el.classList.toggle("on", !!a);
  }, [title, text, foot]);
/** Adds a tool call to the list on screen: who asked, the call, and what came back. */
const log = (who, callText, result) =>
  page.evaluate(([w, c, r]) => {
    const lines = JSON.parse(sessionStorage.getItem("demo-log") || "[]");
    lines.push(`<div><div class="who">${w}</div><b>${c}</b><br><i>${r}</i></div>`);
    while (lines.length > 4) lines.shift();
    sessionStorage.setItem("demo-log", JSON.stringify(lines));
    const el = document.getElementById("demo-log");
    el.innerHTML = lines.join("");
    el.classList.add("on");
  }, [who, callText, result]);
const hideLog = () => page.evaluate(() => { sessionStorage.removeItem("demo-log"); document.getElementById("demo-log").classList.remove("on"); });
const shot = (name) => page.screenshot({ path: join(out, `${name}.png`) });
/** The same frame without the recording overlay, for the README. */
const clean = async (name) => {
  await page.evaluate(() => (document.getElementById("demo-overlay").style.visibility = "hidden"));
  await page.screenshot({ path: join(out, `${name}-clean.png`) });
  await page.evaluate(() => (document.getElementById("demo-overlay").style.visibility = ""));
};
const view = `http://localhost:${VIEW}`;

try {
  // ---- Title
  await page.goto(`${view}/`);
  await card("Engram", "What you learn with your AI agent, kept as a graph<br>and shown as a brain that forgets.", "An MCP server on Relate, Neo4j's embedded graph database");
  scene("title");
  await sleep(4200);
  await card("", "");

  // ---- The brain, first with nothing over it (the README's opening picture is cut from here)
  scene("hero");
  await sleep(7000);
  await clean("brain");
  scene("brain");
  await caption("Every concept you met while working with your agent is a node.", "Brightness is the chance you still remember it. A lobe is a field of study.");
  await sleep(7500);
  await shot("brain");
  await caption("Concepts recalled together grow a connection.", "Past a threshold they fuse into long-term memory: the white lines.");
  await sleep(6000);

  // ---- Record
  scene("record");
  await caption("“Record what I just learned about login security.”", "The agent decides the content. The server decides the storage.");
  await sleep(1800);
  const recorded = await call("remember", {
    domain: "Security",
    topic: "Authentication",
    project: "orders-api",
    concepts: [
      { name: "Hashing", summary: "A one-way function that turns input into a fixed-size digest.", question: "Why can a hash not be turned back into its input?", key_points: ["one-way function", "fixed-size output", "same input gives the same digest"] },
      { name: "Salt", summary: "Random data added to each password before hashing.", requires: ["Hashing"], question: "What does a salt protect against?", key_points: ["unique per password", "defeats precomputed tables", "stored next to the hash"] },
      { name: "Password hashing", summary: "Storing a slow, salted hash instead of the password.", requires: ["Hashing", "Salt"], question: "How should a server store passwords?", key_points: ["never the plain password", "a slow algorithm such as bcrypt or argon2", "a salt per password"] },
      { name: "Session token", summary: "A random value that identifies a logged-in user on each request.", question: "What makes a session token safe?", key_points: ["unguessable random value", "expires", "sent over HTTPS only"] },
    ],
    note: "orders-api: we moved from SHA-256 to argon2 after the review flagged fast hashes.",
  });
  await log("you: record what I learned", "remember(domain: Security, 4 concepts, note)", `${recorded.created.length} created · new field → ${recorded.domain.lobe} lobe`);
  await sleep(1200);
  await page.goto(`${view}/?area=Security`);
  await caption("A new field takes a lobe. The concepts appear faint:", "recording something is not the same as remembering it.");
  await sleep(6500);
  await shot("record");
  await clean("record");

  // ---- Quiz, graded by rubric
  scene("quiz");
  await page.goto(`${view}/?focus=${recorded.created[0].id}`);
  const next = await call("next_question", { area: "Security" });
  await log("agent: what should I ask?", "next_question(area: Security)", `${next.mode} → ${next.concept.name} · stored question, ${next.storedQuestion.keyPoints.length} key points`);
  await caption(`“${next.storedQuestion.text}”`, "The graph picks the question. The rubric was fixed when the concept was recorded.");
  await sleep(6000);
  const first = await call("record_answer", {
    concept: next.concept.id,
    rating: 4,
    question: next.storedQuestion.text,
    answer: "It gives the same size output every time, and you can reverse it with the key.",
    points: [
      { point: "one-way function", met: false },
      { point: "fixed-size output", met: true },
      { point: "same input gives the same digest", met: true },
    ],
    misconception: { belief: "A hash can be reversed with a key", correction: "Hashing has no key and no inverse; that is encryption." },
  });
  await log("agent: checks each key point", "record_answer(points: 2 of 3 met, rating: 4 claimed)", `grade ${first.rating} from the rubric · misconception stored`);
  await caption(`The agent claimed a 4. Two of three key points were met, so the server records a ${first.rating}.`, "The wrong belief is stored too: “a hash can be reversed with a key”.");
  await sleep(7500);
  await shot("quiz");
  await clean("focus");
  const second = await call("record_answer", {
    concept: next.concept.id,
    question: next.storedQuestion.text,
    answer: "It is one-way: fixed-size digest, same input same output, no inverse.",
    points: [
      { point: "one-way function", met: true },
      { point: "fixed-size output", met: true },
      { point: "same input gives the same digest", met: true },
    ],
    resolved: ["A hash can be reversed with a key"],
  });
  await log("you answer again, correctly", "record_answer(points: 3 of 3 met, resolved: 1)", `grade ${second.rating} · stable ${second.stabilityDays.after} days · misconception closed`);
  await caption("Answered again, in full: the node brightens and the misconception closes.", "Only recall strengthens memory. Reading an explanation does not.");
  await sleep(6500);

  // ---- Credit and fusion
  scene("fuse");
  const state = await (await fetch(`${view}/api/brain`)).json();
  const pair = state.edges.filter((edge) => edge.kind === "ASSOCIATED" && !edge.fused).sort((a, b) => b.strength - a.strength)[0];
  const nameOf = (id) => state.nodes.find((node) => node.id === id).name;
  await page.goto(`${view}/?focus=${pair.source}`);
  await caption(`${nameOf(pair.source)} and ${nameOf(pair.target)} have been recalled together before.`, `Their connection is at ${Math.round(pair.strength * 100)}%.`);
  await sleep(4500);
  const fused = await call("record_answer", {
    concept: pair.source,
    question: `Explain ${nameOf(pair.source)} using ${nameOf(pair.target)}.`,
    points: [{ point: "defines it correctly", met: true }, { point: `uses ${nameOf(pair.target)} correctly`, met: true }],
    also_recalled: [pair.target],
  });
  const link = fused.connections.find((item) => item.id === pair.target);
  await log("one more joint recall", `record_answer(${nameOf(pair.source)}, also_recalled: ${nameOf(pair.target)})`, `credit → ${fused.credited.length} prerequisite(s) · link ${Math.round(link.strength * 100)}%${fused.fusedNow.length ? " · FUSED" : ""}`);
  await caption(
    fused.fusedNow.length ? "Recalled together once more: the two concepts fuse." : "Recalled together once more: the connection grows.",
    `Prerequisites underneath got partial credit without being asked (${fused.credited.map((item) => item.name).slice(0, 3).join(", ") || "none yet"}).`,
  );
  await sleep(7500);
  await shot("fuse");

  // ---- Context for a new task
  scene("context");
  await page.goto(`${view}/`);
  const context2 = await call("recall_context", { task: "add retries with backoff to the payment client", project: "billing-service" });
  const levels = context2.concepts.slice(0, 4).map((item) => `${item.name}: ${item.level}`).join(" · ");
  await log("agent, before a task in another repo", "recall_context(task: add retries with backoff…)", levels || "nothing known yet");
  await caption("In another project, the agent first asks what you already know.", "Solid: build on it. Shaky: remind. Unknown: explain. Plus the notes you left elsewhere.");
  await sleep(8500);
  await shot("context");

  // ---- The hub
  scene("hub");
  const shared = await call("publish_brain", { name: "Demo Learner", tagline: "Backend, AI, frontend and now security" });
  await log("you: share my brain", "publish_brain(name: Demo Learner)", `${shared.shared.concepts} concepts shared · notes and answers stay local`);
  await caption("“Share my brain.” Only a snapshot is uploaded:", "concept names, structure and memory strength. Notes and answers never leave your machine.");
  await sleep(5000);
  await hideLog();
  await page.goto(`http://localhost:${HUB}/hub`);
  scene("hub-gallery");
  await sleep(5000);
  await clean("hub");
  await caption("The hub: every shared brain, side by side.", "It is its own Relate graph, with one node per concept across all brains.", true);
  await sleep(6000);
  await shot("hub");
  await page.mouse.move(430, 330, { steps: 12 });
  await sleep(2200);
  await page.mouse.move(760, 330, { steps: 12 });
  await sleep(1800);
  await page.locator("input.ask").click();
  await page.keyboard.type("rag", { delay: 220 });
  scene("hub-search");
  await caption("“Who knows RAG?”", "A query across brains: who knows it, how well, and what they learned next.", true);
  await sleep(6500);
  await shot("hub-search");
  await clean("hub-search");
  await page.locator("a.card").first().click();
  scene("hub-brain");
  await caption("Open any brain. It is a snapshot, read-only.", "");
  await sleep(6500);
  await shot("hub-brain");
  await clean("hub-brain");

  // ---- End
  scene("end");
  await caption("", "");
  await card("Engram", "Your knowledge as a graph: it fades, it connects, it can be asked.", "github.com/jomin4/hackathon-relate");
  await sleep(4500);
  scene("finish");
} finally {
  const video = page.video();
  await context.close();
  await browser.close();
  await client.close().catch(() => {});
  hub.kill();
  if (video) {
    const file = await video.path();
    copyFileSync(file, join(out, "demo.webm"));
  }
  writeFileSync(join(out, "scenes.json"), JSON.stringify(scenes, null, 2));
  await sleep(800);
  try {
    rmSync(work, { recursive: true, force: true, maxRetries: 3 });
  } catch {
    // the system clears the temp folder
  }
  console.log(`demo: wrote ${join(out, "demo.webm")} and ${scenes.length} scene marks`);
}
