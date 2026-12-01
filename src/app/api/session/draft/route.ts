import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
  requireSessionToken,
} from "@/lib/api-utils";
import { saveDraft } from "@/lib/session-service";

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody(req);
    const sessionToken = requireSessionToken(req, body);
    const moduleId = body.moduleId;

    if (typeof moduleId !== "string" || moduleId.trim().length === 0) {
      throw new ApiError(400, "INVALID_INPUT", "moduleId wajib diisi.");
    }

    const content = typeof body.content === "string" ? body.content : "";
    const reflectionStrong =
      typeof body.reflectionStrong === "string" ? body.reflectionStrong : undefined;
    const reflectionWeak =
      typeof body.reflectionWeak === "string" ? body.reflectionWeak : undefined;

    const draft = await saveDraft(
      sessionToken,
      moduleId.trim(),
      content,
      reflectionStrong,
      reflectionWeak,
    );
    return NextResponse.json({ draft });
  } catch (error) {
    return handleApiError(error);
  }
}
