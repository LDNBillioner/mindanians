"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  readLocalDraft,
  saveDraftApi,
  writeLocalDraft,
  type SaveStatus,
} from "./api";
import type { DraftSubmission } from "@/generated/prisma/client";
import type { DraftModuleId } from "@/lib/session/types";

interface UseDraftAutosaveArgs {
  sessionToken: string | null;
  activeModuleId: DraftModuleId;
}

export function useDraftAutosave({
  sessionToken,
  activeModuleId,
}: UseDraftAutosaveArgs) {
  const [draftContent, setDraftContentState] = useState("");
  const [reflectionStrong, setReflectionStrongState] = useState("");
  const [reflectionWeak, setReflectionWeakState] = useState("");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const cancelPendingSave = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, []);

  const hydrateDraft = useCallback(
    (token: string, moduleId: DraftModuleId, serverDrafts: DraftSubmission[]) => {
      const serverDraft = serverDrafts.find((d) => d.moduleId === moduleId);
      const localDraft = readLocalDraft(token, moduleId);
      const serverTime = serverDraft ? new Date(serverDraft.updatedAt).getTime() : 0;

      if (localDraft && localDraft.updatedAt > serverTime) {
        setDraftContentState(localDraft.content);
        setReflectionStrongState(localDraft.reflectionStrong);
        setReflectionWeakState(localDraft.reflectionWeak);
      } else {
        setDraftContentState(serverDraft?.content ?? "");
        setReflectionStrongState(serverDraft?.reflectionStrong ?? "");
        setReflectionWeakState(serverDraft?.reflectionWeak ?? "");
      }
      setSaveStatus("idle");
    },
    [],
  );

  const scheduleAutosave = useCallback(
    (content: string, strong: string, weak: string) => {
      if (!sessionToken) return;
      writeLocalDraft(sessionToken, activeModuleId, {
        content,
        reflectionStrong: strong,
        reflectionWeak: weak,
        updatedAt: Date.now(),
      });
      setSaveStatus("saving");
      cancelPendingSave();
      debounceRef.current = setTimeout(async () => {
        try {
          await saveDraftApi(sessionToken, activeModuleId, content, strong, weak);
          setSaveStatus("saved");
        } catch {
          setSaveStatus("error");
        }
      }, 1500);
    },
    [sessionToken, activeModuleId, cancelPendingSave],
  );

  const setDraftContent = useCallback(
    (value: string) => {
      setDraftContentState(value);
      scheduleAutosave(value, reflectionStrong, reflectionWeak);
    },
    [reflectionStrong, reflectionWeak, scheduleAutosave],
  );

  const setReflectionStrong = useCallback(
    (value: string) => {
      setReflectionStrongState(value);
      scheduleAutosave(draftContent, value, reflectionWeak);
    },
    [draftContent, reflectionWeak, scheduleAutosave],
  );

  const setReflectionWeak = useCallback(
    (value: string) => {
      setReflectionWeakState(value);
      scheduleAutosave(draftContent, reflectionStrong, value);
    },
    [draftContent, reflectionStrong, scheduleAutosave],
  );

  const resetFields = useCallback(() => {
    cancelPendingSave();
    setDraftContentState("");
    setReflectionStrongState("");
    setReflectionWeakState("");
    setSaveStatus("idle");
  }, [cancelPendingSave]);

  return {
    draftContent,
    reflectionStrong,
    reflectionWeak,
    saveStatus,
    setSaveStatus,
    setDraftContent,
    setReflectionStrong,
    setReflectionWeak,
    cancelPendingSave,
    hydrateDraft,
    resetFields,
  };
}
