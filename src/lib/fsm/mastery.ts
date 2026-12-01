/**
 * Deterministic mastery + tier calculation (rules #2 & #4, FR-06).
 *
 * Input is numeric scores plus the DB-owned `attemptNumber`; the result mirrors
 * `specs/evaluation-schema.json` (`mastery_status` + `pedagogical_intervention.tier`
 * + `next_action`). No LLM call, no I/O — the same input always yields the same
 * output, so a model can never inflate `is_passed` or the tier.
 */

import {
  MASTERY_THRESHOLD,
  scoreOf,
  type Criterion,
  type CriterionScores,
} from "./criteria";
import { ESSENTIAL_CRITERIA, isModuleId, type ModuleId } from "./modules";

export const INTERVENTION_TIERS = [
  "NONE_PASSED",
  "TIER_1_SOCRATIC",
  "TIER_2_SCAFFOLDED_HINT",
  "TIER_3_MICRO_DRILL",
  "TIER_4_CONCEPTUAL_SUPPORT",
] as const;

export type InterventionTier = (typeof INTERVENTION_TIERS)[number];

export const NEXT_ACTIONS = [
  "PROCEED_NEXT_MODULE",
  "REVISE_DRAFT",
  "COMPLETE_MICRO_DRILL",
  "RETRY_EVALUATION",
  "VIEW_MASTERY_REPORT",
] as const;

export type NextAction = (typeof NEXT_ACTIONS)[number];

export interface MasteryStatus {
  is_passed: boolean;
  threshold: typeof MASTERY_THRESHOLD;
  essential_criteria: Criterion[];
  failed_criteria: Criterion[];
  weakest_criterion: Criterion | null;
}

export interface MasteryEvaluation {
  mastery_status: MasteryStatus;
  tier: InterventionTier;
  next_action: NextAction;
  /** Effective attempt used for escalation (clamped to >= 1). */
  attempt_number: number;
}

/** Attempt counters start at 0 in the DB; an evaluation always counts as >= 1. */
export function normalizeAttemptNumber(attemptNumber: number): number {
  if (!Number.isFinite(attemptNumber)) return 1;
  return Math.max(1, Math.floor(attemptNumber));
}

/**
 * Lowest-scoring essential criterion; ties resolve to the earlier criterion in
 * `ESSENTIAL_CRITERIA` order so the output is stable. Returns null when the
 * module passed (there is no gap to remediate).
 */
export function findWeakestCriterion(
  criteria: readonly Criterion[],
  scores: CriterionScores | null | undefined,
): Criterion | null {
  let weakest: Criterion | null = null;
  let lowest = Number.POSITIVE_INFINITY;

  for (const criterion of criteria) {
    const score = scoreOf(scores, criterion);
    if (score < lowest) {
      lowest = score;
      weakest = criterion;
    }
  }
  return weakest;
}

/**
 * FR-06 gap-severity escalation.
 *
 * | condition                                             | tier                        |
 * |-------------------------------------------------------|-----------------------------|
 * | attempt 1, weakest score 2..3                         | TIER_1_SOCRATIC             |
 * | attempt 1, weakest score 1                            | TIER_2_SCAFFOLDED_HINT      |
 * | attempt 2                                             | TIER_2_SCAFFOLDED_HINT      |
 * | attempt 3                                             | TIER_3_MICRO_DRILL          |
 * | attempt >= 4                                          | TIER_4_CONCEPTUAL_SUPPORT   |
 *
 * A severe gap (score 1) escalates one tier early on the very first attempt.
 */
export function resolveInterventionTier(
  attemptNumber: number,
  weakestScore: number,
): Exclude<InterventionTier, "NONE_PASSED"> {
  const attempt = normalizeAttemptNumber(attemptNumber);

  if (attempt >= 4) return "TIER_4_CONCEPTUAL_SUPPORT";
  if (attempt === 3) return "TIER_3_MICRO_DRILL";
  if (attempt === 2) return "TIER_2_SCAFFOLDED_HINT";
  // attempt === 1
  return weakestScore <= 1 ? "TIER_2_SCAFFOLDED_HINT" : "TIER_1_SOCRATIC";
}

function resolveNextAction(
  moduleId: ModuleId,
  isPassed: boolean,
  tier: InterventionTier,
  hasEvidence: boolean,
): NextAction {
  if (!hasEvidence) return "RETRY_EVALUATION";
  if (isPassed) {
    return moduleId === "FINAL_SYNTHESIS" ? "VIEW_MASTERY_REPORT" : "PROCEED_NEXT_MODULE";
  }
  return tier === "TIER_3_MICRO_DRILL" ? "COMPLETE_MICRO_DRILL" : "REVISE_DRAFT";
}

/**
 * Mastery + tier + next action for one graded attempt.
 *
 * Throws on an unknown `moduleId` — an unrecognised module must never be graded
 * against an empty essential-criteria list (which would pass everything).
 */
export function evaluateMasteryAndTier(
  moduleId: ModuleId,
  scores: CriterionScores | null | undefined,
  attemptNumber: number,
): MasteryEvaluation {
  if (!isModuleId(moduleId)) {
    throw new Error(`UNKNOWN_MODULE_ID: ${String(moduleId)}`);
  }

  const essentialCriteria = [...ESSENTIAL_CRITERIA[moduleId]];
  const failedCriteria = essentialCriteria.filter(
    (criterion) => scoreOf(scores, criterion) < MASTERY_THRESHOLD,
  );
  const isPassed = failedCriteria.length === 0;

  // "Evidence" means at least one essential criterion carried a numeric score.
  const hasEvidence = essentialCriteria.some(
    (criterion) => scores?.[criterion] !== undefined && scores[criterion] !== null,
  );

  const weakestCriterion = isPassed
    ? null
    : findWeakestCriterion(essentialCriteria, scores);

  const tier: InterventionTier = isPassed
    ? "NONE_PASSED"
    : resolveInterventionTier(
        attemptNumber,
        weakestCriterion ? scoreOf(scores, weakestCriterion) : 0,
      );

  return {
    mastery_status: {
      is_passed: isPassed,
      threshold: MASTERY_THRESHOLD,
      essential_criteria: essentialCriteria,
      failed_criteria: failedCriteria,
      weakest_criterion: weakestCriterion,
    },
    tier,
    next_action: resolveNextAction(moduleId, isPassed, tier, hasEvidence),
    attempt_number: normalizeAttemptNumber(attemptNumber),
  };
}
