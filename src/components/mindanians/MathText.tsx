"use client";

/**
 * Render student/tutor text with inline `$...$` and display `$$...$$` LaTeX.
 *
 * KaTeX renders to HTML strings, so React state is not touched and normal text
 * is never rewritten (rule #1: Strict Anti-Rewrite). `throwOnError: false` makes
 * an invalid formula fall back to the raw TeX instead of blowing up the view.
 */

import katex from "katex";
import { splitMathSegments, type MathSegment } from "@/lib/math-text";

interface MathTextProps {
  text: string | null | undefined;
  /** Extra classes on the wrapper (the wrapper keeps `whitespace-pre-line`). */
  className?: string;
  /** Hard cap on segments to render — prevents a pathological 10k-`$` string. */
  maxSegments?: number;
}

const MAX_SEGMENTS = 200;

function renderSegment(segment: MathSegment, index: number) {
  if (segment.type === "text") return <span key={index}>{segment.value}</span>;
  const html = katex.renderToString(segment.value, {
    throwOnError: false,
    displayMode: segment.display,
    strict: false,
    output: "html",
  });
  return (
    <span
      key={index}
      className={segment.display ? "my-2 block overflow-x-auto" : "inline-block align-baseline"}
      // KaTeX output is generated from a sanitised TeX subset; no user HTML is injected.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function MathText({ text, className, maxSegments = MAX_SEGMENTS }: MathTextProps) {
  if (!text) return null;
  const segments = splitMathSegments(text).slice(0, maxSegments);
  return (
    <span className={`whitespace-pre-line ${className ?? ""}`}>
      {segments.map(renderSegment)}
    </span>
  );
}
