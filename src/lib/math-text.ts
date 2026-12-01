/**
 * Split a plain-text string into text segments and LaTeX segments.
 *
 * Pure (no KaTeX import) so it can be unit-checked and reused by both the
 * renderer and any server-side prompt cleaner. Supports `$$...$$` (display)
 * and `$...$` (inline). An unterminated `$` is treated as literal text, so
 * prices like "Rp 5.000" or a stray dollar never swallow the paragraph.
 */

export type MathSegment =
  | { type: "text"; value: string }
  | { type: "math"; value: string; display: boolean };

const DELIMITER = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;

export function splitMathSegments(text: string): MathSegment[] {
  const segments: MathSegment[] = [];
  let cursor = 0;
  for (const match of text.matchAll(DELIMITER)) {
    const start = match.index ?? 0;
    if (start > cursor) segments.push({ type: "text", value: text.slice(cursor, start) });
    const display = match[1] !== undefined;
    segments.push({ type: "math", value: (display ? match[1] : match[2]).trim(), display });
    cursor = start + match[0].length;
  }
  if (cursor < text.length) segments.push({ type: "text", value: text.slice(cursor) });
  return segments;
}

/** Conservative TeX->plain fallback when KaTeX is unavailable (e.g. SSR edge). */
export function toPlainFormula(latex: string): string {
  return latex.replace(/\\[a-zA-Z]+/g, "").replace(/[{}]/g, "").replace(/\s+/g, " ").trim() || latex;
}
