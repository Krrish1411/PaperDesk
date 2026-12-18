# Contributing to PaperDesk

Thank you for helping improve PaperDesk!

## Core Project Rules

1. **100% Browser-Only & Zero Uploads:** Every tool must run entirely client-side in the browser (Web APIs / WebAssembly). Never introduce backend dependencies, tracking scripts, or runtime CDN fetches.
2. **8 GB RAM & Mobile Discipline:**
   - Lazy-load heavy engines (`ffmpeg.wasm`, `pdfjs-dist`, `xlsx`, `tesseract.js`, `libheif-js`) via dynamic `import()`.
   - Always revoke `URL.createObjectURL(...)` on replacement and component unmount.
   - Use `NumericSlider` (`src/components/NumericSlider.tsx`) instead of raw `<input type="range">` and debounce heavy previews.
3. **Theme & Accessibility:** Use CSS custom properties (`--paper`, `--surface`, `--ink`, `--edge`, `--brand-accent`) so Light, Dark, and High-Contrast modes stay WCAG AA compliant, and verify layouts at `360px` mobile width.

## Submitting a Pull Request

```bash
npm ci
npm run check   # Must pass with 0 TypeScript errors, 0 unmapped routes, 0 missing icons
npm test        # Must pass all Vitest suites
npm run build   # Must complete production build cleanly
```

Use `npm` only (`package-lock.json`); do not commit `bun.lock` or `yarn.lock`.
