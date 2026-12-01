/**
 * POST /api/topics/upload-pdf
 *
 * Accepts multipart/form-data with:
 *   file     — .pdf, max 4 MB
 *   subject? — MATEMATIKA | FISIKA | KIMIA | UMUM (default UMUM)
 *   title?   — optional override title
 *
 * Returns HTTP 201 { topic } on success, 400 on validation/PDF failure and
 * 502 when the LLM could not produce a valid curriculum.
 */

import { NextResponse } from "next/server";
import { ApiError, handleApiError } from "@/lib/api-utils";
import { createTopicFromPdf, PdfIngestionError } from "@/lib/topics/pdf-curriculum-service";
import { serializeTopic } from "@/lib/topics/serialize-topic";

export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB
const VALID_SUBJECTS = ["MATEMATIKA", "FISIKA", "KIMIA", "UMUM"] as const;
const DEFAULT_SUBJECT = "UMUM";

/** LLM-side failures surface as 502; every other ingestion failure as 400. */
function ingestionStatus(code: PdfIngestionError["code"]): number {
  return code === "LLM_CONFIG_ERROR" || code === "LLM_OUTPUT_INVALID" ? 502 : 400;
}

export async function POST(req: Request): Promise<NextResponse> {
  try {
    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      throw new ApiError(400, "INVALID_FORM", "Request harus berupa multipart/form-data.");
    }

    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File)) {
      throw new ApiError(400, "MISSING_FILE", "Field 'file' wajib berisi file PDF.");
    }
    if (!fileEntry.name.toLowerCase().endsWith(".pdf") && fileEntry.type !== "application/pdf") {
      throw new ApiError(400, "INVALID_FILE_TYPE", "Hanya file .pdf yang diterima.");
    }
    if (fileEntry.size > MAX_BYTES) {
      throw new ApiError(400, "FILE_TOO_LARGE", "Ukuran file maksimal 4 MB.");
    }

    const subjectRaw = formData.get("subject");
    const subject =
      typeof subjectRaw === "string" && subjectRaw.trim().length > 0
        ? subjectRaw.trim().toUpperCase()
        : DEFAULT_SUBJECT;
    if (!(VALID_SUBJECTS as readonly string[]).includes(subject)) {
      throw new ApiError(
        400,
        "INVALID_SUBJECT",
        `subject harus salah satu dari: ${VALID_SUBJECTS.join(", ")}.`,
      );
    }

    const titleRaw = formData.get("title");
    const title =
      typeof titleRaw === "string" && titleRaw.trim().length > 0 ? titleRaw.trim() : undefined;

    const buffer = await fileEntry.arrayBuffer();
    const topic = await createTopicFromPdf({ buffer, filename: fileEntry.name, subject, title });

    // Same parsed shape as GET /api/topics so the client can render it directly.
    return NextResponse.json({ topic: serializeTopic(topic) }, { status: 201 });
  } catch (error) {
    if (error instanceof PdfIngestionError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: ingestionStatus(error.code) },
      );
    }
    return handleApiError(error);
  }
}
