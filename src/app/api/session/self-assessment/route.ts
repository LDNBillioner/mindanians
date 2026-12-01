import { NextResponse } from "next/server";
import { validateReflections } from "@/lib/anti-gaming";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
  requireSessionToken,
} from "@/lib/api-utils";
import { advanceToSelfAssessment } from "@/lib/session-service";

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody(req);
    const sessionToken = requireSessionToken(req, body);
    const moduleId = body.moduleId;

    if (typeof moduleId !== "string" || moduleId.trim().length === 0) {
      throw new ApiError(400, "INVALID_INPUT", "moduleId wajib diisi.");
    }

    const reflectionStrong =
      typeof body.reflectionStrong === "string" ? body.reflectionStrong : "";
    const reflectionWeak =
      typeof body.reflectionWeak === "string" ? body.reflectionWeak : "";

    const check = validateReflections(reflectionStrong, reflectionWeak);
    if (!check.valid) {
      throw new ApiError(
        400,
        "INVALID_REFLECTION",
        check.error ?? "Refleksi tidak valid.",
      );
    }

    const snapshot = await advanceToSelfAssessment(sessionToken, moduleId.trim());
    return NextResponse.json({ snapshot });
  } catch (error) {
    return handleApiError(error);
  }
}
