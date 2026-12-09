import { useState } from 'react';
import {
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  Download,
  FileImage,
  Images,
  Loader2,
  RotateCw,
  Tags,
  Trash2,
  Upload,
} from 'lucide-react';
import { getPdfJs } from '../lib/pdfWorker';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { PdfSinglePagePreview, PdfThumb, renderPdfThumbnails } from '../components/PdfPagePreviews';

export type PdfProMode = 'rotate' | 'pdf-to-img' | 'img-to-pdf' | 'pdf-to-text' | 'metadata';

interface PageSlot {
  origIdx: number;
  thumbUrl: string;
  rotation: number;
  deleted: boolean;
}

export default function PdfProTools({ mode }: { mode: PdfProMode }) {
  const [file, setFile] = useState<File | null>(null);
  const [imgFiles, setImgFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingThumbs, setLoadingThumbs] = useState(false);
  const [textOut, setTextOut] = useState('');
  const [meta, setMeta] = useState({ title: '', author: '', subject: '', pages: 0 });
  const [slots, setSlots] = useState<PageSlot[]>([]);
  const [previewThumbs, setPreviewThumbs] = useState<PdfThumb[]>([]);
  const [msg, setMsg] = useState('');

  const onSelectPdf = async (f: File) => {
    setFile(f);
    setMsg('');
    setTextOut('');
    setLoadingThumbs(true);
    try {
      const { thumbs, totalPages } = await renderPdfThumbnails(f, 40, 0.36);
      setPreviewThumbs(thumbs);
      if (mode === 'rotate') {
        setSlots(
          thumbs.map((t) => ({
            origIdx: t.pageNumber - 1,
            thumbUrl: t.dataUrl,
            rotation: 0,
            deleted: false,
          })),
        );
      }
      if (mode === 'metadata') {
        const { PDFDocument } = await import('pdf-lib');
        const doc = await PDFDocument.load(await f.arrayBuffer());
        setMeta({
          title: doc.getTitle() ?? '',
          author: doc.getAuthor() ?? '',
          subject: doc.getSubject() ?? '',
          pages: totalPages,
        });
      }
    } finally {
      setLoadingThumbs(false);
    }
  };

  const moveSlot = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slots.length) return;
    const copy = [...slots];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setSlots(copy);
  };

  const runPdfToImages = async () => {
    if (!file) return;
    setBusy(true);
    setMsg('');
    try {
      const pdfjs = await getPdfJs();
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const vp = page.getViewport({ scale: 2 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
        const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'));
        zip.file(`page_${String(p).padStart(3, '0')}.png`, blob);
      }
      const out = await zip.generateAsync({ type: 'blob' });
      triggerDownload(out, file.name.replace(/\.pdf$/i, '') + '_images.zip');
      setMsg(`Exported ${doc.numPages} PNG pages inside ZIP.`);
    } finally {
      setBusy(false);
    }
  };

  const runImagesToPdf = async () => {
    if (imgFiles.length === 0) return;
    setBusy(true);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const pdf = await PDFDocument.create();
      for (const f of imgFiles) {
        const bytes = await f.arrayBuffer();
        const isPng = f.type === 'image/png' || f.name.toLowerCase().endsWith('.png');
        const img = isPng ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
        const page = pdf.addPage([img.width, img.height]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      }
      const saved = await pdf.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'images_bundle.pdf');
      setMsg(`Created ${imgFiles.length}-page PDF.`);
    } finally {
      setBusy(false);
    }
  };

  const runExtractText = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const pdfjs = await getPdfJs();
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const chunks: string[] = [];
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const content = await page.getTextContent();
        const line = content.items.map((it) => ('str' in it ? it.str : '')).join(' ');
        chunks.push(`--- Page ${p} ---\n${line}`);
      }
      setTextOut(chunks.join('\n\n'));
    } finally {
      setBusy(false);
    }
  };

  const runSaveRotated = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument, degrees } = await import('pdf-lib');
      const src = await PDFDocument.load(await file.arrayBuffer());
      const out = await PDFDocument.create();
      const activeSlots = slots.filter((s) => !s.deleted);
      const copied = await out.copyPages(src, activeSlots.map((s) => s.origIdx));
      copied.forEach((page, i) => {
        const rot = activeSlots[i].rotation;
        if (rot) page.setRotation(degrees((page.getRotation().angle + rot) % 360));
        out.addPage(page);
      });
      const saved = await out.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'organized.pdf');
      setMsg(`Saved ${activeSlots.length} reordered/rotated pages.`);
    } finally {
      setBusy(false);
    }
  };

  const runSaveMetadata = async (stripAll: boolean) => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(await file.arrayBuffer());
      doc.setTitle(stripAll ? '' : meta.title);
      doc.setAuthor(stripAll ? '' : meta.author);
      doc.setSubject(stripAll ? '' : meta.subject);
      if (stripAll) {
        doc.setCreator('');
        doc.setProducer('');
      }
      const saved = await doc.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'updated_metadata.pdf');
      setMsg(stripAll ? 'All metadata stripped for privacy.' : 'Metadata updated.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {mode === 'img-to-pdf' ? (
        <>
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-7 cursor-pointer transition">
            <Images className="w-7 h-7 text-rose-500 mb-2" />
            <span className="text-sm font-semibold">
              {imgFiles.length ? `${imgFiles.length} images selected` : 'Select JPG or PNG images'}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && setImgFiles(Array.from(e.target.files))}
            />
          </label>
          {imgFiles.length > 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2.5">
                {imgFiles.map((f, i) => (
                  <img key={f.name + i} src={URL.createObjectURL(f)} alt={f.name} className="h-24 w-full object-cover rounded-xl border border-zinc-300" />
                ))}
              </div>
              <button disabled={busy} onClick={runImagesToPdf} className="btn-3d inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                Build &amp; Download PDF
              </button>
            </div>
          )}
        </>
      ) : (
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-7 cursor-pointer transition">
          <Upload className="w-7 h-7 text-rose-500 mb-2" />
          <span className="text-sm font-semibold">{file ? file.name : 'Select a PDF file'}</span>
          <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && onSelectPdf(e.target.files[0])} />
        </label>
      )}

      {loadingThumbs && (
        <div className="flex items-center gap-2 text-xs text-indigo-500"><Loader2 className="w-4 h-4 animate-spin" /> Rendering live PDF page thumbnails...</div>
      )}

      {mode === 'pdf-to-img' && file && (
        <div className="space-y-4">
          {previewThumbs.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-8 gap-2.5">
              {previewThumbs.map((t) => (
                <div key={t.pageNumber} className="p-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-center text-[10px]">
                  <img src={t.dataUrl} alt={`P${t.pageNumber}`} className="w-full rounded bg-white" />
                  <div className="mt-1 font-semibold">Page {t.pageNumber}</div>
                </div>
              ))}
            </div>
          )}
          <button disabled={busy} onClick={runPdfToImages} className="btn-3d inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileImage className="w-4 h-4" />}
            Render All Pages to PNG (ZIP)
          </button>
        </div>
      )}

      {mode === 'pdf-to-text' && file && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 flex justify-center">
            <PdfSinglePagePreview file={file} pageNumber={1} scale={0.65} />
          </div>
          <div className="lg:col-span-8 space-y-3">
            <button disabled={busy} onClick={runExtractText} className="btn-3d inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <AlignLeft className="w-4 h-4" />}
              Extract All Text
            </button>
            {textOut && (
              <textarea readOnly value={textOut} rows={12} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono text-xs" />
            )}
          </div>
        </div>
      )}

      {mode === 'rotate' && file && slots.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {slots.map((slot, idx) => (
              <div
                key={slot.origIdx}
                className={`p-2.5 rounded-xl border-2 text-xs space-y-2 transition ${
                  slot.deleted ? 'opacity-35 border-rose-500' : 'border-zinc-300 dark:border-zinc-700'
                }`}
              >
                <div className="aspect-[3/4] flex items-center justify-center overflow-hidden rounded bg-zinc-100 dark:bg-zinc-900">
                  <img
                    src={slot.thumbUrl}
                    alt={`Page ${slot.origIdx + 1}`}
                    style={{ transform: `rotate(${slot.rotation}deg)` }}
                    className="max-h-full max-w-full object-contain transition-transform duration-150 bg-white shadow-xs"
                  />
                </div>
                <div className="font-bold flex justify-between text-[11px]">
                  <span>P.{slot.origIdx + 1}</span>
                  <span className="text-indigo-500">{slot.rotation}°</span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  <button onClick={() => moveSlot(idx, -1)} title="Move Left" className="py-1 rounded border border-zinc-300 dark:border-zinc-700 flex justify-center"><ArrowLeft className="w-3 h-3" /></button>
                  <button onClick={() => moveSlot(idx, 1)} title="Move Right" className="py-1 rounded border border-zinc-300 dark:border-zinc-700 flex justify-center"><ArrowRight className="w-3 h-3" /></button>
                  <button
                    onClick={() => setSlots((p) => p.map((s, i) => (i === idx ? { ...s, rotation: (s.rotation + 90) % 360 } : s)))}
                    title="Rotate 90°"
                    className="py-1 rounded border border-zinc-300 dark:border-zinc-700 flex justify-center"
                  >
                    <RotateCw className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => setSlots((p) => p.map((s, i) => (i === idx ? { ...s, deleted: !s.deleted } : s)))}
                    title="Delete Page"
                    className="py-1 rounded border border-zinc-300 dark:border-zinc-700 hover:text-rose-500 flex justify-center"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button disabled={busy} onClick={runSaveRotated} className="btn-3d inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold">
            <Download className="w-4 h-4" /> Save Organized PDF
          </button>
        </div>
      )}

      {mode === 'metadata' && file && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 flex justify-center">
            <PdfSinglePagePreview file={file} pageNumber={1} scale={0.6} />
          </div>
          <div className="lg:col-span-8 space-y-3 max-w-lg text-xs">
            <div className="text-zinc-500 flex items-center gap-1.5"><Tags className="w-3.5 h-3.5" /> {meta.pages} pages loaded</div>
            <input value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} placeholder="Title" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
            <input value={meta.author} onChange={(e) => setMeta({ ...meta, author: e.target.value })} placeholder="Author" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
            <input value={meta.subject} onChange={(e) => setMeta({ ...meta, subject: e.target.value })} placeholder="Subject" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
            <div className="flex gap-2">
              <button onClick={() => runSaveMetadata(false)} className="btn-3d px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold">Save Metadata</button>
              <button onClick={() => runSaveMetadata(true)} className="btn-3d px-4 py-2 rounded-xl bg-rose-200 text-zinc-900 font-bold">Strip All Metadata</button>
            </div>
          </div>
        </div>
      )}

      {msg && <p className="text-xs text-emerald-500 font-bold">{msg}</p>}
    </div>
  );
}
