"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  advanceSelfAssessmentApi,
  clearStoredSessionToken,
  createOrResumeSessionApi,
  evaluateSubmissionApi,
  fetchTopics,
  getStoredSessionToken,
  resumeRevisionApi,
  saveDraftApi,
  selectTopicApi,
  setStoredSessionToken,
  submitMicroDrillApi,
  type TopicItem,
  type UIStatus,
} from "./api";
import { useDraftAutosave } from "./use-draft-autosave";
import { EVAL_PROGRESS_STEPS } from "@/components/mindanians/constants";
import type { DraftModuleId, MicroDrillResult, SessionSnapshot } from "@/lib/session/types";

export function resolveActiveModuleId(snapshot: SessionSnapshot | null): DraftModuleId {
  if (!snapshot) return "DIAGNOSTIC";
  const state = snapshot.session.currentState;
  if (state === "STATE_DIAGNOSTIC") return "DIAGNOSTIC";
  const isFinal =
    state === "STATE_FINAL_SYNTHESIS" ||
    state === "STATE_FINAL_EVALUATING" ||
    state === "STATE_MASTERY_REPORT";
  if (isFinal) return "FINAL_SYNTHESIS";
  const active = snapshot.moduleProgresses.find((m) => m.status === "active");
  return (active?.moduleId as DraftModuleId | undefined) ?? "MOD_1_CORE_CONCEPT";
}

