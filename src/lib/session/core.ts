/**
 * Internal helpers for the session orchestration service (not re-exported).
 *
 * Keeps token generation, FSM-guarded transitions and defensive JSON parsing out
 * of the public surface so `service.ts` stays focused on the five use-cases.
 */

import { randomBytes } from "node:crypto";

import type { Prisma } from "../../generated/prisma/client";
import { assertTransition, isLearningState, type LearningState } from "../fsm";
import { prisma } from "../prisma";
import {
  SessionServiceError,
  type PendingMicroDrill,
  type SessionSnapshot,
} from "./types";

/** 32 random bytes -> ~43 url-safe characters, safe for cookies and URLs. */
const SESSION_TOKEN_BYTES = 32;

/** Relations every snapshot carries (ordering applied at query time). */
export const SESSION_INCLUDE = {
  selectedTopic: true,
  modules: { orderBy: { moduleId: "asc" } },
  drafts: { orderBy: { updatedAt: "desc" } },
  evaluations: { orderBy: { createdAt: "desc" } },
} satisfies Prisma.LearningSessionInclude;

/** Flat row Prisma returns for the include above. */
export type SessionWithRelations = Prisma.LearningSessionGetPayload<{
  include: {
    selectedTopic: true;
    modules: true;
    drafts: true;
    evaluations: true;
  };
}>;

/**
 * Reshape Prisma's flat row into the nested `SessionSnapshot` the UI consumes,
 * so callers read `snapshot.session` plus the four named relation collections.
 */
export function toSnapshot(record: SessionWithRelations): SessionSnapshot {
  const { selectedTopic, modules, drafts, evaluations, ...session } = record;
  return {
    session,
    selectedTopic,
    moduleProgresses: modules,
    draftSubmissions: drafts,
    evaluationLogs: evaluations,
  };
}

/** Cryptographically strong, url-safe session token. */
export function generateSessionToken(): string {
  return randomBytes(SESSION_TOKEN_BYTES).toString("base64url");
}

/** Re-read a session together with every relation the UI needs. */
export async function loadSnapshot(
  sessionId: string,
): Promise<SessionSnapshot | null> {
  const record = await prisma.learningSession.findUnique({
    where: { id: sessionId },
    include: SESSION_INCLUDE,
  });
  return record ? toSnapshot(record) : null;
}

/** Resolve a token to a snapshot or fail with a stable `SESSION_NOT_FOUND`. */
export async function requireSession(
  sessionToken: string,
): Promise<SessionSnapshot> {
  const record = await prisma.learningSession.findUnique({
    where: { sessionToken },
    include: SESSION_INCLUDE,
  });

  if (!record) {
    throw new SessionServiceError("SESSION_NOT_FOUND", "Sesi tidak ditemukan.");
  }
  return toSnapshot(record);
}

/** Read the session's state, rejecting an unrecognised DB value. */
export function currentStateOf(snapshot: SessionSnapshot): LearningState {
  const from = snapshot.session.currentState;
  if (!isLearningState(from)) {
    throw new SessionServiceError(
      "SESSION_INVALID_STATE",
      `Status sesi tidak dikenali: ${from}.`,
    );
  }
  return from;
}

/** FSM-validate a transition or throw an `ILLEGAL_STATE_TRANSITION`. */
export function assertServiceTransition(from: LearningState, to: LearningState): void {
  try {
    assertTransition(from, to);
  } catch {
    throw new SessionServiceError(
      "ILLEGAL_STATE_TRANSITION",
      `Transisi tidak sah: ${from} -> ${to}.`,
    );
  }
}

/** FSM-guarded state write; returns the refreshed snapshot. */
export async function transitionSession(
  snapshot: SessionSnapshot,
  to: LearningState,
): Promise<SessionSnapshot> {
  const from = currentStateOf(snapshot);
  assertServiceTransition(from, to);

  await prisma.learningSession.update({
    where: { id: snapshot.session.id },
    data: { currentState: to },
  });

  const updated = await loadSnapshot(snapshot.session.id);
  if (!updated) {
    throw new SessionServiceError("SESSION_NOT_FOUND", "Sesi tidak ditemukan.");
  }
  return updated;
}

/** Parse and shape-check the JSON blob stored in `pendingMicroDrill`. */
export function parsePendingMicroDrill(raw: string | null): PendingMicroDrill {
  if (!raw) {
    throw new SessionServiceError(
      "NO_PENDING_MICRO_DRILL",
      "Tidak ada micro-drill yang tertunda pada sesi ini.",
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new SessionServiceError(
      "INVALID_MICRO_DRILL",
      "Data micro-drill tidak dapat dibaca.",
    );
  }

  const candidate = parsed as Partial<PendingMicroDrill> | null;
  if (
    !candidate ||
    typeof candidate !== "object" ||
    !Array.isArray(candidate.options) ||
    candidate.options.length === 0 ||
    typeof candidate.correct_option_index !== "number" ||
    candidate.correct_option_index < 0 ||
    candidate.correct_option_index >= candidate.options.length ||
    typeof candidate.explanation !== "string"
  ) {
    throw new SessionServiceError(
      "INVALID_MICRO_DRILL",
      "Struktur micro-drill tidak valid.",
    );
  }

  return {
    target_competency:
      typeof candidate.target_competency === "string"
        ? candidate.target_competency
        : "",
    question_prompt:
      typeof candidate.question_prompt === "string" ? candidate.question_prompt : "",
    options: candidate.options.map((option) => String(option)),
    correct_option_index: candidate.correct_option_index,
    explanation: candidate.explanation,
  };
}

/**
 * FR-07: remediation may happen straight on the final essay. Otherwise the
 * learner returns to the active skill module.
 */
export function resolveMicroDrillTarget(snapshot: SessionSnapshot): LearningState {
  const latestEvaluation = snapshot.evaluationLogs[0];
  if (latestEvaluation?.moduleId === "FINAL_SYNTHESIS") {
    return "STATE_FINAL_SYNTHESIS";
  }
  return "STATE_MODULE_ACTIVE";
}
