/**
 * Criterion vocabulary + mastery threshold shared by the FSM and the evaluator.
 *
 * Mindanians v2.0 — Universal Concept & Exact Science Mastery.
 * Pure data and pure helpers only: no I/O, no Prisma, no LLM call.
 * Mirrors `specs/evaluation-schema.json` (criteria enum + score range 1..5).
 *
 * 5 Kriteria Penguasaan Universal & Eksakta:
 *   core_concept        — Konsep & Rumus Inti
 *   causal_mechanism    — Alur Penurunan & Sebab-Akibat
 *   factual_grounding   — Ketepatan Hitung & Fakta Materi
 *   case_application    — Aplikasi Studi Kasus & Soal Cerita
 *   boundary_contrast   — Syarat Batas & Pengecualian
 */

export const CRITERIA = [
  "core_concept",
  "causal_mechanism",
  "factual_grounding",
  "case_application",
  "boundary_contrast",
] as const;

export type Criterion = (typeof CRITERIA)[number];

/** Backend-owned pass threshold (rule #4): every essential criterion >= 4. */
export const MASTERY_THRESHOLD = 4;

/** Valid score range per `criterionDetail.score`. */
export const MIN_CRITERION_SCORE = 1;
export const MAX_CRITERION_SCORE = 5;

/** A sparse score map: absent criteria are treated as "not evidenced" (0). */
export type CriterionScores = Partial<Record<Criterion, number>>;

export function isCriterion(value: unknown): value is Criterion {
  return typeof value === "string" && (CRITERIA as readonly string[]).includes(value);
}

/**
 * Deterministic score read.
 *
 * Missing / non-numeric / non-finite values become 0 so a sparse LLM payload can
 * never accidentally satisfy the threshold. Values are rounded and clamped.
 */
export function scoreOf(
  scores: CriterionScores | null | undefined,
  criterion: Criterion,
): number {
  const raw = scores?.[criterion];
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0;
  return Math.min(MAX_CRITERION_SCORE, Math.max(0, Math.round(raw)));
}

export function isPassingScore(score: number): boolean {
  return score >= MASTERY_THRESHOLD;
}

/**
 * Parse the JSON string stored in `LearningSession.diagnosticScores` /
 * `ModuleProgress.latestScores`. Unknown keys and invalid values are dropped.
 */
export function parseCriterionScores(
  json: string | null | undefined,
): CriterionScores | null {
  if (!json) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }

  const source = parsed as Record<string, unknown>;
  const result: CriterionScores = {};
  for (const criterion of CRITERIA) {
    const value = source[criterion];
    if (typeof value === "number" && Number.isFinite(value)) {
      result[criterion] = value;
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}

/** Stable JSON encoding for persisting scores into SQLite. */
export function serializeCriterionScores(scores: CriterionScores): string {
  const ordered: CriterionScores = {};
  for (const criterion of CRITERIA) {
    const value = scores[criterion];
    if (typeof value === "number" && Number.isFinite(value)) {
      ordered[criterion] = value;
    }
  }
  return JSON.stringify(ordered);
}
