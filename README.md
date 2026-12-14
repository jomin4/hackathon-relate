<div align="center">

# Engram

**What you learn with your AI agent, kept as a graph and shown as a brain that forgets.**

An MCP server built on [Relate](https://relatedb.ai), Neo4j's embedded graph database.

[![CI](https://github.com/jomin4/hackathon-relate/actions/workflows/ci.yml/badge.svg)](https://github.com/jomin4/hackathon-relate/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-%E2%89%A520-339933)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)
![MCP](https://img.shields.io/badge/MCP-13%20tools-7F77DD)
![License](https://img.shields.io/badge/code-MIT-blue)

<img src="docs/media/hero.gif" alt="A 3D brain turning slowly. Glowing nodes are concepts; lines between them are connections." width="560">

[Watch the 2-minute demo](docs/media/demo.mp4) · [한국어](README.ko.md) · [Quick start](#quick-start) · [How it works](#how-it-works)

</div>

---

## The problem

An AI agent explains something, you nod, and a week later you ask it the same question. The agent's
memory tools remember facts about *you* for the *agent*. Nothing keeps track of what **you** still know.

Engram does. It is a small server you connect to your coding agent (Claude Code, Cursor, anything that
speaks MCP). While you work:

- concepts you meet are **recorded** as nodes of a graph, with what each one builds on;
- the agent **quizzes** you in conversation, and only recalling makes a memory stronger;
- everything **fades** on a forgetting curve unless you review it;
- before explaining or starting a task, the agent **asks the graph what you already know**;
- the graph is drawn as a **3D brain**: a lobe per field, brightness per concept.

No API key and no model call of its own: your agent is the language model, Engram is the memory.

| Other agent-memory tools | Engram |
|---|---|
| What the **agent** remembers | What the **person** remembers |
| Facts are stored and retrieved | Knowledge decays, is tested, and is reinforced |
| The model decides what is true | The model reports small observations; the server computes every memory value |

## What it looks like

### 1. A question, graded by a rubric

The graph picks what to ask. The agent fixes two to four key points *before* it reads your answer and
marks each one met or not. The server turns the marks into the grade, so a generous agent cannot inflate
it. Here the agent claimed a 4; two of three points were met, so a 2 is recorded, and the wrong belief
the answer showed is stored as a misconception.

<img src="docs/media/quiz.gif" alt="The agent asks a stored question, records an answer with two of three key points met, then a full answer; the node brightens." width="760">

### 2. Recall strengthens what is underneath, and connections fuse

Answering a concept correctly passes partial credit down its prerequisite edges, and concepts recalled
together grow a connection. Past a threshold the connection **fuses**: the white line.

<img src="docs/media/fuse.gif" alt="One more joint recall takes a connection past the threshold and the two concepts fuse." width="760">

### 3. A new field takes a lobe

"Record what I just learned about login security." The agent decides the content (names, one-sentence
definitions, what requires what). The server decides the storage: ids, duplicates, memory values, and
which lobe of the brain the field gets. New concepts are faint until you recall them.

<img src="docs/media/new-domain.png" alt="The brain with a fourth field, Security, lit in the occipital lobe." width="760">

### 4. The agent asks what you know before it explains

`recall_context` searches your concepts and notes, then walks the graph from each match: weak
prerequisites underneath, concepts fused to it, notes you left in other projects.

<img src="docs/media/context-captioned.png" alt="The list of tool calls on the right shows recall_context returning a level for each concept." width="760">

### 5. A hub of shared brains

Publish a snapshot and it joins a gallery. The hub is its own Relate graph with one node per concept
across all brains, so it can answer what no single brain can: *who knows RAG, how well, and what did
they learn next?*

<img src="docs/media/hub.gif" alt="A gallery of small 3D brains. Typing rag keeps only the brains that know it; clicking one opens it." width="720">

## Quick start

Requires Node.js 20 or newer. CI runs on Windows and Linux; macOS is expected to work but is not tested there.

```bash
git clone https://github.com/jomin4/hackathon-relate.git
cd hackathon-relate
npm install        # also builds the 3D view
npm run view       # serves the demo brain: open http://localhost:4319
```

`npm install` warns that install scripts of `koffi` and `esbuild` were not run. That is expected; everything
works without them.

The demo brain is the file [`data/brain.rl`](data/brain.rl): eight weeks of study by a simulated learner,
produced by the same functions the MCP tools call. It keeps fading as the days pass, like a real one.
`npm run replay` rebuilds it as of today and prints every tool call.

### Connect it to your agent

```bash
cp .mcp.json.example .mcp.json     # Claude Code reads this when it opens the folder
```

```json
{
  "mcpServers": {
    "engram": {
      "command": "node",
      "args": ["node_modules/tsx/dist/cli.mjs", "src/server/index.ts"],
      "env": { "ENGRAM_DB": "data/my-brain.local.rl" }
    }
  }
}
```

Your own brain starts empty in `data/my-brain.local.rl` (not committed). Then just talk:

| Say | The agent calls |
|---|---|
| "Record what I learned about X" | `remember` |
| "Quiz me" | `next_question`, `record_answer`, `find_gap` |
| "Show me my brain" | `open_brain` |
| "Give me a path to study backend" | `add_curriculum` (`backend`, `ai`, `frontend`) |
| "Summarize today" | `summarize_session` |
| "Share my brain" | `publish_brain` |

### Optional: hooks, so it works without being asked

```bash
npm run hooks -- install    # this project only; `--user` for every project; `uninstall` removes them
```

- **Session start**: the agent is told what is fading, your streak and your open misconceptions, and
  offers a two-minute review. Engram has no notification channel; the agent's first reply is the reminder.
- **Stop**: when the agent explained a lot and recorded nothing, it is asked once to record what was new.

### Optional: the hub

```bash
npm run hub                 # http://localhost:4400/hub, starts with nine sample brains
```

Deploying it publicly is described in [docs/deploy-render.md](docs/deploy-render.md).

## How it works

### Architecture

```mermaid
flowchart TB
  subgraph local["Your machine"]
    agent["Agent"]
    hooks["Hooks"]
    browser["3D view"]
    subgraph server["Engram server"]
      tools["MCP tools"]
      engine["Engine"]
      http["HTTP API"]
    end
    brain[("brain.rl")]
  end
  subgraph shared["Hub"]
    hub["Hub server"]
    hubdb[("hub.rl")]
    visitors["Visitors"]
  end
  agent -- "MCP" --> tools
  tools --> engine --> brain
  http --> brain
  browser -- "poll" --> http
  hooks -- "state" --> http
  hooks -. "digest" .-> agent
  tools -- "snapshot" --> hub
  hub --> hubdb
  visitors --> hub
```

| Part | What it is |
|---|---|
| Agent | Claude Code, Cursor or any MCP client. It is the language model; Engram never calls one |
| MCP tools | The 13 tools, over stdio |
| Engine | FSRS updates, credit to prerequisites, fusion, rubric grading |
| HTTP API | `/api/brain` for the view (polled every two seconds) and `/api/hook/state` for the hooks |
| brain.rl | One Relate file: one person's brain |
| Hooks | `SessionStart` adds a digest of the brain; `Stop` asks the agent to record when nothing was |
| Hub | Optional. Receives snapshots from `publish_brain` and keeps them in its own Relate graph |

One process owns the store because Relate allows a single writer. That process serves both the MCP
tools and the view, so the brain on screen changes while you answer.

### The graph

One store is one person's brain. Memory state lives on the nodes and edges themselves.

```mermaid
flowchart LR
  Session -- HAS --> Review -- OF --> Concept
  Session -- HAS --> Exposure -- OF --> Concept
  Session -- HAS --> Note -- ABOUT --> Concept
  Review -- CREDITED --> Concept
  Concept -- REQUIRES --> Concept
  Concept -- ASSOCIATED --- Concept
  Concept -- IN_TOPIC --> Topic -- IN_DOMAIN --> Domain
  Concept -- HAS_QUESTION --> Question
  Concept -- HAS_MISCONCEPTION --> Misconception
  Concept -- USED_IN --> Project
  Note -- IN_PROJECT --> Project
```

`REQUIRES` carries a `weight`, `ASSOCIATED` a `strength` and a `fusedAt`, and `CREDITED` the `fraction` and `hops` of the credit.

| Node | What it holds |
|---|---|
| `Concept` | `stability`, `difficulty`, `lastReviewedAt`, `reps`, `lapses`, `state` (`new`, `exposed`, `learning`, `consolidated`) |
| `Domain` / `Topic` | A field owns a lobe (up to eight); a topic is a patch of that lobe |
| `Review` / `Exposure` | Append-only history: an answer with its rubric, or an explanation that was only read |
| `Question` / `Misconception` | A question with its key points; a wrong belief, reopened when seen again |
| `Note` / `Project` | What you wrote down, and the repository where it came up |

### Why a graph, and why Relate

Each core operation is a traversal, not a lookup:

1. **What to ask next.** Among concepts whose probability of recall fell below 90%, prefer the one
   whose `REQUIRES*1..2` neighbourhood contains the most fading prerequisites: one question, many refreshed.
2. **Credit.** A correct answer walks `REQUIRES` downwards and gives each learned prerequisite a share
   (half per hop), recorded as `(Review)-[:CREDITED]->(Concept)`.
3. **Finding the gap.** After a wrong answer, walk `REQUIRES*1..4` and return the weakest prerequisite
   with the path that leads to it.
4. **Fusion.** Concepts recalled together strengthen `ASSOCIATED`; at 0.8 it is marked fused.
5. **State at any time.** Recall probability is computed in Cypher from `$at`, so the same query shows
   the brain today or a month from now.
6. **Context for a task.** Full-text search finds entry points; the graph around them supplies the rest.

The forgetting curve is evaluated inside the query, on the stored stability:

```cypher
(1.0 + $factor * (duration.inSeconds(c.lastReviewedAt, datetime($at)).seconds / 86400.0) / c.stability) ^ $decay
```

Relate specifically, because the brain should be **a file you own**: embedded in the server process, no
database to run, `data/brain.rl` can be copied, committed or shared. The hub uses the same engine for a
different shape of graph:

```cypher
MATCH (:SharedConcept {key: $key})<-[:REQUIRES]-(next:SharedConcept)<-[:KNOWS]-(b:Brain)
RETURN next.name AS name, count(DISTINCT b) AS brains ORDER BY brains DESC
```

Relate features in use: embedded single-file store, transactions, uniqueness constraints, two full-text
indexes, variable-length paths and temporal functions.

### The memory model

- **Per concept:** [FSRS](https://github.com/open-spaced-repetition/fsrs4anki) (stability,
  difficulty, retrievability), with the published default parameters.
- **Exposure is not recall.** A concept that was only explained is a faint node with no memory strength.
- **Grades come from rubrics.** All points met is a 3; met with a hint, or at least half, is a 2; fewer
  is a 1. The agent's own rating can lower the result or lift a clean 3 to a 4, nothing else.
- **Credit to prerequisites** follows the idea of Math Academy's FIRe. The weights here (0.5 per hop, two
  hops) are my own choice, not theirs.
- **A shaky prerequisite blocks what is built on it.** Nothing new is introduced on top of a concept
  whose stability is under two days.

"Concepts move closer and fuse" is a picture of consolidation, not a claim about neurons. The lobes are
a layout: which field sits in which lobe says nothing about real brain function.

### MCP tools

| Tool | What it does |
|---|---|
| `remember` | Records several concepts, prerequisites, a note and the project in one transaction; reuses existing concepts |
| `log_exposure` | Marks one concept as explained |
| `next_question` | Picks what to ask, with the stored question, points missed last time and open misconceptions |
| `record_answer` | Derives the grade from the rubric, updates memory, passes credit, strengthens connections |
| `find_gap` | The weakest prerequisite behind a wrong answer, with its path |
| `recall_context` | What the person knows about a task: levels, weak prerequisites, notes, projects |
| `summarize_session` | What happened in this session; saves a summary note |
| `reorganize` | Moves, renames or merges concepts without losing history |
| `add_curriculum` | Loads a ready-made path of unlearned concepts |
| `brain_state` | Fields, counts, what is fading, the streak |
| `open_brain` | Opens the 3D view, optionally focused on a concept or field |
| `publish_brain` / `unpublish_brain` | Shares or removes a snapshot on the hub |

## Engineering notes

Things that did not work the first time, and what I did about them.

- **A store held for writing cannot be opened read-only by another process.** The hooks were designed to
  read the file directly; on Windows that fails with an internal error. They now ask the running server
  over HTTP (it leaves its port next to the brain file) and read a copy only when no server runs.
- **Letting the model choose the grade corrupted everything downstream.** In the first live session a
  barely recalled prerequisite immediately unlocked the next concept. Grades now come from checked key
  points, and a prerequisite must be stable for two days before anything is built on it.
- **Published snapshots are rebuilt, not filtered.** The hub reconstructs every upload from the fields it
  knows, so notes, answers and project names cannot travel with one. A test tries to smuggle them in.
- **Migrations keep a copy.** A store from the first schema is converted when it is opened; because an
  open store is locked, the copy is taken before opening and kept only if a migration was needed.
- **The view draws many brains with one canvas.** The gallery uses an orthographic camera where one world
  unit is one CSS pixel, and moves each brain to where its card sits on the page.
- **CI found what my machine did not.** A test file passed every test and still failed on the Windows
  runner, because idle HTTP connections were left open at exit.

## Tests and CI

```bash
npm test          # 47 tests on in-memory stores: engine, knowledge, grading, hooks, hub
npm run smoke     # starts the real MCP server and calls all 13 tools over stdio
npm run typecheck
```

CI runs all three on Ubuntu and Windows, and a separate job starts the hub the way it is deployed.

## Project layout

```
data/brain.rl            the demo brain (a Relate store, committed)
src/graph/               schema, migration, fields and lobes, the brain-state query
src/memory/              FSRS, the engine, knowledge tools, grading, publishing
src/server/              MCP tool registration and the HTTP API
src/hooks/               Claude Code hooks and their installer
src/hub/                 the hub's graph and server
src/seed/                curriculum packs: backend, AI, frontend
scripts/                 replay, MCP smoke test, hub samples, demo recording
web/                     the 3D view: Vite, React, three.js
.claude/skills/engram/   the skill that tells an agent how to use the tools
```

## Limits

- The demo brain and the hub's sample brains come from simulated learners, not people.
- Grading still depends on the agent marking key points honestly; the rubric narrows the judgement, it
  does not remove it.
- Two names for one concept ("Vector search", "벡터 검색") are not merged automatically. The server
  proposes look-alikes and the agent merges them with `reorganize`. There is no vector search yet.
- One agent session per brain file at a time.
- The hub has no sign-in yet: the first publish returns a key that proves ownership.
- Hooks are for Claude Code. Other MCP clients get the tools, prompts and server instructions.

## Stack

| | |
|---|---|
| Graph | Relate 1.4 (`@relate/relate`), embedded, single file |
| Server | Node.js, TypeScript, `@modelcontextprotocol/sdk`, zod |
| View | Vite, React 19, three.js, react-three-fiber |
| Tests | `node:test` through tsx, GitHub Actions |

## Credits

- Built for the [Relate by Neo4j Hackathon](https://relate.devpost.com) (November to December 2026).
- **AI tools:** written with [Claude Code](https://claude.com/claude-code). I set the direction and reviewed
  the results; Claude wrote most of the code, tests and documentation. Commits carry a `Co-Authored-By` line.
- **Brain model:** `web/public/brain.glb` is adapted from [Brain for Blender](https://brainder.org/brain-for-blender)
  by Anderson Winkler, CC BY-SA 3.0, and is distributed under the same license. Changes and the rebuild
  script are in [web/public/brain.LICENSE.md](web/public/brain.LICENSE.md). Prepared with Blender through
  [blender-mcp](https://github.com/ahujasid/blender-mcp).
- **Algorithms:** FSRS by Jarrett Ye and contributors, as described in
  [Implementing FSRS in 100 Lines](https://borretti.me/article/implementing-fsrs-in-100-lines).
- The demo video and GIFs are recorded from the running app by [`scripts/demo/record.mjs`](scripts/demo/record.mjs).

The code is MIT licensed. The brain model is CC BY-SA 3.0.
