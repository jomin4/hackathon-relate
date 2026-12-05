/**
 * What the agent is told when a session starts: the state of the developer's brain in a few
 * lines. Engram has no notification channel of its own, so the agent's first turn is the reminder.
 */
import type { Connection } from "@relate/relate";
import { readBrainState } from "../graph/brainState.js";
import { DUE_BELOW, recallExpr, recallParams } from "../graph/recall.js";
import { openMisconceptions } from "../memory/assessment.js";

const DAY = 86_400_000;
const dayOf = (date: Date) => date.toISOString().slice(0, 10);

export type Digest = {
  concepts: number;
  learned: number;
  untested: number;
  fading: { name: string; recall: number }[];
  fadingTotal: number;
  dueSoon: number;
  /** Consecutive days with at least one answer, ending today or yesterday. */
  streak: number;
  reviewedToday: boolean;
  daysSinceLastReview: number | null;
  misconceptions: { concept: string; belief: string }[];
  domains: string[];
};

export function readDigest(conn: Connection, now = new Date()): Digest {
  const state = readBrainState(conn, now);
  const learned = state.nodes.filter((node) => node.stability !== null);
  const fading = learned
    .filter((node) => node.retrievability < DUE_BELOW)
    .sort((a, b) => a.retrievability - b.retrievability)
    .map((node) => ({ name: node.name, recall: Math.round(node.retrievability * 100) }));

  // Concepts that are fine now and will be due within three days.
  const soon = new Date(now.getTime() + 3 * DAY);
  const dueSoon = Number(
    conn.query(
      `MATCH (c:Concept) WHERE c.stability IS NOT NULL
       WITH c, ${recallExpr("c")} AS later
       WHERE later < $due
       RETURN count(c) AS n`,
      { ...recallParams(soon), due: DUE_BELOW },
    ).rows[0].n,
  );

  const days = new Set(
    conn
      .query("MATCH (r:Review) WHERE r.at >= datetime($since) RETURN toString(r.at) AS at", { since: new Date(now.getTime() - 400 * DAY).toISOString() })
      .rows.map((row) => String(row.at).slice(0, 10)),
  );
  const reviewedToday = days.has(dayOf(now));
  let streak = 0;
  for (let cursor = reviewedToday ? now : new Date(now.getTime() - DAY); days.has(dayOf(cursor)); cursor = new Date(cursor.getTime() - DAY)) streak++;
  const last = [...days].sort().pop();
  const daysSinceLastReview = last ? Math.round((Date.parse(dayOf(now)) - Date.parse(last)) / DAY) : null;

  const byId = new Map(state.nodes.map((node) => [node.id, node.name]));
  const wrong = openMisconceptions(conn, state.nodes.filter((node) => node.misconceptions > 0).map((node) => node.id));
  const misconceptions = [...wrong].flatMap(([id, list]) => list.map((item) => ({ concept: byId.get(id) ?? id, belief: item.belief })));

  return {
    concepts: state.nodes.length,
    learned: learned.length,
    untested: state.nodes.filter((node) => node.state === "exposed").length,
    fading: fading.slice(0, 5),
    fadingTotal: fading.length,
    dueSoon: Math.max(0, dueSoon - fading.length),
    streak,
    reviewedToday,
    daysSinceLastReview,
    misconceptions: misconceptions.slice(0, 3),
    domains: state.domains.map((domain) => domain.name),
  };
}

/** The digest as the short text that is added to the session's context. */
export function digestText(digest: Digest): string {
  const lines = ["Engram: the developer's learning brain is connected. This is its state now; it is about what THEY remember."];
  if (digest.concepts === 0) {
    lines.push("- The brain is empty. When they learn something with you, record it with remember, or offer a study path with add_curriculum.");
  } else {
    lines.push(
      `- ${digest.concepts} concepts in ${digest.domains.join(", ") || "no domain yet"}: ${digest.learned} learned, ${digest.untested} recorded but never recalled.`,
    );
    if (digest.fadingTotal > 0) {
      lines.push(
        `- Fading now (${digest.fadingTotal}): ${digest.fading.map((item) => `${item.name} ${item.recall}%`).join(", ")}${digest.fadingTotal > digest.fading.length ? ", …" : ""}.`,
      );
    } else {
      lines.push("- Nothing is fading right now.");
    }
    if (digest.dueSoon > 0) lines.push(`- ${digest.dueSoon} more will be due within three days.`);
    if (digest.streak > 0) {
      lines.push(
        digest.reviewedToday
          ? `- Streak: ${digest.streak} day(s), already kept today.`
          : `- Streak: ${digest.streak} day(s). No answer yet today: one question keeps it.`,
      );
    } else if (digest.daysSinceLastReview !== null) {
      lines.push(`- Last answer was ${digest.daysSinceLastReview} day(s) ago. No streak running.`);
    }
    for (const item of digest.misconceptions) lines.push(`- Open misconception on ${item.concept}: "${item.belief}".`);
  }
  lines.push(
    "What to do with this:",
    "- If something is fading or a streak is at risk, say so in one line when you first reply and offer a two-minute review (next_question). Offer once; do not insist.",
    "- Before you explain a topic or start a task, call recall_context so you build on what they know.",
    "- When they meet a concept that is new to them, record it with remember (or log_exposure for a single one). Record only what was actually discussed.",
  );
  return lines.join("\n");
}