export function useMindaniansSession() {
  const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(null);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [sessionStatus, setSessionStatus] = useState<UIStatus>("loading");
  const [topicsStatus, setTopicsStatus] = useState<UIStatus>("idle");
  const [actionStatus, setActionStatus] = useState<UIStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [evalStepIndex, setEvalStepIndex] = useState(0);
  const [microDrillResult, setMicroDrillResult] = useState<MicroDrillResult | null>(null);

  const activeModuleId = useMemo(() => resolveActiveModuleId(snapshot), [snapshot]);
  const sessionToken = snapshot?.session.sessionToken ?? null;

  const autosave = useDraftAutosave({ sessionToken, activeModuleId });
  const { hydrateDraft, resetFields, cancelPendingSave, setSaveStatus } = autosave;

  const applySnapshot = useCallback(
    async (next: SessionSnapshot) => {
      setStoredSessionToken(next.session.sessionToken);
      setSnapshot(next);
      setMicroDrillResult(null);
      hydrateDraft(next.session.sessionToken, resolveActiveModuleId(next), next.draftSubmissions);
      if (next.session.currentState === "STATE_ONBOARDING") {
        setTopicsStatus("loading");
        try {
          const list = await fetchTopics();
          setTopics(list);
          setTopicsStatus(list.length === 0 ? "empty" : "idle");
        } catch (err) {
          setTopicsStatus("error");
          setErrorMessage(err instanceof Error ? err.message : "Gagal memuat topik.");
        }
      }
    },
    [hydrateDraft],
  );

  const hydrateSession = useCallback(
    async (token?: string | null) => {
      setSessionStatus("loading");
      setErrorMessage(null);
      try {
        const next = await createOrResumeSessionApi(token);
        await applySnapshot(next);
        setSessionStatus("idle");
      } catch (err) {
        setSessionStatus("error");
        setErrorMessage(err instanceof Error ? err.message : "Gagal memuat sesi.");
      }
    },
    [applySnapshot],
  );

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        const next = await createOrResumeSessionApi(getStoredSessionToken());
        if (cancelled) return;
        await applySnapshot(next);
        if (!cancelled) setSessionStatus("idle");
      } catch (err) {
        if (cancelled) return;
        setSessionStatus("error");
        setErrorMessage(err instanceof Error ? err.message : "Gagal memuat sesi.");
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, [applySnapshot]);

  const startNewSession = useCallback(async () => {
    clearStoredSessionToken();
    resetFields();
    await hydrateSession(null);
  }, [resetFields, hydrateSession]);

  // Prepend a freshly uploaded PDF topic so it shows first and stays selected.
  const addTopic = useCallback((topic: TopicItem) => {
    setTopics((prev) => [topic, ...prev.filter((t) => t.id !== topic.id)]);
    setTopicsStatus("idle");
  }, []);

  const selectTopic = useCallback(
    async (topicId: string) => {
      if (!sessionToken) return;
      setActionStatus("loading");
      setErrorMessage(null);
      try {
        await applySnapshot(await selectTopicApi(sessionToken, topicId));
        setActionStatus("idle");
      } catch (err) {
        setActionStatus("error");
        setErrorMessage(err instanceof Error ? err.message : "Gagal memilih topik.");
      }
    },
    [sessionToken, applySnapshot],
  );

  const runEvaluation = useCallback(
    async (requireSelfAssessmentTransition: boolean) => {
      if (!sessionToken) return;
      cancelPendingSave();
      setActionStatus("loading");
      setErrorMessage(null);
      setEvalStepIndex(0);

      const stepTimer = setInterval(() => {
        setEvalStepIndex((prev) => Math.min(prev + 1, EVAL_PROGRESS_STEPS.length - 1));
      }, 2200);

      try {
        await saveDraftApi(
          sessionToken,
          activeModuleId,
          autosave.draftContent,
          autosave.reflectionStrong,
          autosave.reflectionWeak,
        );
        setSaveStatus("saved");
        if (requireSelfAssessmentTransition) {
          await advanceSelfAssessmentApi(
            sessionToken,
            activeModuleId,
            autosave.reflectionStrong,
            autosave.reflectionWeak,
          );
        }
        const { snapshot: next } = await evaluateSubmissionApi(sessionToken, activeModuleId);
        await applySnapshot(next);
        setActionStatus("idle");
      } catch (err) {
        setActionStatus("error");
        setErrorMessage(err instanceof Error ? err.message : "Evaluasi AI gagal.");
        try {
          await applySnapshot(await createOrResumeSessionApi(sessionToken));
        } catch {
          // Keep existing snapshot if refresh fails.
        }
      } finally {
        clearInterval(stepTimer);
      }
    },
    [
      sessionToken,
      activeModuleId,
      autosave.draftContent,
      autosave.reflectionStrong,
      autosave.reflectionWeak,
      cancelPendingSave,
      setSaveStatus,
      applySnapshot,
    ],
  );

  const submitMicroDrill = useCallback(
    async (selectedOptionIndex: number) => {
      if (!sessionToken) return;
      setActionStatus("loading");
      setErrorMessage(null);
      try {
        setMicroDrillResult(await submitMicroDrillApi(sessionToken, selectedOptionIndex));
        setActionStatus("idle");
      } catch (err) {
        setActionStatus("error");
        setErrorMessage(err instanceof Error ? err.message : "Gagal mengirim jawaban.");
      }
    },
    [sessionToken],
  );

  const resumeRevision = useCallback(async () => {
    if (!sessionToken) return;
    setActionStatus("loading");
    setErrorMessage(null);
    try {
      const next = microDrillResult?.correct
        ? await createOrResumeSessionApi(sessionToken)
        : await resumeRevisionApi(sessionToken);
      await applySnapshot(next);
      setActionStatus("idle");
    } catch (err) {
      setActionStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Gagal membuka editor revisi.");
    }
  }, [sessionToken, microDrillResult, applySnapshot]);

  return {
    snapshot,
    topics,
    activeModuleId,
    sessionStatus,
    topicsStatus,
    actionStatus,
    errorMessage,
    evalStepIndex,
    microDrillResult,
    ...autosave,
    startNewSession,
    addTopic,
    selectTopic,
    runEvaluation,
    submitMicroDrill,
    resumeRevision,
    retryBoot: () => hydrateSession(getStoredSessionToken()),
  };
}
