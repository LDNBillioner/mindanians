/**
 * Mindanians v2.0 — exact-science topic seed (idempotent).
 *
 * Registers three curated topics for Universal Concept & Exact Science Mastery:
 *   1. Matematika — Persamaan & Fungsi Kuadrat
 *   2. Fisika     — Hukum Newton & Dinamika Gerak
 *   3. Kimia      — Stoikiometri & Pereaksi Pembatas
 *
 * Each topic carries `curriculumScope` (AI must obey) and `modulePrompts`
 * (5 practice questions per criterion). Re-running is safe: rows are `upsert`ed
 * by `slug`, so no duplicates are ever produced.
 *
 * Run with: `npx prisma db seed` (wired to `npx tsx prisma/seed.ts`).
 */

import "dotenv/config";

import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient();

interface ModulePrompts {
  core_concept: string[];
  causal_mechanism: string[];
  factual_grounding: string[];
  case_application: string[];
  boundary_contrast: string[];
}

interface SeedTopic {
  slug: string;
  subject: string;
  title: string;
  promptQuestion: string;
  groundedContext: string;
  curriculumScope: string;
  modulePrompts: ModulePrompts;
  sourceReferences: string[];
}

// ---------------------------------------------------------------------------
// Topic data
// ---------------------------------------------------------------------------

