/**
 * Public barrel for the Mindanians session orchestration service.
 *
 * Mirrors the `fsm.ts` convention: callers import from this module and never
 * reach into `./session/*` directly, so the internal layout can move without
 * breaking route handlers, server actions or tests.
 */

export {
  createOrResumeSession,
  selectTopic,
  saveDraft,
  advanceToSelfAssessment,
  completeMicroDrill,
  resumeDraftRevision,
} from "./session/service";

export {
  DIAGNOSTIC_MODULE_ID,
  SessionServiceError,
  type DraftModuleId,
  type PendingMicroDrill,
  type MicroDrillResult,
  type SessionSnapshot,
  type SessionServiceErrorCode,
} from "./session/types";

export { countWords } from "./text";
