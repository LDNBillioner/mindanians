/**
 * Official Mindanians v1.1 state machine (PRD Bagian 3).
 *
 * 13 states, all `STATE_` prefixed. Pure data + pure helpers only: no I/O,
 * no Prisma import, no LLM call. The backend is the only writer of
 * `LearningSession.currentState` (rules #3 & #4).
 */

export const LEARNING_STATES = [
  "STATE_ONBOARDING",
  "STATE_DIAGNOSTIC",
  "STATE_PROFILE_CALIBRATION",
  "STATE_MODULE_ACTIVE",
  "STATE_SELF_ASSESSMENT",
  "STATE_EVALUATING",
  "STATE_EVAL_ERROR",
  "STATE_MASTERY_CHECK",
  "STATE_INTERVENTION",
  "STATE_MODULE_PASSED",
  "STATE_FINAL_SYNTHESIS",
  "STATE_FINAL_EVALUATING",
  "STATE_MASTERY_REPORT",
] as const;

export type LearningState = (typeof LEARNING_STATES)[number];

export const INITIAL_STATE: LearningState = "STATE_ONBOARDING";

export const TERMINAL_STATES: readonly LearningState[] = ["STATE_MASTERY_REPORT"];

/**
 * Allowed transitions, keyed by origin state.
 *
 * Self-loops are intentional only where the PRD permits re-entry for draft
 * autosave (`STATE_MODULE_ACTIVE`, `STATE_FINAL_SYNTHESIS`).
 */
export const STATE_TRANSITIONS: Readonly<Record<LearningState, readonly LearningState[]>> = {
  STATE_ONBOARDING: ["STATE_DIAGNOSTIC"],
  STATE_DIAGNOSTIC: ["STATE_PROFILE_CALIBRATION"],
  // All five modules fast-tracked => jump straight to the final synthesis.
  STATE_PROFILE_CALIBRATION: ["STATE_MODULE_ACTIVE", "STATE_FINAL_SYNTHESIS"],
  STATE_MODULE_ACTIVE: ["STATE_MODULE_ACTIVE", "STATE_SELF_ASSESSMENT"],
  STATE_SELF_ASSESSMENT: ["STATE_EVALUATING"],
  STATE_EVALUATING: ["STATE_MASTERY_CHECK", "STATE_EVAL_ERROR"],
  STATE_EVAL_ERROR: ["STATE_EVALUATING", "STATE_FINAL_EVALUATING"],
  STATE_MASTERY_CHECK: ["STATE_MODULE_PASSED", "STATE_INTERVENTION"],
  // FR-07: remediation may happen directly on the final essay.
  STATE_INTERVENTION: ["STATE_MODULE_ACTIVE", "STATE_FINAL_SYNTHESIS"],
  STATE_MODULE_PASSED: ["STATE_MODULE_ACTIVE", "STATE_FINAL_SYNTHESIS"],
  STATE_FINAL_SYNTHESIS: ["STATE_FINAL_SYNTHESIS", "STATE_FINAL_EVALUATING"],
  STATE_FINAL_EVALUATING: ["STATE_MASTERY_REPORT", "STATE_INTERVENTION", "STATE_EVAL_ERROR"],
  STATE_MASTERY_REPORT: [],
};

/** Runtime guard for values coming from the DB or an HTTP body. */
export function isLearningState(value: unknown): value is LearningState {
  return typeof value === "string" && (LEARNING_STATES as readonly string[]).includes(value);
}

export function isTerminalState(state: LearningState): boolean {
  return TERMINAL_STATES.includes(state);
}

/**
 * Single source of truth for transition legality.
 * Unknown states and terminal-state exits are rejected.
 */
export function canTransition(from: LearningState, to: LearningState): boolean {
  if (!isLearningState(from) || !isLearningState(to)) return false;
  return STATE_TRANSITIONS[from].includes(to);
}

/** Throws on an illegal transition — use at backend state-write boundaries. */
export function assertTransition(from: LearningState, to: LearningState): void {
  if (!canTransition(from, to)) {
    throw new Error(`ILLEGAL_STATE_TRANSITION: ${from} -> ${to}`);
  }
}

export function nextStates(from: LearningState): readonly LearningState[] {
  return isLearningState(from) ? STATE_TRANSITIONS[from] : [];
}
