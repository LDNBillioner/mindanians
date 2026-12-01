"use client";

import { useState } from "react";
import type { Topic } from "@/generated/prisma/client";
import { MIN_REFLECTION_LENGTH } from "@/lib/anti-gaming";
import type { SaveStatus, UIStatus } from "@/lib/client/api";
import type { LearningState, ModuleId } from "@/lib/fsm";
import type { DraftModuleId } from "@/lib/session/types";
import { countWords } from "@/lib/text";
import { resolveModuleQuestion } from "@/lib/topics/prompt-for-module";
import { EVAL_PROGRESS_STEPS, MODULE_META } from "./constants";
import { type AnswerFormat, ExactScratchpad } from "./ExactScratchpad";
import { MathText } from "./MathText";
import { ModuleConceptDrawer } from "./PdfStudyAssistant";
import { WorkspaceSidebar } from "./WorkspaceSidebar";

/** Subjects that get the exact-science scratchpad. */
const EXACT_SUBJECTS = ["MATEMATIKA", "FISIKA", "KIMIA"];
/** Diagnostic word range per subject (rule: exact lessons are shorter). */
const DIAGNOSTIC_WORDS = { exact: [15, 250], general: [50, 200] } as const;

interface WritingWorkspaceViewProps {
  currentState: LearningState;
  activeModuleId: DraftModuleId;
  topic: Topic;
  draftContent: string;
  reflectionStrong: string;
  reflectionWeak: string;
  saveStatus: SaveStatus;
  actionStatus: UIStatus;
  evalStepIndex: number;
  errorMessage: string | null;
  onChangeDraft: (val: string) => void;
  onChangeStrong: (val: string) => void;
  onChangeWeak: (val: string) => void;
  onSubmitEvaluation: (requireSelfAssessmentTransition: boolean) => void;
}

