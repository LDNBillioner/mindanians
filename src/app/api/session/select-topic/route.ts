import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
  requireSessionToken,
} from "@/lib/api-utils";
import { selectTopic } from "@/lib/session-service";

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody(req);
    const sessionToken = requireSessionToken(req, body);
    const topicId = body.topicId;

    if (typeof topicId !== "string" || topicId.trim().length === 0) {
      throw new ApiError(400, "INVALID_INPUT", "topicId wajib diisi.");
    }

    const snapshot = await selectTopic(sessionToken, topicId.trim());
    return NextResponse.json({ snapshot });
  } catch (error) {
    return handleApiError(error);
  }
}
