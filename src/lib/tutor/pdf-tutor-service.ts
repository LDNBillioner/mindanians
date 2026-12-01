/**
 * PDF Study Tutor — strict anti-solve Q&A grounded in the teacher's PDF.
 *
 * Two modes:
 *   concept — explain the core principle behind the active module (+ one analogy
 *             from outside the active exercise).
 *   ask     — answer a free-form question about the PDF material.
 *
 * The system prompt hard-forbids leaking the active exercise's final answer,
 * numeric result or full solution steps (rule #2, Strict Anti-Solve). The active
 * question is resolved server-side and echoed back so the model can refuse it.
 */

import OpenAI from "openai";
import { z } from "zod";
import type { Topic } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { parseModulePrompts, resolveModuleQuestion } from "@/lib/topics/prompt-for-module";

export const TUTOR_MODES = ["concept", "ask"] as const;
export type TutorMode = (typeof TUTOR_MODES)[number];

export const TutorRequestSchema = z.object({
  mode: z.enum(TUTOR_MODES),
  topicId: z.string().min(1),
  moduleId: z.string().min(1),
  question: z.string().max(2000).default(""),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      }),
    )
    .max(20)
    .default([]),
});

export type TutorRequest = z.infer<typeof TutorRequestSchema>;

export type TutorErrorCode = "TOPIC_NOT_FOUND" | "LLM_CONFIG_ERROR" | "LLM_REQUEST_FAILED";

export class TutorError extends Error {
  readonly code: TutorErrorCode;
  constructor(code: TutorErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "TutorError";
    this.code = code;
  }
}

const MAX_HISTORY_TURNS = 8;

const SYSTEM_PROMPT = `Anda adalah Tutor PDF Mindanians v2.0 — asisten belajar sains eksakta berbahasa Indonesia (Matematika, Fisika, Kimia, Umum).
ATURAN MUTLAK:
1. STRICT ANTI-SOLVE: DILARANG memberi jawaban akhir, nilai numerik, atau langkah penyelesaian lengkap untuk soal aktif siswa. Jika ditanya jawaban soal aktif, TOLAK dengan sopan lalu arahkan ke konsep/prinsip yang diperlukan.
2. SUMBER TUNGGAL: Jawab HANYA berdasarkan \`grounded_context\` dan \`curriculum_scope\` materi PDF guru. Jika di luar lingkup tersebut, katakan tidak tersedia dalam materi ini.
3. DILARANG MENGARANG rumus, konstanta, atau reaksi yang tidak ada di materi.
4. FORMAT MATEMATIKA: Tulis semua rumus dengan LaTeX: inline $...$ dan display $$...$$ (contoh: $F = m a$). Jangan pakai tanda backtick untuk rumus.
5. GAYA: Ringkas, bertahap, memancing berpikir (Sokratik ringan). Maksimal 200 kata. Bahasa Indonesia.`;

function createClient(): { client: OpenAI; model: string } {
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;
  const baseURL = process.env.LLM_BASE_URL;
  if (!apiKey || !model) {
    throw new TutorError("LLM_CONFIG_ERROR", "LLM_API_KEY atau LLM_MODEL belum diatur.");
  }
  return { client: new OpenAI({ apiKey, ...(baseURL ? { baseURL } : {}) }), model };
}

function parseSourceReferences(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function buildUserPrompt(input: TutorRequest, topic: Topic): string {
  const activeQuestion = resolveModuleQuestion(
    { promptQuestion: topic.promptQuestion, modulePrompts: parseModulePrompts(topic.modulePrompts) },
    input.moduleId,
    input.moduleId === "DIAGNOSTIC",
  );
  const goal =
    input.mode === "concept"
      ? `Jelaskan PRINSIP DASAR modul ${input.moduleId} (definisi, rumus inti, dan mengapa berlaku) beserta SATU analogi dari luar soal aktif. Jangan menyelesaikan soal aktif.`
      : input.question;

  return JSON.stringify({
    mode: input.mode,
    module_id: input.moduleId,
    goal,
    active_question_forbidden: activeQuestion,
    grounded_context: topic.groundedContext,
    curriculum_scope: topic.curriculumScope,
    source_references: parseSourceReferences(topic.sourceReferences),
  });
}

export interface TutorAnswer {
  answer: string;
  mode: TutorMode;
  moduleId: string;
}

export async function askPdfTutor(input: TutorRequest): Promise<TutorAnswer> {
  const topic = await prisma.topic.findUnique({ where: { id: input.topicId } });
  if (!topic) throw new TutorError("TOPIC_NOT_FOUND", "Topik tidak ditemukan.");

  const { client, model } = createClient();
  const history = input.history.slice(-MAX_HISTORY_TURNS);

  let completion: OpenAI.Chat.Completions.ChatCompletion;
  try {
    completion = await client.chat.completions.create({
      model,
      temperature: 0.3,
      max_tokens: 1200,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...history,
        { role: "user", content: buildUserPrompt(input, topic) },
      ],
    });
  } catch (error) {
    throw new TutorError("LLM_REQUEST_FAILED", "Gagal menghubungi layanan tutor AI.", {
      cause: error,
    });
  }

  const answer = completion.choices[0]?.message?.content?.trim() ?? "";
  return { answer: answer || "Materi ini belum tercakup dalam PDF guru.", mode: input.mode, moduleId: input.moduleId };
}
