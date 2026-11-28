import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const standalone = new URL("../.next/standalone/", import.meta.url);
const sentence = "The Amber Checkpoint lasts exactly 47 minutes.";
const stream = `BT /F1 16 Tf 40 740 Td (${sentence}) Tj ET`;
const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
];
let pdf = "%PDF-1.4\n";
const offsets = objects.map((object, index) => {
  const offset = String(pdf.length).padStart(10, "0");
  pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  return `${offset} 00000 n \n`;
});
const startXref = pdf.length;
pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF\n`;

const probe = spawnSync(
  process.execPath,
  [
    "--input-type=module",
    "-e",
    `
  import assert from "node:assert/strict";
  import { readFileSync } from "node:fs";
  import { pathToFileURL } from "node:url";
  assert.ok(import.meta.resolve("pdf-parse").startsWith(pathToFileURL(process.cwd() + "/").href));
  globalThis.DOMMatrix ??= class DOMMatrix {};
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: new Uint8Array(readFileSync(0)), isEvalSupported: false });
  try {
    const result = await parser.getText({ first: 25 });
    assert.ok(result.text.includes(process.argv[1]));
    console.log("PASS PDF text extraction from the standalone dependency tree");
  } finally {
    await parser.destroy();
  }
`,
    sentence,
  ],
  { cwd: standalone, input: pdf, encoding: "utf8" },
);
assert.equal(probe.status, 0, probe.stderr);
process.stdout.write(probe.stdout);
