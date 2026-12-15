import { useCallback, useEffect, useRef, useState } from 'react';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  CheckCircle2,
  Download,
  Info,
  Loader2,
  ScanText,
  Square,
  Upload,
} from 'lucide-react';
import { CustomSelect } from '../components/CustomSelect';
import { getPdfJs } from '../lib/pdfWorker';
import { createLocalOcrWorker } from '../lib/tesseractLocal';
import { publishOutput } from '../lib/publishOutput';
import { notifyToast } from '../context/ToastContext';

interface OcrWordBox {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

function extractWordsFromTesseractResult(data: unknown): OcrWordBox[] {
  const out: OcrWordBox[] = [];
  const d = data as {
    words?: Array<{ text?: string; bbox?: { x0: number; y0: number; x1: number; y1: number } }>;
    blocks?: Array<{
      paragraphs?: Array<{
        lines?: Array<{
          words?: Array<{ text?: string; bbox?: { x0: number; y0: number; x1: number; y1: number } }>;
        }>;
      }>;
    }>;
  };

  if (Array.isArray(d?.words) && d.words.length > 0) {
    for (const w of d.words) {
      if (w?.text?.trim() && w.bbox) {
        out.push({ text: w.text.trim(), bbox: w.bbox });
      }
    }
    return out;
  }

  for (const block of d?.blocks ?? []) {
    for (const para of block.paragraphs ?? []) {
      for (const line of para.lines ?? []) {
        for (const w of line.words ?? []) {
          if (w?.text?.trim() && w.bbox) {
            out.push({ text: w.text.trim(), bbox: w.bbox });
          }
        }
      }
    }
  }
  return out;
}

/** Strips characters outside WinAnsi so pdf-lib StandardFonts never throws during invisible layer draw. */
function toWinAnsiSafe(text: string): string {
  return text.replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ').trim();
}

interface SearchablePdfToolProps {
  initialFile?: File | null;
}

export function SearchablePdfTool({ initialFile }: SearchablePdfToolProps) {
  const [file, setFile] = useState<File | null>(null);
  const [lang, setLang] = useState<string>('eng');
  const [renderScale, setRenderScale] = useState<number>(2);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; status: string }>({
    current: 0,
    total: 0,
    status: '',
  });
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);
  const [extractedPreview, setExtractedPreview] = useState<string>('');
  const [stats, setStats] = useState<{ pages: number; words: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cancelRef = useRef(false);

  const acceptFile = useCallback((f: File) => {
    setFile(f);
    setResultBytes(null);
    setExtractedPreview('');
    setStats(null);
  }, []);

  useEffect(() => {
    if (initialFile && (initialFile.type === 'application/pdf' || initialFile.name.toLowerCase().endsWith('.pdf'))) {
      acceptFile(initialFile);
    }
  }, [initialFile, acceptFile]);

  const handleRun = async () => {
    if (!file) return;
    cancelRef.current = false;
    setRunning(true);
    setResultBytes(null);
    setExtractedPreview('');
    setStats(null);

    let worker: Awaited<ReturnType<typeof createLocalOcrWorker>> | null = null;

    try {
      setProgress({ current: 0, total: 1, status: 'Loading offline OCR engine…' });
      const [pdfjs, ocrWorker] = await Promise.all([getPdfJs(), createLocalOcrWorker(lang)]);
      worker = ocrWorker;

      const srcBytes = new Uint8Array(await file.arrayBuffer());
      const srcDoc = await pdfjs.getDocument({ data: srcBytes }).promise;
      const totalPages = srcDoc.numPages;

      const outPdf = await PDFDocument.create();
      const font = await outPdf.embedFont(StandardFonts.Helvetica);

      let totalWords = 0;
      const textChunks: string[] = [];

      for (let p = 1; p <= totalPages; p++) {
        if (cancelRef.current) {
          throw new Error('Cancelled by user');
        }
        setProgress({
          current: p,
          total: totalPages,
          status: `Rendering & recognizing text on page ${p} of ${totalPages}…`,
        });

        const page = await srcDoc.getPage(p);
        const origVp = page.getViewport({ scale: 1 });
        const ocrVp = page.getViewport({ scale: renderScale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(ocrVp.width));
        canvas.height = Math.max(1, Math.floor(ocrVp.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: ocrVp }).promise;

        // Run local Tesseract OCR with block/word bounding boxes
        const ocrRes = await worker.recognize(canvas, undefined, {
          text: true,
          blocks: true,
        });

        const pageText = (ocrRes.data?.text || '').trim();
        if (pageText) textChunks.push(`--- Page ${p} ---\n${pageText}`);

        const words = extractWordsFromTesseractResult(ocrRes.data);

        // Embed crisp JPEG raster of the scanned page
        const jpgBlob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/jpeg', 0.86)
        );
        if (!jpgBlob) continue;
        const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
        const embeddedImg = await outPdf.embedJpg(jpgBytes);

        const outPage = outPdf.addPage([origVp.width, origVp.height]);
        outPage.drawImage(embeddedImg, {
          x: 0,
          y: 0,
          width: origVp.width,
          height: origVp.height,
        });

        // Overlay invisible selectable OCR text layer matching word bounding boxes
        const sx = origVp.width / canvas.width;
        const sy = origVp.height / canvas.height;

        for (const w of words) {
          const safeWord = toWinAnsiSafe(w.text);
          if (!safeWord) continue;
          const x = w.bbox.x0 * sx;
          const boxH = Math.max(4, (w.bbox.y1 - w.bbox.y0) * sy);
          const y = origVp.height - w.bbox.y1 * sy;
          const fontSize = Math.max(5, Math.min(48, boxH * 0.88));
          try {
            outPage.drawText(safeWord, {
              x,
              y: Math.max(0, y),
              size: fontSize,
              font,
              opacity: 0,
            });
            totalWords += 1;
          } catch {
            // Skip any unencodable glyph cleanly
          }
        }
      }

      const finalBytes = await outPdf.save();
      setResultBytes(finalBytes);
      setStats({ pages: totalPages, words: totalWords });
      setExtractedPreview(textChunks.join('\n\n').slice(0, 6000));
      setProgress({ current: totalPages, total: totalPages, status: 'Searchable PDF ready!' });

      const base = file.name.replace(/\.pdf$/i, '');
      publishOutput(
        new Blob([new Uint8Array(finalBytes)], { type: 'application/pdf' }),
        `${base}_searchable.pdf`,
        'searchable-pdf'
      );
    } catch (e) {
      if (!cancelRef.current) {
        notifyToast('Searchable PDF failed', {
          description: e instanceof Error ? e.message : 'OCR processing encountered an error.',
          tone: 'error',
        });
      } else {
        notifyToast('OCR cancelled', { tone: 'info' });
      }
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch {
          // ignore
        }
      }
      setRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-blue-500/25 bg-blue-500/8 px-4 py-3 text-xs flex items-start gap-2.5 text-blue-900 dark:text-blue-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Converts image-only scanned PDFs into <strong>Ctrl+F searchable &amp; selectable PDFs</strong> by embedding an invisible OCR text layer aligned directly over every recognized word — 100% locally in your browser.
        </p>
      </div>

      {/* Upload & Options */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div
            onClick={() => !running && fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (running) return;
              const f = e.dataTransfer.files?.[0];
              if (f) acceptFile(f);
            }}
            className="rounded-2xl border-2 border-dashed border-[var(--edge-strong)] hover:border-[var(--brand-accent)] bg-[var(--surface)] p-6 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) acceptFile(f);
              }}
            />
            <Upload className="w-7 h-7 mx-auto mb-2 text-[var(--brand-accent)]" />
            <p className="text-sm font-semibold">
              {file ? file.name : 'Upload Scanned PDF'}
            </p>
            <p className="text-xs opacity-60 mt-1">
              {file
                ? `${(file.size / 1024).toFixed(1)} KB · Ready for local OCR`
                : 'Works on camera scans, receipts, agreements, and books'}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-3">
            <div>
              <label className="block text-[11px] font-semibold opacity-70 mb-1">
                OCR Language (Self-Hosted Offline)
              </label>
              <CustomSelect
                disabled={running}
                value={lang}
                onChange={setLang}
                options={[
                  { value: 'eng', label: 'English (Fast & Best PDF Search)' },
                  { value: 'eng+hin', label: 'English + Hindi (Devanagari Preview)' },
                  { value: 'hin', label: 'Hindi (Devanagari)' },
                  { value: 'spa', label: 'Spanish' },
                  { value: 'fra', label: 'French' },
                  { value: 'deu', label: 'German' },
                ]}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold opacity-70 mb-1">
                Scan Clarity / OCR Resolution
              </label>
              <CustomSelect
                disabled={running}
                value={String(renderScale)}
                onChange={(v) => setRenderScale(Number(v))}
                options={[
                  { value: '1.5', label: 'Balanced (Faster · 110 DPI)' },
                  { value: '2', label: 'High Accuracy (Recommended · 150 DPI)' },
                  { value: '2.5', label: 'Sharp Small Text (Slower · 180 DPI)' },
                ]}
                className="w-full"
              />
            </div>

            {!running ? (
              <button
                type="button"
                onClick={handleRun}
                disabled={!file}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[var(--brand-accent)] text-white text-sm font-bold hover:opacity-95 disabled:opacity-45 cursor-pointer shadow-sm"
              >
                <ScanText className="w-4 h-4" /> Make PDF Searchable
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true;
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> Cancel Processing
              </button>
            )}
          </div>
        </div>

        {/* Status & Extracted Text Preview */}
        <div className="lg:col-span-7 rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider opacity-65">
            OCR Progress &amp; Recognized Text Layer
          </h3>

          {running && (
            <div className="space-y-2.5 p-4 rounded-xl bg-[var(--paper-2)] border border-[var(--edge)]">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--brand-accent)]" />
                  {progress.status}
                </span>
                <span className="font-mono">
                  {progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--surface)] overflow-hidden">
                <div
                  className="h-full bg-[var(--brand-accent)] transition-all duration-300"
                  style={{
                    width: `${progress.total > 0 ? (progress.current / progress.total) * 100 : 10}%`,
                  }}
                />
              </div>
            </div>
          )}

          {stats && resultBytes && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <div className="text-xs">
                  <div className="font-bold">
                    Indexed {stats.words} searchable words across {stats.pages} page
                    {stats.pages === 1 ? '' : 's'}
                  </div>
                  <div className="opacity-80">
                    Output size: {(resultBytes.byteLength / 1024).toFixed(1)} KB
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const base = (file?.name || 'document').replace(/\.pdf$/i, '');
                  publishOutput(
                    new Blob([new Uint8Array(resultBytes)], { type: 'application/pdf' }),
                    `${base}_searchable.pdf`,
                    'searchable-pdf'
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Download Again
              </button>
            </div>
          )}

          {extractedPreview ? (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold opacity-65">Recognized Text Preview</div>
              <textarea
                readOnly
                rows={12}
                value={extractedPreview}
                className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 text-xs font-mono leading-relaxed resize-y"
              />
            </div>
          ) : (
            !running && (
              <div className="min-h-[220px] rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] flex items-center justify-center p-6 text-center text-xs opacity-55">
                Upload a scanned PDF and click &ldquo;Make PDF Searchable&rdquo; to inspect recognized text and download the searchable PDF.
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}

export default SearchablePdfTool;

