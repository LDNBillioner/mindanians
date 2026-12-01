"use client";

import { useMemo, useState } from "react";
import type { TopicItem, UIStatus } from "@/lib/client/api";
import { uploadTopicPdf } from "@/lib/client/api";
import { IntisariPetaKonsep } from "./IntisariPetaKonsep";

const SUBJECTS = ["MATEMATIKA", "FISIKA", "KIMIA", "UMUM"] as const;
type Subject = (typeof SUBJECTS)[number];

const SUBJECT_BADGE: Record<Subject, string> = {
  MATEMATIKA: "bg-blue-100 text-blue-800",
  FISIKA:     "bg-violet-100 text-violet-800",
  KIMIA:      "bg-emerald-100 text-emerald-800",
  UMUM:       "bg-stone-100 text-stone-700",
};

const MAX_PDF_BYTES = 4 * 1024 * 1024; // 4 MB — mirror of the API limit

interface TopicOnboardingViewProps {
  topics: TopicItem[];
  topicsStatus: UIStatus;
  actionStatus: UIStatus;
  errorMessage: string | null;
  onSelectTopic: (topicId: string) => void;
  /** Called with the freshly created topic so the parent can prepend + select it. */
  onTopicCreated?: (topic: TopicItem) => void;
}

export function TopicOnboardingView({
  topics, topicsStatus, actionStatus, errorMessage, onSelectTopic, onTopicCreated,
}: TopicOnboardingViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uploadSubject, setUploadSubject] = useState<Subject>("UMUM");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [confirmedRead, setConfirmedRead] = useState(false);
  const isSubmitting = actionStatus === "loading";

  const selectedTopic = useMemo(
    () => topics.find((t) => t.id === selectedId) ?? null,
    [topics, selectedId],
  );

  // Any new selection invalidates the previous read-confirmation.
  function selectTopic(id: string) {
    setSelectedId(id);
    setConfirmedRead(false);
  }

  function handleFileChange(file: File | null) {
    setUploadError(null);
    if (uploadStatus !== "loading") setUploadStatus("idle");
    if (file && !file.name.toLowerCase().endsWith(".pdf")) {
      setUploadFile(null);
      setUploadStatus("error");
      setUploadError("Hanya file .pdf yang diterima.");
      return;
    }
    if (file && file.size > MAX_PDF_BYTES) {
      setUploadFile(null);
      setUploadStatus("error");
      setUploadError("Ukuran file melebihi 4 MB. Kompres PDF terlebih dahulu.");
      return;
    }
    setUploadFile(file);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile) return;
    setUploadStatus("loading");
    setUploadError(null);
    try {
      const fd = new FormData();
      fd.append("file", uploadFile);
      fd.append("subject", uploadSubject);
      if (uploadTitle.trim()) fd.append("title", uploadTitle.trim());
      const created = await uploadTopicPdf(fd);
      setUploadStatus("done");
      setUploadFile(null);
      setUploadTitle("");
      setFileInputKey((k) => k + 1); // reset the native file input
      selectTopic(created.id);       // auto-select so the read-panel appears
      onTopicCreated?.(created);
    } catch (err) {
      setUploadStatus("error");
      setUploadError(err instanceof Error ? err.message : "Gagal mengunggah PDF.");
    }
  }

  if (topicsStatus === "loading") {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">
        Memuat daftar topik...
      </div>
    );
  }


  return (
    <section className="space-y-6">
      {/* Upload PDF card */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
        <span className="inline-block rounded-full bg-stone-100 px-3 py-0.5 text-xs font-semibold text-stone-700">
          Unggah PDF Materi &amp; Kurikulum Guru
        </span>
        <form onSubmit={handleUpload} className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Mata Pelajaran</label>
              <select value={uploadSubject} onChange={(e) => setUploadSubject(e.target.value as Subject)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-amber-500 focus:outline-none">
                {SUBJECTS.map((s) => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Judul (opsional)</label>
              <input type="text" value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Bab 3 — Dinamika Newton"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-amber-500 focus:outline-none" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">File PDF (maks. 4 MB)</label>
            <input key={fileInputKey} type="file" accept="application/pdf,.pdf" disabled={uploadStatus === "loading"}
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-stone-700 file:mr-3 file:rounded-lg file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-stone-700 hover:file:bg-stone-200 disabled:opacity-60" />
            {uploadFile && <p className="mt-1 text-[11px] text-stone-500">{uploadFile.name}</p>}
          </div>
          {uploadError && <p className="text-xs text-rose-700">{uploadError}</p>}
          {uploadStatus === "done" && (
            <p className="text-xs text-emerald-700">
              Kurikulum berhasil diekstrak! Topik baru sudah dipilih — klik &ldquo;Mulai Tes Diagnostik&rdquo;.
            </p>
          )}
          <button type="submit" disabled={!uploadFile || uploadStatus === "loading"}
            className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500">
            {uploadStatus === "loading" && (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            {uploadStatus === "loading" ? "Mengekstrak kurikulum dengan AI..." : "Ekstrak Kurikulum & Buat Sesi"}
          </button>
        </form>
      </div>

      {/* Topic selection header */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6">
        <span className="inline-block rounded-full bg-amber-100 px-3 py-0.5 text-xs font-semibold text-amber-800">
          Langkah 1 • Pilih Topik
        </span>
        <h2 className="mt-2 text-xl font-semibold text-stone-900 sm:text-2xl">
          Pilih Satu Topik untuk Tes Diagnostik Awal
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-stone-700">
          Setelah memilih topik, kamu akan menulis paragraf diagnostik singkat (50–200 kata) agar sistem dapat memetakan jalur belajarmu.
        </p>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{errorMessage}</div>
      )}

      {selectedTopic && (
        <IntisariPetaKonsep
          topic={selectedTopic}
          confirmed={confirmedRead}
          onConfirmChange={setConfirmedRead}
        />
      )}

      {topicsStatus === "empty" ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">
          Belum ada topik tersedia. Unggah PDF materi guru atau jalankan seed terlebih dahulu.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {topics.map((topic) => {
            const isSelected = selectedId === topic.id;
            const subjectKey = (topic.subject ?? "UMUM") as Subject;
            return (
              <button key={topic.id} type="button" onClick={() => selectTopic(topic.id)}
                className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition ${isSelected ? "border-amber-500 bg-amber-50/60 ring-2 ring-amber-300" : "border-stone-200 bg-white hover:border-stone-300 hover:shadow-xs"}`}>
                <div>
                  <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold mb-2 ${SUBJECT_BADGE[subjectKey] ?? SUBJECT_BADGE.UMUM}`}>
                    {subjectKey}
                  </span>
                  <h3 className="text-base font-semibold text-stone-900">{topic.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-700">{topic.promptQuestion}</p>
                </div>
                {topic.sourceReferences.length > 0 && (
                  <div className="mt-4 border-t border-stone-100 pt-3">
                    <p className="text-xs font-medium text-stone-500">Referensi Sumber:</p>
                    <ul className="mt-1 space-y-1 text-xs text-stone-600">
                      {topic.sourceReferences.slice(0, 2).map((ref) => (
                        <li key={ref} className="line-clamp-1">• {ref}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-end gap-3">
        {selectedTopic && !confirmedRead && (
          <span className="text-xs text-stone-500">Centang konfirmasi baca materi untuk memulai.</span>
        )}
        <button type="button" disabled={!selectedId || !confirmedRead || isSubmitting}
          onClick={() => selectedId && onSelectTopic(selectedId)}
          className="rounded-xl bg-amber-600 px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500">
          {isSubmitting ? "Memulai Sesi..." : "Mulai Tes Diagnostik"}
        </button>
      </div>
    </section>
  );
}

