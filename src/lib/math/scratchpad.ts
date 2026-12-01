/**
 * Scratchpad row evaluator — Desmos-style chained variables via mathjs.
 *
 * Pure (no I/O, no React). Each row is `name = expression`; rows are evaluated
 * top-to-bottom against the scope built from previous rows, so
 * `k = 9*10^9` then `F = k * q1 * q2 / r^2` works. Errors never throw: a bad row
 * returns `{ error }` and later rows simply cannot see its symbol.
 */

import { create, all, type MathNode } from "mathjs";

// Isolated instance so we never mutate the global mathjs scope.
const math = create(all);

export interface ScratchpadRow {
  /** Left-hand symbol, or "" for a bare expression. */
  name: string;
  /** Right-hand expression in mathjs syntax. */
  expression: string;
}

export interface ScratchpadRowResult {
  /** mathjs evaluation result, or null when the row is empty/errored. */
  value: unknown;
  /** Human-readable value (`format` output), or "" when unavailable. */
  formatted: string;
  /** True when this row's value is available to later rows. */
  ok: boolean;
  error: string | null;
}

const SYMBOL = /^[A-Za-z_]\w*$/;

/** Split a raw line on the first `=` (ignoring `==`, `<=`, `>=`, `!=`). */
export function parseRow(raw: string): ScratchpadRow {
  const line = raw.trim();
  const eq = line.indexOf("=");
  if (eq > 0 && line[eq + 1] !== "=" && !/[<>!]$/.test(line.slice(0, eq))) {
    const name = line.slice(0, eq).trim();
    if (SYMBOL.test(name)) return { name, expression: line.slice(eq + 1).trim() };
  }
  return { name: "", expression: line };
}

/**
 * Evaluate every row in order, threading one shared scope.
 * Returns the per-row results plus the final scope (for insertion into a draft).
 */
export function evaluateRows(rows: ScratchpadRow[]): {
  results: ScratchpadRowResult[];
  scope: Record<string, unknown>;
} {
  const scope: Record<string, unknown> = {};
  const results: ScratchpadRowResult[] = [];

  for (const row of rows) {
    if (!row.expression) {
      results.push({ value: null, formatted: "", ok: false, error: null });
      continue;
    }
    try {
      const node: MathNode = math.parse(row.expression);
      const value = node.evaluate(scope);
      const formatted = formatValue(value);
      if (row.name) scope[row.name] = value;
      results.push({ value, formatted, ok: true, error: null });
    } catch (err) {
      results.push({
        value: null,
        formatted: "",
        ok: false,
        error: err instanceof Error ? err.message : "Ekspresi tidak valid.",
      });
    }
  }
  return { results, scope };
}

function formatValue(value: unknown): string {
  try {
    const text = math.format(value as never, { precision: 6 });
    return typeof text === "string" ? text : String(text);
  } catch {
    return String(value);
  }
}

/**
 * Best-effort TeX -> mathjs conversion for keypad inserts into a portrait row.
 * Only the tokens the keypad can emit are handled; anything else is stripped.
 */
export function latexToMathjs(latex: string): string {
  return latex
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1)/($2)")
    .replace(/\\sqrt\{([^{}]*)\}/g, "sqrt($1)")
    .replace(/\\times/g, "*")
    .replace(/\\div/g, "/")
    .replace(/\\neq/g, "!=")
    .replace(/\\leq/g, "<=")
    .replace(/\\geq/g, ">=")
    .replace(/\\pi\b/g, "pi")
    .replace(/\\left|\\right/g, "")
    .replace(/\\mathrm\{([^{}]*)\}/g, "$1")
    .replace(/\\[,;!]/g, "")
    .replace(/\\[a-zA-Z]+/g, "")
    .replace(/[{}]/g, "")
    .replace(/\\circ/g, "")
    .trim();
}

/** `name` + mathjs expression -> a KaTeX-safe line (`x = \text{...}` on error). */
export function toLatex(row: ScratchpadRow, result: ScratchpadRowResult): string {
  const rhs = result.ok && result.formatted ? `= ${result.formatted}` : "";
  const head = row.name ? `${row.name} ` : "";
  if (!result.ok) return `${head}= ${row.expression}`;
  return `${head}${rhs}`.trim();
}

/** Build the `$$...$$` block inserted into the main answer (blank rows dropped). */
export function buildLatexBlock(rows: ScratchpadRow[]): string {
  const filled = rows.filter((row) => row.expression.trim().length > 0);
  if (filled.length === 0) return "";
  const { results } = evaluateRows(filled);
  const lines = filled.map((row, i) => toLatex(row, results[i]));
  return `$$\n${lines.join(" \\\\\n")}\n$$`;
}
