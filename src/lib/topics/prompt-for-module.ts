/**
 * Pick the writing prompt for the currently active state (Task #2B).
 *
 * `DIAGNOSTIC` always uses `topic.promptQuestion` (the PDF-derived diagnostic
 * question). Each curriculum module (`MOD_1_..` .. `FINAL_SYNTHESIS`) uses its
 * own PDF-grounded entry from `topic.modulePrompts`, falling back to
 * `promptQuestion` when the map has no entry for that module.
 */

/** Accepts both the raw Prisma row (`string`) and the parsed client shape. */
export type ModulePromptsInput = string | Record<string, string> | null | undefined;

export interface TopicPromptSource {
  promptQuestion: string;
  modulePrompts: ModulePromptsInput;
}

/**
 * `modulePrompts` is a JSON string on the server (SQLite has no JSON column) but
 * a parsed object once it went through the client API, so accept both.
 */
export function parseModulePrompts(raw: ModulePromptsInput): Record<string, string> {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

export function resolveModuleQuestion(
  topic: TopicPromptSource,
  activeModuleId: string,
  isDiagnostic: boolean,
): string {
  if (isDiagnostic) return topic.promptQuestion;
  return parseModulePrompts(topic.modulePrompts)[activeModuleId] ?? topic.promptQuestion;
}
