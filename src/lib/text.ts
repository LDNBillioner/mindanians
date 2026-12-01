

/**
 * Tiny pure text helpers shared by the seed script and the session service.
 *
 * No I/O, no Prisma, no LLM call — safe to import from anywhere.
 */

/** Whitespace-delimited word count; empty / whitespace-only input yields 0. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
}
