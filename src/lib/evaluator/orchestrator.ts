/**
 * Evaluation orchestrator for Mindanians v1.1 (FR-02, FR-04, FR-06, FR-07, NFR-04).
 *
 * Coordinates DIAGNOSTIC, MOD_1..MOD_5, and FINAL_SYNTHESIS evaluation flows,
 * enforces word-count & anti-gaming gates, increments DB `attemptNumber`, calls
 * RubricLens, persists `EvaluationLog`, and advances FSM state in SQLite.
 */

import type { DraftSubmission, LearningSession, ModuleProgress, Prisma, Topic } from "../../generated/prisma/client";
import { validateReflections } from "../anti-gaming";
import {
  ESSENTIAL_MODULE_IDS,
  MODULE_IDS,
  advanceModulePlan,
  assertTransition,
  computeInitialModulePlan,
  isLearningState,
  isModuleSatisfied,
  serializeCriterionScores,
  type LearningState,
  type ModuleId,
  type ModulePlan,
  type ModuleStatus,
} from "../fsm";
import { prisma } from "../prisma";
import { DIAGNOSTIC_MODULE_ID, countWords, type DraftModuleId, type SessionSnapshot } from "../session-service";
import { RubricLensError, evaluateWithRubricLens, extractScoresFromResponse } from "./rubric-lens";
import { verifyStudentWork } from "../verifier/index";
import type { MindaniansEvaluationResponse } from "./schema";

const DIAGNOSTIC_WORDS = [50, 200] as const;
const FINAL_WORDS = [250, 500] as const;

export type EvaluatorErrorCode =
  | "SESSION_NOT_FOUND" | "TOPIC_NOT_SELECTED" | "DRAFT_NOT_FOUND"
  | "INVALID_WORD_COUNT" | "INVALID_REFLECTION" | "ILLEGAL_STATE"
  | "MODULE_NOT_ACTIVE" | "EVALUATION_FAILED";

export class EvaluatorError extends Error {
  readonly code: EvaluatorErrorCode;
  constructor(code: EvaluatorErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EvaluatorError";
    this.code = code;
  }
}

export interface EvaluationOutcome {
  snapshot: SessionSnapshot;
  evaluation: MindaniansEvaluationResponse;
}

interface LoadedContext {
  session: LearningSession;
  topic: Topic;
  modules: ModuleProgress[];
  draft: DraftSubmission;
}

const SESSION_INCLUDE = {
  selectedTopic: true,
  modules: { orderBy: { moduleId: "asc" as const } },
  drafts: { orderBy: { updatedAt: "desc" as const } },
  evaluations: { orderBy: { createdAt: "desc" as const } },
};

async function loadContext(sessionToken: string, moduleId: DraftModuleId): Promise<LoadedContext> {
  const record = await prisma.learningSession.findUnique({ where: { sessionToken }, include: SESSION_INCLUDE });
  if (!record) throw new EvaluatorError("SESSION_NOT_FOUND", "Sesi tidak ditemukan.");
  if (!record.selectedTopic) throw new EvaluatorError("TOPIC_NOT_SELECTED", "Topik belum dipilih.");
  const draft = record.drafts.find((d) => d.moduleId === moduleId);
  if (!draft || draft.content.trim().length === 0) {
    throw new EvaluatorError("DRAFT_NOT_FOUND", "Draf belum tersedia atau kosong.");
  }
  return { session: record, topic: record.selectedTopic, modules: record.modules, draft };
}

function assertWordRange(content: string, [min, max]: readonly [number, number]): void {
  const words = countWords(content);
  if (words < min || words > max) {
    throw new EvaluatorError("INVALID_WORD_COUNT", `Panjang draf harus ${min}–${max} kata (saat ini ${words} kata).`);
  }
}

function requireState(current: string, allowed: readonly LearningState[]): LearningState {
  if (!isLearningState(current) || !allowed.includes(current)) {
    throw new EvaluatorError("ILLEGAL_STATE", `Evaluasi tidak diizinkan pada status ${current}.`);
  }
  return current;
}

function buildModulePlan(modules: ModuleProgress[]): ModulePlan {
  const plan = {} as ModulePlan;
  for (const id of MODULE_IDS) plan[id] = (modules.find((m) => m.moduleId === id)?.status as ModuleStatus | undefined) ?? "locked";
  return plan;
}

function resolveQuestionForModule(topic: Topic, moduleId: DraftModuleId): string {
  if (moduleId === DIAGNOSTIC_MODULE_ID || !topic.modulePrompts) return topic.promptQuestion;
  try {
    const map = JSON.parse(topic.modulePrompts) as Record<string, unknown>;
    const q = map[moduleId];
    return typeof q === "string" && q.trim().length > 0 ? q.trim() : topic.promptQuestion;
  } catch {
    return topic.promptQuestion;
  }
}

