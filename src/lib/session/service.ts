/**
 * Session orchestration — the five public use-cases (NFR-02, NFR-04, NFR-05).
 *
 * This is the single write-path for learner state: it owns
 * `LearningSession.currentState` (rule #3), keeps every draft recoverable
 * (NFR-04) and isolates learners behind an unguessable `sessionToken` (NFR-05).
 * Every state change is validated by the pure FSM before it reaches SQLite.
 * No HTTP layer and no LLM call lives here.
 */

import type { DraftSubmission } from "../../generated/prisma/client";
import { INITIAL_STATE, isModuleId } from "../fsm";
import { countWords } from "../text";
import { prisma } from "../prisma";
import {
  assertServiceTransition,
  currentStateOf,
  generateSessionToken,
  parsePendingMicroDrill,
  requireSession,
  resolveMicroDrillTarget,
  SESSION_INCLUDE,
  toSnapshot,
  transitionSession,
} from "./core";
import {
  DIAGNOSTIC_MODULE_ID,
  SessionServiceError,
  type DraftModuleId,
  type MicroDrillResult,
  type SessionSnapshot,
} from "./types";

/**
 * Accept "DIAGNOSTIC" or any curriculum module id. Guards `saveDraft` against
 * arbitrary strings so a bad client cannot pollute `DraftSubmission.moduleId`.
 */
function assertDraftModuleId(value: string): asserts value is DraftModuleId {
  if (value === DIAGNOSTIC_MODULE_ID) return;
  if (isModuleId(value)) return;
  throw new SessionServiceError(
    "INVALID_MODULE_ID",
    `ModuleId tidak dikenal: ${value}.`,
  );
}

/**
 * (a) Create a brand-new session in `STATE_ONBOARDING`, or resume an existing
 * one. The caller's token is only trusted when it actually matches a row.
 */
export async function createOrResumeSession(
  sessionToken?: string,
): Promise<SessionSnapshot> {
  if (sessionToken) {
    const existing = await prisma.learningSession.findUnique({
      where: { sessionToken },
      include: SESSION_INCLUDE,
    });
    if (existing) return toSnapshot(existing);
  }

  const created = await prisma.learningSession.create({
    data: {
      sessionToken: generateSessionToken(),
      currentState: INITIAL_STATE,
    },
    include: SESSION_INCLUDE,
  });
  return toSnapshot(created);
}

/**
 * (b) Record the learner's topic choice and move `STATE_ONBOARDING ->
 * STATE_DIAGNOSTIC`. The transition is validated by the FSM before the write.
 */
export async function selectTopic(
  sessionToken: string,
  topicId: string,
): Promise<SessionSnapshot> {
  const snapshot = await requireSession(sessionToken);

  const topic = await prisma.topic.findUnique({ where: { id: topicId } });
  if (!topic) {
    throw new SessionServiceError("TOPIC_NOT_FOUND", "Topik tidak ditemukan.");
  }

  const from = currentStateOf(snapshot);
  assertServiceTransition(from, "STATE_DIAGNOSTIC");

  const updated = await prisma.learningSession.update({
    where: { id: snapshot.session.id },
    data: { selectedTopicId: topicId, currentState: "STATE_DIAGNOSTIC" },
    include: SESSION_INCLUDE,
  });
  return toSnapshot(updated);
}

/**
 * (c) Autosave the draft so a refresh or error never loses it (NFR-04). Content
 * is stored verbatim — the backend never rewrites a student's paragraph (#1).
 * `moduleId` accepts the curriculum modules *and* `"DIAGNOSTIC"`.
 */
