# PaperDesk — Do Not Break

## Working Features & Critical Flows (Verified)

1. **Catalog, Route & Icon Integrity (`npm run check` & `tests/all-tools.test.ts`):**
   - `scripts/check-catalog.mjs` must pass with `0` duplicate IDs, `0` unmapped core routes in `ToolRouter.tsx`, and `0` missing icons in `DynamicIcon.tsx`.
   - Every tool in `ALL_TOOLS` must mount cleanly in SSR without throwing, leaking `"LocalBox"` copy, or rendering empty UI, and `ToolErrorBoundary` must catch runtime tool errors cleanly.
2. **Unified Output Sink & Non-Overlapping File Tray (`T5`, `T10`):**
   - Reusable tool downloads must route through `publishOutput()` (`src/lib/publishOutput.ts`, or `triggerDownload()` which wraps it) so outputs automatically enter the File Tray, **Send to**, and **WorkflowRunner**.
   - `FileTrayBar` (`src/components/FileTrayBar.tsx`) stays anchored bottom-right (`left-auto right-3`) so it never covers the left sidebar, respects the `keepFiles` opt-out (`idbClearTray`), and enforces `maxTotalMb` eviction in IndexedDB (`paperdesk-file-tray-v1`).
3. **Output- & Contract-Gated "Send to" (`T6`):**
   - `getSendToSuggestionsForOutput` (`src/lib/toolContracts.ts`) must ONLY show **Send to** after the active tool produces an output file (`latestOutput.toolId === activeTool.id`), suggest at most `3` compatible tools, pass `latestOutput.file`, and NEVER appear on calculators or generators.
4. **Step-by-Step Chained Workflows (`T7`):**
   - `WorkflowRunner` (`src/lib/workflowRunner.ts`) must pass each step's `publishOutput` file directly into the next step's `initialFile`, keeping `Back`, `Retry`, `Next Step`, and `Finish`/`Exit` working; every built-in `WORKFLOWS` tool ID must exist in `ALL_TOOLS`.
5. **Merged Preset Hubs & Legacy Redirects (`T8`, `T9`):**
   - The 6 merged family hubs (`unit-converter`, `social-resizer`, `image-compress-resize`, `text-transform`, `calc-suite`, `gen-suite`) must keep old preset IDs and the 12 deduplicated IDs (`TOOL_ID_REDIRECTS`, `PRESET_REDIRECTS` in `src/tools/registry.ts`) resolving cleanly, deep-linkable, and searchable in `CommandPalette`.
6. **PDF Security, Compression, Redaction & Honest Verification:**
   - `pdf-protect` / `pdf-unlock` and `App.tsx` locked-PDF guard must use real AES-256 via `@neslinesli93/qpdf-wasm` (`public/qpdf/qpdf.wasm`).
   - `pdf-compress` must preserve selectable text and return the original file when compression does not shrink it.
   - `pdf-flatten` must report `"No form fields found"` instead of emitting a blank flattened PDF.
   - `pdf-redact` must locate character-level boxes across split text runs and rasterize redacted regions so text cannot be extracted.
   - `pdf-verify-sign` (`src/lib/pdfCryptoVerify.ts`) must cryptographically verify `/ByteRange` digests and PKCS#7/CMS `SignedData` locally via Web Crypto without falsely claiming OS Root CA trust (`"Cryptographically Intact (Root CA Not Verified)"` unless matching `.pem`/`.cer` CA passes), and its optional visual signature stamp must stay labeled non-cryptographic.
7. **Unicode `₹` PDFs, Excel Formula Preservation & Indian Defaults (`T1`, `T2`, `T3`, `T11`):**
   - `ensureUnicodePdfFont` (`src/lib/pdfUnicodeFont.ts`) must embed self-hosted `NotoSans-Regular.ttf` / `NotoSans-Bold.ttf` so `₹` renders properly in Invoice, Quote, Receipt, Credit Note, Packing Slip, Excel, and Doc PDFs.
   - `OfficeStudio` (`src/lib/excelPreserveEngine.ts`) must preserve existing formulas (`=B2*5`), numeric values, dates, and all workbook sheets on `.xlsx` save.
   - `numberToWords` defaults to Indian Lakh/Crore + Paise with an International toggle; Invoice Studio (`₹`, `A4`, `18% GST`) and calculators (`₹` default + currency selector) keep Indian defaults.
8. **Image & Audio Correctness (`T4`):**
   - `ImageTools` must report honest compression deltas (`"X% larger"` when larger, `"X% saved"` when smaller) and export valid PNG bytes for favicon/Apple touch/PWA/server-icon presets (`upng-js` quantization).
   - `audio-convert` must support `MP3`, `M4A`, and `WAV` via `ffmpegEngine.ts`; `heic-to-jpg` decodes via lazy `libheif-js`; `bg-remover` keeps its `"Plain Background Remover"` Beta/Limited scope label.
9. **XSS Sanitization & Zero Runtime CDN Dependencies:**
   - SVG (`<img>` instead of `dangerouslySetInnerHTML`), DOCX (`mammoth`), Markdown (`marked`), and KaTeX HTML sinks must pass through `src/lib/sanitize.ts` (`DOMPurify`).
   - Zero runtime CDN links in `index.html`, fonts, `tesseract.js`, `qpdf.wasm`, or `ffmpeg-core`.
