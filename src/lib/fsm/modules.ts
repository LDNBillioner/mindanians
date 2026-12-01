/**
 * Module registry: essential criteria, dependency graph and fast-track rules.
 *
 * Mindanians v2.0 — Universal Concept & Exact Science Mastery.
 * Pure functions only. Every status below is derived from numeric diagnostic
 * scores by the backend — the frontend never computes module unlocking (rule #3).
 *
 * Urutan dependensi berantai:
 *   MOD_1_CORE_CONCEPT -> MOD_2_CAUSAL_MECHANISM -> MOD_3_FACTUAL_GROUNDING
 *   -> MOD_4_CASE_APPLICATION -> MOD_5_BOUNDARY_CONTRAST -> FINAL_SYNTHESIS
 */

import { MASTERY_THRESHOLD, scoreOf, type Criterion, type CriterionScores } from "./criteria";

export const MODULE_IDS = [
  "MOD_1_CORE_CONCEPT",
  "MOD_2_CAUSAL_MECHANISM",
  "MOD_3_FACTUAL_GROUNDING",
  "MOD_4_CASE_APPLICATION",
  "MOD_5_BOUNDARY_CONTRAST",
  "FINAL_SYNTHESIS",
] as const;

export type ModuleId = (typeof MODULE_IDS)[number];

/** The five sequential skill modules (everything except the synthesis). */
export type EssentialModuleId = Exclude<ModuleId, "FINAL_SYNTHESIS">;

export const ESSENTIAL_MODULE_IDS: readonly EssentialModuleId[] = [
  "MOD_1_CORE_CONCEPT",
  "MOD_2_CAUSAL_MECHANISM",
  "MOD_3_FACTUAL_GROUNDING",
  "MOD_4_CASE_APPLICATION",
  "MOD_5_BOUNDARY_CONTRAST",
];

/** Backend-owned pass condition per module (rule #4). */
export const ESSENTIAL_CRITERIA: Readonly<Record<ModuleId, readonly Criterion[]>> = {
  MOD_1_CORE_CONCEPT:       ["core_concept"],
  MOD_2_CAUSAL_MECHANISM:   ["causal_mechanism"],
  MOD_3_FACTUAL_GROUNDING:  ["factual_grounding"],
  MOD_4_CASE_APPLICATION:   ["case_application"],
  MOD_5_BOUNDARY_CONTRAST:  ["boundary_contrast"],
  FINAL_SYNTHESIS:          ["core_concept", "causal_mechanism", "factual_grounding", "case_application", "boundary_contrast"],
};

/** The single skill each sequential module teaches (drives fast-track). */
export const TAUGHT_CRITERION: Readonly<Record<EssentialModuleId, Criterion>> = {
  MOD_1_CORE_CONCEPT:      "core_concept",
  MOD_2_CAUSAL_MECHANISM:  "causal_mechanism",
  MOD_3_FACTUAL_GROUNDING: "factual_grounding",
  MOD_4_CASE_APPLICATION:  "case_application",
  MOD_5_BOUNDARY_CONTRAST: "boundary_contrast",
};

/** Dependency graph: a module may only open once every prerequisite is done. */
export const MODULE_PREREQUISITES: Readonly<Record<ModuleId, readonly ModuleId[]>> = {
  MOD_1_CORE_CONCEPT:      [],
  MOD_2_CAUSAL_MECHANISM:  ["MOD_1_CORE_CONCEPT"],
  MOD_3_FACTUAL_GROUNDING: ["MOD_2_CAUSAL_MECHANISM"],
  MOD_4_CASE_APPLICATION:  ["MOD_3_FACTUAL_GROUNDING"],
  MOD_5_BOUNDARY_CONTRAST: ["MOD_4_CASE_APPLICATION"],
  FINAL_SYNTHESIS: [
    "MOD_1_CORE_CONCEPT",
    "MOD_2_CAUSAL_MECHANISM",
    "MOD_3_FACTUAL_GROUNDING",
    "MOD_4_CASE_APPLICATION",
    "MOD_5_BOUNDARY_CONTRAST",
  ],
};

export const MODULE_STATUSES = ["locked", "active", "fast_tracked", "mastered"] as const;

export type ModuleStatus = (typeof MODULE_STATUSES)[number];

export type ModulePlan = Record<ModuleId, ModuleStatus>;

/** A module counts as done for dependency purposes when it is mastered/skipped. */
export const SATISFIED_STATUSES: readonly ModuleStatus[] = ["mastered", "fast_tracked"];

export function isModuleId(value: unknown): value is ModuleId {
  return typeof value === "string" && (MODULE_IDS as readonly string[]).includes(value);
}

export function isModuleSatisfied(status: ModuleStatus): boolean {
  return SATISFIED_STATUSES.includes(status);
}

/**
 * Fast-track eligibility.
 *
 * A module is skipped only when the diagnostic already proves mastery of *all*
 * of its essential criteria — the exact same condition that would pass it. Using
 * only the taught criterion would wrongly skip e.g. MOD_2_CLAIM while `thesis`
 * is still below threshold, contradicting rule #4.
 */
export function isFastTrackEligible(
  moduleId: ModuleId,
  diagnosticScores: CriterionScores | null | undefined,
): boolean {
  const criteria = ESSENTIAL_CRITERIA[moduleId];
  if (criteria.length === 0) return false;
  return criteria.every((criterion) => scoreOf(diagnosticScores, criterion) >= MASTERY_THRESHOLD);
}

export function arePrerequisitesSatisfied(moduleId: ModuleId, plan: ModulePlan): boolean {
  return MODULE_PREREQUISITES[moduleId].every((prerequisite) =>
    isModuleSatisfied(plan[prerequisite]),
  );
}

/**
 * First module that is neither mastered nor fast-tracked and whose prerequisites
 * are all satisfied. Returns null when nothing is left to activate.
 */
export function selectNextActiveModule(plan: ModulePlan): ModuleId | null {
  for (const moduleId of MODULE_IDS) {
    if (isModuleSatisfied(plan[moduleId])) continue;
    if (arePrerequisitesSatisfied(moduleId, plan)) return moduleId;
  }
  return null;
}

/**
 * Diagnostic -> initial plan.
 *
 * `FINAL_SYNTHESIS` is never fast-tracked: the essay must actually be written.
 * When all five modules are fast-tracked it becomes the single active module.
 */
export function computeInitialModulePlan(
  diagnosticScores: CriterionScores | null | undefined,
): ModulePlan {
  const plan = {} as ModulePlan;
  for (const moduleId of MODULE_IDS) {
    plan[moduleId] = "locked";
  }

  for (const moduleId of ESSENTIAL_MODULE_IDS) {
    if (isFastTrackEligible(moduleId, diagnosticScores)) {
      plan[moduleId] = "fast_tracked";
    }
  }

  const nextActive = selectNextActiveModule(plan);
  if (nextActive) plan[nextActive] = "active";

  return plan;
}

/** Mark a module mastered, then open the next eligible module. Immutable. */
export function advanceModulePlan(plan: ModulePlan, moduleId: ModuleId): ModulePlan {
  const next: ModulePlan = { ...plan, [moduleId]: "mastered" };
  const nextActive = selectNextActiveModule(next);
  if (nextActive && next[nextActive] === "locked") next[nextActive] = "active";
  return next;
}

export function isCurriculumComplete(plan: ModulePlan): boolean {
  return MODULE_IDS.every((moduleId) => isModuleSatisfied(plan[moduleId]));
}
