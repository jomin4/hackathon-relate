import { DECAY, FACTOR } from "../memory/fsrs.js";

/**
 * Cypher expression for the probability of recall of concept variable `v` at `$at`.
 * A concept that was never recalled has probability 0.
 * Queries that use it must pass `recallParams(at)`.
 */
export function recallExpr(v: string) {
  const seconds = `duration.inSeconds(${v}.lastReviewedAt, datetime($at)).seconds`;
  return `CASE
    WHEN ${v}.stability IS NULL OR ${v}.lastReviewedAt IS NULL THEN 0.0
    WHEN ${seconds} <= 0 THEN 1.0
    ELSE (1.0 + $factor * (${seconds} / 86400.0) / ${v}.stability) ^ $decay END`;
}

export function recallParams(at: Date) {
  return { at: at.toISOString(), factor: FACTOR, decay: DECAY };
}

/** Below this probability of recall a learned concept is due for review. */
export const DUE_BELOW = 0.9;

/** An association at or above this strength is fused: long-term memory. */
export const FUSE_THRESHOLD = 0.8;

/** A concept whose stability reaches this many days counts as consolidated. */
export const CONSOLIDATED_DAYS = 21;
