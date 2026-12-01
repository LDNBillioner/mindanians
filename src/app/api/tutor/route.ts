/**
 * POST /api/tutor
 *
 * Body: { mode: "concept" | "ask", topicId, moduleId, question, history? }
 * Returns { answer, mode, moduleId }. Strict anti-solve: the service refuses to
 * leak the active exercise's answer and answers only from the teacher's PDF.
 */

import { NextResponse } from "next/server";
import { ApiError, handleApiError, parseJsonBody } from "@/lib/api-utils";
import { askPdfTutor, TutorError, TutorRequestSchema } from "@/lib/tutor/pdf-tutor-service";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody(req);
    const parsed = TutorRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, "INVALID_INPUT", "Payload tutor tidak valid.");
    }
    if (parsed.data.mode === "ask" && parsed.data.question.trim().length === 0) {
      throw new ApiError(400, "EMPTY_QUESTION", "Pertanyaan tidak boleh kosong.");
    }

    const result = await askPdfTutor(parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof TutorError) {
      const status =
        error.code === "TOPIC_NOT_FOUND" ? 404 : error.code === "LLM_CONFIG_ERROR" ? 500 : 502;
      return NextResponse.json({ error: error.message, code: error.code }, { status });
    }
    return handleApiError(error);
  }
}
