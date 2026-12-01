import type {
  Criterion,
  InterventionTier,
  ModuleId,
  ModuleStatus,
} from "@/lib/fsm";

export const MODULE_META: Record<
  ModuleId,
  { shortLabel: string; title: string; subtitle: string }
> = {
  MOD_1_CORE_CONCEPT: {
    shortLabel: "M1: Konsep",
    title: "Modul 1 — Konsep & Rumus Inti",
    subtitle: "Menguasai definisi, rumus, dan notasi dasar topik.",
  },
  MOD_2_CAUSAL_MECHANISM: {
    shortLabel: "M2: Mekanisme",
    title: "Modul 2 — Alur Penurunan & Sebab-Akibat",
    subtitle: "Menelusuri langkah penurunan rumus dan hubungan sebab-akibat.",
  },
  MOD_3_FACTUAL_GROUNDING: {
    shortLabel: "M3: Hitung",
    title: "Modul 3 — Ketepatan Hitung & Fakta Materi",
    subtitle: "Menerapkan rumus secara akurat dengan satuan yang benar.",
  },
  MOD_4_CASE_APPLICATION: {
    shortLabel: "M4: Aplikasi",
    title: "Modul 4 — Aplikasi Studi Kasus & Soal Cerita",
    subtitle: "Menyelesaikan soal kontekstual dan studi kasus nyata.",
  },
  MOD_5_BOUNDARY_CONTRAST: {
    shortLabel: "M5: Batas",
    title: "Modul 5 — Syarat Batas & Pengecualian",
    subtitle: "Mengenali batasan berlakunya hukum/rumus dan kasus khusus.",
  },
  FINAL_SYNTHESIS: {
    shortLabel: "Final",
    title: "Sintesis Akhir — Penguasaan Topik Utuh",
    subtitle: "Menggabungkan kelima kompetensi untuk menyelesaikan soal komprehensif.",
  },
};

export const STATUS_BADGE: Record<
  ModuleStatus,
  { label: string; className: string }
> = {
  locked: {
    label: "Terkunci",
    className: "bg-stone-100 text-stone-500 border-stone-200",
  },
  fast_tracked: {
    label: "Fast-Tracked",
    className: "bg-sky-50 text-sky-700 border-sky-200",
  },
  active: {
    label: "Aktif",
    className: "bg-amber-50 text-amber-800 border-amber-300 ring-1 ring-amber-200",
  },
  mastered: {
    label: "Tuntas",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

export const CRITERION_LABELS: Record<Criterion, string> = {
  core_concept:      "Konsep & Rumus Inti",
  causal_mechanism:  "Alur Penurunan & Sebab-Akibat",
  factual_grounding: "Ketepatan Hitung & Fakta Materi",
  case_application:  "Aplikasi Studi Kasus & Soal Cerita",
  boundary_contrast: "Syarat Batas & Pengecualian",
};

export const TIER_LABELS: Record<InterventionTier, { badge: string; title: string }> = {
  NONE_PASSED: {
    badge: "Tuntas",
    title: "Kompetensi Tercapai",
  },
  TIER_1_SOCRATIC: {
    badge: "Tier 1 • Refleksi Sokratik",
    title: "Pertanyaan Pemantik untuk Mempertajam Pemahaman",
  },
  TIER_2_SCAFFOLDED_HINT: {
    badge: "Tier 2 • Kerangka Terpandu",
    title: "Gunakan Kerangka Rumpang Berikut sebagai Panduan Langkah",
  },
  TIER_3_MICRO_DRILL: {
    badge: "Tier 3 • Latihan Mikro Wajib",
    title: "Selesaikan Soal Analitis Sebelum Merevisi Jawaban",
  },
  TIER_4_CONCEPTUAL_SUPPORT: {
    badge: "Tier 4 • Penguatan Konsep",
    title: "Memahami Konsep Dasar melalui Contoh Kasus",
  },
};

export const EVAL_PROGRESS_STEPS = [
  "Memverifikasi konsep & rumus...",
  "Memeriksa ketepatan hitung & satuan...",
  "Menyusun umpan balik penguasaan...",
] as const;
