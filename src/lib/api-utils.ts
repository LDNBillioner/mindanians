import { NextResponse } from "next/server";
import { EvaluatorError } from "./evaluator/orchestrator";
import { RubricLensError } from "./evaluator/rubric-lens";
import { SessionServiceError } from "./session-service";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Safely parse a JSON request body. Returns `{}` for an empty body, or throws
 * `ApiError(400, "INVALID_JSON")` when the payload is malformed.
 */
export async function parseJsonBody<T = Record<string, unknown>>(
  req: Request,
): Promise<T> {
  const raw = await req.text();
  if (!raw.trim()) return {} as T;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new ApiError(400, "INVALID_JSON", "Body JSON harus berupa objek.");
    }
    return parsed as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, "INVALID_JSON", "Body JSON tidak valid.");
  }
}

/** Extract `sessionToken` from body or `x-session-token` header. */
export function extractSessionToken(
  req: Request,
  body?: Record<string, unknown>,
): string | undefined {
  const fromBody = body?.sessionToken;
  if (typeof fromBody === "string" && fromBody.trim().length > 0) {
    return fromBody.trim();
  }
  const fromHeader = req.headers.get("x-session-token");
  if (fromHeader && fromHeader.trim().length > 0) {
    return fromHeader.trim();
  }
  return undefined;
}

/** Require a non-empty `sessionToken` from body or `x-session-token` header. */
export function requireSessionToken(
  req: Request,
  body?: Record<string, unknown>,
): string {
  const token = extractSessionToken(req, body);
  if (!token) {
    throw new ApiError(400, "MISSING_SESSION_TOKEN", "sessionToken wajib diisi.");
  }
  return token;
}

/** Map domain and validation errors to standardized `{ error, code }` JSON responses. */
export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status },
    );
  }

  if (error instanceof SessionServiceError) {
    const status =
      error.code === "SESSION_NOT_FOUND" || error.code === "TOPIC_NOT_FOUND"
        ? 404
        : 400;
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status },
    );
  }

  if (error instanceof EvaluatorError) {
    const status =
      error.code === "SESSION_NOT_FOUND"
        ? 404
        : error.code === "EVALUATION_FAILED"
          ? 502
          : 400;
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status },
    );
  }

  if (error instanceof RubricLensError) {
    return NextResponse.json(
      { error: error.message, code: "RUBRIC_LENS_ERROR" },
      { status: 502 },
    );
  }

  console.error("[API_ERROR]", error);
  return NextResponse.json(
    { error: "Terjadi kesalahan internal server.", code: "INTERNAL_ERROR" },
    { status: 500 },
  );
}
