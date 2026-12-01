"use client";

import { useState } from "react";
import type { MindaniansEvaluationResponse } from "@/lib/evaluator/schema";
import type { UIStatus } from "@/lib/client/api";
import type { MicroDrillResult, PendingMicroDrill } from "@/lib/session/types";
import { CRITERION_LABELS, TIER_LABELS } from "./constants";
import { MathText } from "./MathText";

interface InterventionViewProps {
  evaluation: MindaniansEvaluationResponse | null;
  pendingMicroDrill: PendingMicroDrill | null;
  microDrillResult: MicroDrillResult | null;
  actionStatus: UIStatus;
  errorMessage: string | null;
  onSubmitMicroDrill: (optionIndex: number) => void;
  onResumeRevision: () => void;
}

export function InterventionView({
  evaluation,
  pendingMicroDrill,
  microDrillResult,
  actionStatus,
  errorMessage,
  onSubmitMicroDrill,
  onResumeRevision,
}: InterventionViewProps) {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const isLoading = actionStatus === "loading";

  if (!evaluation) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
        Data evaluasi tidak ditemukan.
        <button
          type="button"
          onClick={onResumeRevision}
          className="ml-3 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
        >
          Revisi Draf
        </button>
      </div>
    );
  }

  const { pedagogical_intervention: pi, criterion_evidence: ce, self_assessment_comparison: sac } =
    evaluation;
  const tierInfo = TIER_LABELS[pi.tier];
  const drill = pi.micro_drill_payload ?? pendingMicroDrill;
  const hasUnresolvedDrill = pendingMicroDrill !== null && !microDrillResult?.correct;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6">
        <span className="inline-block rounded-full bg-amber-100 px-3 py-0.5 text-xs font-semibold text-amber-800">
          {tierInfo.badge} • Percobaan ke-{evaluation.attempt_number}
        </span>
        <h2 className="mt-2 text-xl font-semibold text-stone-900">{tierInfo.title}</h2>
        {pi.strength_highlight && (
          <p className="mt-2 text-sm text-stone-700">
            <strong className="font-semibold text-emerald-800">Kekuatan drafmu:</strong>{" "}
            <MathText text={pi.strength_highlight} />
          </p>
        )}
        {sac.calibration !== "not_applicable" && sac.feedback && (
          <p className="mt-2 rounded-xl bg-white/80 px-4 py-2.5 text-xs text-stone-700 border border-amber-200/70">
            <strong className="font-semibold">Refleksi Metakognitif ({sac.calibration}):</strong>{" "}
            <MathText text={sac.feedback} />
          </p>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {evaluation.evaluated_criteria.map((criterion) => {
          const detail = ce[criterion];
          const passed = detail.score >= 4;
          return (
            <article
              key={criterion}
              className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-2"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-stone-900">
                  {CRITERION_LABELS[criterion]}
                </h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    passed ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                  }`}
                >
                  Skor {detail.score}/5
                </span>
              </div>
              <blockquote className="rounded-lg bg-stone-50 px-3 py-2 text-xs italic text-stone-600 border-l-2 border-stone-300">
                {detail.evidence_quote ? (
                  <>
                    <span>“</span>
                    <MathText text={detail.evidence_quote} />
                    <span>”</span>
                  </>
                ) : (
                  "Tidak ada kutipan bukti yang ditemukan di draf."
                )}
              </blockquote>
              <p className="text-xs leading-relaxed text-stone-700">
                <MathText text={detail.assessment} />
              </p>
              {detail.gap && (
                <p className="text-xs text-rose-700">
                  <strong>Celah konsep:</strong> <MathText text={detail.gap} />
                </p>
              )}
            </article>
          );
        })}
      </section>

      {pi.socratic_questions.length > 0 && (
        <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-2">
          <h3 className="text-sm font-semibold text-stone-900">Pertanyaan Sokratik</h3>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-stone-700">
            {pi.socratic_questions.map((q) => (
              <li key={q}>
                <MathText text={q} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {pi.scaffolded_hint_template && (
        <section className="rounded-2xl border border-sky-200 bg-sky-50/60 p-5 space-y-2">
          <h3 className="text-sm font-semibold text-sky-950">Kerangka Rumpang (Scaffold)</h3>
          <div className="text-sm leading-relaxed text-sky-900">
            <MathText text={pi.scaffolded_hint_template} />
          </div>
        </section>
      )}

      {pi.conceptual_support_payload && (
        <section className="rounded-2xl border border-purple-200 bg-purple-50/60 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-purple-950">Penguatan Konsep Dasar</h3>
          <div className="text-sm leading-relaxed text-purple-900">
            <MathText text={pi.conceptual_support_payload.concept_explanation} />
          </div>
          <div className="rounded-xl bg-white/80 p-3 text-xs text-purple-900 border border-purple-200">
            <strong>Contoh di luar topik:</strong>{" "}
            <MathText text={pi.conceptual_support_payload.unrelated_example} />
          </div>
        </section>
      )}

      {drill && (
        <section className="rounded-2xl border border-amber-300 bg-white p-5 space-y-4 shadow-2xs">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wide text-amber-700">
              Micro-Drill • {drill.target_competency}
            </span>
            <p className="mt-1 text-sm font-medium text-stone-900">
              <MathText text={drill.question_prompt} />
            </p>
          </div>
          <div className="space-y-2">
            {drill.options.map((option, idx) => (
              <label
                key={option}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition ${
                  selectedOption === idx
                    ? "border-amber-500 bg-amber-50/60"
                    : "border-stone-200 hover:bg-stone-50"
                }`}
              >
                <input
                  type="radio"
                  name="micro-drill"
                  checked={selectedOption === idx}
                  onChange={() => setSelectedOption(idx)}
                  disabled={isLoading || Boolean(microDrillResult?.correct)}
                  className="mt-1 accent-amber-600"
                />
                <span className="text-stone-800">
                  <MathText text={option} />
                </span>
              </label>
            ))}
          </div>
          {microDrillResult && (
            <div
              className={`rounded-xl border p-3 text-xs ${
                microDrillResult.correct
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-rose-200 bg-rose-50 text-rose-900"
              }`}
            >
              <strong>{microDrillResult.correct ? "Benar! " : "Belum tepat. "}</strong>
              <MathText text={microDrillResult.explanation} />
            </div>
          )}
          {!microDrillResult?.correct && (
            <button
              type="button"
              disabled={selectedOption === null || isLoading}
              onClick={() => selectedOption !== null && onSubmitMicroDrill(selectedOption)}
              className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
            >
              {isLoading ? "Memeriksa..." : "Kirim Jawaban Latihan"}
            </button>
          )}
        </section>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMessage}
        </div>
      )}

      <div className="flex items-center justify-end gap-3">
        {hasUnresolvedDrill && (
          <span className="text-xs text-stone-500">
            Jawab latihan mikro dengan benar untuk membuka revisi draf.
          </span>
        )}
        <button
          type="button"
          disabled={hasUnresolvedDrill || isLoading}
          title={hasUnresolvedDrill ? "Selesaikan micro-drill Tier 3 terlebih dahulu." : undefined}
          onClick={onResumeRevision}
          className="rounded-xl bg-amber-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
        >
          Revisi Draf
        </button>
      </div>
    </div>
  );
}
