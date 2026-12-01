"use client";

/**
 * PDF Study Assistant — two strict anti-solve study surfaces:
 *
 *  ModuleConceptDrawer  — collapsible "Pelajari Konsep Dasar Modul Ini" above the
 *                         editor (mode: "concept"): principle + one analogy.
 *  PdfTutorChatPanel    — tabbed sidebar Q&A on the PDF (mode: "ask").
 *
 * Neither component can touch the draft (rule #1) — they only render text.
 */

import { useRef, useState } from "react";
import { askPdfTutorApi, type TutorMessage } from "@/lib/client/api";
import { MathText } from "./MathText";

interface TutorBaseProps {
  topicId: string;
  moduleId: string;
}

/* ------------------------------------------------------------------ concept */

export function ModuleConceptDrawer({ topicId, moduleId }: TutorBaseProps) {
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function loadConcept() {
    setOpen(true);
    if (answer || status === "loading") return;
    setStatus("loading");
    setError(null);
    try {
      const res = await askPdfTutorApi({
        mode: "concept",
        topicId,
        moduleId,
        question: "",
        history: [],
      });
      setAnswer(res.answer);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Gagal memuat konsep dasar.");
    }
  }

  return (
    <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60">
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : void loadConcept())}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-semibold text-indigo-950"
      >
        <span>Pelajari Konsep Dasar Modul Ini</span>
        <span className="text-indigo-700">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="border-t border-indigo-200/70 px-4 py-3 text-xs leading-relaxed text-indigo-950">
          {status === "loading" && <span className="text-indigo-700">Menyusun prinsip dasar...</span>}
          {error && <span className="text-rose-700">{error}</span>}
          {answer && <MathText text={answer} />}
        </div>
      )}
    </div>
  );
}

/* --------------------------------------------------------------------- chat */

export function PdfTutorChatPanel({ topicId, moduleId }: TutorBaseProps) {
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || status === "loading") return;
    const history = messages;
    setMessages([...history, { role: "user", content: question }]);
    setInput("");
    setStatus("loading");
    setError(null);
    try {
      const res = await askPdfTutorApi({ mode: "ask", topicId, moduleId, question, history });
      setMessages([...history, { role: "user", content: question }, { role: "assistant", content: res.answer }]);
      setStatus("idle");
      requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }));
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Tutor gagal menjawab.");
    }
  }

  return (
    <div className="space-y-3">
      <div ref={listRef} className="max-h-80 space-y-2 overflow-y-auto">
        {messages.length === 0 && (
          <p className="rounded-xl bg-stone-50 p-3 text-xs text-stone-600">
            Tanyakan konsep, definisi, atau rumus dari PDF guru. Tutor tidak akan membocorkan jawaban soal aktif.
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
              m.role === "user"
                ? "ml-6 bg-amber-50 text-amber-950"
                : "mr-2 border border-stone-200 bg-white text-stone-800"
            }`}
          >
            <MathText text={m.content} />
          </div>
        ))}
        {status === "loading" && <p className="text-xs text-stone-500">Tutor sedang mengetik...</p>}
        {error && <p className="text-xs text-rose-700">{error}</p>}
      </div>
      <form onSubmit={send} className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tanya isi PDF guru..."
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs text-stone-900 focus:border-amber-500 focus:outline-none"
        />

        <button
          type="submit"
          disabled={!input.trim() || status === "loading"}
          className="rounded-xl bg-stone-900 px-3 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300"
        >
          Kirim
        </button>
      </form>
    </div>
  );
}
