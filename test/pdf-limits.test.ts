import "./isolasi-cache.js";
import assert from "node:assert/strict";
import test from "node:test";
import { extractPdfIsolated, halamanPdf, PDF_LIMITS } from "../src/pdf.js";
import { PDF_FIXTURES } from "./fixtures/pdf/index.js";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

test("a rotated PDF retains visible line order through the isolated extraction worker", async () => {
  const result = await extractPdfIsolated(new Uint8Array(PDF_FIXTURES.halamanBerotasi));
  assert.equal(result.halaman[0].teks, 'Pasal 1\nIsi pertama.\nPasal 2\nIsi kedua.');
});

test("PDF browser and engine profiles pin the same parser and line-join bytes", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.dependencies["pdfjs-dist"], "6.4.299");
  const profile = JSON.parse(readFileSync(new URL("../pdf-profile.json", import.meta.url), "utf8"));
  assert.equal(profile.pdfjs, "6.4.299");
  assert.equal(profile.textOptions.isEvalSupported, false);
  const source = readFileSync(new URL("../src/pdf-text.js", import.meta.url));
  assert.equal(createHash("sha256").update(source).digest("hex"), profile.lineJoinSha256);
  const sibling = new URL("../../pasla/src/lib/pdf-text.js", import.meta.url);
  if (existsSync(sibling)) assert.deepEqual(readFileSync(sibling), source);
});

