/**
 * RubricLens — LLM-powered exact science evaluator (NFR-03, Rules #1-#5, #7).
 *
 * Mindanians v2.0 — Universal Concept & Exact Science Mastery.
 * Enforces Strict Anti-Rewrite + Strict Anti-Solve, validates JSON output with
 * Zod (max 2 retries), overrides server-owned fields, and injects
 * `external_verification` from the verifier layer into the user prompt.
 */

import { randomUUID } from "node:crypto";
import OpenAI from "openai";
import type { Topic } from "../../generated/prisma/client";
import {
  CRITERIA,
  ESSENTIAL_CRITERIA,
  MASTERY_THRESHOLD,
  evaluateMasteryAndTier,
  findWeakestCriterion,
  normalizeAttemptNumber,
  scoreOf,
  type Criterion,
  type CriterionScores,
} from "../fsm";
import { DIAGNOSTIC_MODULE_ID, type DraftModuleId } from "../session-service";
import { type VerifyResult, serializeVerifyResult } from "../verifier/index";
import { MindaniansEvaluationResponseSchema, type MindaniansEvaluationResponse } from "./schema";

const MAX_RETRIES = 2;

export type RubricLensErrorCode = "LLM_CONFIG_ERROR" | "LLM_REQUEST_FAILED" | "LLM_OUTPUT_INVALID";

export class RubricLensError extends Error {
  readonly code: RubricLensErrorCode;
  constructor(code: RubricLensErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "RubricLensError";
    this.code = code;
  }
}

export interface RubricLensInput {
  moduleId: DraftModuleId;
  draftContent: string;
  attemptNumber: number;
  topic: Topic;
  reflectionStrong?: string;
  reflectionWeak?: string;
  /** Pre-computed verification result from verifyStudentWork(). Optional. */
  externalVerification?: VerifyResult;
}

// ---------------------------------------------------------------------------
// System prompt
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `Anda adalah RubricLens, penilai penguasaan sains eksakta bahasa Indonesia untuk Mindanians v2.0 (Matematika, Fisika, Kimia, Umum).
ATURAN MUTLAK:
1. STRICT ANTI-REWRITE: DILARANG KERAS menulis ulang jawaban siswa, memperbaiki notasi otomatis, atau memberi contoh jawaban siap salin.
2. STRICT ANTI-SOLVE: DILARANG membocorkan jawaban akhir, langkah penyelesaian lengkap, atau nilai numerik yang langsung bisa disalin untuk soal siswa. Gunakan temuan verifikasi HANYA untuk mengutip baris keliru (evidence_quote) dan menyusun pertanyaan Sokratik atau hint kerangka rumpang.
3. WAJIB TUNDUK PADA external_verification: Jika tersedia, field \`external_verification\` dalam prompt berisi audit aljabar, data PubChem, dan ringkasan Wikipedia yang telah diverifikasi backend. Semua fakta numerik, konstanta, dan Mr senyawa HARUS sesuai dengan data ini. Jangan mengarang konstanta atau hitungan sendiri.
4. CURRICULUM SCOPE: Semua soal, pertanyaan Sokratik, dan hint HARUS berada dalam lingkup \`curriculum_scope\` topik. Jangan nilai atau tanyakan hal di luar lingkup kurikulum.
5. EVIDENCE QUOTE: WAJIB isi semua 5 key di criterion_evidence (core_concept, causal_mechanism, factual_grounding, case_application, boundary_contrast); WAJIB kutip \`evidence_quote\` PERSIS (verbatim) dari jawaban siswa, atau \`null\` jika tidak ada.
6. FORMAT: Skor per kriteria integer 1..5 (ambang lulus >= 4). DILARANG memakai tanda kutip ganda (") mentah dalam string JSON.
7. INTERVENSI: \`socratic_questions\` maks 2; \`scaffolded_hint_template\` kerangka rumpang; \`micro_drill_payload\` 3-4 opsi jika attempt>=3; \`conceptual_support_payload.unrelated_example\` dari topik berbeda. Untuk DIAGNOSTIC: \`calibration\` = \`"not_applicable"\`.
8. OUTPUT: Langsung keluarkan JSON ringkas valid sesuai skema MindaniansEvaluationResponse. DILARANG mengeluarkan blok <think> atau teks penjelasan.
Skema JSON: {"evaluation_id":"","module_id":"DIAGNOSTIC","attempt_number":1,"evaluation_status":"completed","evaluated_criteria":["core_concept","causal_mechanism","factual_grounding","case_application","boundary_contrast"],"criterion_evidence":{"core_concept":{"score":1,"evidence_quote":null,"assessment":"...","gap":null,"next_step":null},"causal_mechanism":{"score":1,"evidence_quote":null,"assessment":"...","gap":null,"next_step":null},"factual_grounding":{"score":1,"evidence_quote":null,"assessment":"...","gap":null,"next_step":null},"case_application":{"score":1,"evidence_quote":null,"assessment":"...","gap":null,"next_step":null},"boundary_contrast":{"score":1,"evidence_quote":null,"assessment":"...","gap":null,"next_step":null}},"self_assessment_comparison":{"calibration":"not_applicable","feedback":""},"mastery_status":{"is_passed":false,"threshold":4,"essential_criteria":[],"failed_criteria":[],"weakest_criterion":null},"pedagogical_intervention":{"tier":"TIER_1_SOCRATIC","strength_highlight":"...","socratic_questions":["..."],"scaffolded_hint_template":null,"micro_drill_payload":null,"conceptual_support_payload":null},"next_action":"REVISE_DRAFT","source_references":[]}`;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function extractJsonObject(raw: string): string {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```(?:json)?\s*/gi, "")
    .replace(/```/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return cleaned;
  return cleaned.slice(start, end + 1).replace(/,\s*([}\]])/g, "$1");
}

