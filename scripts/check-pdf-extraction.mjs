/**
 * Runtime check for the PDF text-extraction half of the ingestion pipeline.
 *
 * Runs the real `unpdf` calls on a PDF and prints the extracted text, so the
 * extraction step can be verified without spending LLM tokens.
 *
 * Run: node scripts/check-pdf-extraction.mjs /tmp/mindanians-test.pdf
 */
import { readFileSync } from "node:fs";
import { extractText, getDocumentProxy } from "unpdf";

const path = process.argv[2] ?? "/tmp/mindanians-test.pdf";
const buffer = readFileSync(path);
const pdf = await getDocumentProxy(new Uint8Array(buffer));
const { text, totalPages } = await extractText(pdf, { mergePages: true });
const trimmed = text.replace(/\s+/g, " ").trim();

console.log(`pages: ${totalPages}`);
console.log(`extracted chars: ${trimmed.length}`);
console.log(`snippet: ${trimmed.slice(0, 160)}...`);

if (trimmed.length < 50) {
  console.error("FAIL: extracted text under the 50-char ingestion floor");
  process.exit(1);
}
console.log("✓ pdf extraction self-check passed");
