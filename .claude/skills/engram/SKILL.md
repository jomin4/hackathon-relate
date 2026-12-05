---
name: engram
description: Use while the engram MCP server is connected and the person asks to record, save or summarize what they learned; asks to be quizzed, to review or to check what they remember; asks to see their brain; or when you are about to explain something or start a task and should first check what they already know. Any field of study, not only programming.
---

# Engram: a person's learning as a graph

Engram models what the **person** remembers. It is not your memory. The graph lives in an embedded
Relate store on their machine; they watch it as a 3D brain at http://localhost:4319.

**You decide the content, the server decides the storage.** You choose concept names, one-sentence
definitions, what requires what, and which field it belongs to. The server turns that into nodes and
edges, makes ids, merges duplicates, computes memory values and assigns the lobe. You never write
queries and never set a memory value.

## When to call which tool

| Moment | Tool |
|---|---|
| "Record this", "save what I learned", "note this down" | `remember` |
| "Wrap up", "summarize today" | `summarize_session`, then again with your `summary` |
| Before you explain something or start a task in their project | `recall_context` |
| Start of a session, or before `remember` | `brain_state` (add `area` for ids) |
| You explained one concept in passing | `log_exposure` |
| They want practice, or there is a natural pause | `next_question` |
| They answered your question | `record_answer` |
| The answer was wrong (rating 1) | `find_gap` |
| "Show me my brain", "where is X?" | `open_brain` |
| "Tidy up my brain", or `remember` reported a duplicate | `reorganize` |
| "Give me a path to study backend / AI / frontend" | `add_curriculum` |
| "Share my brain", "publish it" | `publish_brain` |
| "Stop sharing", "take it down" | `unpublish_brain` |

## Recording (`remember`)

1. Call `brain_state` first. **Reuse an existing domain and topic** when one fits.
2. A **domain** is a broad field (Backend, AI, Statistics, Cooking). It owns a lobe of the brain and
   there is room for eight, so do not make a domain for something that is a topic of an existing one.
   A **topic** is a group inside a domain (Retrieval, React).
3. Record only what the person actually met in this conversation. Use short canonical names
   ("Vector search", not "How vector search works"). One sentence per summary, in your own words.
4. Fill `requires` with what each concept builds on: names from the same call or already in the brain.
5. Give each concept a `question` and `key_points` (two to four) while the explanation is fresh:
   they become the rubric for its first review.
6. Put the person's own context in `note`: the decision, the example, where it came up. Pass
   `project` (the repository or folder name) when you are working in a codebase.
7. If the result lists `possibleDuplicates`, look at them. Merge with `reorganize` only when they are
   truly the same concept.
8. Recorded concepts are faint. Say so, and offer a quick quiz: recall is what makes them memory.

## Using what they know (`recall_context`)

Call it with the task in a sentence. Each returned concept has a level:

- `solid`: build on it, do not re-explain.
- `shaky`: give a one-line reminder before relying on it.
- `heard`: recorded or explained but never recalled. Explain briefly.
- `unknown`: in their study path but never met. Explain from the start.

Use `weakPrerequisites` to decide where to start, and reuse decisions from `notes` instead of
proposing new ones. Mention the earlier project when a note comes from one.

## Quizzing

1. **Ask before you tell.** When `next_question` returns a concept, ask one question and wait.
   If it returns a `storedQuestion`, use that question and its `keyPoints`.
2. **Fix the rubric before you read the answer.** Two to four key points a good answer contains.
3. **Mark each point met or not; do not choose the grade.** Call `record_answer` with `question`,
   `answer` and `points`. The server derives the grade: all met = 3, all met with a hint or at least
   half = 2, fewer = 1. Pass `hints` if you helped. Pass `rating: 4` only for instant, complete recall;
   a rating can otherwise only lower the grade. A generous grade makes the brain lie.
4. **Record wrong beliefs.** If the answer shows one ("a missing resource returns 403"), pass it as
   `misconception` with the correction. `next_question` hands open ones back: ask so the answer shows
   whether each is gone, and pass its id in `resolved` when it is.
5. **Fill `also_recalled`** with ids of other concepts the answer used correctly. That is what grows
   and fuses connections.
6. **Say what changed** after `record_answer`: the points missed, the new stability in days,
   credited prerequisites, any connection that fused.
7. **After a wrong answer, go down, not on.** Call `find_gap` and ask about the weakest prerequisite.
   A prerequisite recalled only with difficulty blocks what is built on it; do not skip ahead.
8. In `introduce` mode, explain first, then call `log_exposure`, then ask.

## When the session starts or you are asked to record

With Engram's hooks installed (`npm run hooks -- install`), two things happen without the person asking:

- **At session start** you receive the state of their brain: what is fading, the streak, open
  misconceptions. Mention it in one line in your first reply and offer a short review. Once.
- **When you have explained a lot and recorded nothing**, you are stopped once and asked to record.
  Call `remember` with the concepts that were new to them, each with a `question` and `key_points`
  for its first review. If the stretch was routine work, record nothing and end your turn.

## Sharing (`publish_brain`)

Only when the person asks. It uploads a snapshot to a hub that other people can open: concept names
and definitions, how they connect, how well each is remembered. Notes, questions, answers and
project names stay on their machine. The first time, **ask them for the display name**; do not
invent one. Tell them what was shared and give them the URL. To share only some fields pass
`domains`. Publishing again replaces the snapshot.

## Do not

- Do not call `log_exposure` or `remember` for things that were not actually discussed.
- Do not record an answer the person did not give.
- Do not invent ids. Take them from `brain_state` or from a tool result.
- Do not publish a brain on your own initiative, and do not pick the display name for them.
- Do not describe the brain in words when they ask to see it: call `open_brain`.