const TOPICS: readonly SeedTopic[] = [
  // -------------------------------------------------------------------------
  // 1. MATEMATIKA — Persamaan & Fungsi Kuadrat
  // -------------------------------------------------------------------------
  {
    slug: "matematika-persamaan-fungsi-kuadrat",
    subject: "MATEMATIKA",
    title: "Persamaan & Fungsi Kuadrat",
    promptQuestion:
      "Bagaimana cara menentukan akar-akar persamaan kuadrat ax²+bx+c=0 dan menginterpretasikan grafik parabola fungsi f(x)=ax²+bx+c terhadap sumbu-x?",
    groundedContext:
      "Persamaan kuadrat berbentuk ax²+bx+c=0 (a≠0) dapat diselesaikan dengan tiga metode: (1) Pemfaktoran — mengekspresikan polinomial sebagai hasil kali dua faktor linear; (2) Melengkapkan kuadrat sempurna — mengubah bentuk standar menjadi (x+p)²=q lalu menarik akar; (3) Rumus kuadratik (rumus abc): x = (−b ± √(b²−4ac)) / 2a. Diskriminan D = b²−4ac menentukan sifat akar: D>0 dua akar real berbeda, D=0 dua akar real kembar, D<0 tidak ada akar real (akar kompleks). Fungsi f(x)=ax²+bx+c membentuk parabola; jika a>0 parabola terbuka ke atas, jika a<0 terbuka ke bawah. Titik puncak (vertex) berada di x_p = −b/2a dan y_p = f(x_p) = c − b²/4a. Sumbu simetri adalah garis x = −b/2a. Parabola memotong sumbu-x di titik akar persamaan, menyinggung sumbu-x ketika D=0, dan tidak memotong sumbu-x ketika D<0. Nilai fungsi di titik puncak merupakan nilai minimum (a>0) atau maksimum (a<0). Hubungan akar x₁ dan x₂: x₁+x₂ = −b/a dan x₁·x₂ = c/a (Teorema Vieta).",
    curriculumScope:
      "SMA/MA kelas X & XI MIPA. Materi: persamaan kuadrat (akar, diskriminan, Teorema Vieta) dan fungsi kuadrat (grafik parabola, vertex, sumbu simetri). Keluar dari lingkup: persamaan derajat > 2, bilangan kompleks, kalkulus.",
    modulePrompts: {
      core_concept: [
        "Tuliskan rumus kuadratik (rumus abc) dan jelaskan arti setiap variabel a, b, c.",
        "Apa yang dimaksud dengan diskriminan D dan bagaimana cara menghitungnya?",
        "Jelaskan perbedaan antara 'persamaan kuadrat' dan 'fungsi kuadrat'.",
        "Bagaimana bentuk umum fungsi kuadrat dan apa yang menentukan arah bukaan parabolanya?",
        "Nyatakan Teorema Vieta untuk akar x₁ dan x₂ persamaan ax²+bx+c=0.",
      ],
      causal_mechanism: [
        "Mengapa diskriminan D=0 menyebabkan parabola hanya menyinggung sumbu-x di satu titik?",
        "Jelaskan langkah-langkah melengkapkan kuadrat sempurna untuk mendapatkan koordinat titik puncak.",
        "Bagaimana tanda koefisien a memengaruhi bentuk parabola secara geometris?",
        "Mengapa sumbu simetri parabola selalu melewati titik puncak (vertex)?",
        "Jelaskan alur penurunan rumus vertex x_p = −b/2a dari bentuk standar ax²+bx+c.",
      ],
      factual_grounding: [
        "Hitung diskriminan dan akar-akar dari 2x²−5x+2=0.",
        "Tentukan koordinat titik puncak fungsi f(x) = x²−4x+7.",
        "Gunakan Teorema Vieta: jika akar-akar x²+px+12=0 adalah 3 dan 4, tentukan nilai p.",
        "Periksa apakah x=−3 adalah akar dari 3x²+7x−6=0.",
        "Tentukan persamaan sumbu simetri dan nilai minimum dari f(x)=2x²+8x+5.",
      ],
      case_application: [
        "Sebuah bola dilempar ke atas dengan ketinggian h(t)=−5t²+20t meter. Kapan bola mencapai ketinggian maksimum dan berapa tingginya?",
        "Luas persegi panjang adalah 48 m². Jika panjangnya lebih 2 m dari lebarnya, tentukan dimensi persegi panjang tersebut.",
        "Harga jual (p rupiah) dan kuantitas (q unit): p=−2q+100. Tentukan kuantitas yang memaksimalkan pendapatan R=p·q.",
        "Sebuah taman berbentuk persegi panjang dengan keliling 60 m. Tentukan dimensi agar luasnya maksimum.",
        "Suatu perusahaan memiliki fungsi laba L(x)=−x²+14x−45. Berapa unit x yang menghasilkan laba maksimum?",
      ],
      boundary_contrast: [
        "Apakah persamaan x²+4=0 memiliki akar real? Jelaskan berdasarkan diskriminan.",
        "Kapan metode pemfaktoran lebih efisien daripada rumus abc? Berikan syaratnya.",
        "Mengapa a=0 membuat ax²+bx+c=0 bukan lagi persamaan kuadrat?",
        "Apa perbedaan 'akar kembar' dan 'tidak memiliki akar real'?",
        "Jelaskan batasan Teorema Vieta: apakah berlaku untuk persamaan berderajat selain 2?",
      ],
    },
    sourceReferences: [
      "Kemendikbudristek, Buku Teks Matematika SMA Kelas X (Kurikulum Merdeka, 2022)",
      "Kemendikbudristek, Buku Teks Matematika SMA Kelas XI (2022)",
      "NCTM, Principles and Standards for School Mathematics (2000)",
    ],
  },

  // -------------------------------------------------------------------------
  // 2. FISIKA — Hukum Newton & Dinamika Gerak
  // -------------------------------------------------------------------------
  {
    slug: "fisika-hukum-newton-dinamika-gerak",
    subject: "FISIKA",
    title: "Hukum Newton & Dinamika Gerak",
    promptQuestion:
      "Bagaimana tiga Hukum Newton menjelaskan hubungan antara gaya, massa, dan gerak benda, serta bagaimana diagram gaya bebas digunakan untuk menganalisis sistem benda?",
    groundedContext:
      "Hukum I Newton (Hukum Inersia): benda diam tetap diam dan benda bergerak lurus beraturan tetap bergerak demikian selama resultan gaya yang bekerja padanya nol (ΣF=0). Inersia adalah kecenderungan benda mempertahankan keadaan geraknya. Hukum II Newton: resultan gaya (ΣF) berbanding lurus dengan percepatan (a) dan berbanding terbalik dengan massa (m); dirumuskan ΣF=ma (satuan SI: Newton = kg·m/s²). Hukum III Newton (Aksi-Reaksi): setiap gaya aksi memiliki gaya reaksi yang besarnya sama tetapi arahnya berlawanan, bekerja pada dua benda yang berbeda. Diagram gaya bebas (free-body diagram/FBD) menggambarkan semua gaya yang bekerja pada satu benda secara terisolasi: berat W=mg (ke bawah), gaya normal N (tegak lurus bidang kontak), gaya gesek f=μN (berlawanan gerak), dan gaya tegangan tali T. Pada bidang miring sudut θ, komponen berat: W∥=mg sinθ (searah bidang) dan W⊥=mg cosθ (tegak lurus bidang), sehingga N=mg cosθ. Koefisien gesek statis μs dan kinetis μk berlaku: f_s ≤ μs·N dan f_k = μk·N dengan μs ≥ μk.",
    curriculumScope:
      "SMA/MA kelas X MIPA. Materi: Hukum I, II, III Newton, diagram gaya bebas, gaya berat, gaya normal, gaya gesek statis dan kinetis, bidang miring. Keluar dari lingkup: rotasi dan momen gaya, gravitasi universal Newton, relativitas, mekanika kuantum.",
    modulePrompts: {
      core_concept: [
        "Tuliskan dan jelaskan persamaan matematis Hukum II Newton.",
        "Apa yang dimaksud dengan inersia dan bagaimana hubungannya dengan Hukum I Newton?",
        "Jelaskan perbedaan antara gaya gesek statis dan gaya gesek kinetis.",
        "Apa yang dimaksud dengan 'pasangan aksi-reaksi' menurut Hukum III Newton?",
        "Sebutkan 4 jenis gaya yang lazim digambar dalam diagram gaya bebas.",
      ],
      causal_mechanism: [
        "Mengapa benda bermassa lebih besar memerlukan gaya lebih besar untuk percepatan yang sama?",
        "Jelaskan alur sebab-akibat: bagaimana resultan gaya = 0 menghasilkan gerak lurus beraturan.",
        "Bagaimana cara menguraikan gaya berat pada bidang miring menjadi komponen sejajar dan tegak lurus?",
        "Mengapa gaya normal pada bidang miring tidak sama dengan berat benda?",
        "Jelaskan mengapa gaya aksi dan reaksi tidak pernah saling menghilangkan (tidak menyebabkan keseimbangan).",
      ],
      factual_grounding: [
        "Sebuah benda bermassa 5 kg ditarik dengan gaya 20 N pada bidang datar licin. Hitung percepatannya.",
        "Benda 10 kg diam di atas lantai. Hitung gaya normal yang bekerja jika g=10 m/s².",
        "Hitung komponen berat sejajar bidang untuk benda 8 kg di bidang miring 30°.",
        "Koefisien gesek kinetis μk=0,3. Hitung gaya gesek untuk benda 4 kg di lantai datar.",
        "Dua benda 3 kg dan 5 kg dihubungkan tali di atas meja licin, ditarik 16 N. Hitung percepatan sistem.",
      ],
      case_application: [
        "Seorang astronaut bermassa 70 kg berada di planet dengan g=4 m/s². Berapa berat dan massanya di sana?",
        "Sebuah mobil 1200 kg diperlambat dari 20 m/s menjadi 0 dalam 5 s. Hitung gaya rem yang bekerja.",
        "Balok 6 kg didorong ke atas bidang miring 45° licin dengan gaya 60 N searah bidang. Hitung percepatannya.",
        "Dua balok A (2 kg) dan B (3 kg) ditumpuk; gaya 15 N mendorong A. Hitung percepatan dan gaya kontak jika lantai licin.",
        "Seorang anak bermassa 40 kg berdiri di lift yang bergerak ke atas dengan percepatan 2 m/s². Berapa gaya normal lantai lift?",
      ],
      boundary_contrast: [
        "Apakah Hukum Newton berlaku untuk benda yang bergerak dengan kecepatan mendekati cahaya? Jelaskan batasannya.",
        "Kapan gaya gesek statis bekerja dan kapan berubah menjadi gaya gesek kinetis?",
        "Apakah pasangan aksi-reaksi dapat bekerja pada benda yang sama? Jelaskan.",
        "Kapan benda bermassa besar jatuh lebih cepat daripada benda bermassa kecil?",
        "Apa perbedaan 'tidak ada gaya' dan 'resultan gaya = 0'? Berikan contoh masing-masing.",
      ],
    },
    sourceReferences: [
      "Kemendikbudristek, Buku Teks Fisika SMA Kelas X (Kurikulum Merdeka, 2022)",
      "Halliday, Resnick & Krane, Physics (5th ed., Wiley, 2002) — Chapter 5",
      "BSNP, Standar Isi Fisika SMA 2022",
    ],
  },

  // -------------------------------------------------------------------------
  // 3. KIMIA — Stoikiometri & Pereaksi Pembatas
  // -------------------------------------------------------------------------
  {
    slug: "kimia-stoikiometri-pereaksi-pembatas",
    subject: "KIMIA",
    title: "Stoikiometri & Pereaksi Pembatas",
    promptQuestion:
      "Bagaimana konsep mol dan koefisien reaksi digunakan untuk menentukan pereaksi pembatas dan menghitung massa produk yang dihasilkan dalam reaksi kimia?",
    groundedContext:
      "Stoikiometri menggunakan perbandingan mol dari koefisien reaksi setara untuk menghitung massa reaktan dan produk. Mol adalah satuan jumlah zat yang mengandung 6,022×10²³ partikel (Bilangan Avogadro, Nₐ). Massa molar (M) adalah massa satu mol zat dalam g/mol, identik dengan massa atom relatif (Ar) atau massa molekul relatif (Mr). Konversi: n = m/M (mol = massa/massa molar). Persamaan reaksi setara harus memenuhi hukum kekekalan massa. Koefisien stoikiometri menyatakan perbandingan mol reaktan dan produk. Pereaksi pembatas (limiting reagent) adalah reaktan yang habis lebih dulu dan membatasi jumlah produk; pereaksi berlebih (excess reagent) masih tersisa setelah reaksi. Untuk menentukan pereaksi pembatas: hitung mol tiap reaktan, bagi mol dengan koefisien masing-masing, reaktan dengan hasil bagi terkecil adalah pereaksi pembatas. Rendemen (yield) teoretis = mol produk × massa molar produk; rendemen persen = (massa aktual/massa teoritis) × 100%.",
    curriculumScope:
      "SMA/MA kelas X & XI IPA. Materi: konsep mol, massa molar, Bilangan Avogadro, persamaan reaksi setara, pereaksi pembatas, pereaksi berlebih, rendemen teoritis, rendemen persen. Keluar dari lingkup: konsentrasi larutan (molaritas), laju reaksi, kesetimbangan kimia.",
    modulePrompts: {
      core_concept: [
        "Jelaskan definisi 'mol' dan tuliskan hubungan antara mol, massa, dan massa molar.",
        "Apa itu Bilangan Avogadro dan apa kegunaannya dalam stoikiometri?",
        "Apa yang dimaksud dengan 'persamaan reaksi setara' dan mengapa harus setara?",
        "Jelaskan konsep 'pereaksi pembatas' dengan kata-kata Anda sendiri.",
        "Bagaimana cara menghitung massa molar suatu senyawa dari rumus kimianya?",
      ],
      causal_mechanism: [
        "Jelaskan langkah-langkah sistematis untuk menentukan pereaksi pembatas dari dua reaktan.",
        "Mengapa membagi mol dengan koefisien stoikiometri adalah kunci penentuan pereaksi pembatas?",
        "Bagaimana koefisien reaksi mengatur perbandingan mol reaktan dan produk?",
        "Jelaskan alur: massa reaktan → mol reaktan → mol produk → massa produk.",
        "Mengapa 'pereaksi berlebih' tidak mempengaruhi jumlah produk yang terbentuk?",
      ],
      factual_grounding: [
        "Hitung mol dari 36 gram air (H₂O). (Ar H=1, O=16)",
        "Berapa gram NaCl terbentuk dari 0,5 mol Na bereaksi dengan Cl₂ berlebih? (Na+Cl₂→NaCl) (Ar Na=23, Cl=35,5)",
        "Reaksi: N₂ + 3H₂ → 2NH₃. Jika tersedia 2 mol N₂ dan 5 mol H₂, tentukan pereaksi pembatas.",
        "Hitung massa Al₂O₃ yang terbentuk dari 4 mol Al: 4Al + 3O₂ → 2Al₂O₃. (Ar Al=27, O=16)",
        "Jika rendemen aktual NH₃ adalah 25 g dan teoritis 34 g, berapa rendemen persennya?",
      ],
      case_application: [
        "Industri soda abu: Na₂CO₃ diproduksi dari 106 g Na₂CO₃. Berapa mol yang dihasilkan? (Mr=106)",
        "Pembakaran: CH₄ + 2O₂ → CO₂ + 2H₂O. Jika 8 g CH₄ dibakar dengan 48 g O₂, tentukan pereaksi pembatas dan massa CO₂ yang dihasilkan.",
        "Sintesis aspirin: C₇H₆O₃ + C₄H₆O₃ → C₉H₈O₄ + CH₃COOH. Jika 13,8 g asam salisilat direaksikan dengan 20,4 g anhidrida asetat, hitung massa aspirin teoritis. (Mr: asam salisilat=138, anhidrida=102, aspirin=180)",
        "Sebuah laboratorium memerlukan 10 g CaCO₃ dari reaksi Ca(OH)₂ + CO₂ → CaCO₃ + H₂O. Hitung massa Ca(OH)₂ minimum yang diperlukan. (Mr CaCO₃=100, Ca(OH)₂=74)",
        "Dalam produksi baja, 2Fe₂O₃ + 3C → 4Fe + 3CO₂. Tersedia 320 g Fe₂O₃ dan 54 g C. Tentukan pereaksi pembatas dan massa besi yang dihasilkan. (Ar Fe=56, O=16, C=12)",
      ],
      boundary_contrast: [
        "Apakah stoikiometri berlaku untuk reaksi yang tidak sempurna (tidak 100%)? Jelaskan konsep rendemen.",
        "Kapan konsep mol digunakan dan kapan konsep massa atom lebih tepat?",
        "Apa bedanya 'pereaksi berlebih' dan 'katalis' dalam reaksi kimia?",
        "Apakah persamaan ionik berlaku hukum stoikiometri yang sama dengan persamaan molekuler?",
        "Mengapa pereaksi pembatas tidak selalu reaktan dengan massa terkecil?",
      ],
    },
    sourceReferences: [
      "Kemendikbudristek, Buku Teks Kimia SMA Kelas X (Kurikulum Merdeka, 2022)",
      "Chang & Goldsby, Chemistry (12th ed., McGraw-Hill, 2016) — Chapter 3",
      "IUPAC, Quantities, Units and Symbols in Physical Chemistry (Green Book, 3rd ed., 2007)",
    ],
  },
];

// ---------------------------------------------------------------------------
// Seed runner
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  for (const topic of TOPICS) {
    const data = {
      subject: topic.subject,
      title: topic.title,
      promptQuestion: topic.promptQuestion,
      groundedContext: topic.groundedContext,
      curriculumScope: topic.curriculumScope,
      modulePrompts: JSON.stringify(topic.modulePrompts),
      sourceReferences: JSON.stringify(topic.sourceReferences),
    };

    await prisma.topic.upsert({
      where: { slug: topic.slug },
      create: { slug: topic.slug, ...data },
      update: data,
    });

    console.log(`[seed] upserted "${topic.slug}" (subject: ${topic.subject})`);
  }

  console.log(`[seed] done — ${TOPICS.length} topics ready.`);
}

main()
  .catch((error: unknown) => {
    console.error("[seed] failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
