"use client";

/**
 * Writing-workspace left column: PDF reading/reference panel + tutor chat tab.
 *
 * Extracted from WritingWorkspaceView to keep both files small (rule #6).
 */

import { useState } from "react";
import type { Topic } from "@/generated/prisma/client";
import { parseSourceReferences } from "@/lib/client/api";
import { CurriculumScopeCard } from "./CurriculumScopeCard";
import { MathText } from "./MathText";
import { PdfTutorChatPanel } from "./PdfStudyAssistant";

const FINAL_STRUCTURE_GUIDE = [
  "1. Pendahuluan / Tesis — Posisi argumen utama secara jelas dan spesifik.",
  "2. Paragraf Isi (Klaim + Bukti + Penalaran) — Klaim didukung kutipan bacaan & penalaran logis.",
  "3. Sanggahan & Bantahan — Antisipasi argumen lawan dan bantah secara objektif.",
  "4. Kesimpulan — Penegasan ulang tesis berdasarkan sintesis argumen.",
];

interface WorkspaceSidebarProps {
  topic: Topic;
  activeModuleQuestion: string;
  activeModuleId: string;
  isDiagnostic: boolean;
  isFinal: boolean;
  wordRangeLabel: string;
}

type SidebarTab = "reading" | "tutor";

export function WorkspaceSidebar({
  topic,
  activeModuleQuestion,
  activeModuleId,
  isDiagnostic,
  isFinal,
  wordRangeLabel,
}: WorkspaceSidebarProps) {
  const [tab, setTab] = useState<SidebarTab>("reading");
  const sourceRefs = parseSourceReferences(topic.sourceReferences);

  return (
    <aside className="space-y-4 lg:col-span-5">
      <div className="flex rounded-xl bg-stone-100 p-1 text-xs font-medium">
        {(["reading", "tutor"] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setTab(option)}
            className={`flex-1 rounded-lg px-3 py-1.5 transition ${
              tab === option ? "bg-white text-stone-900 shadow-2xs" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            {option === "reading" ? "Bacaan & Acuan PDF" : "Tanya Tutor PDF"}
          </button>
        ))}
      </div>

      {tab === "reading" ? (
        <>
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
            <span className="inline-block rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700">
              Grounded Context
            </span>
            <h2 className="mt-2 text-lg font-semibold text-stone-900">{topic.title}</h2>
            <p className="mt-1.5 text-sm font-medium text-amber-900">
              <MathText text={activeModuleQuestion} />
            </p>
            <div className="mt-3 rounded-xl bg-stone-50 p-4 text-sm leading-relaxed text-stone-700">
              <MathText text={topic.groundedContext} />
            </div>
            {sourceRefs.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Referensi Sumber</p>
                <ul className="mt-1.5 space-y-1 text-xs text-stone-600">
                  {sourceRefs.map((ref) => (
                    <li key={ref}>• <MathText text={ref} /></li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <CurriculumScopeCard scope={topic.curriculumScope} />

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950">
            <p className="font-semibold">Target Panjang Tulisan: {wordRangeLabel}</p>
            {isFinal && (
              <ul className="mt-2 space-y-1 text-amber-900">
                {FINAL_STRUCTURE_GUIDE.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Tanya Tutor PDF</p>
          <p className="mt-1 text-xs text-stone-600">
            Jawaban hanya berdasarkan PDF guru. Soal aktif tidak akan dibocorkan.
          </p>
          <div className="mt-3">
            <PdfTutorChatPanel topicId={topic.id} moduleId={isDiagnostic ? "DIAGNOSTIC" : activeModuleId} />
          </div>
        </div>
      )}
    </aside>
  );
}
