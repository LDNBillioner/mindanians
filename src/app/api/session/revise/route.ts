import { NextResponse } from "next/server";
import {
  handleApiError,
  parseJsonBody,
  requireSessionToken,
} from "@/lib/api-utils";
import { resumeDraftRevision } from "@/lib/session-service";

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody(req);
    const sessionToken = requireSessionToken(req, body);
    const snapshot = await resumeDraftRevision(sessionToken);
    return NextResponse.json({ snapshot });
  } catch (error) {
    return handleApiError(error);
  }
}
