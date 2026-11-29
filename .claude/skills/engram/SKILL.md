---
name: engram
description: Use when the developer asks to be quizzed, to review, to study or to check what they remember about backend topics, or right after you explained a backend concept (databases, networking, concurrency, system architecture) while the engram MCP server is connected.
---

# Engram: the developer's memory as a graph

Engram models what the **person** remembers. It is not your memory. The graph lives in Relate; the
developer watches it as a 3D brain at http://localhost:4319 (or the Vite dev page).

## When to call which tool

| Moment | Tool |
|---|---|
| Start of a session, or before explaining a backend concept | `brain_state` (add `region` for the full list of ids) |
| Right after you explained a concept | `log_exposure` |
| The developer wants practice, or there is a natural pause | `next_question` |
| The developer answered your question | `record_answer` |
| The answer was wrong (rating 1) | `find_gap` |
| The developer asks to see their brain, or where a concept sits | `open_brain` |

## Rules

1. **Ask before you tell.** Reading does not strengthen memory; recalling does. When `next_question`
   returns a concept, ask one question and wait for the reply. Do not reveal the answer first.
2. **Grade honestly.** 1 = could not recall, 2 = recalled with real difficulty or gaps, 3 = recalled
   correctly, 4 = recalled instantly and fully. A generous grade makes the brain lie.
3. **You never set memory values.** Pass the grade; the server computes stability, credit and
   connection strength.
4. **Fill `also_recalled`.** If the answer correctly used other concepts in the brain, pass their ids.
   That is what grows and fuses connections.
5. **Say what changed.** After `record_answer`, tell the developer in one or two lines: the new
   stability in days, which prerequisites got credit, and any connection that fused.
6. **After a wrong answer, go down, not on.** Call `find_gap` and ask about the weakest prerequisite
   it names before returning to the original concept.
7. **Use ids from `brain_state`.** For a concept the brain does not have, call `log_exposure` with
   `region` and `summary` to create it; do not invent ids for the other tools.
8. **Show, do not describe.** When the developer asks to see their brain, call `open_brain` (pass
   `concept` or `region` to highlight it). If the result says the browser did not open, give the URL.
9. **A shaky prerequisite blocks what is built on it.** `next_question` will not introduce a concept
   whose prerequisite was only recalled with difficulty, and `find_gap` reports such a prerequisite
   as fragile. Do not skip ahead on your own.
10. **Do not log exposure for things you did not actually explain,** and do not record an answer the
   developer did not actually give.

## One question, start to finish

1. `next_question` returns `{ mode: "review", concept: { id: "db-btree", ... }, reason, alsoRefreshes }`.
2. You ask: "Why can a B-tree index answer a range query without scanning the table?"
3. The developer answers.
4. `record_answer { concept: "db-btree", rating: 3, question, answer, also_recalled: ["db-index"] }`.
5. You report: "B-tree is now stable for 14 days. Index and Relational model got partial credit.
   B-tree and Index just fused."
