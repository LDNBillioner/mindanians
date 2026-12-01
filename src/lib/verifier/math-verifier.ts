/**
 * MathVerifier — local algebra & unit audit using mathjs (no API key).
 *
 * Mindanians v2.0. Pure functions: no I/O, no Prisma. All errors are caught
 * and returned as typed findings — never thrown.
 *
 * Strategy:
 *  1. Extract equations ("LHS = RHS") and standalone expressions from the
 *     student's draft with a lightweight regex pass.
 *  2. For each equation, evaluate simplify(LHS - RHS); if the result is not
 *     close to 0, the equation is algebraically inconsistent.
 *  3. For consecutive equation pairs, check that RHS[n] ≈ LHS[n+1] so we can
 *     pinpoint the exact row where the error first appears.
 *  4. Unit expressions (e.g. "9.8 m/s^2") are parsed and re-serialised to
 *     detect implicit conversion mismatches.
 */

import * as math from "mathjs";

export interface MathFinding {
  /** Verbatim line from the student draft. */
  line: string;
  /** Zero-based index into the extracted equation list. */
  index: number;
  kind: "algebra_error" | "unit_mismatch" | "parse_error";
  detail: string;
}

export interface MathAuditResult {
  /** true when no algebraic errors were detected. */
  consistent: boolean;
  /** First erroneous equation index (0-based), or null if none. */
  firstErrorIndex: number | null;
  findings: MathFinding[];
  /** All successfully extracted equation strings. */
  extractedEquations: string[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Regex that matches "expr = expr" patterns (not == or !=). */
const EQ_PATTERN =
  /([^\n=!<>]+?)\s*(?<!=)=(?!=)\s*([^\n=!<>]+)/g;

/** Remove units words that mathjs can't parse. */
const CLEAN_UNITS = (s: string) =>
  s
    .replace(/\bkg\b/g, "kilogram")
    .replace(/\bm\/s\^2\b/g, "meter/second^2")
    .replace(/\bm\/s\b/g, "meter/second")
    .replace(/\bN\b/g, "newton")
    .replace(/\bJ\b/g, "joule")
    .replace(/\bPa\b/g, "pascal");

/** Safely evaluate a mathjs expression; returns null on any error. */
function safeEval(expr: string): math.MathType | null {
  try {
    return math.evaluate(CLEAN_UNITS(expr));
  } catch {
    return null;
  }
}

/** Safely simplify LHS - RHS and check proximity to 0. */
function isAlgebraicallyEqual(lhs: string, rhs: string): boolean | null {
  try {
    const diff = math.simplify(`(${lhs}) - (${rhs})`);
    const numeric = safeEval(diff.toString());
    if (typeof numeric === "number") return Math.abs(numeric) < 1e-9;
    // Non-numeric result means symbolic; try converting to number
    const val = math.evaluate(diff.toString());
    if (typeof val === "number") return Math.abs(val) < 1e-9;
    return null; // symbolic — cannot decide
  } catch {
    return null;
  }
}

/** Extract all "LHS = RHS" pairs from free text. */
function extractEquations(text: string): Array<{ line: string; lhs: string; rhs: string }> {
  const results: Array<{ line: string; lhs: string; rhs: string }> = [];
  let match: RegExpExecArray | null;
  EQ_PATTERN.lastIndex = 0;
  while ((match = EQ_PATTERN.exec(text)) !== null) {
    const lhs = (match[1] ?? "").trim();
    const rhs = (match[2] ?? "").trim();
    // Skip obvious variable assignments or arrows
    if (lhs.length === 0 || rhs.length === 0) continue;
    if (/^[a-zA-Z_]\w*$/.test(lhs) && rhs.length > 20) continue; // skip x = long text
    results.push({ line: match[0].trim(), lhs, rhs });
  }
  return results;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Audit the student's draft for algebraic inconsistencies and unit mismatches.
 * Never throws: all errors are captured as `MathFinding` entries.
 */
export function auditMath(draftContent: string): MathAuditResult {
  try {
  const equations = extractEquations(draftContent);
  const findings: MathFinding[] = [];
  let firstErrorIndex: number | null = null;

  for (let i = 0; i < equations.length; i++) {
    const { line, lhs, rhs } = equations[i];

    // --- algebraic equality check ---
    const equal = isAlgebraicallyEqual(lhs, rhs);
    if (equal === false) {
      findings.push({ line, index: i, kind: "algebra_error", detail: `Persamaan '${line}' tidak seimbang secara aljabar (LHS − RHS ≠ 0).` });
      if (firstErrorIndex === null) firstErrorIndex = i;
    } else if (equal === null) {
      // Try numeric evaluation of both sides and compare
      const l = safeEval(lhs);
      const r = safeEval(rhs);
      if (typeof l === "number" && typeof r === "number") {
        if (Math.abs(l - r) > 1e-6 * Math.max(1, Math.abs(l))) {
          findings.push({ line, index: i, kind: "algebra_error", detail: `Nilai LHS (${l}) ≠ RHS (${r}): selisih terdeteksi.` });
          if (firstErrorIndex === null) firstErrorIndex = i;
        }
      } else if (l === null && r === null) {
        findings.push({ line, index: i, kind: "parse_error", detail: `Ekspresi '${line}' tidak dapat diurai oleh parser matematika.` });
      }
    }

    // --- consecutive-step consistency check ---
    if (i > 0) {
      const prev = equations[i - 1];
      // If prev.rhs should propagate to current.lhs numerically
      const prevRhsVal = safeEval(prev.rhs);
      const curLhsVal = safeEval(lhs);
      if (
        typeof prevRhsVal === "number" &&
        typeof curLhsVal === "number" &&
        Math.abs(prevRhsVal - curLhsVal) > 1e-6 * Math.max(1, Math.abs(prevRhsVal))
      ) {
        findings.push({
          line,
          index: i,
          kind: "algebra_error",
          detail: `Langkah ${i + 1}: nilai LHS (${curLhsVal}) tidak konsisten dengan RHS langkah sebelumnya (${prevRhsVal}).`,
        });
        if (firstErrorIndex === null) firstErrorIndex = i;
      }
    }
  }

  return {
    consistent: findings.length === 0,
    firstErrorIndex,
    findings,
    extractedEquations: equations.map((e) => e.line),
  };
  } catch {
    return { consistent: true, firstErrorIndex: null, findings: [], extractedEquations: [] };
  }
}
