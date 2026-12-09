import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Download, Layers, Loader2, Scissors, Trash2, Upload } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { PdfThumb, renderPdfThumbnails } from '../components/PdfPagePreviews';

interface MergeQueueItem {
  file: File;
  thumbUrl: string;
  pageCount: number;
}

export default function PdfMergeSplitTool({
  initialTab = 'merge',
  initialFile,
}: {
  initialTab?: 'merge' | 'split';
  initialFile?: File | null;
}) {
  const [tab, setTab] = useState<'merge' | 'split'>(initialTab);
  const [mergeItems, setMergeItems] = useState<MergeQueueItem[]>([]);
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [splitThumbs, setSplitThumbs] = useState<PdfThumb[]>([]);
  const [splitRange, setSplitRange] = useState('1-2');
  const [pageCount, setPageCount] = useState<number>(0);
  const [loadingThumbs, setLoadingThumbs] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const handleAddMergeFiles = async (files: FileList | null) => {
    if (!files) return;
    setLoadingThumbs(true);
    try {
      const pdfs = Array.from(files).filter((f) => f.name.toLowerCase().endsWith('.pdf'));
      const added: MergeQueueItem[] = [];
      for (const f of pdfs) {
        const { thumbs, totalPages } = await renderPdfThumbnails(f, 1, 0.28);
        added.push({ file: f, thumbUrl: thumbs[0]?.dataUrl ?? '', pageCount: totalPages });
      }
      setMergeItems((prev) => [...prev, ...added]);
    } finally {
      setLoadingThumbs(false);
    }
  };

  const moveFile = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= mergeItems.length) return;
    const copy = [...mergeItems];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setMergeItems(copy);
  };

  const runMerge = async () => {
    if (mergeItems.length < 2) return;
    setBusy(true);
    setMsg('');
    try {
      const { PDFDocument } = await import('pdf-lib');
      const outPdf = await PDFDocument.create();
      for (const item of mergeItems) {
        const bytes = await item.file.arrayBuffer();
        const src = await PDFDocument.load(bytes);
        const copied = await outPdf.copyPages(src, src.getPageIndices());
        copied.forEach((p) => outPdf.addPage(p));
      }
      const saved = await outPdf.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'merged.pdf');
      setMsg(`Merged ${mergeItems.length} PDFs (${outPdf.getPageCount()} pages).`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Merge failed');
    } finally {
      setBusy(false);
    }
  };

  const loadSplitFile = async (file: File) => {
    setSplitFile(file);
    setMsg('');
    setLoadingThumbs(true);
    try {
      const { thumbs, totalPages } = await renderPdfThumbnails(file, 40, 0.36);
      setSplitThumbs(thumbs);
      setPageCount(totalPages);
      setSplitRange(`1-${Math.min(2, totalPages)}`);
    } finally {
      setLoadingThumbs(false);
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.name.toLowerCase().endsWith('.pdf')) {
      if (initialTab === 'split') {
        loadSplitFile(initialFile);
      } else {
        setLoadingThumbs(true);
        renderPdfThumbnails(initialFile, 1, 0.28)
          .then(({ thumbs, totalPages }) => {
            setMergeItems([{ file: initialFile, thumbUrl: thumbs[0]?.dataUrl ?? '', pageCount: totalPages }]);
          })
          .finally(() => setLoadingThumbs(false));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile, initialTab]);

  const parseRange = (expr: string, max: number): number[] => {
    const indices = new Set<number>();
    for (const part of expr.split(',')) {
      const p = part.trim();
      if (!p) continue;
      if (p.includes('-')) {
        const [a, b] = p.split('-').map((n) => parseInt(n.trim(), 10));
        if (Number.isFinite(a) && Number.isFinite(b)) {
          for (let i = Math.max(1, a); i <= Math.min(max, b); i++) indices.add(i - 1);
        }
      } else {
        const n = parseInt(p, 10);
        if (Number.isFinite(n) && n >= 1 && n <= max) indices.add(n - 1);
      }
    }
    return Array.from(indices).sort((a, b) => a - b);
  };

  const selectedIndices = useMemo(() => new Set(parseRange(splitRange, pageCount || 999)), [splitRange, pageCount]);

  const togglePageSelection = (pageIdx0: number) => {
    const next = new Set(selectedIndices);
    if (next.has(pageIdx0)) next.delete(pageIdx0);
    else next.add(pageIdx0);
    const sorted = Array.from(next).sort((a, b) => a - b).map((i) => i + 1);
    setSplitRange(sorted.join(', '));
  };

  const runSplitExtract = async () => {
    if (!splitFile) return;
    setBusy(true);
    setMsg('');
    try {
      const { PDFDocument } = await import('pdf-lib');
      const src = await PDFDocument.load(await splitFile.arrayBuffer());
      const picks = parseRange(splitRange, src.getPageCount());
      if (picks.length === 0) throw new Error('Select at least 1 page.');
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, picks);
      copied.forEach((p) => out.addPage(p));
      const saved = await out.save();
      triggerDownload(
        new Blob([new Uint8Array(saved)], { type: 'application/pdf' }),
        splitFile.name.replace(/\.pdf$/i, '') + `_pages.pdf`,
      );
      setMsg(`Extracted ${picks.length} page(s).`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Split failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl border border-[var(--edge)] p-1 bg-[var(--paper-2)]">
        <button
          type="button"
          onClick={() => setTab('merge')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
            tab === 'merge' ? 'bg-[var(--brand-accent)] text-white dark:text-zinc-950' : 'opacity-70 hover:opacity-100'
          }`}
        >
          <Layers className="w-3.5 h-3.5" /> Merge PDFs
        </button>
        <button
          type="button"
          onClick={() => setTab('split')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
            tab === 'split' ? 'bg-[var(--brand-accent)] text-white dark:text-zinc-950' : 'opacity-70 hover:opacity-100'
          }`}
        >
          <Scissors className="w-3.5 h-3.5" /> Split / Extract Pages
        </button>
      </div>

      {tab === 'merge' ? (
        <div className="space-y-4">
          <label className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-6 cursor-pointer transition">
            <Upload className="w-6 h-6 text-[var(--brand-accent)] mb-1.5" />
            <span className="text-sm font-semibold">Add PDF files to merge (with Page 1 visual previews)</span>
            <input type="file" accept=".pdf" multiple className="hidden" onChange={(e) => handleAddMergeFiles(e.target.files)} />
          </label>

          {loadingThumbs && (
            <div className="flex items-center gap-2 text-xs text-[var(--brand-accent)]"><Loader2 className="w-4 h-4 animate-spin" /> Rendering PDF thumbnails...</div>
          )}

          {mergeItems.length > 0 && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {mergeItems.map((item, idx) => (
                  <div key={item.file.name + idx} className="flex items-center gap-3 p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] text-xs">
                    {item.thumbUrl && (
                      <img src={item.thumbUrl} alt="Page 1" className="w-12 h-16 object-cover rounded border border-[var(--edge)] bg-white shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-bold truncate">{idx + 1}. {item.file.name}</div>
                      <div className="opacity-65">{item.pageCount} page(s)</div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        title={idx === 0 ? 'Already at top' : 'Move up'}
                        onClick={() => moveFile(idx, -1)}
                        className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded disabled:opacity-25 disabled:pointer-events-none"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === mergeItems.length - 1}
                        title={idx === mergeItems.length - 1 ? 'Already at bottom' : 'Move down'}
                        onClick={() => moveFile(idx, 1)}
                        className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded disabled:opacity-25 disabled:pointer-events-none"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" title="Remove file" onClick={() => setMergeItems((p) => p.filter((_, i) => i !== idx))} className="p-1 hover:text-rose-500 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                disabled={busy || mergeItems.length < 2}
                onClick={runMerge}
                className="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl disabled:opacity-50 text-sm font-bold"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                Merge &amp; Download PDF
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <label className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-6 cursor-pointer transition">
            <Upload className="w-6 h-6 text-[var(--brand-accent)] mb-1.5" />
            <span className="text-sm font-semibold">{splitFile ? `${splitFile.name} (${pageCount} pages)` : 'Choose a PDF to preview & split pages'}</span>
            <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && loadSplitFile(e.target.files[0])} />
          </label>

          {loadingThumbs && (
            <div className="flex items-center gap-2 text-xs text-[var(--brand-accent)]"><Loader2 className="w-4 h-4 animate-spin" /> Rendering visual page thumbnails...</div>
          )}

          {splitFile && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  value={splitRange}
                  onChange={(e) => setSplitRange(e.target.value)}
                  placeholder="Click pages below or type e.g. 1-3, 5"
                  className="flex-1 max-w-sm px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => setSplitRange(`1-${pageCount}`)}
                  className="btn-paper px-3 py-2 rounded-xl bg-[var(--surface)] text-xs font-semibold"
                >
                  Select All
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={runSplitExtract}
                  className="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  Extract {selectedIndices.size} Page(s)
                </button>
              </div>

              {splitThumbs.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
                  {splitThumbs.map((t) => {
                    const idx0 = t.pageNumber - 1;
                    const active = selectedIndices.has(idx0);
                    return (
                      <button
                        key={t.pageNumber}
                        type="button"
                        onClick={() => togglePageSelection(idx0)}
                        className={`relative rounded-xl p-2 border-2 transition text-left ${
                          active
                            ? 'border-indigo-600 bg-indigo-500/10 ring-2 ring-indigo-500/30'
                            : 'border-zinc-300 dark:border-zinc-700 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img src={t.dataUrl} alt={`Page ${t.pageNumber}`} className="w-full rounded border border-zinc-200 bg-white" />
                        <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold">
                          <span>Page {t.pageNumber}</span>
                          {active && (
                            <span className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {msg && <p className="text-xs text-emerald-500 font-bold">{msg}</p>}
    </div>
  );
}
