/**
 * WebScienceVerifier — free internet science verification (no API key).
 *
 * Mindanians v2.0. All network calls use AbortSignal.timeout(4000) so a slow
 * or unreachable network never blocks evaluation. All failures return null
 * gracefully; callers must treat results as advisory, not authoritative.
 *
 * Sources:
 *   - PubChem PUG REST (KIMIA: Mw, IUPAC name)
 *   - Wikipedia REST Summary API  (id.wikipedia.org with en fallback)
 *   - DuckDuckGo Instant Answer API (all subjects)
 */

const TIMEOUT_MS = 4000;

// ---------------------------------------------------------------------------
// PubChem — chemical compound verification
// ---------------------------------------------------------------------------

export interface PubchemResult {
  formula: string;
  molecularWeight: number;
  iupacName: string;
}

/** Extract chemical formulas like H2O, NaOH, H2SO4, CaCO3, CO2 from text. */
export function extractChemicalFormulas(text: string): string[] {
  // Uppercase start, then mix of letters+digits; common anion/cation patterns.
  const pattern = /\b([A-Z][a-z]?(?:\d*[A-Z][a-z]?)*\d*)\b/g;
  const candidates = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text)) !== null) {
    const f = m[1];
    // Must have at least one uppercase and one digit or multiple elements
    if (/\d/.test(f) || /[A-Z][a-z]?[A-Z]/.test(f)) {
      candidates.add(f);
    }
  }
  // Denylist: single-letter capitals and pure-number strings
  return [...candidates].filter((f) => f.length >= 2 && !/^\d+$/.test(f));
}

async function fetchPubchem(formula: string): Promise<PubchemResult | null> {
  const url =
    `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/formula/${encodeURIComponent(formula)}` +
    `/property/MolecularFormula,MolecularWeight,IUPACName/JSON`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      PropertyTable?: { Properties?: Array<{ MolecularFormula?: string; MolecularWeight?: number; IUPACName?: string }> };
    };
    const props = json?.PropertyTable?.Properties?.[0];
    if (!props?.MolecularFormula) return null;
    return {
      formula: props.MolecularFormula,
      molecularWeight: props.MolecularWeight ?? 0,
      iupacName: props.IUPACName ?? "",
    };
  } catch {
    return null;
  }
}

export async function verifyChemicals(
  text: string,
): Promise<Record<string, PubchemResult>> {
  const formulas = extractChemicalFormulas(text).slice(0, 4); // cap at 4 to stay fast
  const results = await Promise.allSettled(
    formulas.map(async (f) => ({ formula: f, result: await fetchPubchem(f) })),
  );
  const out: Record<string, PubchemResult> = {};
  for (const r of results) {
    if (r.status === "fulfilled" && r.value.result) {
      out[r.value.formula] = r.value.result;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Wikipedia — factual summary
// ---------------------------------------------------------------------------

export interface WikiSummary {
  title: string;
  extract: string;
  source: string;
}

async function fetchWiki(term: string, lang: "id" | "en"): Promise<WikiSummary | null> {
  const encoded = encodeURIComponent(term.replace(/ /g, "_"));
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encoded}`;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": "Mindanians/2.0 (educational; contact@mindanians.id)" },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { title?: string; extract?: string };
    if (!json.extract) return null;
    return {
      title: json.title ?? term,
      extract: json.extract.slice(0, 400),
      source: `${lang}.wikipedia.org`,
    };
  } catch {
    return null;
  }
}

export async function fetchWikiSummary(term: string): Promise<WikiSummary | null> {
  const result = await fetchWiki(term, "id");
  if (result) return result;
  return fetchWiki(term, "en");
}

// ---------------------------------------------------------------------------
// DuckDuckGo Instant Answer
// ---------------------------------------------------------------------------

export interface DdgAnswer {
  abstract: string;
  source: string;
}

export async function fetchDdgAnswer(query: string): Promise<DdgAnswer | null> {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": "Mindanians/2.0 (educational)" },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { Abstract?: string; AbstractSource?: string };
    if (!json.Abstract) return null;
    return {
      abstract: json.Abstract.slice(0, 300),
      source: json.AbstractSource ?? "DuckDuckGo",
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Key-term extractor (heuristic, subject-aware)
// ---------------------------------------------------------------------------

/** Pull 1–2 salient terms from the question prompt + curriculum scope. */
export function extractKeyTerms(
  questionPrompt: string,
  curriculumScope: string,
  subject: string,
): string[] {
  const combined = `${questionPrompt} ${curriculumScope}`;
  const subjectTerms: Record<string, RegExp> = {
    FISIKA:    /Hukum\s+\w+|gaya|energi|momentum|gelombang|termodinamika|listrik/gi,
    KIMIA:     /stoikiometri|pereaksi|mol|ikatan|reaksi\s+\w+|asam|basa|larutan/gi,
    MATEMATIKA:/fungsi\s+\w+|persamaan\s+\w+|integral|turunan|matriks|vektor/gi,
    UMUM:      /\b[A-Z][a-z]{4,}\b/g,
  };
  const pattern = subjectTerms[subject] ?? subjectTerms.UMUM;
  const matches = [...new Set(combined.match(pattern) ?? [])];
  return matches.slice(0, 2).map((t) => t.trim());
}
