/**
 * Automatic capture. Engram cannot read a conversation by itself, and it never calls a model.
 * So when the agent has explained a good deal and recorded nothing, this stops it from finishing
 * once and asks it to record what the developer met. The agent decides what, if anything, is
 * worth keeping; the server stores it.
 */

/** Kept between the Stop events of one agent session. */
export type CaptureState = {
  /** When this agent session was first seen. */
  startedAt: string;
  /** Characters the agent has written since something was last recorded or asked for. */
  pending: number;
  /** Exposures and reviews in the brain when this was last looked at. */
  recorded: number;
  /** How many times this session was asked to record. */
  asks: number;
};

export const newCaptureState = (now: Date, recorded: number): CaptureState => ({ startedAt: now.toISOString(), pending: 0, recorded, asks: 0 });

/** How much the agent writes before it is asked to record, and how often it may be asked in one session. */
export const CAPTURE_AFTER_CHARS = 2500;
export const CAPTURE_MAX_ASKS = 3;

export const CAPTURE_REASON = [
  "Engram: you have explained a fair amount in this session and nothing was recorded in the developer's learning brain.",
  "If the developer met concepts that were new to them, call remember once now: short canonical names, a one-sentence definition each, what each one requires, and one question with two to four key points per concept. Reuse an existing domain and topic (brain_state lists them) and pass project.",
  "Record only what was actually discussed and was new to them. If this stretch was routine work with nothing to learn, record nothing and end your turn without commenting on this message.",
].join(" ");

/**
 * Decides at a Stop event whether to ask the agent to record.
 * Returns the updated state and whether to ask.
 */
export function decideCapture(
  state: CaptureState,
  event: { stopHookActive: boolean; lastMessageChars: number; recordedNow: number },
  limits = { afterChars: CAPTURE_AFTER_CHARS, maxAsks: CAPTURE_MAX_ASKS },
): { state: CaptureState; ask: boolean } {
  // The agent is already continuing because of a stop hook: never ask twice in a row.
  if (event.stopHookActive) return { state: { ...state, recorded: Math.max(state.recorded, event.recordedNow) }, ask: false };

  // Something was recorded since the last look: the agent is capturing by itself. Start counting again.
  if (event.recordedNow > state.recorded) return { state: { ...state, recorded: event.recordedNow, pending: 0 }, ask: false };

  const pending = state.pending + event.lastMessageChars;
  if (pending >= limits.afterChars && state.asks < limits.maxAsks) {
    return { state: { ...state, pending: 0, asks: state.asks + 1 }, ask: true };
  }
  return { state: { ...state, pending }, ask: false };
}
