"use client";

import type { ModuleProgress } from "@/generated/prisma/client";
import { CRITERIA, parseCriterionScores, scoreOf } from "@/lib/fsm";
import { CRITERION_LABELS } from "./constants";

interface MasteryReportViewProps {
  diagnosticScoresJson: string | null;
  moduleProgresses: ModuleProgress[];
  topicTitle: string | null;
  onStartNewSession: () => void;
}

export function MasteryReportView({
  diagnosticScoresJson,
  moduleProgresses,
  topicTitle,
  onStartNewSession,
}: MasteryReportViewProps) {
  const diagScores = parseCriterionScores(diagnosticScoresJson);
  const finalProgress = moduleProgresses.find((m) => m.moduleId === "FINAL_SYNTHESIS");
  const finalScores = parseCriterionScores(finalProgress?.latestScores);

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6">
        <span className="inline-block rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-semibold text-emerald-800">
          Selamat! Kurikulum Tuntas
        </span>
        <h2 className="mt-2 text-2xl font-semibold text-stone-900">
          Laporan Ketuntasan Belajar
        </h2>
        <p className="mt-1 text-sm text-stone-700">
          Perbandingan skor diagnostik awal dan skor akhir Sintesis Esai untuk topik{" "}
          <strong>{topicTitle ?? "pilihanmu"}</strong>.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-5 py-3">Kompetensi</th>
              <th className="px-5 py-3">Skor Awal</th>
              <th className="px-5 py-3">Skor Akhir</th>
              <th className="px-5 py-3 hidden sm:table-cell">Perkembangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {CRITERIA.map((criterion) => {
              const before = scoreOf(diagScores, criterion);
              const after = scoreOf(finalScores, criterion);
              const delta = after - before;
              return (
                <tr key={criterion}>
                  <td className="px-5 py-3.5 font-medium text-stone-900">
                    {CRITERION_LABELS[criterion]}
                  </td>
                  <td className="px-5 py-3.5 text-stone-600">{before}/5</td>
                  <td className="px-5 py-3.5 font-semibold text-emerald-700">{after}/5</td>
                  <td className="px-5 py-3.5 hidden sm:table-cell">
                    <div className="flex items-center gap-3">
                      <div className="h-2.5 w-36 overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${(after / 5) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs font-medium text-stone-600">
                        {delta > 0 ? `+${delta}` : delta === 0 ? "Tetap" : delta}
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onStartNewSession}
          className="rounded-xl bg-amber-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
        >
          Mulai Sesi Belajar Baru
        </button>
      </div>
    </section>
  );
}
