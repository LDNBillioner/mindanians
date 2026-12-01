/**
 * FR-04 — Metacognitive Self-Assessment Gate.
 *
 * Students must name one strength and one weakness of their own draft before it
 * is handed to the evaluator. This module is pure (no I/O, no Prisma) so the
 * same rules run in route handlers, server actions and unit tests.
 *
 * The gate is deliberately *light*: it blocks obvious gaming (keyboard mash,
 * one-letter spam, generic non-answers) without ever rewriting or judging the
 * student's argument (rule #1). Message strings are user-facing Indonesian.
 */

/** Minimum characters after trimming. */
export const MIN_REFLECTION_LENGTH = 15;

/** What must remain once generic filler phrases are stripped out. */
const MIN_MEANINGFUL_LENGTH = 10;

/** Answers shorter than this are not checked for repetition ratio. */
const MIN_LENGTH_FOR_RATIO = 10;

/**
 * Below this share of distinct characters the answer is degenerate spam.
 *
 * Kept deliberately low: real Indonesian prose sits around 0.25-0.75 distinct
 * characters, so a higher bar (e.g. 0.35) wrongly flags legitimate sentences.
 * Obvious tiling ("asdfasdf", "aaaa...") is already caught by
 * `isTiledRepetition`, so this ratio only needs to catch the long tail.
 */
const MIN_UNIQUE_CHAR_RATIO = 0.15;

/** Case-insensitive generic phrases that prove no reflection happened. */
export const GENERIC_REFLECTION_PHRASES: readonly string[] = [
  "tidak tahu",
  "gak tahu",
  "ga tahu",
  "kurang tahu",
  "bagus semua",
  "sudah benar semua",
  "tidak ada",
  "aman semua",
  "entahlah",
];

export interface ReflectionValidationResult {
  valid: boolean;
  error?: string;
}

/** Which reflection field failed — used to build the error message. */
type ReflectionLabel = "kekuatan" | "kelemahan";

/** Lowercase, collapse whitespace, drop leading/trailing punctuation. */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^[\s\p{P}\p{S}]+|[\s\p{P}\p{S}]+$/gu, "")
    .trim();
}

/** A repeated short chunk tiled at least twice ("asdfasdf", "halohalo"). */
function isTiledRepetition(text: string): boolean {
  const compact = text.replace(/\s+/g, "");
  if (compact.length < 4) return false;

  for (let size = 2; size <= 4; size += 1) {
    if (compact.length % size !== 0) continue;
    const chunk = compact.slice(0, size);
    const repeats = compact.length / size;
    if (repeats >= 2 && chunk.repeat(repeats) === compact) return true;
  }
  return false;
}

/** Distinct-character ratio, ignoring spaces ("aaaa aa aaaa" -> 0.25). */
function uniqueCharRatio(text: string): number {
  const compact = text.replace(/\s+/g, "");
  if (compact.length === 0) return 0;
  return new Set(compact).size / compact.length;
}

/** Escape a literal phrase so it can be embedded in a RegExp safely. */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Remove every blocklisted phrase (whole words only) and return what is left.
 *
 * The leftover is the "real" reflection: it lets a long answer quote a generic
 * phrase while still catching answers that are *only* filler ("tidak tahu",
 * "tidak tahu tidak tahu", "menurut saya tidak ada").
 */
function stripGenericPhrases(normalized: string): string {
  let remainder = normalized;
  for (const phrase of GENERIC_REFLECTION_PHRASES) {
    const pattern = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, "g");
    remainder = remainder.replace(pattern, " ");
  }
  return remainder.replace(/\s+/g, " ").trim();
}

/**
 * Validate one free-text reflection. Returns `null` when accepted, otherwise a
 * human readable Indonesian reason.
 */
function checkReflection(raw: string, label: ReflectionLabel): string | null {
  const text = typeof raw === "string" ? raw.trim() : "";

  if (text.length < MIN_REFLECTION_LENGTH) {
    return `Refleksi ${label} terlalu pendek (minimal ${MIN_REFLECTION_LENGTH} karakter).`;
  }

  // Letters required: "12345678901234!!!" or "!!!" repeated must not pass.
  if (!/\p{L}/u.test(text)) {
    return `Refleksi ${label} harus berisi kalimat, bukan hanya angka atau tanda baca.`;
  }

  const normalized = normalize(text);

  if (normalized.length > 0 && isTiledRepetition(normalized)) {
    return `Refleksi ${label} terdeteksi sebagai karakter berulang; tulis kalimat asli.`;
  }

  if (
    normalized.length >= MIN_LENGTH_FOR_RATIO &&
    uniqueCharRatio(normalized) < MIN_UNIQUE_CHAR_RATIO
  ) {
    return `Refleksi ${label} terlalu banyak mengulang karakter yang sama; jelaskan dengan kata-kata sendiri.`;
  }

  // Strip blocklisted filler; whatever remains must itself be a real sentence.
  // This rejects "tidak tahu", "tidak tahu tidak tahu", "bagus semua", etc.,
  // while a long answer that merely quotes a phrase still passes.
  const meaningful = stripGenericPhrases(normalized);
  if (meaningful.length < MIN_MEANINGFUL_LENGTH) {
    return `Refleksi ${label} terlalu umum; sebutkan bagian draf yang konkret.`;
  }

  return null;
}

/**
 * FR-04 gate for the self-assessment step.
 *
 * Requires a strength reflection *and* a weakness reflection that both pass the
 * anti-gaming checks. The first failure short-circuits with a specific message
 * so the UI can point at the exact field.
 */
export function validateReflections(
  reflectionStrong: string,
  reflectionWeak: string,
): ReflectionValidationResult {
  const strongError = checkReflection(reflectionStrong, "kekuatan");
  if (strongError) return { valid: false, error: strongError };

  const weakError = checkReflection(reflectionWeak, "kelemahan");
  if (weakError) return { valid: false, error: weakError };

  return { valid: true };
}