export async function saveDraft(
  sessionToken: string,
  moduleId: string,
  content: string,
  reflectionStrong?: string,
  reflectionWeak?: string,
): Promise<DraftSubmission> {
  assertDraftModuleId(moduleId);
  const snapshot = await requireSession(sessionToken);

  const safeContent = typeof content === "string" ? content : "";
  const wordCount = countWords(safeContent);

  const update: {
    content: string;
    wordCount: number;
    reflectionStrong?: string;
    reflectionWeak?: string;
  } = { content: safeContent, wordCount };
  if (reflectionStrong !== undefined) update.reflectionStrong = reflectionStrong;
  if (reflectionWeak !== undefined) update.reflectionWeak = reflectionWeak;

  return prisma.draftSubmission.upsert({
    where: {
      sessionId_moduleId: { sessionId: snapshot.session.id, moduleId },
    },
    create: {
      sessionId: snapshot.session.id,
      moduleId,
      content: safeContent,
      reflectionStrong: reflectionStrong ?? "",
      reflectionWeak: reflectionWeak ?? "",
      wordCount,
    },
    // Autosave only overwrites the fields the client actually sent.
    update,
  });
}

/**
 * (d) Gate into self-assessment: the draft must be non-empty, then the session
 * moves `STATE_MODULE_ACTIVE -> STATE_SELF_ASSESSMENT`.
 */
export async function advanceToSelfAssessment(
  sessionToken: string,
  moduleId: string,
): Promise<SessionSnapshot> {
  assertDraftModuleId(moduleId);
  const snapshot = await requireSession(sessionToken);

  const draft = await prisma.draftSubmission.findUnique({
    where: {
      sessionId_moduleId: { sessionId: snapshot.session.id, moduleId },
    },
  });

  if (!draft || draft.content.trim().length === 0) {
    throw new SessionServiceError(
      "DRAFT_EMPTY",
      "Draf masih kosong; tulis jawaban sebelum masuk self-assessment.",
    );
  }

  return transitionSession(snapshot, "STATE_SELF_ASSESSMENT");
}

/**
 * (e) Grade the pending micro-drill. A wrong answer returns the explanation and
 * keeps the session locked in `STATE_INTERVENTION`; a correct answer clears the
 * drill and unlocks the next state (`STATE_MODULE_ACTIVE` or the final
 * synthesis, per FR-07).
 */
export async function completeMicroDrill(
  sessionToken: string,
  selectedOptionIndex: number,
): Promise<MicroDrillResult> {
  const snapshot = await requireSession(sessionToken);
  const drill = parsePendingMicroDrill(snapshot.session.pendingMicroDrill);

  if (selectedOptionIndex !== drill.correct_option_index) {
    return {
      correct: false,
      state: "STATE_INTERVENTION",
      explanation: drill.explanation,
    };
  }

  const target = resolveMicroDrillTarget(snapshot);
  const from = currentStateOf(snapshot);
  assertServiceTransition(from, target);

  await prisma.learningSession.update({
    where: { id: snapshot.session.id },
    data: { currentState: target, pendingMicroDrill: null },
  });

  return { correct: true, nextState: target, explanation: drill.explanation };
}

/**
 * (f) Resume draft revision after Tier 1, 2, or 4 intervention.
 * Rejects if the session is not in `STATE_INTERVENTION` or if a Tier 3
 * `pendingMicroDrill` is still unresolved.
 */
export async function resumeDraftRevision(
  sessionToken: string,
): Promise<SessionSnapshot> {
  const snapshot = await requireSession(sessionToken);
  const from = currentStateOf(snapshot);

  if (from !== "STATE_INTERVENTION") {
    throw new SessionServiceError(
      "ILLEGAL_STATE_TRANSITION",
      `Revisi draf hanya diizinkan dari STATE_INTERVENTION (saat ini ${from}).`,
    );
  }

  if (snapshot.session.pendingMicroDrill !== null) {
    throw new SessionServiceError(
      "INVALID_MICRO_DRILL",
      "Selesaikan micro-drill Tier 3 terlebih dahulu sebelum merevisi draf.",
    );
  }

  const target = resolveMicroDrillTarget(snapshot);
  return transitionSession(snapshot, target);
}
