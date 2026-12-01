import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
  requireSessionToken,
} from "@/lib/api-utils";
import { completeMicroDrill } from "@/lib/session-service";

export async function POST(req: Request) {
  try {
    const body = await parseJsonBody(req);
    const sessionToken = requireSessionToken(req, body);
    const selectedOptionIndex = body.selectedOptionIndex;

    if (
      typeof selectedOptionIndex !== "number" ||
      !Number.isInteger(selectedOptionIndex)
    ) {
      throw new ApiError(
        400,
        "INVALID_INPUT",
        "selectedOptionIndex harus berupa angka bulat.",
      );
    }

    const result = await completeMicroDrill(sessionToken, selectedOptionIndex);
    return NextResponse.json({ result });
  } catch (error) {
    return handleApiError(error);
  }
}
