/**
 * Runnable self-check for the exact-science math helpers:
 *  - LaTeX delimiter splitting (`$...$` inline, `$$...$$` display)
 *  - scratchpad row parsing + chained mathjs evaluation
 *  - keypad TeX -> mathjs conversion and portrait block building
 *
 * Run: npx tsx scripts/check-math-scratchpad.ts
 */

import assert from "node:assert/strict";
import { splitMathSegments } from "../src/lib/math-text";
import {
  buildLatexBlock,
  evaluateRows,
  latexToMathjs,
  parseRow,
} from "../src/lib/math/scratchpad";

// --- delimiter splitting -----------------------------------------------------
assert.deepEqual(splitMathSegments("luas $A = \\pi r^2$ mulus"), [
  { type: "text", value: "luas " },
  { type: "math", value: "A = \\pi r^2", display: false },
  { type: "text", value: " mulus" },
]);
assert.deepEqual(splitMathSegments("$$x^2$$"), [
  { type: "math", value: "x^2", display: true },
]);
// An unterminated `$` must stay literal text, never swallow the paragraph.
assert.deepEqual(splitMathSegments("harga Rp 5.000 dan sisanya"), [
  { type: "text", value: "harga Rp 5.000 dan sisanya" },
]);

// --- row parsing -------------------------------------------------------------
assert.deepEqual(parseRow("k = 9*10^9"), { name: "k", expression: "9*10^9" });
assert.deepEqual(parseRow("  3 + 4 "), { name: "", expression: "3 + 4" });
// `==` must not be mistaken for an assignment.
assert.deepEqual(parseRow("a == b"), { name: "", expression: "a == b" });

// --- chained evaluation ------------------------------------------------------
const chained = evaluateRows([parseRow("k = 9*10^9"), parseRow("F = k * 2 * 3 / 1^2")]);
assert.equal(chained.results[0].ok, true);
assert.equal(chained.results[1].ok, true);
assert.equal(chained.results[1].value, 54_000_000_000);
assert.equal(chained.scope.k, 9_000_000_000);

// A broken row reports an error and never poisons later rows.
const broken = evaluateRows([parseRow("y = "), parseRow("z = 1 + 1")]);
assert.equal(broken.results[0].ok, false);
assert.equal(broken.results[1].value, 2);

// --- keypad conversion + portrait block --------------------------------------
assert.equal(latexToMathjs("\\frac{a}{b}"), "(a)/(b)");
assert.equal(latexToMathjs("\\sqrt{x}"), "sqrt(x)");
assert.equal(latexToMathjs("2 \\times 10^{3}"), "2 * 10^3");

const block = buildLatexBlock([parseRow("k = 9*10^9")]);
assert.ok(block.startsWith("$$") && block.endsWith("$$"));
assert.ok(block.includes("k"));
assert.equal(buildLatexBlock([parseRow("   ")]), "");
// A blank row in the middle must be dropped, not rendered as an empty `=` line.
const mixed = buildLatexBlock([parseRow("k = 9*10^9"), parseRow(""), parseRow("F = k*2")]);
assert.equal(mixed.split("\\\\").length, 2);

console.log("✓ math-text + scratchpad self-check passed");
