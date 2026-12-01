/**
 * Shared types for the session orchestration service.
 *
 * Pure declarations only (no runtime Prisma import beyond model types), so the
 * service core, the route layer and tests can all agree on one vocabulary.
 */

import type {
  DraftSubmission,
  EvaluationLog,
  LearningSession,
  ModuleProgress,
  Topic,
} from "../../generated/prisma/client";
import type { LearningState, ModuleId } from "../fsm";

/** Drafts are also accepted for the diagnostic test (not a curriculum module). */
export const DIAGNOSTIC_MODULE_ID = "DIAGNOSTIC";

/** Any `DraftSubmission.moduleId` the backend accepts. */
export type DraftModuleId = ModuleId | typeof DIAGNOSTIC_MODULE_ID;

/** Full learner snapshot returned to the UI after every orchestration step. */
export interface SessionSnapshot {
  session: LearningSession;
  selectedTopic: Topic | null;
  moduleProgresses: ModuleProgress[];
  draftSubmissions: DraftSubmission[];
  /** Newest first. */
  evaluationLogs: EvaluationLog[];
}

/** A pending Tier-3 micro-drill, mirroring `micro_drill_payload` (schema). */
export interface PendingMicroDrill {
  target_competency: string;
  question_prompt: string;
  options: string[];
  correct_option_index: number;
  explanation: string;
}

/** Micro-drill outcome: an unlocked state, or just the explanation on a miss. */
export type MicroDrillResult =
  | { correct: true; nextState: LearningState; explanation: string }
  | { correct: false; state: LearningState; explanation: string };

/** Stable, user-safe error codes consumed by the (future) route layer. */
export type SessionServiceErrorCode =
  | "SESSION_NOT_FOUND"
  | "SESSION_INVALID_STATE"
  | "TOPIC_NOT_FOUND"
  | "INVALID_MODULE_ID"
  | "DRAFT_EMPTY"
  | "NO_PENDING_MICRO_DRILL"
  | "INVALID_MICRO_DRILL"
  | "ILLEGAL_STATE_TRANSITION";

/** Typed service failure — carries a machine-readable `code`. */
export class SessionServiceError extends Error {
  readonly code: SessionServiceErrorCode;

  constructor(code: SessionServiceErrorCode, message: string) {
    super(message);
    this.name = "SessionServiceError";
    this.code = code;
  }
}
