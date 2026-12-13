/**
 * Self-hosted Tesseract.js worker, core, and language data paths (zero CDN requests).
 * Assets are copied/served from `<BASE_URL>tesseract/` at dev and build time.
 */

export interface TesseractLocalPaths {
  workerPath: string;
  corePath: string;
  langPath: string;
}

export function getTesseractLocalPaths(baseHref?: string): TesseractLocalPaths {
  const base =
    baseHref ??
    (typeof window !== 'undefined'
      ? new URL(import.meta.env.BASE_URL || './', window.location.href).href
      : './');
  const normalized = base.endsWith('/') ? base : `${base}/`;
  return {
    workerPath: `${normalized}tesseract/worker.min.js`,
    corePath: `${normalized}tesseract/`,
    langPath: `${normalized}tesseract/lang`,
  };
}

export async function createLocalOcrWorker(lang = 'eng') {
  const { createWorker } = await import('tesseract.js');
  const paths = getTesseractLocalPaths();
  return createWorker(lang, 1, {
    workerPath: paths.workerPath,
    corePath: paths.corePath,
    langPath: paths.langPath,
    gzip: true,
    workerBlobURL: true,
  });
}
