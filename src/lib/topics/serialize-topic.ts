/**
 * Shape a `Topic` DB row for HTTP transport.
 *
 * SQLite has no native JSON column, so `modulePrompts` / `sourceReferences` are
 * stored as JSON strings. Both `/api/topics` and `/api/topics/upload-pdf` must
 * return them parsed, so the UI always sees the same `TopicItem`-shaped object.
 */

import type { Topic } from "@/generated/prisma/client";

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

type JsonTopicField = "modulePrompts" | "sourceReferences" | "createdAt" | "updatedAt";

export interface SerializedTopic extends Omit<Topic, JsonTopicField> {
  modulePrompts: Record<string, string>;
  sourceReferences: string[];
  createdAt: string;
  updatedAt: string;
}

export function serializeTopic(row: Topic): SerializedTopic {
  return {
    ...row,
    subject: row.subject || "UMUM",
    curriculumScope: row.curriculumScope ?? "",
    modulePrompts: parseJson<Record<string, string>>(row.modulePrompts, {}),
    sourceReferences: parseJson<string[]>(row.sourceReferences, []),
    // Dates are serialized by NextResponse too, but pinning them keeps the
    // TypeScript contract honest for the client.
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
