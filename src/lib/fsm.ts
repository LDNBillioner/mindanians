/**
 * Public barrel for the Mindanians deterministic FSM.
 *
 * Everything exported here is pure (no Prisma, no network), so it is safe to use
 * from route handlers, server actions and unit tests alike.
 */

export {
  LEARNING_STATES,
  INITIAL_STATE,
  TERMINAL_STATES,
  STATE_TRANSITIONS,
  isLearningState,
  isTerminalState,
  canTransition,
  assertTransition,
  nextStates,
  type LearningState,
} from "./fsm/states";

export {
  CRITERIA,
  MASTERY_THRESHOLD,
  MIN_CRITERION_SCORE,
  MAX_CRITERION_SCORE,
  isCriterion,
  isPassingScore,
  scoreOf,
  parseCriterionScores,
  serializeCriterionScores,
  type Criterion,
  type CriterionScores,
} from "./fsm/criteria";

export {
  MODULE_IDS,
  ESSENTIAL_MODULE_IDS,
  ESSENTIAL_CRITERIA,
  TAUGHT_CRITERION,
  MODULE_PREREQUISITES,
  MODULE_STATUSES,
  SATISFIED_STATUSES,
  isModuleId,
  isModuleSatisfied,
  isFastTrackEligible,
  arePrerequisitesSatisfied,
  selectNextActiveModule,
  computeInitialModulePlan,
  advanceModulePlan,
  isCurriculumComplete,
  type ModuleId,
  type EssentialModuleId,
  type ModuleStatus,
  type ModulePlan,
} from "./fsm/modules";

export {
  INTERVENTION_TIERS,
  NEXT_ACTIONS,
  normalizeAttemptNumber,
  findWeakestCriterion,
  resolveInterventionTier,
  evaluateMasteryAndTier,
  type InterventionTier,
  type NextAction,
  type MasteryStatus,
  type MasteryEvaluation,
} from "./fsm/mastery";