function extractPendingDrill(evalRes: MindaniansEvaluationResponse): string | null {
  const { tier, micro_drill_payload } = evalRes.pedagogical_intervention;
  return tier === "TIER_3_MICRO_DRILL" && micro_drill_payload ? JSON.stringify(micro_drill_payload) : null;
}

async function persistOutcome(
  sessionId: string,
  moduleId: DraftModuleId,
  attemptNumber: number,
  evaluation: MindaniansEvaluationResponse,
  sessionData: Prisma.LearningSessionUpdateInput,
  ops: Prisma.PrismaPromise<unknown>[],
): Promise<EvaluationOutcome> {
  await prisma.$transaction([
    ...ops,
    prisma.evaluationLog.create({
      data: {
        sessionId, moduleId, attemptNumber,
        evaluationJson: JSON.stringify(evaluation),
        isPassed: evaluation.mastery_status.is_passed,
        tier: evaluation.pedagogical_intervention.tier,
      },
    }),
    prisma.learningSession.update({ where: { id: sessionId }, data: sessionData }),
  ]);
  const record = await prisma.learningSession.findUniqueOrThrow({ where: { id: sessionId }, include: SESSION_INCLUDE });
  const { selectedTopic, modules, drafts, evaluations, ...session } = record;
  return { snapshot: { session, selectedTopic, moduleProgresses: modules, draftSubmissions: drafts, evaluationLogs: evaluations }, evaluation };
}

async function runWithErrorFallback(
  sessionId: string,
  fromState: LearningState,
  evaluatingState: "STATE_EVALUATING" | "STATE_FINAL_EVALUATING",
  moduleId: ModuleId,
  draft: DraftSubmission,
  topic: Topic,
): Promise<{ evaluation: MindaniansEvaluationResponse; attemptNumber: number }> {
  assertTransition(fromState, evaluatingState);
  await prisma.learningSession.update({ where: { id: sessionId }, data: { currentState: evaluatingState } });
  const progress = await prisma.moduleProgress.update({
    where: { sessionId_moduleId: { sessionId, moduleId } },
    data: { attemptNumber: { increment: 1 } },
  });

  try {
    const externalVerification = await verifyStudentWork({
      subject: topic.subject, questionPrompt: resolveQuestionForModule(topic, moduleId),
      groundedContext: topic.groundedContext, curriculumScope: topic.curriculumScope,
      studentDraft: draft.content,
    });
    const evaluation = await evaluateWithRubricLens({
      moduleId, draftContent: draft.content, reflectionStrong: draft.reflectionStrong,
      reflectionWeak: draft.reflectionWeak, attemptNumber: progress.attemptNumber, topic,
      externalVerification,
    });
    return { evaluation, attemptNumber: progress.attemptNumber };
  } catch (error) {
    console.error("[Orchestrator] Evaluation failed:", error);
    assertTransition(evaluatingState, "STATE_EVAL_ERROR");
    await prisma.learningSession.update({ where: { id: sessionId }, data: { currentState: "STATE_EVAL_ERROR" } });
    const msg = error instanceof RubricLensError ? error.message : "Evaluasi gagal; draf Anda tetap tersimpan.";
    throw new EvaluatorError("EVALUATION_FAILED", msg, { cause: error });
  }
}

async function runDiagnostic(ctx: LoadedContext): Promise<EvaluationOutcome> {
  const { session, topic, draft } = ctx;
  requireState(session.currentState, ["STATE_DIAGNOSTIC", "STATE_EVAL_ERROR"]);
  assertWordRange(draft.content, DIAGNOSTIC_WORDS);

  const externalVerification = await verifyStudentWork({
    subject: topic.subject, questionPrompt: topic.promptQuestion,
    groundedContext: topic.groundedContext, curriculumScope: topic.curriculumScope,
    studentDraft: draft.content,
  });
  const evaluation = await evaluateWithRubricLens({
    moduleId: DIAGNOSTIC_MODULE_ID, draftContent: draft.content, attemptNumber: 1, topic,
    externalVerification,
  });
  const scores = extractScoresFromResponse(evaluation);
  const plan = computeInitialModulePlan(scores);
  const nextState: LearningState = ESSENTIAL_MODULE_IDS.every((id) => plan[id] === "fast_tracked")
    ? "STATE_FINAL_SYNTHESIS" : "STATE_MODULE_ACTIVE";
  assertTransition("STATE_DIAGNOSTIC", "STATE_PROFILE_CALIBRATION");
  assertTransition("STATE_PROFILE_CALIBRATION", nextState);

  const moduleOps = MODULE_IDS.map((moduleId) => prisma.moduleProgress.upsert({
    where: { sessionId_moduleId: { sessionId: session.id, moduleId } },
    create: { sessionId: session.id, moduleId, status: plan[moduleId], attemptNumber: 0 },
    update: { status: plan[moduleId] },
  }));
  return persistOutcome(session.id, DIAGNOSTIC_MODULE_ID, 1, evaluation, {
    diagnosticScores: serializeCriterionScores(scores), currentState: nextState,
  }, moduleOps);
}

