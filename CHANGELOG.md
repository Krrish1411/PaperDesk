# Changelog

All notable changes to PaperDesk are documented here.

## Implementation Plan (T0–T13)
- **T0:** Added real `pdf`, `png`, `jpg`, `csv`, formula `xlsx`, and `docx` test fixtures (`tests/phase0-fixtures.test.ts`).
- **T1:** Self-hosted `NotoSans-Regular.ttf` and `NotoSans-Bold.ttf` (`src/lib/pdfUnicodeFont.ts`) so `₹` renders properly in Invoice, Quote, Receipt, Credit Note, Packing Slip, Excel, and Doc PDFs (`tests/t1-rupee-pdf.test.ts`).
- **T2:** Added `src/lib/excelPreserveEngine.ts` and updated `OfficeStudio` to preserve original formulas (`=B2*5`), numbers, dates, and all sheets on `.xlsx` save (`tests/t2-excel-preserve.test.ts`).
- **T3:** Updated `numberToWords` to default to Indian Lakh/Crore + Paise with an International toggle (`tests/t3-amount-words.test.ts`).
- **T4:** Fixed `ImageTools` growth delta (`"X% larger"`), PNG export for favicon/Apple touch/PWA/server-icon presets, and `MP3`/`M4A`/`WAV` conversion in `audio-convert` (`tests/t4-small-outputs.test.ts`).
- **T5:** Added shared `publishOutput` helper (`src/lib/publishOutput.ts`) so every tool download publishes to the IndexedDB File Tray (`tests/t5-file-tray-publish.test.ts`).
- **T6:** Updated `Send to` in `App.tsx` and `toolContracts.ts` to carry the latest output (max 3 compatible tools, only after output exists, never on calculators/generators) (`tests/t6-send-to-output.test.ts`).
- **T7:** Added `src/lib/workflowRunner.ts` and interactive step bar in `WorkflowsPage` / `App.tsx` passing each step's output to the next with review, retry, and back (`tests/t7-workflows-run.test.ts`).
- **T8:** Removed 12 duplicate IDs from `batch-mega-pack.ts` and added `TOOL_ID_REDIRECTS` (`tests/t8-dedupe-redirects.test.ts`).
- **T9:** Merged 6 preset families into dropdown hubs (`unit-converter`, `social-resizer`, `image-compress-resize`, `text-transform`, `calc-suite`, `gen-suite`) while keeping old IDs/searches working (`tests/t9-merged-families.test.ts`).
- **T10:** Simplified Sidebar to 5 groups, Home to dropbox + 5 common tasks, collapsed `ToolGuideSection`, and docked `FileTrayBar` bottom-right (`tests/t10-nav-clutter.test.ts`).
- **T11:** Switched calculator defaults to `₹` with currency selector, hid `"Also press Ctrl+V anywhere."` on touch devices, and enforced 44px mobile touch targets (`tests/t11-india-mobile.test.ts`).
- **T12:** Removed `window.location.replace` from `scripts/prerender-seo.mjs`; `/tools/<slug>/` loads the SPA directly with `../../assets/` and canonical URLs (`tests/t12-seo-no-redirect.test.ts`).
- **T13:** Trimmed Workbox first-visit precache from `10.97 MB` (263 entries) to `2.99 MB` (147 entries) with on-demand runtime caching for heavy engines.

## Unreleased (Launch Readiness — Phases 1–7)

### Phase 1: Trust and correctness
- Upgraded `xlsx` to SheetJS `0.20.3` bundled tarball, `jspdf` `4.2.1`, `jspdf-autotable` `5.0.9` (0 prod audit vulnerabilities).
- Removed fake `"Signature Valid"` stamp from PDF Verify & Sign; now displays `"Signature present, not verified"` (`Beta`).
- Replaced HTML vault export in PDF Protect with real AES-256 PDF encryption via `qpdf-wasm` (10 MB fixture tested).
- Fixed PDF Flatten to report `"No form fields found in this PDF."` instead of downloading an empty result.
- Reworked PDF Compress to preserve selectable text and keep the original when output is not smaller.
- Reworked PDF Redact for character-level boxes across split text items, live preview, 0-match/scanned warnings, and rasterized text removal.
- Sanitized SVG, DOCX, Markdown, and KaTeX HTML sinks with DOMPurify and replaced SVG `dangerouslySetInnerHTML` with `<img>`.
- Added lazy `libheif-js` HEIC/HEIF decoder and renamed Background Remover to Plain Background Remover with explicit limit notice.
- Integrated lazy single-threaded `ffmpeg.wasm` for Video Compress/Trim/Convert/Mute/Extract Audio with audio preservation and pre-download size/resolution summary.
- Self-hosted Google Fonts (`@fontsource/*`) and `tesseract.js` assets (worker, LSTM cores, 5 languages).
- Replaced legacy service worker with `vite-plugin-pwa` (Workbox `generateSW`, 239 precached entries) and added "Download for offline" engine manager.
- Added fixture-based test suite and `docs/TOOL_STATUS.md`.

### Phase 2: Interconnectivity
- Added `accepts`/`produces` tool contracts, IndexedDB File Tray (`FileTrayBar`), and contract-driven "Send to" bar.
- Fixed `initialFile` handoffs across PDF Extended, Image Design, Media Studio, and Archive/Encrypt tools.
- Fixed broken workflow ID `video-gif` → `video-to-gif` with automated validation test.
- Added My Details store, local Document Register with Excel export, Quote → Invoice → Receipt helper, and JSON Backup export/import.

### Phase 3 & 4: Simplicity & Animation
- Added natural-language and Hinglish search aliases (`CommandPalette`).
- Switched Invoice Studio defaults to India-friendly `₹`, `A4`, and `18% GST`.
- Added mobile overflow/touch rules, `:focus-visible` outlines, and `prefers-reduced-motion`-safe File Tray slide & micro-animations.

### Phase 5–7: Docs, SEO & GitHub Pages
- Added `docs/PENDING_FEATURES.md`, `docs/ROADMAP.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, and issue templates.
- Added `src/config/site.ts`, pre-rendered `/tools/<slug>/index.html` SEO pages, `sitemap.xml`, `404.html`, `.nojekyll`, and CI-gated GitHub Pages deployment workflow.