function createClient(): { client: OpenAI; model: string } {
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;
  const baseURL = process.env.LLM_BASE_URL;
  if (!apiKey || !model) {
    throw new RubricLensError("LLM_CONFIG_ERROR", "LLM_API_KEY atau LLM_MODEL belum diatur.");
  }
  return { client: new OpenAI({ apiKey, ...(baseURL ? { baseURL } : {}) }), model };
}

function parseSourceReferences(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function buildUserPrompt(input: RubricLensInput): string {
  const evaluatedCriteria =
    input.moduleId === DIAGNOSTIC_MODULE_ID ? [...CRITERIA] : [...ESSENTIAL_CRITERIA[input.moduleId]];

  let activeQuestion = input.topic.promptQuestion;
  if (input.moduleId !== DIAGNOSTIC_MODULE_ID && "modulePrompts" in input.topic && input.topic.modulePrompts) {
    try {
      const parsedPrompts = JSON.parse(input.topic.modulePrompts as string) as Record<string, unknown>;
      const moduleQuestion = parsedPrompts[input.moduleId];
      if (typeof moduleQuestion === "string" && moduleQuestion.trim().length > 0) {
        activeQuestion = moduleQuestion.trim();
      }
    } catch { /* ignore malformed JSON */ }
  }

  const topicPayload: Record<string, unknown> = {
    title: input.topic.title,
    prompt_question: activeQuestion,
    grounded_context: input.topic.groundedContext,
    source_references: parseSourceReferences(input.topic.sourceReferences),
  };
  if ("curriculumScope" in input.topic && input.topic.curriculumScope) {
    topicPayload.curriculum_scope = input.topic.curriculumScope;
  }

  const payload: Record<string, unknown> = {
    module_id: input.moduleId,
    attempt_number: normalizeAttemptNumber(input.attemptNumber),
    evaluated_criteria: evaluatedCriteria,
    topic: topicPayload,
    student_draft: input.draftContent,
    self_assessment:
      input.moduleId === DIAGNOSTIC_MODULE_ID
        ? null
        : { reflection_strong: input.reflectionStrong ?? "", reflection_weak: input.reflectionWeak ?? "" },
  };

  // Inject verifier findings — model must treat these as ground truth.
  if (input.externalVerification) {
    const serialized = serializeVerifyResult(input.externalVerification);
    if (serialized !== "{}") {
      try {
        payload.external_verification = JSON.parse(serialized);
      } catch {
        payload.external_verification = serialized;
      }
    }
  }

  return JSON.stringify(payload);
}

// ---------------------------------------------------------------------------
// Score extraction
// ---------------------------------------------------------------------------

export function extractScoresFromResponse(response: MindaniansEvaluationResponse): CriterionScores {
  const scores: CriterionScores = {};
  for (const criterion of CRITERIA) {
    scores[criterion] = response.criterion_evidence[criterion].score;
  }
  return scores;
}

// ---------------------------------------------------------------------------
// Server-side overrides (rule #3 & #4)
// ---------------------------------------------------------------------------

function applyServerOverrides(
  parsed: MindaniansEvaluationResponse,
  input: RubricLensInput,
): MindaniansEvaluationResponse {
  const scores = extractScoresFromResponse(parsed);
  const sourceReferences = parseSourceReferences(input.topic.sourceReferences);
  // Append verifier sources so the audit log is complete.
  const verifierSources = input.externalVerification?.sourcesCited ?? [];
  const allSources = [...new Set([...sourceReferences, ...verifierSources])];

  if (input.moduleId === DIAGNOSTIC_MODULE_ID) {
    const essentialCriteria: Criterion[] = [...CRITERIA];
    const failedCriteria = essentialCriteria.filter((c) => scoreOf(scores, c) < MASTERY_THRESHOLD);
    const isPassed = failedCriteria.length === 0;
    return {
      ...parsed,
      evaluation_id: randomUUID(),
      module_id: DIAGNOSTIC_MODULE_ID,
      attempt_number: 1,
      evaluated_criteria: essentialCriteria,
      self_assessment_comparison: { calibration: "not_applicable", feedback: parsed.self_assessment_comparison.feedback },
      mastery_status: {
        is_passed: isPassed,
        threshold: MASTERY_THRESHOLD,
        essential_criteria: essentialCriteria,
        failed_criteria: failedCriteria,
        weakest_criterion: isPassed ? null : findWeakestCriterion(essentialCriteria, scores),
      },
      pedagogical_intervention: { ...parsed.pedagogical_intervention, tier: "NONE_PASSED", micro_drill_payload: null, conceptual_support_payload: null },
      next_action: "PROCEED_NEXT_MODULE",
      source_references: allSources,
    };
  }

  const mastery = evaluateMasteryAndTier(input.moduleId, scores, normalizeAttemptNumber(input.attemptNumber));
  return {
    ...parsed,
    evaluation_id: randomUUID(),
    module_id: input.moduleId,
    attempt_number: mastery.attempt_number,
    evaluated_criteria: [...ESSENTIAL_CRITERIA[input.moduleId]],
    mastery_status: mastery.mastery_status,
    pedagogical_intervention: {
      ...parsed.pedagogical_intervention,
      tier: mastery.tier,
      micro_drill_payload: mastery.tier === "TIER_3_MICRO_DRILL" ? parsed.pedagogical_intervention.micro_drill_payload : null,
      conceptual_support_payload: mastery.tier === "TIER_4_CONCEPTUAL_SUPPORT" ? parsed.pedagogical_intervention.conceptual_support_payload : null,
    },
    next_action: mastery.next_action,
    source_references: allSources,
  };
}

// ---------------------------------------------------------------------------
// Main LLM call
// ---------------------------------------------------------------------------

/** Evaluate a student draft via LLM with up to 2 retries on JSON/Zod failure (NFR-03). */
export async function evaluateWithRubricLens(
  input: RubricLensInput,
): Promise<MindaniansEvaluationResponse> {
  const { client, model } = createClient();
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: buildUserPrompt(input) },
  ];

  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    let rawContent: string | null = null;
    try {
      const baseParams = {
        model,
        temperature: 0.2,
        max_tokens: 8192,
        reasoning_effort: "low",
        messages,
      } as unknown as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming;
      const completion = await client.chat.completions
        .create({ ...baseParams, response_format: { type: "json_object" } })
        .catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : String(err);
          if (/response_format/i.test(msg)) return client.chat.completions.create(baseParams);
          throw err;
        });
      rawContent = completion.choices[0]?.message?.content ?? null;
    } catch (error) {
      lastError = error;
      if (attempt === MAX_RETRIES) {
        throw new RubricLensError("LLM_REQUEST_FAILED", "Gagal menghubungi layanan evaluasi AI.", { cause: error });
      }
      continue;
    }

    if (!rawContent) {
      lastError = new Error("Empty response from LLM");
      messages.push({ role: "user", content: "Respons kosong. Kembalikan JSON valid sesuai skema." });
      continue;
    }

    try {
      const validated = MindaniansEvaluationResponseSchema.parse(JSON.parse(extractJsonObject(rawContent)));
      return applyServerOverrides(validated, input);
    } catch (error) {
      console.error("[RubricLens] Attempt failed:", error);
      lastError = error;
      if (attempt < MAX_RETRIES) {
        messages.push({
          role: "user",
          content: "Output sebelumnya tidak valid JSON/skema. Keluarkan HANYA objek JSON ringkas sesuai skema MindaniansEvaluationResponse tanpa <think> atau teks tambahan.",
        });
      }
    }
  }

  throw new RubricLensError(
    "LLM_OUTPUT_INVALID",
    "Output evaluasi AI gagal divalidasi setelah 2 kali percobaan ulang.",
    { cause: lastError },
  );
}
