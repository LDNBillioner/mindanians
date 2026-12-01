"use client";

import { parseEvaluationJson } from "@/lib/client/api";
import { useMindaniansSession } from "@/lib/client/use-mindanians-session";
import type { LearningState } from "@/lib/fsm";
import type { PendingMicroDrill } from "@/lib/session/types";
import { EvalErrorCard } from "@/components/mindanians/EvalErrorCard";
import { InterventionView } from "@/components/mindanians/InterventionView";
import { MasteryReportView } from "@/components/mindanians/MasteryReportView";
import { StudyPathHeader } from "@/components/mindanians/StudyPathHeader";
import { TopicOnboardingView } from "@/components/mindanians/TopicOnboardingView";
import { WritingWorkspaceView } from "@/components/mindanians/WritingWorkspaceView";

function parsePendingDrill(raw: string | null): PendingMicroDrill | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PendingMicroDrill;
  } catch {
    return null;
  }
}

export default function HomePage() {
  const vm = useMindaniansSession();

  if (vm.sessionStatus === "loading" || !vm.snapshot) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="rounded-2xl border border-stone-200 bg-white px-6 py-5 text-sm text-stone-600 shadow-2xs">
          {vm.sessionStatus === "error" ? (
            <div className="space-y-3 text-center">
              <p className="text-rose-700">{vm.errorMessage ?? "Gagal memuat sesi."}</p>
              <button
                type="button"
                onClick={vm.retryBoot}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Coba Lagi
              </button>
            </div>
          ) : (
            "Memulihkan sesi belajar..."
          )}
        </div>
      </main>
    );
  }

  const { session, selectedTopic, moduleProgresses, evaluationLogs } = vm.snapshot;
  const currentState = session.currentState as LearningState;
  const latestEvaluation = parseEvaluationJson(evaluationLogs[0]?.evaluationJson);
  const pendingDrill = parsePendingDrill(session.pendingMicroDrill);

  return (
    <div className="min-h-screen flex flex-col">
      <StudyPathHeader
        currentState={currentState}
        topicTitle={selectedTopic?.title ?? null}
        moduleProgresses={moduleProgresses}
        onResetSession={vm.startNewSession}
        isBusy={vm.actionStatus === "loading"}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {currentState === "STATE_ONBOARDING" && (
          <TopicOnboardingView
            topics={vm.topics}
            topicsStatus={vm.topicsStatus}
            actionStatus={vm.actionStatus}
            errorMessage={vm.errorMessage}
            onSelectTopic={vm.selectTopic}
            onTopicCreated={vm.addTopic}
          />
        )}

        {(currentState === "STATE_DIAGNOSTIC" ||
          currentState === "STATE_MODULE_ACTIVE" ||
          currentState === "STATE_SELF_ASSESSMENT" ||
          currentState === "STATE_FINAL_SYNTHESIS") &&
          selectedTopic && (
            <WritingWorkspaceView
              currentState={currentState}
              activeModuleId={vm.activeModuleId}
              topic={selectedTopic}
              draftContent={vm.draftContent}
              reflectionStrong={vm.reflectionStrong}
              reflectionWeak={vm.reflectionWeak}
              saveStatus={vm.saveStatus}
              actionStatus={vm.actionStatus}
              evalStepIndex={vm.evalStepIndex}
              errorMessage={vm.errorMessage}
              onChangeDraft={vm.setDraftContent}
              onChangeStrong={vm.setReflectionStrong}
              onChangeWeak={vm.setReflectionWeak}
              onSubmitEvaluation={vm.runEvaluation}
            />
          )}

        {currentState === "STATE_INTERVENTION" && (
          <InterventionView
            evaluation={latestEvaluation}
            pendingMicroDrill={pendingDrill}
            microDrillResult={vm.microDrillResult}
            actionStatus={vm.actionStatus}
            errorMessage={vm.errorMessage}
            onSubmitMicroDrill={vm.submitMicroDrill}
            onResumeRevision={vm.resumeRevision}
          />
        )}

        {currentState === "STATE_EVAL_ERROR" && (
          <EvalErrorCard
            errorMessage={vm.errorMessage}
            actionStatus={vm.actionStatus}
            onRetry={() => vm.runEvaluation(false)}
          />
        )}

        {currentState === "STATE_MASTERY_REPORT" && (
          <MasteryReportView
            diagnosticScoresJson={session.diagnosticScores}
            moduleProgresses={moduleProgresses}
            topicTitle={selectedTopic?.title ?? null}
            onStartNewSession={vm.startNewSession}
          />
        )}
      </main>
    </div>
  );
}
