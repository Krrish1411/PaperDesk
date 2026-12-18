import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileText,
  Highlighter,
  Loader2,
  Plus,
  RotateCw,
  Square,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { renderPdfThumbnails } from '../components/PdfPagePreviews';
import { getPdfJs } from '../lib/pdfWorker';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { NumericSlider } from '../components/NumericSlider';

interface PageNode {
  origIndex: number;
  thumbUrl: string;
  rotation: number;
}

interface Annotation {
  id: string;
  pageId: number; // origIndex
  kind: 'text' | 'highlight' | 'redact';
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  text: string;
  color: string;
  size: number;
}

export default function PdfStudioTool({ initialFile }: { initialFile?: File | null }) {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PageNode[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [hiResUrl, setHiResUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [toolKind, setToolKind] = useState<'text' | 'highlight' | 'redact'>('text');
  const [textDraft, setTextDraft] = useState('Approved · PaperDesk');
  const [textColor, setTextColor] = useState('#1d4ed8');
  const [textSize, setTextSize] = useState(16);
  const [boxW, setBoxW] = useState(26);
  const [boxH, setBoxH] = useState(6);
  const [watermark, setWatermark] = useState('');

  const loadPdf = async (f: File) => {
    setFile(f);
    setLoading(true);
    setAnnotations([]);
    setSelectedIdx(0);
    try {
      const { thumbs } = await renderPdfThumbnails(f, 50, 0.3);
      setPages(thumbs.map((t) => ({ origIndex: t.pageNumber - 1, thumbUrl: t.dataUrl, rotation: 0 })));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialFile) loadPdf(initialFile);
  }, [initialFile]);

  const currentPage = pages[selectedIdx];

  // Render crisp full preview of selected page
  useEffect(() => {
    if (!file || !currentPage) {
      setHiResUrl('');
      return;
    }
    let cancelled = false;
    (async () => {
      const pdfjs = await getPdfJs();
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const page = await doc.getPage(currentPage.origIndex + 1);
      const vp = page.getViewport({ scale: 1.5, rotation: currentPage.rotation });
      const c = document.createElement('canvas');
      c.width = vp.width;
      c.height = vp.height;
      await page.render({ canvasContext: c.getContext('2d')!, viewport: vp }).promise;
      if (!cancelled) setHiResUrl(c.toDataURL('image/png'));
    })();
    return () => {
      cancelled = true;
    };
  }, [file, currentPage]);

  const movePage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= pages.length) return;
    const copy = [...pages];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setPages(copy);
    setSelectedIdx(target);
  };

  const rotatePage = (idx: number) => {
    setPages((prev) => prev.map((p, i) => (i === idx ? { ...p, rotation: (p.rotation + 90) % 360 } : p)));
  };

  const deletePage = (idx: number) => {
    if (pages.length <= 1) return;
    setPages((prev) => prev.filter((_, i) => i !== idx));
    setSelectedIdx((s) => Math.max(0, Math.min(s, pages.length - 2)));
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!currentPage) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(2, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(2, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100));
    setAnnotations((prev) => [
      ...prev,
      {
        id: String(Date.now() + Math.random()),
        pageId: currentPage.origIndex,
        kind: toolKind,
        xPct,
        yPct,
        wPct: boxW,
        hPct: boxH,
        text: textDraft || 'Text',
        color: textColor,
        size: textSize,
      },
    ]);
  };

  const exportEditedPdf = async () => {
    if (!file || pages.length === 0) return;
    setBusy(true);
    try {
      const { PDFDocument, StandardFonts, degrees, rgb } = await import('pdf-lib');
      const rawPdfBytes = await file.arrayBuffer();
      const src = await PDFDocument.load(rawPdfBytes);
      const out = await PDFDocument.create();
      const font = await out.embedFont(StandardFonts.HelveticaBold);

      const hexToRgb = (hex: string) => {
        const clean = hex.replace('#', '');
        const r = parseInt(clean.slice(0, 2) || '1d', 16) / 255;
        const g = parseInt(clean.slice(2, 4) || '4e', 16) / 255;
        const b = parseInt(clean.slice(4, 6) || 'd8', 16) / 255;
        return rgb(r, g, b);
      };

      const safeText = (s: string) =>
        s
          .replace(/[\u2018\u2019]/g, "'")
          .replace(/[\u201C\u201D]/g, '"')
          .replace(/\u2013/g, '-')
          .replace(/\u2014/g, '--')
          .replace(/\u2022/g, '*')
          .replace(/\u00b7/g, '-')
          .replace(/\u2026/g, '...')
          .replace(/[^\x20-\xFF]/g, '?');

      const hasRedactions = annotations.some((a) => a.kind === 'redact');
      const pdfjsDoc = hasRedactions
        ? await (await getPdfJs()).getDocument({ data: new Uint8Array(rawPdfBytes) }).promise
        : null;

      for (const node of pages) {
        const pageAnnots = annotations.filter((a) => a.pageId === node.origIndex);
        const pageHasRedact = pageAnnots.some((a) => a.kind === 'redact');

        if (pageHasRedact && pdfjsDoc) {
          // Rasterize redacted page so underlying redacted text layer cannot be extracted
          const pjPage = await pdfjsDoc.getPage(node.origIndex + 1);
          const baseVp = pjPage.getViewport({ scale: 1, rotation: node.rotation });
          const vp = pjPage.getViewport({ scale: 2, rotation: node.rotation });
          const c = document.createElement('canvas');
          c.width = vp.width;
          c.height = vp.height;
          const ctx = c.getContext('2d')!;
          await pjPage.render({ canvasContext: ctx, viewport: vp }).promise;

          for (const a of pageAnnots) {
            const ax = (a.xPct / 100) * c.width;
            const ay = (a.yPct / 100) * c.height;
            if (a.kind === 'text') {
              ctx.fillStyle = a.color;
              ctx.font = `bold ${a.size * 2}px Helvetica, sans-serif`;
              ctx.fillText(a.text, ax, ay + a.size * 2);
            } else {
              const rw = (a.wPct / 100) * c.width;
              const rh = (a.hPct / 100) * c.height;
              ctx.fillStyle = a.kind === 'redact' ? '#000000' : 'rgba(253, 224, 71, 0.45)';
              ctx.fillRect(ax, ay, rw, rh);
            }
          }
          if (watermark.trim()) {
            ctx.save();
            ctx.translate(c.width * 0.5, c.height * 0.5);
            ctx.rotate((-35 * Math.PI) / 180);
            ctx.fillStyle = 'rgba(128,128,140,0.22)';
            ctx.font = 'bold 84px Helvetica, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(watermark, 0, 0);
            ctx.restore();
          }
          const pngAb = await new Promise<ArrayBuffer>((res, rej) =>
            c.toBlob((b) => (b ? b.arrayBuffer().then(res) : rej(new Error('Rasterize failed'))), 'image/png'),
          );
          const img = await out.embedPng(pngAb);
          const outPage = out.addPage([baseVp.width, baseVp.height]);
          outPage.drawImage(img, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
          continue;
        }

        const [p] = await out.copyPages(src, [node.origIndex]);
        const baseRot = p.getRotation().angle;
        p.setRotation(degrees((baseRot + node.rotation) % 360));
        const { width, height } = p.getSize();

        for (const a of pageAnnots) {
          const x = (a.xPct / 100) * width;
          const yFromTop = (a.yPct / 100) * height;
          if (a.kind === 'text') {
            p.drawText(safeText(a.text), {
              x,
              y: height - yFromTop - a.size,
              size: a.size,
              font,
              color: hexToRgb(a.color),
            });
          } else {
            const rw = (a.wPct / 100) * width;
            const rh = (a.hPct / 100) * height;
            p.drawRectangle({
              x,
              y: height - yFromTop - rh,
              width: rw,
              height: rh,
              color: rgb(0.99, 0.88, 0.28),
              opacity: 0.45,
            });
          }
        }

        if (watermark.trim()) {
          p.drawText(safeText(watermark), {
            x: width * 0.18,
            y: height * 0.45,
            size: 42,
            font,
            color: rgb(0.5, 0.5, 0.55),
            opacity: 0.22,
            rotate: degrees(35),
          });
        }
        out.addPage(p);
      }

      const saved = await out.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), file.name.replace(/\.pdf$/i, '') + '-edited.pdf');
    } finally {
      setBusy(false);
    }
  };

  if (!file) {
    const loadSamplePdf = async () => {
      const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
      const doc = await PDFDocument.create();
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      ['Page 1 - Executive Summary', 'Page 2 - Appendix'].forEach((title, idx) => {
        const p = doc.addPage([595, 842]);
        p.drawText(title, { x: 54, y: 760, size: 22, font, color: rgb(0.12, 0.14, 0.2) });
        p.drawText(`PaperDesk Sample PDF (${idx + 1}/2) - Click anywhere to annotate, highlight, or redact.`, {
          x: 54,
          y: 720,
          size: 11,
          font,
          color: rgb(0.35, 0.35, 0.4),
        });
      });
      const bytes = await doc.save();
      loadPdf(new File([new Uint8Array(bytes)], 'paperdesk-sample.pdf', { type: 'application/pdf' }));
    };
    return (
      <div className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-12 text-center min-h-[360px] space-y-3">
        <FileText className="w-10 h-10 text-[var(--brand-accent)]" />
        <div className="text-base font-bold">Drop a PDF to open Visual PDF Editor &amp; Studio</div>
        <div className="text-xs opacity-65">Reorder, rotate, delete pages, add text, highlight, redact sensitive areas &amp; watermark locally.</div>
        <div className="flex flex-wrap gap-2 pt-2">
          <label className="btn-primary px-4 py-2 rounded-xl font-bold cursor-pointer">
            Choose PDF
            <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && loadPdf(e.target.files[0])} />
          </label>
          <button type="button" onClick={loadSamplePdf} className="btn-paper px-4 py-2 rounded-xl bg-[var(--surface)] font-semibold">
            Try Sample PDF
          </button>
        </div>
      </div>
    );
  }

  const pageAnnots = currentPage ? annotations.filter((a) => a.pageId === currentPage.origIndex) : [];

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--edge)]">
        <div className="flex items-center gap-2">
          <span className="font-bold truncate max-w-xs">{file.name}</span>
          <span className="font-mono opacity-65">{pages.length} pages · {annotations.length} edits</span>
        </div>
        <div className="flex items-center gap-2">
          <label className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] cursor-pointer inline-flex items-center gap-1.5 font-semibold">
            <Upload className="w-3.5 h-3.5" /> Open Another PDF
            <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && loadPdf(e.target.files[0])} />
          </label>
          <button type="button" disabled={busy} onClick={exportEditedPdf} className="btn-primary px-4 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 disabled:opacity-50">
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            Export Edited PDF
          </button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-[var(--brand-accent)] font-semibold py-4">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading PDF pages...
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[210px_minmax(0,1fr)_280px] gap-4 items-start">
        {/* LEFT: Page Rail */}
        <div className="space-y-2 max-h-[70vh] overflow-y-auto p-2.5 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          {pages.map((p, idx) => (
            <div
              key={`${p.origIndex}-${idx}`}
              onClick={() => setSelectedIdx(idx)}
              className={`p-2 rounded-xl border cursor-pointer transition ${
                selectedIdx === idx ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/10' : 'border-[var(--edge)] bg-[var(--surface)]'
              }`}
            >
              <div className="relative flex justify-center bg-white rounded overflow-hidden border border-[var(--edge)]">
                <img src={p.thumbUrl} alt={`Page ${idx + 1}`} className="max-h-28 object-contain" style={{ transform: `rotate(${p.rotation}deg)` }} />
              </div>
              <div className="flex items-center justify-between mt-1.5">
                <span className="font-mono font-bold text-[11px]">Pg {idx + 1}</span>
                <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                  <button type="button" disabled={idx === 0} onClick={() => movePage(idx, -1)} className="p-1 rounded hover:bg-black/5 disabled:opacity-20 disabled:pointer-events-none"><ArrowUp className="w-3 h-3" /></button>
                  <button type="button" disabled={idx === pages.length - 1} onClick={() => movePage(idx, 1)} className="p-1 rounded hover:bg-black/5 disabled:opacity-20 disabled:pointer-events-none"><ArrowDown className="w-3 h-3" /></button>
                  <button type="button" onClick={() => rotatePage(idx)} className="p-1 rounded hover:bg-black/5"><RotateCw className="w-3 h-3" /></button>
                  <button type="button" disabled={pages.length <= 1} onClick={() => deletePage(idx)} className="p-1 rounded hover:text-rose-500 disabled:opacity-20"><Trash2 className="w-3 h-3" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* CENTER: Interactive Page Canvas */}
        <div className="rounded-2xl border border-[var(--edge)] bg-zinc-950 p-4 flex justify-center overflow-auto min-h-[500px] max-h-[75vh]">
          {hiResUrl ? (
            <div className="relative inline-block cursor-crosshair select-none shadow-2xl" onClick={handleStageClick}>
              <img src={hiResUrl} alt="Active Page" className="max-h-[68vh] w-auto block rounded" />
              {pageAnnots.map((a) => (
                <div
                  key={a.id}
                  style={{
                    left: `${a.xPct}%`,
                    top: `${a.yPct}%`,
                    width: a.kind === 'text' ? 'auto' : `${a.wPct}%`,
                    height: a.kind === 'text' ? 'auto' : `${a.hPct}%`,
                    color: a.color,
                    fontSize: `${a.size}px`,
                    backgroundColor:
                      a.kind === 'redact' ? '#111115' : a.kind === 'highlight' ? 'rgba(253, 224, 71, 0.5)' : 'transparent',
                  }}
                  className="absolute font-bold pointer-events-none leading-none"
                >
                  {a.kind === 'text' ? a.text : ''}
                </div>
              ))}
              {watermark.trim() && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="-rotate-35 text-3xl font-black text-zinc-500/30 uppercase tracking-widest">{watermark}</span>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* RIGHT: Annotation Tools */}
        <div className="space-y-3 p-3.5 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          <div className="font-bold">Click Page to Place Edit</div>
          <div className="grid grid-cols-3 gap-1.5">
            {([
              ['text', 'Text', Type],
              ['highlight', 'Highlight', Highlighter],
              ['redact', 'Redact', Square],
            ] as const).map(([id, lbl, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setToolKind(id)}
                className={`py-2 rounded-xl border font-semibold inline-flex flex-col items-center gap-1 ${
                  toolKind === id ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{lbl}</span>
              </button>
            ))}
          </div>

          {toolKind === 'text' ? (
            <div className="space-y-2">
              <input value={textDraft} onChange={(e) => setTextDraft(e.target.value)} placeholder="Annotation text..." className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)]" />
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5"><span>Size</span><input type="number" min={8} max={48} value={textSize} onChange={(e) => setTextSize(Number(e.target.value))} className="w-16 px-2 py-1 rounded border border-[var(--edge)] bg-[var(--surface)] font-mono" /></label>
                <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="w-8 h-7 rounded border border-[var(--edge)]" />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <NumericSlider
                compact
                label="Box Width"
                value={boxW}
                min={5}
                max={80}
                step={1}
                unit="%"
                onChange={setBoxW}
              />
              <NumericSlider
                compact
                label="Box Height"
                value={boxH}
                min={2}
                max={40}
                step={1}
                unit="%"
                onChange={setBoxH}
              />
            </div>
          )}

          <div className="pt-2 border-t border-[var(--edge)] space-y-1.5">
            <span className="font-semibold opacity-75 block">All-Page Watermark</span>
            <input value={watermark} onChange={(e) => setWatermark(e.target.value)} placeholder="e.g. CONFIDENTIAL" className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)]" />
          </div>

          {pageAnnots.length > 0 && (
            <div className="pt-2 border-t border-[var(--edge)] space-y-1.5 max-h-40 overflow-y-auto">
              <div className="font-semibold opacity-75">Edits on Page {selectedIdx + 1}</div>
              {pageAnnots.map((a) => (
                <div key={a.id} className="flex items-center justify-between px-2.5 py-1 rounded-lg border border-[var(--edge)] bg-[var(--surface)]">
                  <span className="truncate">{a.kind === 'text' ? a.text : a.kind.toUpperCase()}</span>
                  <button type="button" onClick={() => setAnnotations((prev) => prev.filter((x) => x.id !== a.id))} className="text-rose-500 p-0.5"><Trash2 className="w-3 h-3" /></button>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              currentPage &&
              setAnnotations((prev) => [
                ...prev,
                { id: String(Date.now()), pageId: currentPage.origIndex, kind: toolKind, xPct: 12, yPct: 12, wPct: boxW, hPct: boxH, text: textDraft, color: textColor, size: textSize },
              ])
            }
            className="btn-paper w-full py-1.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add to Top-Left
          </button>
        </div>
      </div>
    </div>
  );
}
