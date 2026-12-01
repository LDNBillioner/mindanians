/**
 * PDF Curriculum Ingestion Service — Mindanians v2.0 (Task #2B).
 *
 * Extracts text from a teacher's PDF via unpdf, asks the LLM (same env config
 * as RubricLens) for a structured curriculum, validates it with Zod (max 2
 * retries) and persists a new Topic row in SQLite. The generated
 * `curriculumScope` is what the evaluator must obey (rule #7).
 */

import { randomUUID } from "node:crypto";
import OpenAI from "openai";
import { getDocumentProxy, extractText } from "unpdf";
import { z } from "zod";
import type { Topic } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/** Zod validation retries for the LLM payload (rule #5). */
const MAX_RETRIES = 2;

// ---------------------------------------------------------------------------
// LLM output schema
// ---------------------------------------------------------------------------

export const MODULE_PROMPT_KEYS = [
  "MOD_1_CORE_CONCEPT",
  "MOD_2_CAUSAL_MECHANISM",
  "MOD_3_FACTUAL_GROUNDING",
  "MOD_4_CASE_APPLICATION",
  "MOD_5_BOUNDARY_CONTRAST",
  "FINAL_SYNTHESIS",
] as const;

export type ModulePromptKey = (typeof MODULE_PROMPT_KEYS)[number];

const CurriculumLlmOutputSchema = z.object({
  title: z.string().min(1),
  groundedContext: z.string().min(50),
  curriculumScope: z.string().min(10),
  diagnosticPrompt: z.string().min(10),
  modulePrompts: z.object({
    MOD_1_CORE_CONCEPT:      z.string().min(5),
    MOD_2_CAUSAL_MECHANISM:  z.string().min(5),
    MOD_3_FACTUAL_GROUNDING: z.string().min(5),
    MOD_4_CASE_APPLICATION:  z.string().min(5),
    MOD_5_BOUNDARY_CONTRAST: z.string().min(5),
    FINAL_SYNTHESIS:         z.string().min(5),
  }),
  sourceReferences: z.array(z.string()),
});

export type CurriculumLlmOutput = z.infer<typeof CurriculumLlmOutputSchema>;

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export type PdfIngestionErrorCode =
  | "INVALID_PDF"
  | "PDF_TEXT_TOO_SHORT"
  | "LLM_CONFIG_ERROR"
  | "LLM_OUTPUT_INVALID";

export class PdfIngestionError extends Error {
  readonly code: PdfIngestionErrorCode;

  constructor(code: PdfIngestionErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "PdfIngestionError";
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// PDF text extraction
// ---------------------------------------------------------------------------

const MAX_PDF_TEXT_CHARS = 12_000;
/** Below this the PDF is almost certainly a scan without a text layer. */
const MIN_PDF_TEXT_CHARS = 50;

async function extractPdfText(buffer: ArrayBuffer): Promise<string> {
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;
  try {
    pdf = await getDocumentProxy(new Uint8Array(buffer));
  } catch (err) {
    throw new PdfIngestionError("INVALID_PDF", "File bukan PDF valid atau rusak.", { cause: err });
  }
  const { text } = await extractText(pdf, { mergePages: true });
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (trimmed.length < MIN_PDF_TEXT_CHARS) {
    throw new PdfIngestionError(
      "PDF_TEXT_TOO_SHORT",
      "PDF tidak mengandung teks yang dapat diekstrak. Kemungkinan PDF hasil scan gambar tanpa lapisan teks — gunakan PDF yang teksnya dapat dipilih (selectable text).",
    );
  }
  return trimmed.slice(0, MAX_PDF_TEXT_CHARS);
}

// ---------------------------------------------------------------------------
// LLM call
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `Anda adalah asisten kurikulum Mindanians v2.0 (Matematika, Fisika, Kimia, Umum). Baca teks PDF materi guru, lalu kembalikan HANYA satu objek JSON valid (tanpa <think>, tanpa markdown) dengan field persis:
- "title": string — judul bab materi dari PDF.
- "groundedContext": string 250-450 kata — ringkasan padat memuat definisi, rumus, hukum, reaksi, dan konstanta penting dari PDF. Ini sumber kebenaran mutlak bagi penilai AI.
- "curriculumScope": string — batasan kurikulum (jenjang/kelas), metode penyelesaian yang diajarkan guru di PDF, dan materi lanjutan di luar bab yang DILARANG dipaksakan AI.
- "diagnosticPrompt": string — SATU soal diagnostik komprehensif (jawaban 50-200 kata) yang menguji pemahaman awal siswa atas materi PDF.
- "modulePrompts": objek dengan tepat 6 key: "MOD_1_CORE_CONCEPT", "MOD_2_CAUSAL_MECHANISM", "MOD_3_FACTUAL_GROUNDING", "MOD_4_CASE_APPLICATION", "MOD_5_BOUNDARY_CONTRAST", "FINAL_SYNTHESIS". Setiap nilai = satu pertanyaan spesifik berbasis PDF: M1 definisi/rumus inti, M2 alur penurunan & sebab-akibat, M3 hitung & fakta/satuan, M4 studi kasus nyata, M5 syarat batas & pengecualian, FINAL soal komprehensif gabungan.
- "sourceReferences": array string — nama file PDF dan daftar subbab yang benar-benar terdeteksi.
DILARANG mengarang fakta, rumus, atau konstanta yang tidak ada di PDF. DILARANG memberi jawaban akhir soal.`;

function createLlmClient(): { client: OpenAI; model: string } {
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;
  const baseURL = process.env.LLM_BASE_URL;
  if (!apiKey || !model) {
    throw new PdfIngestionError("LLM_CONFIG_ERROR", "LLM_API_KEY atau LLM_MODEL belum diatur.");
  }
  return { client: new OpenAI({ apiKey, ...(baseURL ? { baseURL } : {}) }), model };
}

/** Strip <think> blocks, markdown fences and trailing commas before JSON.parse. */
function extractJsonObject(raw: string): string {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```(?:json)?\s*/gi, "")
    .replace(/```/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return cleaned;
  return cleaned.slice(start, end + 1).replace(/,\s*([}\]])/g, "$1");
}

