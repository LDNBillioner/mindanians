"use client";

import type { UIStatus } from "@/lib/client/api";

interface EvalErrorCardProps {
  errorMessage: string | null;
  actionStatus: UIStatus;
  onRetry: () => void;
}

export function EvalErrorCard({
  errorMessage,
  actionStatus,
  onRetry,
}: EvalErrorCardProps) {
  const isLoading = actionStatus === "loading";

  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-2xs space-y-4">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-lg font-bold text-rose-700">
        !
      </div>
      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold text-stone-900">
          Evaluasi AI Sedang Terkendala
        </h2>
        <p className="text-sm leading-relaxed text-stone-600">
          Jangan khawatir—seluruh draf tulisan dan refleksi dirimu tetap tersimpan aman di sistem.
        </p>
        {errorMessage && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {errorMessage}
          </p>
        )}
      </div>
      <button
        type="button"
        disabled={isLoading}
        onClick={onRetry}
        className="rounded-xl bg-amber-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading ? "Mengevaluasi Ulang..." : "Coba Evaluasi Ulang"}
      </button>
    </section>
  );
}
