/**
 * Generate a minimal valid single-page PDF with a real text layer, for runtime
 * verification of the /api/topics/upload-pdf pipeline.
 *
 * Run: node scripts/make-test-pdf.mjs /tmp/mindanians-test.pdf
 */
import { writeFileSync } from "node:fs";

const text =
  "Bab 3 Dinamika Newton. Hukum II Newton: resultan gaya sama dengan massa " +
  "kali percepatan (F = m a). Gaya berat W = m g dengan g = 9,8 m/s^2. " +
  "Gaya gesek kinetis fk = mu_k N. Pada bidang miring bersudut teta, " +
  "komponen berat sejajar bidang adalah W sin teta dan tegak lurus bidang " +
  "adalah W cos teta. Hukum III Newton menyatakan setiap aksi memiliki " +
  "reaksi yang sama besar dan berlawanan arah pada benda berbeda.";

const stream = `BT /F1 12 Tf 60 740 Td 14 TL (${text}) Tj ET`;
const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R " +
    "/Resources << /Font << /F1 5 0 R >> >> >>",
  `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
];

let pdf = "%PDF-1.4\n";
const offsets = [];
objects.forEach((body, i) => {
  offsets.push(pdf.length);
  pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
});

const xrefStart = pdf.length;
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
for (const offset of offsets) {
  pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
}
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

const out = process.argv[2] ?? "/tmp/mindanians-test.pdf";
writeFileSync(out, pdf, "latin1");
console.log(`wrote ${out} (${pdf.length} bytes)`);