10. **Navigation Simplicity, Mobile, SEO & PWA Precache (`T10`, `T11`, `T12`, `T13`):**
    - Sidebar keeps exactly 5 category groups (`PDF`, `Sheets & Docs`, `Images & Media`, `Business`, `More`); Home keeps dropzone + 5 common tasks; `ToolGuideSection` stays collapsed by default (`<details>`).
    - Touch devices (`(pointer: coarse)`) hide `"Also press Ctrl+V anywhere."` and enforce `44px` minimum touch targets.
    - `scripts/prerender-seo.mjs` must NEVER emit `window.location.replace`; `/tools/<slug>/index.html` must boot SPA directly with canonical URL, `<h1>`, and `../../assets/`.
    - Workbox precache in `vite.config.ts` must keep heavy engines excluded (`~3–4 MB` precache, `maximumFileSizeToCacheInBytes: 3 MB`) and runtime-cached in `paperdesk-heavy-engines-v1`.
11. **Local Storage Migration & Backup Safety:**
    - `paperdesk_*` `localStorage` hooks must keep their `localbox_*` read fallbacks, and `backupManager.ts` must continue backing up/restoring `paperdesk_*` / `paperdesk-*` keys cleanly without touching non-PaperDesk data.
12. **CustomSelect UI Consistency, Keyboard/Paste Handoff & File Modal Integrity:**
    - Zero native `<select>` elements in `src/` — all dropdowns must use `src/components/CustomSelect.tsx` (SSR-safe, theme-matched, keyboard-accessible, `44px` mobile touch target) and keep literal `aria-label="Currency"` / `'INR (₹)'` where tested by `t11`.
    - Global keyboard shortcuts (`App.tsx`) must never use stale closures, global `Ctrl+V` JSON/JWT paste must pass `pastedText` to `JsonFormatterTool` / `DevStudioTools`, `ToolRouter.tsx` `return <Component ... />;` lines must stay single-line for `all-tools.test.ts`, and `FileOpenWithModal.tsx` must only reference valid IDs in `ALL_TOOLS`.
13. **Anti-Fraud Visual e-Signature & 6 Flagship Tools (`tests/new-tools-and-ux.test.ts`):**
    - `PdfSignTool` must always keep its honest disclosure banner ("Visual e-Signature — Not a Cryptographic DSC") and NEVER emit fake `"Verified"` cryptographic stamps or allow blank signature export.
    - `gst-invoice` (CGST+SGST vs IGST auto-split, HSN summary, Unicode `₹` PDF), `form-photo-kb` (binary-search exact KB + JPEG COM padding), `pdf-form-filler` (AcroForm fill + flatten), `doc-scanner` (4-corner homography warp), `searchable-pdf` (offline OCR invisible text layer), and `bulk-rename` (collision-free batch ZIP) must remain tested and wired through `publishOutput`.
14. **Global Toasts, Tool Collections & Multi-File Batch Queues:**
    - `ToastContainer` (`fixed top-16 right-4`, mobile full-width inset) must never overlap the sidebar or bottom-right `FileTrayBar` and must auto-notify via `registerOutputSink` on every `publishOutput`.
    - `useToolCollections` persists in `paperdesk_collections_v1` (automatically covered by `backupManager.ts`).
15. **Mobile / Tablet / PC Responsive Navigation & Zero Highlight Box Artifacts:**
    - `MobileBottomNav` (`src/components/MobileBottomNav.tsx`, `md:hidden`, `z-50`) provides *Home · Tools · Search · Tray* with safe-area inset padding, while `FileTrayBar` stays bottom-right anchored and elevated (`bottom-[4.75rem] md:bottom-4`) so it never collides with the bottom bar.
    - Mobile `Sidebar` drawer (`fixed inset-0 z-[70]`, `h-[100dvh]`) must keep its sticky `PaperDesk` header + Close `X` button, internal scroll (`overflow-y-auto`), and body scroll lock so the upper sidebar is never clipped.
    - `.editorial-highlight` in `src/index.css` must stay `display: inline` with `box-decoration-break: clone` (never `inline-block`) so wrapped mobile hero lines never form a giant rectangular highlight box.
16. **Unified Tool Layout Standard & Live User Journey Suite (`tests/live-user-journeys.test.tsx`):**
    - `src/components/ToolWorkspace.tsx` (`ToolSplitLayout`, `ToolStageLayout`, `ToolSectionCard`, `ToolDropzone`) defines the shared layout standard for PDF, OCR/ZIP, and Spreadsheet tools across mobile, tablet, and desktop.
    - All 8 interactive full-`<App />` journeys in `tests/live-user-journeys.test.tsx` must pass alongside `tests/all-tools.test.ts` with `0` native `<select>` elements.
