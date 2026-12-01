import { NextResponse } from "next/server";
import { extractSessionToken, handleApiError, parseJsonBody } from "@/lib/api-utils";
import { createOrResumeSession } from "@/lib/session-service";

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody(req);
    const sessionToken = extractSessionToken(req, body);
    const snapshot = await createOrResumeSession(sessionToken);
    return NextResponse.json({ snapshot });
  } catch (error) {
    return handleApiError(error);
  }
}
