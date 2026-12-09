import type * as PdfjsTypes from 'pdfjs-dist';

let pdfjsPromise: Promise<typeof PdfjsTypes> | null = null;

/** Lazily loads pdfjs-dist and binds its local bundled worker (works offline & on GitHub Pages). */
export async function getPdfJs(): Promise<typeof PdfjsTypes> {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();
      return pdfjs;
    });
  }
  return pdfjsPromise;
}