export function WritingWorkspaceView(props: WritingWorkspaceViewProps) {
  const {
    currentState, activeModuleId, topic, draftContent, reflectionStrong,
    reflectionWeak, saveStatus, actionStatus, evalStepIndex, errorMessage,
    onChangeDraft, onChangeStrong, onChangeWeak, onSubmitEvaluation,
  } = props;

  const [gateExpanded, setGateExpanded] = useState(false);
  const isDiagnostic = currentState === "STATE_DIAGNOSTIC";
  const isFinal = currentState === "STATE_FINAL_SYNTHESIS";
  const isModule = currentState === "STATE_MODULE_ACTIVE" || currentState === "STATE_SELF_ASSESSMENT";
  const showReflectionGate = currentState === "STATE_SELF_ASSESSMENT" || isFinal || (currentState === "STATE_MODULE_ACTIVE" && gateExpanded);

  const activeModuleQuestion = resolveModuleQuestion(topic, activeModuleId, isDiagnostic);

  const isExactSubject = EXACT_SUBJECTS.includes(topic.subject ?? "");
  const [diagMin, diagMax] = isExactSubject ? DIAGNOSTIC_WORDS.exact : DIAGNOSTIC_WORDS.general;
  const minWords = isDiagnostic ? diagMin : isFinal ? 250 : 1;
  const maxWords = isDiagnostic ? diagMax : isFinal ? 500 : Infinity;
  const wordCount = countWords(draftContent);
  const wordRangeValid = wordCount >= minWords && wordCount <= maxWords;
  const wordRangeLabel = isDiagnostic ? `${minWords}–${maxWords} kata` : "250–500 kata";

  const [scratchRows, setScratchRows] = useState<string[]>([""]);
  const [answerFormat, setAnswerFormat] = useState<AnswerFormat>("essay");
  const showScratchpad = isExactSubject;
  const showConceptDrawer =
    !isDiagnostic && !isFinal && activeModuleId.startsWith("MOD_");

  const strongLen = reflectionStrong.trim().length;
  const weakLen = reflectionWeak.trim().length;
  const reflectionsReady = strongLen >= MIN_REFLECTION_LENGTH && weakLen >= MIN_REFLECTION_LENGTH;

  const isLoading = actionStatus === "loading";
  const canSubmitEval = !isLoading && wordRangeValid && (!showReflectionGate || reflectionsReady);

  const headerInfo = isDiagnostic
    ? {
        title: "Tes Diagnostik Awal",
        subtitle: `Tulis paragraf argumen (${wordRangeLabel}) untuk memetakan kemampuan awalmu.`,
      }
    : MODULE_META[activeModuleId as ModuleId];

  const disabledReason = !wordRangeValid
    ? isDiagnostic || isFinal
      ? `Jumlah kata harus ${minWords}–${maxWords} kata (saat ini ${wordCount}).`
      : "Tulis draf terlebih dahulu sebelum evaluasi."
    : showReflectionGate && !reflectionsReady
      ? `Isi kedua kolom refleksi diri minimal ${MIN_REFLECTION_LENGTH} karakter.`
      : undefined;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <WorkspaceSidebar
        topic={topic}
        activeModuleQuestion={activeModuleQuestion}
        activeModuleId={activeModuleId}
        isDiagnostic={isDiagnostic}
        isFinal={isFinal}
        wordRangeLabel={wordRangeLabel}
      />

      <section className="space-y-4 lg:col-span-7">
        {showConceptDrawer && (
          <ModuleConceptDrawer topicId={topic.id} moduleId={activeModuleId} />
        )}

        {showScratchpad && (
          <ExactScratchpad
            rows={scratchRows}
            onChangeRows={setScratchRows}
            answerFormat={answerFormat}
            onChangeAnswerFormat={setAnswerFormat}
            onInsertAnswer={(latex) => onChangeDraft(`${draftContent}${draftContent ? "\n" : ""}${latex}`)}
            onApplyChoice={(choice) => onChangeDraft(`Jawaban: ${choice}`)}
            isModule3={activeModuleId === "MOD_3_FACTUAL_GROUNDING"}
          />
        )}

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-stone-900">{headerInfo.title}</h2>
              <p className="text-xs text-stone-600">{headerInfo.subtitle}</p>
            </div>
            <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-600">
              {saveStatus === "saving" && "Menyimpan..."}
              {saveStatus === "saved" && "Tersimpan"}
              {saveStatus === "error" && "Gagal sinkron server (aman di lokal)"}
              {saveStatus === "idle" && "Autosave aktif"}
            </span>
          </div>

          <textarea
            value={draftContent}
            onChange={(e) => onChangeDraft(e.target.value)}
            disabled={isLoading}
            rows={isFinal ? 13 : 9}
            placeholder="Tulis argumenmu secara mandiri berdasarkan teks bacaan acuan..."
            className="mt-4 w-full rounded-xl border border-stone-300 bg-stone-50/40 p-4 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-200 disabled:opacity-60"
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className={wordRangeValid ? "font-medium text-emerald-700" : "font-medium text-stone-600"}>
              Jumlah kata: {wordCount}
              {(isDiagnostic || isFinal) && ` (target ${minWords}–${maxWords})`}
            </span>
            {currentState === "STATE_MODULE_ACTIVE" && !gateExpanded && (
              <button
                type="button"
                disabled={wordCount === 0 || isLoading}
                onClick={() => setGateExpanded(true)}
                className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
              >
                Selesai Menulis
              </button>
            )}
          </div>

          {draftContent.trim().length > 0 && (
            <div className="mt-3 rounded-xl border border-stone-200 bg-stone-50/60 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                Pratinjau Render Rumus &amp; Jawaban (LaTeX)
              </p>
              <div className="mt-1.5 text-sm leading-relaxed text-stone-800">
                <MathText text={draftContent} />
              </div>
            </div>
          )}
        </div>

        {showReflectionGate && (
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">
                Gerbang Refleksi Diri (Self-Assessment Gate)
              </h3>
              <p className="text-xs text-stone-600">
                Evaluasi kekuatan dan kelemahan drafmu sebelum AI melakukan audit rubrik (minimal {MIN_REFLECTION_LENGTH} karakter per kolom).
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-700">Bagian terkuat &amp; alasannya</span>
                <textarea
                  rows={3}
                  value={reflectionStrong}
                  disabled={isLoading}
                  onChange={(e) => onChangeStrong(e.target.value)}
                  placeholder="Contoh: Tesis saya sudah jelas menyatakan posisi beserta alasannya..."
                  className="w-full rounded-xl border border-stone-300 p-3 text-xs leading-relaxed text-stone-900 focus:border-amber-500 focus:outline-none"
                />
                <span className="block text-[11px] text-stone-500">
                  {strongLen}/{MIN_REFLECTION_LENGTH} karakter minimum
                </span>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-700">Bagian terlemah</span>
                <textarea
                  rows={3}
                  value={reflectionWeak}
                  disabled={isLoading}
                  onChange={(e) => onChangeWeak(e.target.value)}
                  placeholder="Contoh: Bukti pendukung di paragraf kedua masih kurang spesifik..."
                  className="w-full rounded-xl border border-stone-300 p-3 text-xs leading-relaxed text-stone-900 focus:border-amber-500 focus:outline-none"
                />
                <span className="block text-[11px] text-stone-500">
                  {weakLen}/{MIN_REFLECTION_LENGTH} karakter minimum
                </span>
              </label>
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {errorMessage}
          </div>
        )}

        {isLoading && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex items-center gap-3">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-amber-600 border-t-transparent" />
            <span>{EVAL_PROGRESS_STEPS[evalStepIndex]}</span>
          </div>
        )}

        {(isDiagnostic || isFinal || (isModule && showReflectionGate)) && (
          <div className="flex items-center justify-end gap-3">
            {disabledReason && !isLoading && (
              <span className="text-xs text-stone-500">{disabledReason}</span>
            )}
            <button
              type="button"
              title={disabledReason}
              disabled={!canSubmitEval}
              onClick={() => onSubmitEvaluation(currentState === "STATE_MODULE_ACTIVE")}
              className="rounded-xl bg-amber-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
            >
              {isLoading ? "Mengevaluasi..." : "Evaluasi dengan AI"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
