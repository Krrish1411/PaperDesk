import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { getPdfJs } from '../lib/pdfWorker';

export interface PdfThumb {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

/** Renders crisp thumbnail data URLs for up to `maxPages` pages of a PDF file. */
export async function renderPdfThumbnails(
  file: File,
  maxPages = 40,
  scale = 0.42,
): Promise<{ thumbs: PdfThumb[]; totalPages: number }> {
  const pdfjs = await getPdfJs();
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
  const limit = Math.min(doc.numPages, maxPages);
  const thumbs: PdfThumb[] = [];

  for (let p = 1; p <= limit; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
    thumbs.push({
      pageNumber: p,
      dataUrl: canvas.toDataURL('image/jpeg', 0.82),
      width: canvas.width,
      height: canvas.height,
    });
  }

  return { thumbs, totalPages: doc.numPages };
}

/** Renders a single PDF page preview at crisp viewport resolution. */
export function PdfSinglePagePreview({
  file,
  pageNumber = 1,
  scale = 0.85,
  overlay,
}: {
  file: File | null;
  pageNumber?: number;
  scale?: number;
  overlay?: React.ReactNode;
}) {
  const [imgUrl, setImgUrl] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!file) {
      setImgUrl('');
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const pdfjs = await getPdfJs();
        const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
        const target = Math.max(1, Math.min(doc.numPages, pageNumber));
        const page = await doc.getPage(target);
        const vp = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
        if (!cancelled) setImgUrl(canvas.toDataURL('image/png'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file, pageNumber, scale]);

  if (!file) return null;

  return (
    <div className="relative inline-block rounded-xl border-2 border-zinc-300 dark:border-zinc-700 bg-white overflow-hidden shadow-md">
      {loading && (
        <div className="w-64 h-80 flex items-center justify-center text-xs text-zinc-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Rendering preview...
        </div>
      )}
      {imgUrl && <img src={imgUrl} alt={`Page ${pageNumber} preview`} className="block max-h-[420px] w-auto" />}
      {imgUrl && overlay}
    </div>
  );
}