/** HTTP statuses meaning the LLM router rejected us — never worth a retry. */
const PERMANENT_LLM_STATUSES = new Set([401, 402, 403, 404]);

/** A quota/auth rejection is permanent: retrying only triples the wait. */
export function classifyLlmError(error: unknown): { error: PdfIngestionError; retryable: boolean } {
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? (error as { status?: unknown }).status
      : undefined;
  if (typeof status === "number" && PERMANENT_LLM_STATUSES.has(status)) {
    return {
      error: new PdfIngestionError(
        "LLM_CONFIG_ERROR",
        "Layanan AI menolak permintaan (kredensial API tidak valid atau kuota token habis). Hubungi administrator.",
        { cause: error },
      ),
      retryable: false,
    };
  }
  return {
    error: new PdfIngestionError(
      "LLM_OUTPUT_INVALID",
      "AI gagal menghasilkan struktur kurikulum yang valid setelah 2 kali percobaan ulang. Silakan coba unggah ulang PDF.",
      { cause: error },
    ),
    retryable: true,
  };
}

async function callLlmForCurriculum(
  pdfText: string,
  filename: string,
  titleHint?: string,
): Promise<CurriculumLlmOutput> {
  const { client, model } = createLlmClient();
  const userContent = JSON.stringify({ filename, title_hint: titleHint ?? null, pdf_text: pdfText });
  const baseParams = {
    model,
    temperature: 0.2,
    max_tokens: 8192,
    reasoning_effort: "low",
    messages: [
      { role: "system" as const, content: SYSTEM_PROMPT },
      { role: "user" as const, content: userContent },
    ],
  } as unknown as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const completion = await client.chat.completions
        .create({ ...baseParams, response_format: { type: "json_object" } })
        .catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : String(err);
          // Some routers reject response_format — retry once without it.
          if (/response_format/i.test(msg)) return client.chat.completions.create(baseParams);
          throw err;
        });
      const raw = completion.choices[0]?.message?.content ?? "";
      const parsed = CurriculumLlmOutputSchema.parse(JSON.parse(extractJsonObject(raw)));
      if (titleHint) parsed.title = titleHint;
      return parsed;
    } catch (error) {
      console.error("[PdfCurriculum] Attempt failed:", error);
      const classified = classifyLlmError(error);
      if (!classified.retryable) throw classified.error;
      if (attempt === MAX_RETRIES) throw classified.error;
    }
  }

  throw new PdfIngestionError("LLM_OUTPUT_INVALID", "AI gagal menghasilkan struktur kurikulum.");
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60)
    + "-" + randomUUID().slice(0, 8);
}

export interface CreateTopicInput {
  buffer: ArrayBuffer;
  filename: string;
  subject: string;
  title?: string;
}

export type CreatedTopic = Topic;

export async function createTopicFromPdf(input: CreateTopicInput): Promise<CreatedTopic> {
  const pdfText = await extractPdfText(input.buffer);
  const curriculum = await callLlmForCurriculum(pdfText, input.filename, input.title);
  // Always cite the source file, then append the sections the LLM detected.
  const sourceReferences = [...new Set([input.filename, ...curriculum.sourceReferences])];

  return prisma.topic.create({
    data: {
      slug:             slugify(curriculum.title),
      title:            curriculum.title,
      subject:          input.subject,
      promptQuestion:   curriculum.diagnosticPrompt,
      groundedContext:  curriculum.groundedContext,
      curriculumScope:  curriculum.curriculumScope,
      modulePrompts:    JSON.stringify(curriculum.modulePrompts),
      sourceReferences: JSON.stringify(sourceReferences),
    },
  });
}


