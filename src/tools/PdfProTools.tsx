import { useEffect, useState } from 'react';
import {
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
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
import {
  ToolDropzone,
  ToolSectionCard,
  ToolSplitLayout,
  ToolStageLayout,
} from '../components/ToolWorkspace';

export type PdfProMode = 'rotate' | 'pdf-to-img' | 'img-to-pdf' | 'pdf-to-text' | 'metadata';

interface PageSlot {
  origIdx: number;
  thumbUrl: string;
  rotation: number;
  deleted: boolean;
}

async function imageFileToPngBytes(file: File): Promise<Uint8Array> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not decode image "${file.name}"`));
      el.src = url;
    });
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    c.getContext('2d')!.drawImage(img, 0, 0);
    const blob = await new Promise<Blob>((res, rej) =>
      c.toBlob((b) => (b ? res(b) : rej(new Error('PNG conversion failed'))), 'image/png'),
    );
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function PdfProTools({
  mode,
  initialFile,
}: {
  mode: PdfProMode;
  initialFile?: File | null;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [imgFiles, setImgFiles] = useState<File[]>([]);
  const [imgPreviews, setImgPreviews] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingThumbs, setLoadingThumbs] = useState(false);
  const [textOut, setTextOut] = useState('');
  const [copiedText, setCopiedText] = useState(false);
  const [meta, setMeta] = useState({ title: '', author: '', subject: '', pages: 0 });
  const [slots, setSlots] = useState<PageSlot[]>([]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [previewThumbs, setPreviewThumbs] = useState<PdfThumb[]>([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const urls = imgFiles.map((f) => URL.createObjectURL(f));
    setImgPreviews(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [imgFiles]);

  const onSelectPdf = async (f: File) => {
    setFile(f);
    setMsg('');
    setError('');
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
        const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
        setMeta({
          title: doc.getTitle() ?? '',
          author: doc.getAuthor() ?? '',
          subject: doc.getSubject() ?? '',
          pages: totalPages,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load PDF file.');
    } finally {
      setLoadingThumbs(false);
    }
  };

  useEffect(() => {
    if (!initialFile) return;
    if (mode === 'img-to-pdf' && initialFile.type.startsWith('image/')) {
      setImgFiles((prev) => (prev.length === 0 ? [initialFile] : prev));
    } else if (mode !== 'img-to-pdf' && initialFile.name.toLowerCase().endsWith('.pdf')) {
      void onSelectPdf(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile, mode]);

  const moveSlot = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slots.length) return;
    const copy = [...slots];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setSlots(copy);
  };

  const reorderSlot = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= slots.length || toIdx >= slots.length) return;
    setSlots((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const runPdfToImages = async () => {
    if (!file) return;
    setBusy(true);
    setMsg('');
    setError('');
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to render PDF pages.');
    } finally {
      setBusy(false);
    }
  };

  const runImagesToPdf = async () => {
    if (imgFiles.length === 0) return;
    setBusy(true);
    setMsg('');
    setError('');
    try {
      const { PDFDocument } = await import('pdf-lib');
      const pdf = await PDFDocument.create();
      for (const f of imgFiles) {
        const isPng = f.type === 'image/png' || f.name.toLowerCase().endsWith('.png');
        const isJpg = f.type === 'image/jpeg' || /\.(jpe?g)$/i.test(f.name);
        const img = isPng
          ? await pdf.embedPng(await f.arrayBuffer())
          : isJpg
            ? await pdf.embedJpg(await f.arrayBuffer())
            : await pdf.embedPng(await imageFileToPngBytes(f));
        const page = pdf.addPage([img.width, img.height]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      }
      const saved = await pdf.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'images_bundle.pdf');
      setMsg(`Created ${imgFiles.length}-page PDF.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to build PDF from images.');
    } finally {
      setBusy(false);
    }
  };

  const runExtractText = async () => {
    if (!file) return;
    setBusy(true);
    setMsg('');
    setError('');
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract text from PDF.');
    } finally {
      setBusy(false);
    }
  };

  const runSaveRotated = async () => {
    if (!file) return;
    const activeSlots = slots.filter((s) => !s.deleted);
    if (activeSlots.length === 0) {
      setError('Keep at least 1 page before saving.');
      return;
    }
    setBusy(true);
    setMsg('');
    setError('');
    try {
      const { PDFDocument, degrees } = await import('pdf-lib');
      const src = await PDFDocument.load(await file.arrayBuffer());
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, activeSlots.map((s) => s.origIdx));
      copied.forEach((page, i) => {
        const rot = activeSlots[i].rotation;
        if (rot) page.setRotation(degrees((page.getRotation().angle + rot) % 360));
        out.addPage(page);
      });
      const saved = await out.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'organized.pdf');
      setMsg(`Saved ${activeSlots.length} reordered/rotated pages.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save organized PDF.');
    } finally {
      setBusy(false);
    }
  };

  const runSaveMetadata = async (stripAll: boolean) => {
    if (!file) return;
    setBusy(true);
    setMsg('');
    setError('');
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update PDF metadata.');
    } finally {
      setBusy(false);
    }
  };

  const pdfDropzone = (
    <ToolDropzone
      compact={Boolean(file)}
      accept=".pdf"
      icon={<Upload className="w-6 h-6 text-rose-500" />}
      title={file ? file.name : 'Select a PDF file'}
      subtitle={file ? `${(file.size / 1024).toFixed(1)} KB · Click or drop another PDF` : 'Runs 100% locally in your browser'}
      onFiles={(list) => list[0] && void onSelectPdf(list[0])}
    />
  );

  const statusBlock = (
    <>
      {error && <p className="text-xs text-rose-500 font-bold">{error}</p>}
      {msg && <p className="text-xs text-emerald-500 font-bold">{msg}</p>}
    </>
  );

  if (mode === 'img-to-pdf') {
    return (
      <ToolStageLayout
        topBar={
          <ToolDropzone
            compact={imgFiles.length > 0}
            accept="image/*"
            multiple
            icon={<Images className="w-6 h-6 text-rose-500" />}
            title={imgFiles.length ? `${imgFiles.length} image(s) queued` : 'Select JPG, PNG, WebP, or GIF images'}
            subtitle="Combines images in order into a single multi-page PDF"
            onFiles={(list) => setImgFiles(list)}
          />
        }
        stage={
          imgFiles.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {imgFiles.map((f, i) => (
                <div key={f.name + i} className="p-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] space-y-1.5">
                  <img src={imgPreviews[i]} alt={f.name} className="h-28 w-full object-cover rounded-lg bg-white" />
                  <div className="text-[10px] font-semibold truncate opacity-75">
                    #{i + 1} {f.name}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="min-h-[160px] flex flex-col items-center justify-center text-center opacity-60">
              <Images className="w-7 h-7 mb-2 opacity-50" />
              <p className="font-semibold">Selected images appear here</p>
              <p className="text-[11px] mt-1">Drop multiple photos above to bundle them into one PDF.</p>
            </div>
          )
        }
        controls={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="opacity-70">{imgFiles.length} image(s) ready to bundle</span>
            <button
              type="button"
              disabled={busy || imgFiles.length === 0}
              onClick={runImagesToPdf}
              className="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-45"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Build &amp; Download PDF
            </button>
            {statusBlock}
          </div>
        }
      />
    );
  }

  if (mode === 'pdf-to-img') {
    return (
      <ToolStageLayout
        topBar={pdfDropzone}
        stage={
          loadingThumbs ? (
            <div className="min-h-[160px] flex items-center justify-center gap-2 text-xs text-[var(--brand-accent)]">
              <Loader2 className="w-4 h-4 animate-spin" /> Rendering live PDF page thumbnails...
            </div>
          ) : previewThumbs.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-8 gap-2.5">
              {previewThumbs.map((t) => (
                <div key={t.pageNumber} className="p-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-center text-[10px]">
                  <img src={t.dataUrl} alt={`P${t.pageNumber}`} className="w-full rounded bg-white" />
                  <div className="mt-1 font-semibold">Page {t.pageNumber}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="min-h-[160px] flex flex-col items-center justify-center text-center opacity-60">
              <FileImage className="w-7 h-7 mb-2 opacity-50" />
              <p className="font-semibold">PDF Page Gallery</p>
              <p className="text-[11px] mt-1">Select a PDF above to preview pages and export crisp 2× PNGs as a ZIP.</p>
            </div>
          )
        }
        controls={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="opacity-70">{previewThumbs.length ? `${previewThumbs.length} page(s) ready at 2× PNG resolution` : 'Upload a PDF to begin'}</span>
            <button
              type="button"
              disabled={busy || !file}
              onClick={runPdfToImages}
              className="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-45"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileImage className="w-4 h-4" />}
              Render All Pages to PNG (ZIP)
            </button>
            {statusBlock}
          </div>
        }
      />
    );
  }

  if (mode === 'rotate') {
    return (
      <ToolStageLayout
        topBar={pdfDropzone}
        stage={
          loadingThumbs ? (
            <div className="min-h-[180px] flex items-center justify-center gap-2 text-xs text-[var(--brand-accent)]">
              <Loader2 className="w-4 h-4 animate-spin" /> Rendering live PDF page thumbnails...
            </div>
          ) : slots.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {slots.map((slot, idx) => (
                <div
                  key={slot.origIdx}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx !== null) reorderSlot(dragIdx, idx);
                    setDragIdx(null);
                  }}
                  onDragEnd={() => setDragIdx(null)}
                  className={`p-2.5 rounded-xl border-2 text-xs space-y-2 transition cursor-grab active:cursor-grabbing ${
                    slot.deleted
                      ? 'opacity-35 border-rose-500'
                      : dragIdx === idx
                        ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/10 scale-[0.98]'
                        : 'border-[var(--edge-strong)] bg-[var(--surface)]'
                  }`}
                >
                  <div className="aspect-[3/4] flex items-center justify-center overflow-hidden rounded bg-[var(--paper-2)]">
                    <img
                      src={slot.thumbUrl}
                      alt={`Page ${slot.origIdx + 1}`}
                      style={{ transform: `rotate(${slot.rotation}deg)` }}
                      className="max-h-full max-w-full object-contain transition-transform duration-150 bg-white shadow-xs pointer-events-none"
                    />
                  </div>
                  <div className="font-bold flex justify-between text-[11px] tabular-nums">
                    <span>#{idx + 1} (P.{slot.origIdx + 1})</span>
                    <span className="text-[var(--brand-accent)]">{slot.rotation}°</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    <button type="button" onClick={() => moveSlot(idx, -1)} title="Move Left" className="py-1 rounded border border-[var(--edge-strong)] flex justify-center"><ArrowLeft className="w-3 h-3" /></button>
                    <button type="button" onClick={() => moveSlot(idx, 1)} title="Move Right" className="py-1 rounded border border-[var(--edge-strong)] flex justify-center"><ArrowRight className="w-3 h-3" /></button>
                    <button
                      type="button"
                      onClick={() => setSlots((p) => p.map((s, i) => (i === idx ? { ...s, rotation: (s.rotation + 90) % 360 } : s)))}
                      title="Rotate 90°"
                      className="py-1 rounded border border-[var(--edge-strong)] flex justify-center"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlots((p) => p.map((s, i) => (i === idx ? { ...s, deleted: !s.deleted } : s)))}
                      title={slot.deleted ? 'Restore Page' : 'Delete Page'}
                      className="py-1 rounded border border-[var(--edge-strong)] hover:text-rose-500 flex justify-center"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="min-h-[180px] flex flex-col items-center justify-center text-center opacity-60">
              <RotateCw className="w-7 h-7 mb-2 opacity-50" />
              <p className="font-semibold">Drag-and-Drop Page Organizer</p>
              <p className="text-[11px] mt-1">Load a PDF above to reorder, rotate, or delete individual pages visually.</p>
            </div>
          )
        }
        controls={
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="opacity-70">Drag any page card above to reorder, or use arrows to fine-tune.</span>
              <div className="flex flex-wrap gap-2">
                {slots.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSlots((p) => p.map((s) => ({ ...s, rotation: (s.rotation + 90) % 360 })))}
                    className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--paper-2)] font-semibold inline-flex items-center gap-1"
                  >
                    <RotateCw className="w-3.5 h-3.5" /> Rotate All +90°
                  </button>
                )}
                {slots.some((s) => s.deleted) && (
                  <button
                    type="button"
                    onClick={() => setSlots((p) => p.map((s) => ({ ...s, deleted: false })))}
                    className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--paper-2)] font-semibold"
                  >
                    Restore Deleted
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy || !file || slots.length === 0}
                  onClick={runSaveRotated}
                  className="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-45"
                >
                  <Download className="w-4 h-4" /> Save Organized PDF ({slots.filter((s) => !s.deleted).length} pages)
                </button>
              </div>
            </div>
            {statusBlock}
          </div>
        }
      />
    );
  }

  if (mode === 'pdf-to-text') {
    return (
      <ToolSplitLayout
        ratio="4-8"
        topBar={pdfDropzone}
        controls={
          <ToolSectionCard muted title="Page 1 Preview">
            {file ? (
              <div className="flex justify-center">
                <PdfSinglePagePreview file={file} pageNumber={1} scale={0.62} />
              </div>
            ) : (
              <p className="text-[11px] opacity-60 py-10 text-center">Upload a PDF above to preview page 1.</p>
            )}
          </ToolSectionCard>
        }
        preview={
          <ToolSectionCard
            title="Extracted Text"
            actions={
              <>
                <button
                  type="button"
                  disabled={busy || !file}
                  onClick={runExtractText}
                  className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold disabled:opacity-45"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <AlignLeft className="w-3.5 h-3.5" />}
                  Extract All Text
                </button>
                {textOut && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(textOut).catch(() => {});
                        setCopiedText(true);
                        window.setTimeout(() => setCopiedText(false), 1400);
                      }}
                      className="btn-paper inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--paper-2)] text-xs font-semibold"
                    >
                      {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedText ? 'Copied!' : 'Copy Text'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        file &&
                        triggerDownload(
                          new Blob([textOut], { type: 'text/plain;charset=utf-8' }),
                          file.name.replace(/\.pdf$/i, '') + '.txt',
                        )
                      }
                      className="btn-paper inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--paper-2)] text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" /> .txt
                    </button>
                  </>
                )}
              </>
            }
          >
            <textarea
              readOnly
              value={textOut}
              rows={13}
              placeholder="Click Extract All Text after selecting a PDF..."
              className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono text-xs"
            />
            {statusBlock}
          </ToolSectionCard>
        }
      />
    );
  }

  // Metadata editor mode
  return (
    <ToolSplitLayout
      ratio="4-8"
      topBar={pdfDropzone}
      controls={
        <ToolSectionCard muted title="Page 1 Preview">
          {file ? (
            <div className="flex justify-center">
              <PdfSinglePagePreview file={file} pageNumber={1} scale={0.6} />
            </div>
          ) : (
            <p className="text-[11px] opacity-60 py-10 text-center">Upload a PDF above to inspect &amp; edit properties.</p>
          )}
        </ToolSectionCard>
      }
      preview={
        <ToolSectionCard
          title="PDF Metadata Properties"
          subtitle={file ? `${meta.pages} page(s) loaded` : 'Edit Title, Author, Subject or strip all hidden properties'}
        >
          <div className="space-y-3">
            <div className="opacity-70 flex items-center gap-1.5"><Tags className="w-3.5 h-3.5" /> {meta.pages} pages loaded</div>
            <label className="block space-y-1">
              <span className="font-semibold opacity-75">Title</span>
              <input value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} placeholder="Title" className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold opacity-75">Author</span>
              <input value={meta.author} onChange={(e) => setMeta({ ...meta, author: e.target.value })} placeholder="Author" className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold opacity-75">Subject</span>
              <input value={meta.subject} onChange={(e) => setMeta({ ...meta, subject: e.target.value })} placeholder="Subject" className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" />
            </label>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" disabled={busy || !file} onClick={() => runSaveMetadata(false)} className="btn-primary px-4 py-2 rounded-xl font-bold disabled:opacity-45">Save Metadata</button>
              <button type="button" disabled={busy || !file} onClick={() => runSaveMetadata(true)} className="btn-paper px-4 py-2 rounded-xl bg-rose-200 text-zinc-900 font-bold disabled:opacity-45">Strip All Metadata</button>
            </div>
            {statusBlock}
          </div>
        </ToolSectionCard>
      }
    />
  );
}
