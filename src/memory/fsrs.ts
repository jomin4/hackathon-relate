/**
 * FSRS memory model: how the stability and difficulty of one memory change after a review.
 *
 * Formulas and default parameters follow the FSRS-5 layout as written out in
 * "Implementing FSRS in 100 Lines" (https://borretti.me/article/implementing-fsrs-in-100-lines).
 * Short-term (same-day) scheduling is not implemented.
 *
 * Stability S: days until the probability of recall falls from 100% to 90%.
 * Difficulty D: 1 (easy) to 10 (hard); a harder memory gains stability more slowly.
 */

export type Grade = 1 | 2 | 3 | 4; // again, hard, good, easy
export type Memory = { stability: number; difficulty: number };

const W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605,
  2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
];

export const FACTOR = 19 / 81;
export const DECAY = -0.5;

const clampDifficulty = (d: number) => Math.min(10, Math.max(1, d));

/** Probability of recall `days` after the last review. */
export function retrievability(days: number, stability: number) {
  return Math.pow(1 + (FACTOR * Math.max(0, days)) / stability, DECAY);
}

export function initialStability(grade: Grade) {
  return W[grade - 1];
}

export function initialDifficulty(grade: Grade) {
  return clampDifficulty(W[4] - Math.exp(W[5] * (grade - 1)) + 1);
}

function nextDifficulty(difficulty: number, grade: Grade) {
  const delta = -W[6] * (grade - 3);
  const damped = difficulty + (delta * (10 - difficulty)) / 9;
  return clampDifficulty(W[7] * initialDifficulty(4) + (1 - W[7]) * damped);
}

/** Stability after a successful recall (grade 2 to 4). */
export function recallStability(memory: Memory, recall: number, grade: Grade) {
  const hardPenalty = grade === 2 ? W[15] : 1;
  const easyBonus = grade === 4 ? W[16] : 1;
  const growth =
    (11 - memory.difficulty) *
    Math.pow(memory.stability, -W[9]) *
    (Math.exp(W[10] * (1 - recall)) - 1) *
    hardPenalty *
    easyBonus *
    Math.exp(W[8]);
  return memory.stability * (1 + growth);
}

/** Stability after forgetting (grade 1). Never higher than before. */
export function lapseStability(memory: Memory, recall: number) {
  const next =
    W[11] *
    Math.pow(memory.difficulty, -W[12]) *
    (Math.pow(memory.stability + 1, W[13]) - 1) *
    Math.exp(W[14] * (1 - recall));
  return Math.min(next, memory.stability);
}

/** One review. `memory` is null the first time a concept is recalled. */
export function review(memory: Memory | null, grade: Grade, daysSinceLastReview: number): Memory {
  if (!memory) return { stability: initialStability(grade), difficulty: initialDifficulty(grade) };
  const recall = retrievability(daysSinceLastReview, memory.stability);
  return {
    stability: grade === 1 ? lapseStability(memory, recall) : recallStability(memory, recall, grade),
    difficulty: nextDifficulty(memory.difficulty, grade),
  };
}
