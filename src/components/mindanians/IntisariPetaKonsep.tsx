"use client";

/**
 * Intisari & Peta Konsep Materi Pra-Diagnostik.
 *
 * Shows the PDF-derived summary/scope/sources before the diagnostic so the
 * learner reads the material first (Strict Anti-Solve: no answers, only theory).
 * The read-confirmation checkbox lives in the parent so the "Mulai Tes" button
 * can stay disabled until confirmed.
 */

import type { TopicItem } from "@/lib/client/api";
import { MathText } from "./MathText";

interface IntisariPetaKonsepProps {
  topic: TopicItem;
  confirmed: boolean;
  onConfirmChange: (confirmed: boolean) => void;
}

export function IntisariPetaKonsep({ topic, confirmed, onConfirmChange }: IntisariPetaKonsepProps) {
  return (
    <section className="rounded-2xl border border-sky-200 bg-sky-50/50 p-5 space-y-4">
      <div>
        <span className="inline-block rounded-full bg-sky-100 px-3 py-0.5 text-xs font-semibold text-sky-800">
          Intisari &amp; Peta Konsep Materi
        </span>
        <h3 className="mt-2 text-base font-semibold text-stone-900">{topic.title}</h3>
      </div>

      <div className="rounded-xl border border-sky-100 bg-white p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Intisari Materi</p>
        <div className="mt-1.5 max-h-72 overflow-y-auto text-sm leading-relaxed text-stone-700">
          <MathText text={topic.groundedContext} />
        </div>
      </div>

      {topic.curriculumScope.trim() && (
        <div className="rounded-xl border border-sky-100 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            Peta Konsep &amp; Batasan Kurikulum
          </p>
          <div className="mt-1.5 text-sm leading-relaxed text-stone-700">
            <MathText text={topic.curriculumScope} />
          </div>
        </div>
      )}

      {topic.sourceReferences.length > 0 && (
        <div className="rounded-xl border border-sky-100 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Sumber Acuan</p>
          <ul className="mt-1.5 space-y-1 text-xs text-stone-600">
            {topic.sourceReferences.map((ref) => (
              <li key={ref}>
                • <MathText text={ref} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-white p-3 text-xs text-stone-700 ring-1 ring-sky-100">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => onConfirmChange(e.target.checked)}
          className="mt-0.5 accent-sky-600"
        />
        <span>
          Saya sudah membaca intisari &amp; peta konsep materi ini sebelum memulai tes diagnostik.
        </span>
      </label>
    </section>
  );
}
