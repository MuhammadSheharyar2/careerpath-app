// OCR benchmark for the DMC scanner (runs the real Tesseract pipeline, so it needs a browser).
// Usage: `npm run dev`, open http://localhost:5173, then in the browser console:
//   const { runBenchmark } = await import('/tests/ocr-benchmark.js'); console.table(await runBenchmark());
// Images and ground truth: tests/fixtures/dmc (made by scripts/make-dmc-fixtures.py).
//
// Columns: ok = right and not flagged · flagOk = right but flagged for checking · flagWrong = misread but flagged
// SILENT = misread and NOT flagged (must stay 0) · missed = subject not found.
export async function runBenchmark(base = '/tests/fixtures/dmc/') {
  const truth = await fetch(`${base}truth.json`).then((r) => r.json());
  const { readDmcOnDevice } = await import('/src/lib/scan.js');
  const { checkRow } = await import('/src/lib/marks.js');
  const out = [];
  for (const c of truth) {
    const t0 = performance.now();
    try {
      const blob = await fetch(base + c.file).then((r) => r.blob());
      const r = await readDmcOnDevice(new File([blob], c.file, { type: 'image/jpeg' }), () => {});
      const row = { file: c.file, subjects: c.subjects.length, ok: 0, flagOk: 0, flagWrong: 0, SILENT: 0, missed: 0 };
      for (const s of c.subjects) {
        const got = r.subjects.find((x) => x.name === s.name);
        if (!got) { row.missed += 1; continue; }
        const right = got.obtained === s.obtained && got.total === s.total;
        const flagged = got.needsCheck || checkRow(got).status !== 'valid';
        if (right && !flagged) row.ok += 1;
        else if (flagged) row[right ? 'flagOk' : 'flagWrong'] += 1;
        else row.SILENT += 1;
      }
      row.grandTotal = `${r.total_obtained}/${r.total_max} (expected ${c.total_obtained}/${c.total_max})`;
      row.warnings = r.quality.warnings.length;
      row.tooBlurry = r.quality.tooBlurry;
      row.version = r.variant;
      row.seconds = Math.round((performance.now() - t0) / 100) / 10;
      out.push(row);
    } catch (e) { out.push({ file: c.file, error: e.message }); }
  }
  return out;
}
