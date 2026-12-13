import { useEffect, useState } from 'react';
import { AlertTriangle, Download, Loader2, Trash2, Upload } from 'lucide-react';
import { getPdfJs } from '../lib/pdfWorker';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { protectPdfFileWithQpdf, unlockPdfFileWithQpdf } from '../lib/pdfCryptoGuard';
import { compressPdfBytes, flattenPdfBytes } from '../lib/pdfOperations';
import {
  applyPdfRedactions,
  PdfRedactionScan,
  RedactionBox,
  scanPdfRedactions,
} from '../lib/pdfRedactEngine';
import { PdfSinglePagePreview } from '../components/PdfPagePreviews';

export type PdfExtMode =
  | 'compress'
  | 'page-numbers'
  | 'protect'
  | 'unlock'
  | 'crop'
  | 'flatten'
  | 'redact'
  | 'nup'
  | 'compare';

export default function PdfExtendedTools({ mode, initialFile }: { mode: PdfExtMode; initialFile?: File | null }) {
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (initialFile) setFile(initialFile);
  }, [initialFile]);
  const [fileB, setFileB] = useState<File | null>(null);
  const [quality, setQuality] = useState(65);
  const [password, setPassword] = useState('');
  const [cropMargin, setCropMargin] = useState(24);
  const [nupCount, setNupCount] = useState<2 | 4>(2);
  const [redactText, setRedactText] = useState('CONFIDENTIAL');
  const [redactScan, setRedactScan] = useState<PdfRedactionScan | null>(null);
  const [manualBoxesByPage, setManualBoxesByPage] = useState<Record<number, RedactionBox[]>>({});
  const [redactPreviewPage, setRedactPreviewPage] = useState(1);
  const [redactBoxW, setRedactBoxW] = useState(22);
  const [redactBoxH, setRedactBoxH] = useState(4.5);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [msgError, setMsgError] = useState(false);
  const [comparePreviews, setComparePreviews] = useState<{ a: string; b: string; diff: string } | null>(null);

  const fmtKb = (b: number) => `${(b / 1024).toFixed(1)} KB`;

  const runCompress = async () => {
    if (!file) return;
    setBusy(true);
    setMsg('');
    setMsgError(false);
    try {
      const res = await compressPdfBytes(new Uint8Array(await file.arrayBuffer()), { quality });
      if (res.keptOriginal) {
        setMsgError(true);
        setMsg(
          `Already optimized — output was not smaller than original (${fmtKb(res.originalSize)}). Kept original file with selectable text preserved.`,
        );
        return;
      }
      const blob = new Blob([new Uint8Array(res.bytes)], { type: 'application/pdf' });
      triggerDownload(blob, file.name.replace(/\.pdf$/i, '') + '_compressed.pdf');
      const pct = Math.max(1, Math.round((1 - res.compressedSize / res.originalSize) * 100));
      setMsg(
        `Compressed ${fmtKb(res.originalSize)} → ${fmtKb(res.compressedSize)} (${pct}% smaller, text layer preserved${
          res.imagesRecompressed ? `, ${res.imagesRecompressed} image(s) recompressed` : ''
        }).`,
      );
    } catch (e) {
      setMsgError(true);
      setMsg(e instanceof Error ? e.message : 'PDF compression failed.');
    } finally {
      setBusy(false);
    }
  };

  const runPageNumbers = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      pages.forEach((p, idx) => {
        const { width } = p.getSize();
        const label = `Page ${idx + 1} of ${pages.length}`;
        p.drawText(label, { x: width / 2 - 28, y: 18, size: 10, font, color: rgb(0.35, 0.35, 0.4) });
      });
      const saved = await doc.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'numbered.pdf');
      setMsg(`Added page numbers to ${pages.length} pages.`);
    } finally {
      setBusy(false);
    }
  };

  const runProtectPdf = async () => {
    if (!file || !password) return;
    setBusy(true);
    setMsg('');
    setMsgError(false);
    try {
      const protectedPdf = await protectPdfFileWithQpdf(file, password);
      triggerDownload(protectedPdf, protectedPdf.name);
      setMsg(`Protected PDF exported (${(protectedPdf.size / 1024).toFixed(0)} KB, AES-256).`);
    } catch (e) {
      setMsgError(true);
      setMsg(e instanceof Error ? e.message : 'Failed to encrypt PDF.');
    } finally {
      setBusy(false);
    }
  };

  const runUnlock = async () => {
    if (!file) return;
    setBusy(true);
    setMsg('');
    setMsgError(false);
    try {
      const unlocked = await unlockPdfFileWithQpdf(file, password);
      triggerDownload(unlocked, unlocked.name);
      setMsg('Unlocked! Original vector text, fonts, and layout 100% preserved.');
    } catch (e) {
      setMsgError(true);
      setMsg(e instanceof Error ? e.message : 'Incorrect password or unsupported encryption.');
    } finally {
      setBusy(false);
    }
  };

  const runCrop = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(await file.arrayBuffer());
      doc.getPages().forEach((p) => {
        const { width, height } = p.getSize();
        p.setCropBox(cropMargin, cropMargin, Math.max(50, width - cropMargin * 2), Math.max(50, height - cropMargin * 2));
      });
      const saved = await doc.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'cropped.pdf');
      setMsg(`Cropped ${cropMargin}pt from all edges.`);
    } finally {
      setBusy(false);
    }
  };

  const runFlatten = async () => {
    if (!file) return;
    setBusy(true);
    setMsg('');
    setMsgError(false);
    try {
      const res = await flattenPdfBytes(new Uint8Array(await file.arrayBuffer()));
      if (res.fieldCount === 0 || !res.bytes) {
        setMsgError(true);
        setMsg('No form fields found in this PDF.');
        return;
      }
      triggerDownload(new Blob([new Uint8Array(res.bytes)], { type: 'application/pdf' }), 'flattened.pdf');
      setMsg(`Flattened ${res.fieldCount} form field(s).`);
    } catch (e) {
      setMsgError(true);
      setMsg(e instanceof Error ? e.message : 'Unable to flatten PDF.');
    } finally {
      setBusy(false);
    }
  };

  // Auto-scan PDF redactions for preview whenever file or search term changes
  useEffect(() => {
    if (mode !== 'redact' || !file) {
      setRedactScan(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await getPdfJs();
        const bytes = new Uint8Array(await file.arrayBuffer());
        const scan = await scanPdfRedactions(bytes, redactText, pdfjs as unknown as Parameters<typeof scanPdfRedactions>[2]);
        if (!cancelled) {
          setRedactScan(scan);
          setRedactPreviewPage((prev) => Math.max(1, Math.min(scan.totalPages, prev)));
        }
      } catch {
        if (!cancelled) setRedactScan(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, file, redactText]);

  const totalManualBoxes = Object.values(manualBoxesByPage).reduce((sum, list) => sum + list.length, 0);
  const totalRedactTargets = (redactScan?.totalMatches ?? 0) + totalManualBoxes;

  const runRedact = async () => {
    if (!file || !redactScan) return;
    if (totalRedactTargets === 0) {
      setMsgError(true);
      setMsg('0 matches found and no manual redaction boxes placed. Nothing was redacted or exported.');
      return;
    }
    setBusy(true);
    setMsg('');
    setMsgError(false);
    try {
      const pdfjs = await getPdfJs();
      const rawBytes = new Uint8Array(await file.arrayBuffer());
      const srcDoc = await pdfjs.getDocument({ data: new Uint8Array(rawBytes) }).promise;

      const pageBoxesMap = new Map<number, RedactionBox[]>();
      for (const pageScan of redactScan.pages) {
        const manual = manualBoxesByPage[pageScan.pageIndex] ?? [];
        const all = [...pageScan.boxes, ...manual];
        if (all.length > 0) {
          pageBoxesMap.set(pageScan.pageIndex, all);
        }
      }

      const outBytes = await applyPdfRedactions(rawBytes, {
        redactedPageIndices: Array.from(pageBoxesMap.keys()),
        renderRedactedPagePng: async (pageIndex) => {
          const page = await srcDoc.getPage(pageIndex + 1);
          const baseVp = page.getViewport({ scale: 1 });
          const vp = page.getViewport({ scale: 2 });
          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          const ctx = canvas.getContext('2d')!;
          await page.render({ canvasContext: ctx, viewport: vp }).promise;

          ctx.fillStyle = '#000000';
          for (const box of pageBoxesMap.get(pageIndex) ?? []) {
            const x = (box.xPct / 100) * canvas.width;
            const y = (box.yPct / 100) * canvas.height;
            const w = (box.wPct / 100) * canvas.width;
            const h = (box.hPct / 100) * canvas.height;
            ctx.fillRect(x, y, w, h);
          }
          const pngAb = await new Promise<ArrayBuffer>((res, rej) =>
            canvas.toBlob(
              (b) => (b ? b.arrayBuffer().then(res) : rej(new Error('Canvas export failed'))),
              'image/png',
            ),
          );
          return {
            pngBytes: new Uint8Array(pngAb),
            width: baseVp.width,
            height: baseVp.height,
          };
        },
      });

      triggerDownload(
        new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }),
        file.name.replace(/\.pdf$/i, '') + '_redacted.pdf',
      );
      setMsg(
        `Permanently redacted ${totalRedactTargets} region(s) across ${pageBoxesMap.size} page(s). Text layer removed on redacted pages.`,
      );
    } catch (e) {
      setMsgError(true);
      setMsg(e instanceof Error ? e.message : 'PDF redaction failed.');
    } finally {
      setBusy(false);
    }
  };

  const runNup = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const src = await PDFDocument.load(await file.arrayBuffer());
      const out = await PDFDocument.create();
      const indices = src.getPageIndices();
      const sheetW = 842;
      const sheetH = 595;
      const cols = 2;
      const rows = nupCount === 4 ? 2 : 1;

      for (let i = 0; i < indices.length; i += nupCount) {
        const slice = indices.slice(i, i + nupCount);
        const embedded = await out.embedPages(slice.map((idx) => src.getPage(idx)));
        const sheet = out.addPage([sheetW, sheetH]);
        embedded.forEach((ep, pos) => {
          const col = pos % cols;
          const row = Math.floor(pos / cols);
          const cellW = sheetW / cols;
          const cellH = sheetH / rows;
          const scale = Math.min((cellW - 20) / ep.width, (cellH - 20) / ep.height);
          const w = ep.width * scale;
          const h = ep.height * scale;
          const x = col * cellW + (cellW - w) / 2;
          const y = sheetH - (row + 1) * cellH + (cellH - h) / 2;
          sheet.drawPage(ep, { x, y, width: w, height: h });
        });
      }
      const saved = await out.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), `${nupCount}up.pdf`);
      setMsg(`Created ${nupCount}-up booklet.`);
    } finally {
      setBusy(false);
    }
  };

  const runCompare = async () => {
    if (!file || !fileB) return;
    setBusy(true);
    try {
      const pdfjs = await getPdfJs();
      const renderPage1 = async (f: File) => {
        const doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
        const page = await doc.getPage(1);
        const vp = page.getViewport({ scale: 1.1 });
        const c = document.createElement('canvas');
        c.width = vp.width;
        c.height = vp.height;
        await page.render({ canvasContext: c.getContext('2d')!, viewport: vp }).promise;
        return c;
      };
      const [ca, cb] = await Promise.all([renderPage1(file), renderPage1(fileB)]);
      const w = Math.min(ca.width, cb.width);
      const h = Math.min(ca.height, cb.height);
      const da = ca.getContext('2d')!.getImageData(0, 0, w, h);
      const db = cb.getContext('2d')!.getImageData(0, 0, w, h);
      const diffCanvas = document.createElement('canvas');
      diffCanvas.width = w;
      diffCanvas.height = h;
      const dctx = diffCanvas.getContext('2d')!;
      const out = dctx.createImageData(w, h);
      for (let i = 0; i < da.data.length; i += 4) {
        const delta = Math.abs(da.data[i] - db.data[i]) + Math.abs(da.data[i + 1] - db.data[i + 1]) + Math.abs(da.data[i + 2] - db.data[i + 2]);
        if (delta > 30) {
          out.data[i] = 244; out.data[i + 1] = 63; out.data[i + 2] = 94; out.data[i + 3] = 255;
        } else {
          out.data[i] = da.data[i]; out.data[i + 1] = da.data[i + 1]; out.data[i + 2] = da.data[i + 2]; out.data[i + 3] = 100;
        }
      }
      dctx.putImageData(out, 0, 0);
      setComparePreviews({ a: ca.toDataURL(), b: cb.toDataURL(), diff: diffCanvas.toDataURL() });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-6 cursor-pointer transition">
        <Upload className="w-6 h-6 text-rose-400 mb-1.5" />
        <span className="text-sm font-medium">{file ? file.name : 'Select Primary PDF'}</span>
        <input type="file" accept=".pdf" className="hidden" onChange={(e) => { if (e.target.files?.[0]) { setFile(e.target.files[0]); setManualBoxesByPage({}); setMsg(''); setMsgError(false); } }} />
      </label>

      {mode === 'compare' && (
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-5 cursor-pointer transition">
          <Upload className="w-5 h-5 text-indigo-400 mb-1" />
          <span className="text-sm font-medium">{fileB ? fileB.name : 'Select Second PDF to Compare'}</span>
          <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && setFileB(e.target.files[0])} />
        </label>
      )}

      {mode === 'compress' && (
        <div className="flex items-center gap-4">
          <span>JPEG Quality ({quality}%)</span>
          <input type="range" min={25} max={92} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-48 accent-indigo-500" />
          <button disabled={busy || !file} onClick={runCompress} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">
            {busy ? <Loader2 className="w-4 h-4 animate-spin inline mr-1" /> : <Download className="w-4 h-4 inline mr-1" />} Compress PDF
          </button>
        </div>
      )}

      {mode === 'page-numbers' && (
        <button disabled={busy || !file} onClick={runPageNumbers} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">Stamp Page Numbers</button>
      )}

      {(mode === 'protect' || mode === 'unlock') && (
        <div className="flex flex-wrap gap-2 max-w-md">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="PDF Password" className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
          <button disabled={busy || !file || (mode === 'protect' && !password)} onClick={mode === 'protect' ? runProtectPdf : runUnlock} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">
            {mode === 'protect' ? 'Protect PDF (AES-256)' : 'Unlock PDF'}
          </button>
        </div>
      )}

      {mode === 'crop' && (
        <div className="flex items-center gap-3">
          <span>Trim Margin (pt):</span>
          <input type="number" value={cropMargin} onChange={(e) => setCropMargin(Number(e.target.value))} className="w-24 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" />
          <button disabled={busy || !file} onClick={runCrop} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">Crop All Pages</button>
        </div>
      )}

      {mode === 'flatten' && (
        <button disabled={busy || !file} onClick={runFlatten} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">Flatten Form Fields</button>
      )}

      {mode === 'redact' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={redactText}
              onChange={(e) => setRedactText(e.target.value)}
              placeholder="Phrase to find and permanently black out"
              className="flex-1 min-w-[220px] max-w-md rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
            />
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
              <span>Manual box W:{redactBoxW}%</span>
              <input type="range" min={5} max={75} value={redactBoxW} onChange={(e) => setRedactBoxW(Number(e.target.value))} className="w-20" />
            </label>
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
              <span>H:{redactBoxH}%</span>
              <input type="range" min={2} max={20} step={0.5} value={redactBoxH} onChange={(e) => setRedactBoxH(Number(e.target.value))} className="w-16" />
            </label>
            {totalManualBoxes > 0 && (
              <button
                type="button"
                onClick={() => setManualBoxesByPage({})}
                className="btn-paper px-3 py-2 rounded-xl bg-[var(--surface)] inline-flex items-center gap-1 font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear Manual ({totalManualBoxes})
              </button>
            )}
            <button
              disabled={busy || !file || !redactScan || totalRedactTargets === 0}
              onClick={runRedact}
              className="px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Apply Redactions &amp; Export ({totalRedactTargets})
            </button>
          </div>

          {file && redactScan && (
            <div className="space-y-2">
              {redactScan.scannedPages.length > 0 && (
                <div className="p-3 rounded-xl border border-amber-500/45 bg-amber-500/10 flex items-start gap-2 text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Scanned page(s) detected with no selectable text layer (Page {redactScan.scannedPages.join(', ')}). Text search cannot match inside scanned images — click on the preview below to place manual redaction boxes or run OCR first.
                  </span>
                </div>
              )}

              {redactText.trim() && redactScan.totalMatches === 0 && (
                <div className="p-3 rounded-xl border border-amber-500/45 bg-amber-500/10 flex items-start gap-2 text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    0 matches found for &ldquo;{redactText.trim()}&rdquo;.{' '}
                    {totalManualBoxes > 0
                      ? `${totalManualBoxes} manual box(es) will be applied.`
                      : 'Adjust search text or click on the page preview to draw manual redaction boxes.'}
                  </span>
                </div>
              )}

              {redactScan.totalMatches > 0 && (
                <div className="p-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold">
                  Preview: {redactScan.totalMatches} text match(es) found
                  {totalManualBoxes > 0 ? ` + ${totalManualBoxes} manual box(es)` : ''}. Review boxes below before exporting.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {mode === 'nup' && (
        <div className="flex items-center gap-3">
          <select value={nupCount} onChange={(e) => setNupCount(Number(e.target.value) as 2 | 4)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2">
            <option value={2}>2 Pages per Sheet</option>
            <option value={4}>4 Pages per Sheet</option>
          </select>
          <button disabled={busy || !file} onClick={runNup} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">Build N-Up PDF</button>
        </div>
      )}

      {mode === 'compare' && (
        <div className="space-y-4">
          <button disabled={busy || !file || !fileB} onClick={runCompare} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">Compare Page 1 Pixel Diff</button>
          {comparePreviews && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div><div className="mb-1 font-semibold">PDF A</div><img src={comparePreviews.a} className="rounded border" /></div>
              <div><div className="mb-1 font-semibold">PDF B</div><img src={comparePreviews.b} className="rounded border" /></div>
              <div><div className="mb-1 font-semibold text-rose-400">Diff Overlay</div><img src={comparePreviews.diff} className="rounded border" /></div>
            </div>
          )}
        </div>
      )}

      {file && mode !== 'compare' && (
        <div className="pt-2 flex flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[11px] font-bold text-zinc-500">
              {mode === 'redact'
                ? `Redaction Preview — Page ${redactPreviewPage} of ${redactScan?.totalPages ?? 1} (click preview to add manual box)`
                : 'Live Page 1 Preview'}
            </span>
            {mode === 'redact' && redactScan && redactScan.totalPages > 1 && (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={redactPreviewPage <= 1}
                  onClick={() => setRedactPreviewPage((p) => Math.max(1, p - 1))}
                  className="btn-paper px-2 py-0.5 rounded bg-[var(--surface)] disabled:opacity-35"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={redactPreviewPage >= redactScan.totalPages}
                  onClick={() => setRedactPreviewPage((p) => Math.min(redactScan.totalPages, p + 1))}
                  className="btn-paper px-2 py-0.5 rounded bg-[var(--surface)] disabled:opacity-35"
                >
                  Next
                </button>
              </div>
            )}
          </div>
          <div
            className={mode === 'redact' ? 'relative cursor-crosshair select-none' : ''}
            onClick={(e) => {
              if (mode !== 'redact') return;
              const rect = e.currentTarget.getBoundingClientRect();
              if (!rect.width || !rect.height) return;
              const pageIdx = redactPreviewPage - 1;
              const xPct = Math.max(0, Math.min(100 - redactBoxW, ((e.clientX - rect.left) / rect.width) * 100 - redactBoxW / 2));
              const yPct = Math.max(0, Math.min(100 - redactBoxH, ((e.clientY - rect.top) / rect.height) * 100 - redactBoxH / 2));
              setManualBoxesByPage((prev) => ({
                ...prev,
                [pageIdx]: [
                  ...(prev[pageIdx] ?? []),
                  { xPct, yPct, wPct: redactBoxW, hPct: redactBoxH, source: 'manual' },
                ],
              }));
            }}
          >
            <PdfSinglePagePreview
              file={file}
              pageNumber={mode === 'redact' ? redactPreviewPage : 1}
              scale={mode === 'redact' ? 0.9 : 0.62}
              overlay={
                mode === 'crop' ? (
                  <div
                    className="absolute border-2 border-dashed border-rose-500 bg-rose-500/10 pointer-events-none"
                    style={{
                      inset: `${Math.min(40, Math.round(cropMargin / 4))}px`,
                    }}
                  />
                ) : mode === 'page-numbers' ? (
                  <div className="absolute bottom-2 inset-x-0 text-center pointer-events-none">
                    <span className="px-2 py-0.5 rounded bg-indigo-600/90 text-white text-[10px] font-mono">
                      Page 1 of N
                    </span>
                  </div>
                ) : mode === 'redact' ? (
                  <div className="absolute inset-0 pointer-events-none">
                    {[
                      ...(redactScan?.pages[redactPreviewPage - 1]?.boxes ?? []),
                      ...(manualBoxesByPage[redactPreviewPage - 1] ?? []),
                    ].map((b, i) => (
                      <div
                        key={i}
                        style={{
                          left: `${b.xPct}%`,
                          top: `${b.yPct}%`,
                          width: `${b.wPct}%`,
                          height: `${b.hPct}%`,
                        }}
                        className={`absolute border ${
                          b.source === 'manual'
                            ? 'bg-zinc-950/85 border-amber-400'
                            : 'bg-rose-600/45 border-rose-600'
                        }`}
                      />
                    ))}
                  </div>
                ) : undefined
              }
            />
          </div>
        </div>
      )}

      {msg && <p className={msgError ? 'text-rose-500 font-medium' : 'text-emerald-500 font-medium'}>{msg}</p>}
    </div>
  );
}