async function runGradedModule(ctx: LoadedContext, moduleId: ModuleId): Promise<EvaluationOutcome> {
  const { session, topic, modules, draft } = ctx;
  const isFinal = moduleId === "FINAL_SYNTHESIS";
  const fromState = requireState(session.currentState, [
    isFinal ? "STATE_FINAL_SYNTHESIS" : "STATE_SELF_ASSESSMENT", "STATE_EVAL_ERROR",
  ]);
  if (!modules.some((m) => m.moduleId === moduleId && m.status === "active")) {
    throw new EvaluatorError("MODULE_NOT_ACTIVE", `Modul ${moduleId} belum aktif.`);
  }
  if (isFinal) assertWordRange(draft.content, FINAL_WORDS);
  const check = validateReflections(draft.reflectionStrong, draft.reflectionWeak);
  if (!check.valid) throw new EvaluatorError("INVALID_REFLECTION", check.error ?? "Refleksi tidak valid.");

  const evalState = isFinal ? "STATE_FINAL_EVALUATING" : "STATE_EVALUATING";
  const { evaluation, attemptNumber } = await runWithErrorFallback(
    session.id, fromState, evalState, moduleId, draft, topic,
  );
  const scoresJson = serializeCriterionScores(extractScoresFromResponse(evaluation));
  const isPassed = evaluation.mastery_status.is_passed;

  if (isFinal) {
    const nextState: LearningState = isPassed ? "STATE_MASTERY_REPORT" : "STATE_INTERVENTION";
    assertTransition("STATE_FINAL_EVALUATING", nextState);
    const op = prisma.moduleProgress.update({
      where: { sessionId_moduleId: { sessionId: session.id, moduleId } },
      data: { latestScores: scoresJson, ...(isPassed ? { status: "mastered" } : {}) },
    });
    return persistOutcome(session.id, moduleId, attemptNumber, evaluation, {
      currentState: nextState, pendingMicroDrill: isPassed ? null : extractPendingDrill(evaluation),
    }, [op]);
  }

  assertTransition("STATE_EVALUATING", "STATE_MASTERY_CHECK");
  const currentPlan = buildModulePlan(modules);
  const nextPlan = isPassed ? advanceModulePlan(currentPlan, moduleId) : currentPlan;
  const nextState: LearningState = isPassed
    ? (ESSENTIAL_MODULE_IDS.every((id) => isModuleSatisfied(nextPlan[id])) ? "STATE_FINAL_SYNTHESIS" : "STATE_MODULE_ACTIVE")
    : "STATE_INTERVENTION";

  if (isPassed) {
    assertTransition("STATE_MASTERY_CHECK", "STATE_MODULE_PASSED");
    assertTransition("STATE_MODULE_PASSED", nextState);
  } else {
    assertTransition("STATE_MASTERY_CHECK", "STATE_INTERVENTION");
  }

  const moduleOps = isPassed
    ? MODULE_IDS.filter((id) => nextPlan[id] !== currentPlan[id]).map((id) =>
      prisma.moduleProgress.update({
        where: { sessionId_moduleId: { sessionId: session.id, moduleId: id } },
        data: { status: nextPlan[id], ...(id === moduleId ? { latestScores: scoresJson } : {}) },
      }))
    : [prisma.moduleProgress.update({ where: { sessionId_moduleId: { sessionId: session.id, moduleId } }, data: { latestScores: scoresJson } })];

  return persistOutcome(session.id, moduleId, attemptNumber, evaluation, {
    currentState: nextState, pendingMicroDrill: isPassed ? null : extractPendingDrill(evaluation),
  }, moduleOps);
}

/** Main entry point for evaluating any draft (`DIAGNOSTIC`, `MOD_1..5`, `FINAL_SYNTHESIS`). */
export async function evaluateSubmission(sessionToken: string, moduleId: DraftModuleId): Promise<EvaluationOutcome> {
  const ctx = await loadContext(sessionToken, moduleId);
  return moduleId === DIAGNOSTIC_MODULE_ID ? runDiagnostic(ctx) : runGradedModule(ctx, moduleId);
}