test("build profile verification rejects parser, source and sibling option drift", async () => {
  const { verifyPdfProfile } = await import("../scripts/verifikasi-profil-pdf.mjs");
  const root = await mkdtemp(path.join(os.tmpdir(), "pasla-pdf-profile-"));
  assert.equal(path.dirname(root), path.resolve(os.tmpdir()));
  try {
    const sibling = path.join(root, "sibling"); const source = "export const fixture = true;\n";
    const profile = { pdfjs: "6.4.299", lineJoinSha256: createHash("sha256").update(source).digest("hex"), textOptions: { isEvalSupported: false } };
    for (const dir of ["src", "node_modules/pdfjs-dist", "sibling/src/lib"]) await mkdir(path.join(root, dir), { recursive: true });
    await writeFile(path.join(root, "src/pdf-text.js"), source); await writeFile(path.join(sibling, "src/lib/pdf-text.js"), source);
    await writeFile(path.join(root, "package.json"), JSON.stringify({ dependencies: { "pdfjs-dist": "6.4.299" } }));
    await writeFile(path.join(root, "node_modules/pdfjs-dist/package.json"), JSON.stringify({ version: "6.4.299" }));
    for (const dir of [root, sibling]) await writeFile(path.join(dir, "pdf-profile.json"), JSON.stringify(profile));
    await verifyPdfProfile(root, sibling);
    await writeFile(path.join(root, "src/pdf-text.js"), source + "// drift\n");
    await assert.rejects(verifyPdfProfile(root, sibling), /profil/i);
    await writeFile(path.join(root, "src/pdf-text.js"), source);
    await writeFile(path.join(sibling, "pdf-profile.json"), JSON.stringify({ ...profile, textOptions: { isEvalSupported: true } }));
    await assert.rejects(verifyPdfProfile(root, sibling), /profil/i);
    await writeFile(path.join(sibling, "pdf-profile.json"), JSON.stringify(profile));
    await writeFile(path.join(root, "node_modules/pdfjs-dist/package.json"), JSON.stringify({ version: "4.10.38" }));
    await assert.rejects(verifyPdfProfile(root, sibling), /profil/i);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("PDF extraction rejects byte, page and decoded text limits in an isolated worker", async () => {
  await assert.rejects(extractPdfIsolated(new Uint8Array(101), { ...PDF_LIMITS, maxBytes: 100 }), /PDF_BYTE_LIMIT/);
  await assert.rejects(extractPdfIsolated(new Uint8Array(PDF_FIXTURES.halamanKosongDiTengah), { ...PDF_LIMITS, maxPages: 2 }), /PDF_PAGE_LIMIT/);
  await assert.rejects(extractPdfIsolated(new Uint8Array(PDF_FIXTURES.duaKolom), { ...PDF_LIMITS, maxChars: 5 }), /PDF_TEXT_LIMIT/);
  await assert.rejects(extractPdfIsolated(new Uint8Array(PDF_FIXTURES.duaKolom), { ...PDF_LIMITS, maxChars: 62 }), /PDF_TEXT_LIMIT/);
});

test("an isolated worker exiting without a result rejects instead of losing its deadline", { timeout: 5000 }, async () => {
  await assert.rejects(extractPdfIsolated(new Uint8Array(PDF_FIXTURES.duaKolom), { ...PDF_LIMITS, timeoutMs: 2000 }, new URL("./fixtures/pdf/exit-without-result.mjs", import.meta.url)), /PDF_WORKER_EXIT/);
});

test("a supplied PDF buffer takes precedence over an earlier URL extraction cache", async () => {
  const url_pdf = "https://peraturan.bpk.go.id/Download/fixture-buffer-precedence.pdf";
  const first = await halamanPdf({ url_pdf, buffer: new Uint8Array(PDF_FIXTURES.duaKolom) });
  assert.equal(first.total_halaman, 1);
  const second = await halamanPdf({ url_pdf, buffer: new Uint8Array(PDF_FIXTURES.halamanKosongDiTengah) });
  assert.equal(second.total_halaman, 3);
});

// PDF kecil berisi stream FlateDecode rasio ~1:1000. Hasil dekompresinya disimpan di
// ArrayBuffer, di luar heap V8, sehingga resourceLimits worker tidak membatasinya.
// Stream dikompresi bertahap supaya uji sendiri tidak memegang ratusan MB.
async function pdfBomDekompresi(mb: number): Promise<Uint8Array> {
  const { createDeflate } = await import("node:zlib");
  const deflate = createDeflate({ level: 9 });
  const potongan: Buffer[] = [];
  deflate.on("data", (d: Buffer) => potongan.push(d));
  const selesai = new Promise((r) => deflate.on("end", r));
  const satuMb = Buffer.alloc(1024 * 1024, 0x20);
  for (let i = 0; i < mb; i++) if (!deflate.write(satuMb)) await new Promise((r) => deflate.once("drain", r));
  deflate.end();
  await selesai;
  const z = Buffer.concat(potongan);
  const kepala =
    "%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n" +
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n" +
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n" +
    `4 0 obj\n<< /Length ${z.length} /Filter /FlateDecode >>\nstream\n`;
  const ekor = "\nendstream\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n";
  return new Uint8Array(Buffer.concat([Buffer.from(kepala, "latin1"), z, Buffer.from(ekor, "latin1")]));
}

test("a decompression bomb is stopped by the external-memory watchdog, not by the heap limit", { timeout: 60000 }, async () => {
  const bom = await pdfBomDekompresi(160);
  assert.ok(bom.byteLength < 400 * 1024, `bom harus kecil, ternyata ${bom.byteLength} byte`);
  assert.ok(bom.byteLength < PDF_LIMITS.maxBytes);
  await assert.rejects(extractPdfIsolated(bom), /PDF_MEMORY_LIMIT/);
  // Tanpa pengawas, heap limit saja meloloskan bom ini sampai habis didekompresi.
  // Bila uji ini merah, pagar memori eksternal adalah satu-satunya yang menahannya.
  const tanpaPengawas = await extractPdfIsolated(bom, { ...PDF_LIMITS, maxExternalMb: Number.POSITIVE_INFINITY });
  assert.equal(tanpaPengawas.total_halaman, 1);
});

test("an imported local PDF keyed by its own SHA-256 stays readable from the text cache", async () => {
  const data = new Uint8Array(PDF_FIXTURES.duaKolom);
  const kunci = `lokal::sha256:${createHash("sha256").update(data).digest("hex")}`;
  await halamanPdf({ url_pdf: kunci, buffer: data });
  // Tanpa buffer, satu-satunya jalan adalah cache: jaringan tidak mengenal skema lokal.
  const ulang = await halamanPdf({ url_pdf: kunci });
  assert.equal(ulang.dari_cache, true);
  assert.equal(ulang.total_halaman, 1);
});

test("a local key whose hash does not match the buffer is never cached", async () => {
  const kunci = `lokal::sha256:${"0".repeat(64)}`;
  await halamanPdf({ url_pdf: kunci, buffer: new Uint8Array(PDF_FIXTURES.duaKolom) });
  await assert.rejects(halamanPdf({ url_pdf: kunci }), /tidak ada di cache/);
});

test("the PDF worker exits cleanly after posting its result", async () => {
  // Dulu blok finally memanggil PDFDocumentProxy.destroy() yang tidak ada di pdfjs 6. Worker
  // melempar sesudah hasil terkirim, dan di CI galat itu sesekali tiba lebih dulu.
  const { Worker } = await import("node:worker_threads");
  const worker = new Worker(new URL("../src/pdf-worker.js", import.meta.url), {
    workerData: {
      data: new Uint8Array(PDF_FIXTURES.duaKolom),
      maxPages: 600, maxChars: 4_000_000, maxPageChars: 150_000, maxPageItems: 100_000,
      documentOptions: { isEvalSupported: false },
    },
  });
  let galat: Error | null = null;
  worker.on("error", (e: Error) => { galat = e; });
  const pesan = new Promise((r) => worker.once("message", r));
  const kode = await new Promise((r) => worker.once("exit", r));
  assert.equal(((await pesan) as { total_halaman: number }).total_halaman, 1);
  assert.equal(galat, null);
  assert.equal(kode, 0);
});