17. **Master Fix Hardening, Deep-Link Assets & Zero-FOUC PWA Invariants (`tests/audit-fixes.test.ts`):**
    - `resolveRootAsset` (`src/lib/assetUrl.ts`) must resolve `ffmpeg/`, `tesseract/`, `fonts/`, `qpdf/`, and `sw.js` from app root even on prerendered `/tools/<slug>/` routes.
    - `ImageOcrZipTools` (`sanitizeZipEntryName`, 500-entry / 250 MB caps), `csvSafe.ts` (`neutralizeCsvRows` CWE-1236 guard), and strict local-only `Content-Security-Policy` + blocking `paperdesk_theme` inline script (zero hardcoded `class="dark"` on `<html>`) must remain intact in `index.html` and `scripts/prerender-seo.mjs`.
    - `ffmpegEngine.ts` must detach per-job progress listeners, clear rejected `loadPromise` on failure, and keep its 3-min idle auto-terminate timer; `public/manifest.webmanifest` must keep valid `192x192` and `512x512` PNG icons; `AppHeader`, `LockedPdfModal`, and `ShortcutsHelpModal` remain cleanly modularized from `App.tsx`.
18. **In-Browser SQL Studio & Export Safety (`tests/sql-studio.test.ts`):**
    - `csvSqlEngine.ts` (`runCsvSql`, `runMultiTableSql`) must support quoted RFC-4180 CSVs, multi-table `INNER`/`LEFT JOIN`, `WHERE` (`AND`/`OR`/parentheses/`IN`/`LIKE`/`IS NULL`), `GROUP BY` + `HAVING`, numeric `ORDER BY`, and `LIMIT`/`OFFSET`; `CsvStudioTool` CSV downloads must route through `neutralizeCsvRows` and `publishOutput`.
19. **Custom Workflow Share Links & Inline Next Step Chaining:**
    - `InlineNextStepBar.tsx` must only render when `latestOutput.toolId === activeTool.id` and suggest at most `3` contract-compatible tools; `WorkflowsPage.tsx` `#workflow=` share-link decoder must validate every tool ID against `ALL_TOOLS`.
20. **8 GB RAM Telemetry, PWA Share Target & Clipboard File Paste (`tests/v2-upgrades.test.ts`):**
    - `memoryTelemetry.ts` (`getJsHeapTelemetry`, `getStorageTelemetry`, `freeBrowserMemory`) must degrade safely in non-Chromium / Node environments without throwing; `public/sw-share.js` + `shareInbox.ts` (`?shared=1`) and global `Ctrl+V` file paste must preserve active-tool contract routing without external uploads.
21. **Theme Accent Contrast, Unified SQL Studio & `npm`-only CI (`v2.1`):**
    - `useUiSettings.ts` must drive `[data-accent]` attributes styled in `src/index.css` (never inline `--brand-accent` styles that override `.dark`), `#tool=sql-on-csv` and `#tool=csv-json-convert` stay routed to `CsvStudioTool`, `VideoEditorTool.createSampleVideo` checks `MediaRecorder.isTypeSupported`, `bun.lock` remains ignored/absent, and `.github/workflows/cleanup-runs-artifacts.yml` preserves active runs and keeps the latest `keep_runs` (`10`) runs total across all workflows combined while deleting older runs and their artifacts.
22. **Keyboard-Editable Sliders & Debounced/On-Demand Engines (`v2.2`, `tests/v2-2-sliders.test.tsx`):**
    - Zero raw `<input type="range">` elements may exist in `src/tools/` — all range controls must use `src/components/NumericSlider.tsx` (SSR-safe, `Shift+Arrow` ×10 step, clamp/snap on `Enter`/blur, `onCommit` callback).
    - Heavy canvas/pixel operations (`ImageTools`, `ImageDesignTools`, `UtilitiesStudioTools`, `PhotoEditorTool`, `ScreenshotStudioTool`) must stay debounced or `requestAnimationFrame`-coalesced for interactive previews with monotonic sequence guards, ObjectURL cleanup, and on-demand full-resolution encoding when clicking Download.
23. **Universal File Converter Hub, Motion Guards & Repo Hygiene (`v2.3`, `tests/universal-converter.test.ts`):**
    - `public/assets/aistudio/` must remain deleted and gitignored; never add heavy external dependencies or parallel `ffmpeg.wasm` jobs in `UniversalConverterTool` / `universalConverter.ts` (strictly sequential 1-by-1 queue, `terminateFFmpeg()` cleanup, CWE-1236 safe CSV/TSV exports, and `DOMPurify` HTML sanitization).
    - `useSlidingPill.ts` must remain SSR-safe (guarding `window` / `ResizeObserver` inside effects), hover lifts in `src/index.css` stay wrapped inside `@media (hover: hover) and (pointer: fine)`, and `@media (prefers-reduced-motion: reduce)` continues zeroing `.accordion-grid`, `.sliding-pill`, and button press transitions.

---

## Strict Rules

- **Zero Upload / Privacy Rule:** Never add backend APIs, file uploads, analytics, or external CDN dependencies.
- **No Unapproved Scope:** Never implement items from `docs/PENDING_FEATURES.md` without explicit user approval.
- **Verification Gate:** Always run `npm run check && npm test` (plus `npm run build` for routing, Vite/PWA, or SEO changes) after edits.
