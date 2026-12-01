# Mindanians v2.0 — Engineering Rules
1. STRICT ANTI-REWRITE: System prompt AI dilarang menulis ulang jawaban siswa, memperbaiki notasi otomatis, atau memberi contoh jawaban siap salin.
2. EVIDENCE-BASED AUDITABLE OUTPUT: Wajib mengembalikan `evidence_quote` (kutipan persis dari jawaban siswa atau null) dan penjelasan terstruktur per kriteria. Jangan ekspos raw chain-of-thought.
3. BACKEND-OWNED STATE & MASTERY: Frontend dilarang menghitung `is_passed`, `attempt_number`, pembukaan modul, atau `tier`. Semua dieksekusi di backend & disimpan di SQLite.
4. MASTERY & TIER: Threshold lulus = skor >= 4 pada semua `essential_criteria` modul aktif. Backend wajib menghitung ulang `is_passed` dan `tier` dari skor numerik & DB `attempt_number`.
5. VALIDASI: Validasi output LLM dengan Zod (max 2x retry) sebelum mengembalikan `STATE_EVAL_ERROR`.
6. CODE DISCIPLINE: Jaga ukuran file tetap modular (< 250 baris per file).
7. CURRICULUM SCOPE: AI evaluator wajib mematuhi `curriculumScope` per topik — jangan nilai atau beri soal di luar lingkup kurikulum yang ditetapkan guru.
