# PaperDesk Tool Status Audit (Phase 1)

This document records the honest verification status of every tool family after Phase 1 fixes.

**Environment note:** Chromium / Playwright are not installed in this build environment, so end-to-end interactive browser clicks and live `ffmpeg.wasm` / `tesseract.js` WebWorker execution in a real browser tab were **not** executed here. Automated evidence comes from:
- `npm test` (14 test files, 38 tests — including fixture-based output tests and SSR mount audit)
- `npm run build` (`tsc -b`, `scripts/check-catalog.mjs`, `vite build`, Workbox SW generation)

Status legend:
- **Working**: Verified with real fixture/output tests.
- **Partial**: Core logic works with documented limitations (badged `Beta` where applicable).
- **Broken**: Known failing behavior (none left from Phase 1 list).
- **Untested**: Mounts cleanly in SSR audit and builds without errors, but has not been run end-to-end with sample input in a real browser yet.

| Tool / Preset Family | Status | Evidence & Notes |
|---|---|---|
| PDF Verify & Sign (`pdf-verify-sign`) | **Partial** (`Beta`) | No cryptographic PKCS#7 verification; reports `"Signature present, not verified"` and adds visual annotation stamp only. Verified by `tests/phase1-pdf-verify.test.ts` (3 tests). |
| PDF Protect (`pdf-protect`) & Unlock (`pdf-unlock`) | **Working** | Real AES-256 PDF output via `qpdf-wasm` (safe flag syntax for dash-prefixed passwords). Tested with 10 MB incompressible PDF and `pdftotext` round-trip. Verified by `tests/phase1-pdf-protect.test.ts` and `tests/phase1-fixtures.test.ts`. |
| PDF Flatten (`pdf-flatten`) | **Working** | Reports `"No form fields found in this PDF."` when empty instead of fake download. Verified by `tests/phase1-pdf-flatten.test.ts`. |
| PDF Compress (`pdf-compress`) | **Working** | Recompresses embedded image/Flate streams only; preserves selectable text layer (`pdfjs-dist`); keeps original if output is not smaller. Verified by `tests/phase1-pdf-compress.test.ts`. |
| PDF Redact (`pdf-redact`) & Studio Redact | **Working** | Character-level bounding boxes including split text items, live preview, warnings on 0 matches & scanned pages, rasterizes redacted pages so text is non-extractable. Verified by `tests/phase1-pdf-redact.test.ts`. |
| PDF Merge / Split / Rotate (`pdf-merge`, `pdf-split`, `pdf-rotate`) | **Working** | Fixture test merges 2 PDFs, rotates page 2 by 90°, splits page 2 cleanly. Verified by `tests/phase1-fixtures.test.ts`. |
| PDF to Excel / OCR (`pdf-to-excel`, `image-ocr`) | **Untested** | Self-hosted `tesseract.js` worker/core/lang paths (`eng`, `hin`, `spa`, `fra`, `deu`) copied to `dist/tesseract/`. Path test in `tests/phase1-offline-cdn.test.ts`; live browser OCR execution not yet tested. |
| Other PDF tools (watermark, numbering, crop, extract, metadata, etc.) | **Untested** | Pass SSR mount audit (`tests/all-tools.test.ts`) and build; interactive sample runs pending browser availability. |
| SVG Viewer / Office Studio / Markdown / KaTeX HTML sinks | **Working** | Sanitized with DOMPurify (`src/lib/sanitize.ts`) and SVG rendered via `<img>` data URI instead of `dangerouslySetInnerHTML`. Verified with `onerror`/`<script>` payloads in `tests/phase1-xss.test.ts` (jsdom) and `tests/phase1-fixtures.test.ts`. |
| HEIC / AVIF to JPG / PNG (`heic-to-jpg`) | **Working** | Lazy-loaded `libheif-js/wasm-bundle` decodes real `.heic` fixture (`tests/fixtures/sample.heic`, 64×48) to accurate RGBA pixels; JPG/PNG format & quality selectors. Verified by `tests/phase1-image.test.ts`. |
| Plain Background Remover (`bg-remover`) | **Partial** | Renamed from "Background Remover"; explicitly warns it only keys out the top-left corner pixel color; live tolerance slider reprocessing added. Verified by `tests/phase1-image.test.ts`. |
| Image tools (resize, crop, convert, palette, watermark, censor, collage, favicon, barcode, QR scan, meme) | **Untested** | Pass SSR mount audit and build; interactive canvas exports pending browser verification. |
| Video Compress / Trim / Convert / Mute / Extract Audio (`MediaStudioTools`) | **Partial** | Uses lazy single-threaded `@ffmpeg/ffmpeg` + `@ffmpeg/core` (`dist/ffmpeg/`, no COOP/COEP headers). Preserves audio, never silently shrinks resolution, shows output size/resolution and warns if output >= input before download. Arg builders & size summary verified by `tests/phase1-video.test.ts`; live in-browser WASM transcoding not yet tested. |
| Video Editor (`video-editor`) | **Partial** | Export now attaches clip audio track via `captureStream()` when not muted. Live browser export not yet tested. |
| Audio Trim / Convert / Merge / Screen & Voice Rec / Subtitles | **Untested** | Pass SSR mount audit and build; WebAudio/MediaRecorder flows require live browser testing. |
| Spreadsheet & CSV Studio (`xlsx`, `papaparse`) | **Working** | Upgraded to SheetJS `xlsx@0.20.3` bundled at build time. Multi-sheet XLSX and CSV round-trip verified by `tests/phase1-fixtures.test.ts` and `tests/phase1-deps.test.ts`. |
| Encryption & Hashing (AES-256-GCM, SHA-256) | **Working** | Web Crypto AES-GCM round-trip and SHA-256 known vector verified by `tests/phase1-fixtures.test.ts`. |
| Offline PWA & Self-hosted Fonts | **Partial** | Google Fonts CDN removed, `@fontsource/*` bundled, Workbox SW (`dist/sw.js`, 239 precached entries) and `OfflineEnginesCard` added. Offline browser reload test not yet run in headless Chromium. |
| Declarative Batch Tools / Calculators / Converters / Generators / Dev Utilities | **Untested** | All pass SSR mount audit (`tests/all-tools.test.ts`) and `scripts/check-catalog.mjs` (0 unmapped routes, 0 missing icons). Interactive sample checks pending browser availability. |
