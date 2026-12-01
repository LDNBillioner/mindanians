/**
 * Browser-side persistence helpers (session token + local draft safety net).
 *
 * Split out of `./api` to keep each file under the 250-line discipline (rule #6).
 * Every helper is SSR-safe: `window` is absent during server rendering.
 */

export const SESSION_TOKEN_KEY = "mindanians_session_token";

export interface LocalDraft {
  content: string;
  reflectionStrong: string;
  reflectionWeak: string;
  updatedAt: number;
}

export function getStoredSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(SESSION_TOKEN_KEY);
}

export function setStoredSessionToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SESSION_TOKEN_KEY, token);
}

export function clearStoredSessionToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_TOKEN_KEY);
}

function draftStorageKey(sessionToken: string, moduleId: string): string {
  return `mindanians_draft_${sessionToken}_${moduleId}`;
}

export function readLocalDraft(sessionToken: string, moduleId: string): LocalDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(draftStorageKey(sessionToken, moduleId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalDraft>;
    if (typeof parsed.content !== "string") return null;
    return {
      content: parsed.content,
      reflectionStrong:
        typeof parsed.reflectionStrong === "string" ? parsed.reflectionStrong : "",
      reflectionWeak: typeof parsed.reflectionWeak === "string" ? parsed.reflectionWeak : "",
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

export function writeLocalDraft(
  sessionToken: string,
  moduleId: string,
  draft: LocalDraft,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(draftStorageKey(sessionToken, moduleId), JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}
