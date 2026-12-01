/**
 * Strict Zod schema mirroring `specs/evaluation-schema.json`.
 *
 * Used by RubricLens to validate LLM JSON output before any score or
 * intervention payload is accepted by the backend.
 */

import { z } from "zod";
import {
  CRITERIA,
  INTERVENTION_TIERS,
  MASTERY_THRESHOLD,
  MAX_CRITERION_SCORE,
  MIN_CRITERION_SCORE,
  MODULE_IDS,
  NEXT_ACTIONS,
} from "../fsm";
import { DIAGNOSTIC_MODULE_ID } from "../session-service";

export const EvaluationModuleIdSchema = z.enum([
  DIAGNOSTIC_MODULE_ID,
  ...MODULE_IDS,
]);

export const EvaluationStatusSchema = z.enum([
  "completed",
  "invalid_input",
  "insufficient_evidence",
  "model_error",
]);

export const CriterionSchema = z.enum(CRITERIA);

export const CriterionDetailSchema = z.object({
  score: z.number().int().min(MIN_CRITERION_SCORE).max(MAX_CRITERION_SCORE),
  evidence_quote: z.string().nullable(),
  assessment: z.string().min(1),
  gap: z.string().nullable(),
  next_step: z.string().nullable(),
});

const UNEVALUATED_CRITERION = {
  score: 3,
  evidence_quote: null,
  assessment: "Tidak dinilai pada modul ini.",
  gap: null,
  next_step: null,
};

const OptionalCriterionDetailSchema = z.preprocess(
  (v) => (v == null ? undefined : v),
  CriterionDetailSchema.default(UNEVALUATED_CRITERION),
);

export const CriterionEvidenceSchema = z.object({
  core_concept:      OptionalCriterionDetailSchema,
  causal_mechanism:  OptionalCriterionDetailSchema,
  factual_grounding: OptionalCriterionDetailSchema,
  case_application:  OptionalCriterionDetailSchema,
  boundary_contrast: OptionalCriterionDetailSchema,
});

export const SelfAssessmentComparisonSchema = z.object({
  calibration: z.enum([
    "aligned",
    "overestimated",
    "underestimated",
    "not_applicable",
  ]).catch("aligned"),
  feedback: z.string().catch(""),
});

export const MasteryStatusSchema = z.object({
  is_passed: z.boolean(),
  threshold: z.literal(MASTERY_THRESHOLD),
  essential_criteria: z.array(CriterionSchema),
  failed_criteria: z.array(CriterionSchema),
  weakest_criterion: CriterionSchema.nullable(),
});

export const MicroDrillPayloadSchema = z.object({
  target_competency: z.string().min(1),
  question_prompt: z.string().min(1),
  options: z.array(z.string().min(1)).min(3).max(4),
  correct_option_index: z.number().int().min(0).max(3),
  explanation: z.string().min(1),
});

export const ConceptualSupportPayloadSchema = z.object({
  concept_explanation: z.string().min(1),
  unrelated_example: z.string().min(1),
});

export const PedagogicalInterventionSchema = z.object({
  tier: z.enum(INTERVENTION_TIERS).catch("TIER_1_SOCRATIC"),
  strength_highlight: z.string(),
  socratic_questions: z.array(z.string()).max(2),
  scaffolded_hint_template: z.string().nullable(),
  micro_drill_payload: MicroDrillPayloadSchema.nullable().catch(null),
  conceptual_support_payload: ConceptualSupportPayloadSchema.nullable().catch(null),
});

export const MindaniansEvaluationResponseSchema = z.object({
  evaluation_id: z.string().catch(""),
  module_id: EvaluationModuleIdSchema.catch(DIAGNOSTIC_MODULE_ID),
  attempt_number: z.number().int().min(1).catch(1),
  evaluation_status: EvaluationStatusSchema.catch("completed"),
  evaluated_criteria: z.array(CriterionSchema),
  criterion_evidence: CriterionEvidenceSchema,
  self_assessment_comparison: SelfAssessmentComparisonSchema,
  mastery_status: MasteryStatusSchema.catch({
    is_passed: false,
    threshold: MASTERY_THRESHOLD,
    essential_criteria: ["core_concept", "causal_mechanism", "factual_grounding", "case_application", "boundary_contrast"],
    failed_criteria: [],
    weakest_criterion: null,
  }),
  pedagogical_intervention: PedagogicalInterventionSchema,
  next_action: z.enum(NEXT_ACTIONS).catch("REVISE_DRAFT"),
  source_references: z.array(z.string()).catch([]),
});

export type MindaniansEvaluationResponse = z.infer<
  typeof MindaniansEvaluationResponseSchema
>;
export type CriterionDetail = z.infer<typeof CriterionDetailSchema>;
export type MicroDrillPayload = z.infer<typeof MicroDrillPayloadSchema>;
