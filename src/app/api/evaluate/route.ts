import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
  requireSessionToken,
} from "@/lib/api-utils";
import { evaluateSubmission } from "@/lib/evaluator/orchestrator";
import type { DraftModuleId } from "@/lib/session-service";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody(req);
    const sessionToken = requireSessionToken(req, body);
    const moduleId = body.moduleId;

    if (typeof moduleId !== "string" || moduleId.trim().length === 0) {
      throw new ApiError(400, "INVALID_INPUT", "moduleId wajib diisi.");
    }

    const outcome = await evaluateSubmission(
      sessionToken,
      moduleId.trim() as DraftModuleId,
    );
    return NextResponse.json({
      evaluation: outcome.evaluation,
      snapshot: outcome.snapshot,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
