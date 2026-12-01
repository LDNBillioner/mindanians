"use client";

/**
 * ExactScratchpad — "Kertas Potret Ilmiah" (CalcES keypad + Desmos-style rows).
 *
 * Shown only for MATEMATIKA / FISIKA / KIMIA and auto-opened on M3. Two insert
 * targets are toggled from the keypad header: the portrait rows (mathjs) or the
 * main answer (TeX). The frontend only previews results here — mastery, passing
 * and module unlocking stay 100% backend-owned (rule #3).
 */

import { useMemo, useState } from "react";
import type { KeypadKey } from "@/lib/math/keypad";
import {
  buildLatexBlock,
  evaluateRows,
  latexToMathjs,
  parseRow,
  toLatex,
} from "@/lib/math/scratchpad";
import { MathText } from "./MathText";
import { ScratchpadKeypad } from "./ScratchpadKeypad";

export type AnswerFormat = "essay" | "multiple_choice";

interface ExactScratchpadProps {
  /** Portrait rows, parent-owned so they persist across module switches. */
  rows: string[];
  onChangeRows: (rows: string[]) => void;
  answerFormat: AnswerFormat;
  onChangeAnswerFormat: (format: AnswerFormat) => void;
  /** Insert TeX into the main answer draft. */
  onInsertAnswer: (latex: string) => void;
  /** Replace the draft with a multiple-choice option line (A–E). */
  onApplyChoice: (choice: string) => void;
  isModule3: boolean;
}

type InsertTarget = "portrait" | "answer";
const CHOICES = ["A", "B", "C", "D", "E"] as const;

export function ExactScratchpad({
  rows,
  onChangeRows,
  answerFormat,
  onChangeAnswerFormat,
  onInsertAnswer,
  onApplyChoice,
  isModule3,
}: ExactScratchpadProps) {
  const [target, setTarget] = useState<InsertTarget>("portrait");
  const parsedRows = useMemo(() => rows.map(parseRow), [rows]);
  const { results } = useMemo(() => evaluateRows(parsedRows), [parsedRows]);
  const portraitFilled = rows.some((r) => r.trim().length > 0);

  function handleInsert(key: KeypadKey) {
    if (target === "answer") {
      onInsertAnswer(key.insert);
      return;
    }
    // Append to the most recently edited (last non-empty) row, or a new one.
    const next = [...rows];
    let index = next.findLastIndex((r) => r.trim().length > 0);
    if (index === -1) {
      index = 0;
      next[0] = "";
    }
    next[index] = `${next[index]}${latexToMathjs(key.insert)}`;
    onChangeRows(next);
  }

  function updateRow(index: number, value: string) {
    onChangeRows(rows.map((row, i) => (i === index ? value : row)));
  }

  return (
    <section className="rounded-2xl border border-sky-200 bg-gradient-to-b from-sky-50/70 to-white p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-sky-950">Kertas Potret Ilmiah</h3>
          <p className="text-[11px] text-sky-800">
            Hitung langkah per baris (ala Desmos). Variabel baris atas otomatis tersedia di baris bawah.
          </p>
        </div>
        <div className="flex rounded-lg bg-white p-0.5 text-[11px] font-medium ring-1 ring-sky-200">
          {(["portrait", "answer"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setTarget(option)}
              className={`rounded-md px-2.5 py-1 transition ${
                target === option ? "bg-sky-600 text-white" : "text-sky-800 hover:bg-sky-50"
              }`}
            >
              {option === "portrait" ? "Sisip → Potret" : "Sisip → Jawaban"}
            </button>
          ))}
        </div>
      </div>

      <ScratchpadKeypad onInsert={handleInsert} />

      <div className="space-y-2">
        {rows.map((row, index) => {
          const result = results[index];
          const parsed = parsedRows[index];
          const preview = result?.ok && parsed.expression ? toLatex(parsed, result) : "";
          return (
            <div key={index} className="rounded-xl border border-sky-100 bg-white p-2">
              <div className="flex items-center gap-2">
                <span className="w-6 shrink-0 text-center font-mono text-[11px] text-sky-500">
                  {index + 1}
                </span>
                <input
                  type="text"
                  value={row}
                  onChange={(e) => updateRow(index, e.target.value)}
                  placeholder={index === 0 ? "k = 9*10^9" : "F = k * q1 * q2 / r^2"}
                  spellCheck={false}
                  className="w-full rounded-lg border border-stone-200 bg-stone-50/60 px-2.5 py-1.5 font-mono text-xs text-stone-900 focus:border-sky-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={`Hapus baris ${index + 1}`}
                  disabled={rows.length === 1}
                  onClick={() => onChangeRows(rows.filter((_, i) => i !== index))}
                  className="rounded-md px-1.5 text-xs text-stone-400 hover:text-rose-600 disabled:opacity-30"
                >
                  ✕
                </button>
              </div>
              {(preview || result?.error) && (
                <div className="mt-1 flex flex-wrap items-center gap-2 pl-8 text-xs">
                  {preview && <MathText text={`$${preview}$`} className="text-stone-800" />}
                  {result?.error && <span className="text-rose-600">{result.error}</span>}
                </div>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => onChangeRows([...rows, ""])}
          className="rounded-lg border border-dashed border-sky-300 px-3 py-1 text-[11px] font-medium text-sky-700 hover:bg-sky-50"
        >
          + Baris potret
        </button>
      </div>

      <button
        type="button"
        disabled={!portraitFilled}
        onClick={() => onInsertAnswer(buildLatexBlock(parsedRows))}
        className="rounded-xl bg-sky-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
      >
        Sisipkan Potret LaTeX ke Jawaban
      </button>

      {isModule3 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
          <p className="text-[11px] font-semibold text-amber-900">Format Jawaban Modul M3</p>
          <div className="flex flex-wrap gap-2">
            {(["essay", "multiple_choice"] as const).map((format) => (
              <button
                key={format}
                type="button"
                onClick={() => onChangeAnswerFormat(format)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-medium transition ${
                  answerFormat === format
                    ? "bg-stone-900 text-white"
                    : "bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
                }`}
              >
                {format === "essay" ? "Esai Langkah Hitung" : "Pilihan Ganda (A–E) + Potret Wajib"}
              </button>
            ))}
          </div>
          {answerFormat === "multiple_choice" && (
            <div className="flex flex-wrap items-center gap-1.5">
              {CHOICES.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  disabled={!portraitFilled}
                  title={portraitFilled ? undefined : "Isi baris potret terlebih dahulu."}
                  onClick={() => onApplyChoice(choice)}
                  className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-stone-800 ring-1 ring-amber-300 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {choice}
                </button>
              ))}
              {!portraitFilled && (
                <span className="text-[11px] text-amber-800">
                  Pilihan A–E hanya aktif setelah baris potret terisi.
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
