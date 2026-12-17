/**
 * Resolves static assets hosted at the app root (ffmpeg/, tesseract/, fonts/, qpdf/, sw.js)
 * safely from BOTH `/` and prerendered deep links like `/tools/<slug>/`.
 */
export function resolveRootAsset(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');

  // In production Vite builds, chunks live under `<root>/assets/*.js`, so `../` is always `<root>/`.
  if (typeof import.meta !== 'undefined' && typeof import.meta.url === 'string' && import.meta.url.includes('/assets/')) {
    return new URL(/* @vite-ignore */ `../${clean}`, import.meta.url).href;
  }

  // Browser fallback (Vite dev server or non-bundled context): strip `/tools/<slug>/` if present.
  if (typeof window !== 'undefined' && window.location?.href) {
    const url = new URL(window.location.href);
    const rootPath = url.pathname.replace(/\/tools\/[^/]+\/?$/, '/').replace(/\/[^/]*\.html$/, '/');
    const normalizedRoot = rootPath.endsWith('/') ? rootPath : `${rootPath}/`;
    return new URL(`${normalizedRoot}${clean}`, url.origin).href;
  }

  return `./${clean}`;
}
