/**
 * Verification orchestrator — Mindanians v2.0.
 *
 * Runs MathVerifier and WebScienceVerifier in parallel via Promise.allSettled
 * so a network outage never blocks the LLM evaluation step. All results are
 * advisory: they are injected into the LLM prompt as `external_verification`
 * and must be respected but never cause an evaluation to fail on their own.
 */

import { auditMath, type MathAuditResult } from "./math-verifier";
import {
  verifyChemicals,
  fetchWikiSummary,
  fetchDdgAnswer,
  extractKeyTerms,
  type PubchemResult,
  type WikiSummary,
  type DdgAnswer,
} from "./web-science-verifier";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface VerifyInput {
  subject: string;           // MATEMATIKA | FISIKA | KIMIA | UMUM
  questionPrompt: string;
  groundedContext: string;
  curriculumScope: string;
  studentDraft: string;
}

export interface VerifyResult {
  /**
   * Local math audit: algebraic consistency + unit checks.
   * Always present (never null); network not needed.
   */
  mathAudit: MathAuditResult;

  /**
   * PubChem compound data keyed by formula string.
   * Populated only for KIMIA; empty object otherwise.
   */
  chemicalData: Record<string, PubchemResult>;

  /**
   * Wikipedia summaries for key terms (up to 2).
   * Null entries mean the term was not found or fetch timed out.
   */
  wikiSummaries: Array<WikiSummary | null>;

  /**
   * DuckDuckGo instant answers for the query composed from key terms.
   * Null means the fetch timed out or returned no abstract.
   */
  ddgAnswer: DdgAnswer | null;

  /** Human-readable list of sources cited in this verification pass. */
  sourcesCited: string[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildSourceList(result: Omit<VerifyResult, "sourcesCited">): string[] {
  const sources: string[] = [];
  for (const r of result.wikiSummaries) {
    if (r) sources.push(`Wikipedia (${r.source}): "${r.title}"`);
  }
  if (result.ddgAnswer) sources.push(`DuckDuckGo: ${result.ddgAnswer.source}`);
  for (const f of Object.keys(result.chemicalData)) {
    sources.push(`PubChem: ${f}`);
  }
  return sources;
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Run all verifiers in parallel. Never throws. Returns a `VerifyResult`
 * regardless of whether network calls succeed.
 */
export async function verifyStudentWork(input: VerifyInput): Promise<VerifyResult> {
  const keyTerms = extractKeyTerms(
    input.questionPrompt,
    input.curriculumScope,
    input.subject,
  );

  const combinedText = `${input.questionPrompt}\n${input.groundedContext}\n${input.studentDraft}`;

  const [mathResult, chemResult, wikiResults, ddgResult] = await Promise.allSettled([
    // 1. Local math audit (wrapped async so sync errors never escape allSettled)
    Promise.resolve().then(() => auditMath(input.studentDraft)),

    // 2. PubChem — only for chemistry topics
    input.subject === "KIMIA"
      ? verifyChemicals(combinedText)
      : Promise.resolve({} as Record<string, PubchemResult>),

    // 3. Wikipedia summaries for each key term (parallel sub-fan-out)
    Promise.all(keyTerms.map((t) => fetchWikiSummary(t))),

    // 4. DuckDuckGo for first key term
    keyTerms[0] ? fetchDdgAnswer(keyTerms[0]) : Promise.resolve(null),
  ]);

  const mathAudit: MathAuditResult =
    mathResult.status === "fulfilled"
      ? mathResult.value
      : { consistent: true, firstErrorIndex: null, findings: [], extractedEquations: [] };

  const chemicalData: Record<string, PubchemResult> =
    chemResult.status === "fulfilled" ? chemResult.value : {};

  const wikiSummaries: Array<WikiSummary | null> =
    wikiResults.status === "fulfilled" ? wikiResults.value : [];

  const ddgAnswer: DdgAnswer | null =
    ddgResult.status === "fulfilled" ? ddgResult.value : null;

  const sourcesCited = buildSourceList({ mathAudit, chemicalData, wikiSummaries, ddgAnswer });

  return { mathAudit, chemicalData, wikiSummaries, ddgAnswer, sourcesCited };
}

/**
 * Serialise a VerifyResult into a compact string suitable for injection into
 * the LLM user-prompt. Keeps only information the model needs to act on.
 */
export function serializeVerifyResult(result: VerifyResult): string {
  const parts: Record<string, unknown> = {};

  if (!result.mathAudit.consistent && result.mathAudit.findings.length > 0) {
    parts.math_audit = {
      first_error_index: result.mathAudit.firstErrorIndex,
      findings: result.mathAudit.findings.map((f) => ({
        line: f.line,
        kind: f.kind,
        detail: f.detail,
      })),
    };
  }

  if (Object.keys(result.chemicalData).length > 0) {
    parts.chemical_data = Object.fromEntries(
      Object.entries(result.chemicalData).map(([k, v]) => [
        k,
        { molecular_weight: v.molecularWeight, iupac_name: v.iupacName },
      ]),
    );
  }

  const validWiki = result.wikiSummaries.filter(Boolean);
  if (validWiki.length > 0) {
    parts.wiki_summaries = validWiki.map((w) => ({
      title: w!.title,
      extract: w!.extract,
    }));
  }

  if (result.ddgAnswer) {
    parts.ddg_answer = {
      abstract: result.ddgAnswer.abstract,
      source: result.ddgAnswer.source,
    };
  }

  if (result.sourcesCited.length > 0) {
    parts.sources_cited = result.sourcesCited;
  }

  return JSON.stringify(parts);
}
