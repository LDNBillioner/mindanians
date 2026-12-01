import type { MindaniansEvaluationResponse } from "@/lib/evaluator/schema";
import type { DraftModuleId, MicroDrillResult, SessionSnapshot } from "@/lib/session/types";

// Session-token + draft localStorage helpers live in their own module (rule #6)
// and are re-exported here so existing `@/lib/client/api` imports keep working.
export {
  SESSION_TOKEN_KEY,
  clearStoredSessionToken,
  getStoredSessionToken,
  readLocalDraft,
  setStoredSessionToken,
  writeLocalDraft,
  type LocalDraft,
} from "./local-storage";

/** A topic as returned by `/api/topics` (JSON columns already parsed). */
export interface TopicItem {
  id: string;
  slug: string;
  title: string;
  subject: string;
  promptQuestion: string;
  groundedContext: string;
  curriculumScope: string;
  modulePrompts: Record<string, string>;
  sourceReferences: string[];
}

export type UIStatus = "idle" | "loading" | "empty" | "disabled" | "error";
export type SaveStatus = "idle" | "saving" | "saved" | "error";

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code = "UNKNOWN_ERROR", status = 500) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const message =
      typeof data.error === "string" ? data.error : "Permintaan ke server gagal.";
    const code = typeof data.code === "string" ? data.code : "HTTP_ERROR";
    throw new ApiClientError(message, code, res.status);
  }
  return data as T;
}

export function parseSourceReferences(raw: string | string[] | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter((s) => typeof s === "string");
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === "string")
      : [];
  } catch {
    return [];
  }
}

export function parseEvaluationJson(
  raw: string | undefined,
): MindaniansEvaluationResponse | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as MindaniansEvaluationResponse;
  } catch {
    return null;
  }
}

export async function fetchTopics(): Promise<TopicItem[]> {
  const data = await requestJson<{ topics: TopicItem[] }>("/api/topics", {
    method: "GET",
  });
  return data.topics;
}

export async function createOrResumeSessionApi(
  sessionToken?: string | null,
): Promise<SessionSnapshot> {
  const data = await requestJson<{ snapshot: SessionSnapshot }>("/api/session", {
    method: "POST",
    body: JSON.stringify(sessionToken ? { sessionToken } : {}),
  });
  return data.snapshot;
}

export async function selectTopicApi(
  sessionToken: string,
  topicId: string,
): Promise<SessionSnapshot> {
  const data = await requestJson<{ snapshot: SessionSnapshot }>(
    "/api/session/select-topic",
    {
      method: "POST",
      body: JSON.stringify({ sessionToken, topicId }),
    },
  );
  return data.snapshot;
}

export async function saveDraftApi(
  sessionToken: string,
  moduleId: DraftModuleId,
  content: string,
  reflectionStrong?: string,
  reflectionWeak?: string,
): Promise<void> {
  await requestJson("/api/session/draft", {
    method: "POST",
    body: JSON.stringify({
      sessionToken,
      moduleId,
      content,
      reflectionStrong,
      reflectionWeak,
    }),
  });
}

export async function advanceSelfAssessmentApi(
  sessionToken: string,
  moduleId: DraftModuleId,
  reflectionStrong: string,
  reflectionWeak: string,
): Promise<SessionSnapshot> {
  const data = await requestJson<{ snapshot: SessionSnapshot }>(
    "/api/session/self-assessment",
    {
      method: "POST",
      body: JSON.stringify({
        sessionToken,
        moduleId,
        reflectionStrong,
        reflectionWeak,
      }),
    },
  );
  return data.snapshot;
}

export async function submitMicroDrillApi(
  sessionToken: string,
  selectedOptionIndex: number,
): Promise<MicroDrillResult> {
  const data = await requestJson<{ result: MicroDrillResult }>(
    "/api/session/micro-drill",
    {
      method: "POST",
      body: JSON.stringify({ sessionToken, selectedOptionIndex }),
    },
  );
  return data.result;
}

export async function resumeRevisionApi(
  sessionToken: string,
): Promise<SessionSnapshot> {
  const data = await requestJson<{ snapshot: SessionSnapshot }>(
    "/api/session/revise",
    {
      method: "POST",
      body: JSON.stringify({ sessionToken }),
    },
  );
  return data.snapshot;
}

/**
 * Upload a teacher PDF and let the backend build a Topic from it.
 *
 * `Content-Type` is deliberately NOT set: the browser must add it with the
 * multipart `boundary`, otherwise `req.formData()` on the server fails.
 */
export async function uploadTopicPdf(formData: FormData): Promise<TopicItem> {
  const res = await fetch("/api/topics/upload-pdf", { method: "POST", body: formData });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const message = typeof data.error === "string" ? data.error : "Gagal mengunggah PDF.";
    const code = typeof data.code === "string" ? data.code : "HTTP_ERROR";
    throw new ApiClientError(message, code, res.status);
  }
  return data.topic as TopicItem;
}

/** One tutor turn, as sent to `POST /api/tutor`. */
export interface TutorMessage {
  role: "user" | "assistant";
  content: string;
}

export async function askPdfTutorApi(params: {
  mode: "concept" | "ask";
  topicId: string;
  moduleId: string;
  question: string;
  history: TutorMessage[];
}): Promise<{ answer: string }> {
  return requestJson("/api/tutor", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export async function evaluateSubmissionApi(
  sessionToken: string,
  moduleId: DraftModuleId,
): Promise<{ evaluation: MindaniansEvaluationResponse; snapshot: SessionSnapshot }> {
  return requestJson("/api/evaluate", {
    method: "POST",
    body: JSON.stringify({ sessionToken, moduleId }),
  });
}
