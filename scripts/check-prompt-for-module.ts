/**
 * Runnable self-check for the pure Task #2B logic:
 *  - module-prompt resolution (PDF-derived prompt per module)
 *  - LLM failure classification (permanent vs retryable)
 *
 * Run: npx tsx scripts/check-prompt-for-module.ts
 */

import assert from "node:assert/strict";
import {
  parseModulePrompts,
  resolveModuleQuestion,
} from "../src/lib/topics/prompt-for-module";
import { classifyLlmError } from "../src/lib/topics/pdf-curriculum-service";

// Strings (raw Prisma row from /api/session) and parsed maps (client API) must
// both work, since `Topic.modulePrompts` crosses two different serializations.
const asString = {
  promptQuestion: "DIAG",
  modulePrompts: JSON.stringify({ MOD_1_CORE_CONCEPT: "M1", FINAL_SYNTHESIS: "FIN" }),
};
const asObject = {
  promptQuestion: "DIAG",
  modulePrompts: { MOD_1_CORE_CONCEPT: "M1", FINAL_SYNTHESIS: "FIN" },
};

assert.deepEqual(parseModulePrompts(asString.modulePrompts), {
  MOD_1_CORE_CONCEPT: "M1",
  FINAL_SYNTHESIS: "FIN",
});
assert.deepEqual(parseModulePrompts(asObject.modulePrompts), asObject.modulePrompts);
assert.deepEqual(parseModulePrompts(null), {});
assert.deepEqual(parseModulePrompts("{not json"), {});

// Diagnostics always keep the PDF-derived promptQuestion.
assert.equal(resolveModuleQuestion(asString, "DIAGNOSTIC", true), "DIAG");
// Module ids resolve to their own question from either serialization.
assert.equal(resolveModuleQuestion(asString, "MOD_1_CORE_CONCEPT", false), "M1");
assert.equal(resolveModuleQuestion(asObject, "FINAL_SYNTHESIS", false), "FIN");
// Missing module entry falls back to promptQuestion instead of going blank.
assert.equal(resolveModuleQuestion(asString, "MOD_3_FACTUAL_GROUNDING", false), "DIAG");

// Quota/auth rejections are permanent (no retry); everything else is retryable.
assert.equal(classifyLlmError({ status: 402 }).retryable, false);
assert.equal(classifyLlmError({ status: 401 }).error.code, "LLM_CONFIG_ERROR");
assert.equal(classifyLlmError({ status: 500 }).retryable, true);
assert.equal(classifyLlmError(new Error("boom")).error.code, "LLM_OUTPUT_INVALID");

console.log("✓ prompt-for-module + LLM-error self-check passed");
