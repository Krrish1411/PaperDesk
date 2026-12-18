# PaperDesk — Current State

**Last Synced:** 2026-12-18 (README v2.3 Upgrade, CONTRIBUTING.md, Issue Templates & package.json Metadata Complete)

## Done

- **Phases 1–7 & Implementation Plan T0–T13 complete:**
  - `T0–T4`: Real fixtures, self-hosted `NotoSans` Unicode `₹` PDFs, `OfficeStudio` Excel formula/sheet preservation (`excelPreserveEngine.ts`), Indian Lakh/Crore `numberToWords` & `amountToIndianWords`, honest image growth label, PNG icon exports, and `MP3`/`M4A`/`WAV` audio conversion.
  - `T5–T7`: Shared `publishOutput` -> IndexedDB File Tray (`FileTrayBar`), output- & contract-gated `Send to` (max 3), and interactive step-by-step `WorkflowRunner`.
  - `T8–T13`: Deduplicated 12 tool IDs with redirects, merged 6 preset families into dropdown hubs, simplified sidebar/home, `₹` defaults + 44px mobile touch rules, direct `/tools/<slug>/` SEO prerender, and ~2.99 MB Workbox precache with on-demand heavy engine caching.
- **Zero Native `<select>` Dropdowns, UX & Responsive Overhaul:**
  - Replaced all native `<select>` elements with SSR-safe, theme-synced `CustomSelect` (`grep -rn '<select' src/` = `0`).
  - Added global non-blocking Toasts (`ToastContext`), Tool Collections (`useToolCollections`), Multi-File Batch ZIP queues, `MobileBottomNav`, full-height mobile `Sidebar` drawer (`100dvh`), and unified layout primitives (`ToolWorkspace.tsx`).
- **Flagship Tools & Anti-Fraud PDF Sign:**
  - `PdfSignTool.tsx` (honest non-DSC visual signature + paper-white scan removal), `gst-invoice`, `form-photo-kb`, `pdf-form-filler`, `doc-scanner`, `searchable-pdf`, and `bulk-rename`.
- **4-Phase Master Audit Fix (Deep-Link, Security, RAM & Tokens):**
  - `resolveRootAsset`, zip-bomb/zip-slip guards, `csvSafe.ts` CWE-1236 guard, strict CSP, zero-FOUC theme bootstrap, instant LCP, Chromium PWA PNG icons + `file_handlers`, FFmpeg listener/timer hygiene, ObjectURL leak fixes, and `AppHeader`/`LockedPdfModal`/`ShortcutsHelpModal` split.
- **PaperDesk v2 Master Upgrade (Phases A–F Complete) & CI Lockfile Fix:**
  - **Phase A (Hardening & Token Sweep):** Fixed `ffmpegEngine.ts` rejected `loadPromise` recovery + listener ordering; upgraded `VideoEditorTool.tsx` with multi-clip sequential export, Web Audio `createMediaStreamDestination` background music mixing, Safari MIME fallback, and FFmpeg MP4 export; upgraded `csp-gen` interactive builder, `jwt` UTF-8 base64url + exp badge, `csv-json` PapaParse, and `curl-conv` multiline `fetch`/`axios` tabs; swept remaining `zinc-*` drift and expanded `prerender-seo.mjs` to all `242` tools + `FAQPage` schemas.
  - **Phase B (Real Cryptographic PDF Verifier):** Installed lazy `pkijs` + `asn1js` (`engine-pki` chunk), created `src/lib/pdfCryptoVerify.ts`, and upgraded `PdfVerifySignTool.tsx` to cryptographically verify `/ByteRange` hashes and PKCS#7/CMS `SignedData` signatures with optional Root/CA `.pem`/`.cer` trust verification while preserving honest visual stamp disclosures.
  - **Phase C (In-Browser SQL Big-Data Studio):** Replaced `CsvStudioTool.tsx` render-body load with `useEffect`, multi-file `.csv`/`.tsv`/`.json`/`.xlsx` table loading, and 100-row paginated `SQL Studio` + `Table Explorer` + `Column Profiler` + CWE-1236 safe `publishOutput` export; upgraded `csvSqlEngine.ts` with `INNER JOIN`, `LEFT JOIN`, parenthesized `AND`/`OR`/`IN`/`LIKE`/`IS NULL`, `GROUP BY`, `HAVING`, `ORDER BY`, `LIMIT`/`OFFSET`, and `tests/sql-studio.test.ts`.
  - **Phase D (Visual Workflow Builder & Inline Next Step Bar):** Upgraded `WorkflowsPage.tsx` with step reorder/remove, contract compatibility badges, compatible-first `CustomSelect`, and zero-server `#workflow=` Base64url share links; exposed `latestOutput` in `FileTrayContext` and created `InlineNextStepBar.tsx`.
  - **Phase E (8 GB RAM & Browser Storage Telemetry):** Created `src/lib/memoryTelemetry.ts` (`getStorageTelemetry`, `getJsHeapTelemetry`, `freeBrowserMemory`) and added the **RAM & Browser Storage** panel inside `OfflineEnginesCard.tsx` (`SettingsPage`) with 1-click WASM unload and cache clear actions.
  - **Phase F (Mobile PWA Share Target & Clipboard File Paste):** Added `share_target` to `manifest.webmanifest`, created `public/sw-share.js` + `src/lib/shareInbox.ts` (consuming `?shared=1` on boot into `FileOpenWithModal`), upgraded global `Ctrl+V` file paste routing in `App.tsx`, and added `tests/v2-upgrades.test.ts`.
  - **CI Lockfile Sync:** Regenerated `package-lock.json` (`pkijs`, `asn1js`, `bytestreamjs`, `@peculiar/utils`, `@noble/hashes`) and verified `npm ci && npm audit --omit=dev && npm run check && npm test && npm run build` passes cleanly (`0` vulnerabilities, `34` test files, `127` tests).
- **PaperDesk v2.1 Live Polish, `bun.lock` Cleanup & Daily Actions Cleaner:**
  - Updated `pdf-verify-sign` catalog metadata & workflow step 3 label (`Verify PKCS#7 Signature / Visual Sign`) to match real Web Crypto verification.
  - Replaced inline `--brand-accent` override in `useUiSettings.ts` with `[data-accent]` light/dark WCAG AA tokens in `src/index.css` + stronger border/contrast on `GstInvoiceTool` `+ Add Item`.
  - Unified `#tool=sql-on-csv` and `#tool=csv-json-convert` into 4-tab `CsvStudioTool` (`initialTab="sql"` vs `"table"`), updated `toolsCatalog.ts` + `toolContracts.ts`, aligned `index.html` & `manifest.webmanifest` to `220+` visible tools, added Safari-safe MIME detection in `VideoEditorTool.tsx`, removed stray `bun.lock` (ignored in `.gitignore`), and added `.github/workflows/cleanup-runs-artifacts.yml` (repo-wide 10-run cap across all workflows + deletes older runs & their artifacts; verified `npm run check && npm test && npm run build`).
- **PaperDesk v2.2 — `NumericSlider` Rollout & Zero-Lag On-Demand Engines:**
  - Created SSR-safe `src/hooks/useDebouncedValue.ts` and `src/components/NumericSlider.tsx` (keyboard-editable number box synced with range slider, `Enter`/blur clamp+snap, `Shift+Arrow` ×10 step, and `onCommit`), replacing every raw `<input type="range">` across all 21 tool modules (`0` raw `type="range"` remaining in `src/tools/`).
  - Debounced heavy canvas/encoder updates (`ImageTools` 300ms + `encodeSeqRef` stale guard + dirty `"Calculating size..."` status + full-res on-demand Download; `ImageDesignTools` debounced tolerance/blur/quality + `heic-convert` size badge & on-demand Download; `UtilitiesStudioTools` signature cleaner loaded once into `sigImgRef` with `maxDim=800` debounced preview + full-res on-demand PNG) and coalesced `PhotoEditorTool` / `ScreenshotStudioTool` preview renders in `requestAnimationFrame` with clean unmount timer/URL revocation; verified in `tests/v2-2-sliders.test.tsx` (`35` test files, `130` tests).
- **PaperDesk v2.3 — Universal File Converter Hub + UI, Motion & 360px Mobile Polish:**
  - Removed `public/assets/aistudio/` and added `public/assets/aistudio/` to `.gitignore` for permanent repo hygiene.
  - Built lazy-loaded `src/lib/universalConverter.ts` (Video, Audio, Image incl. HEIC/24-bit BMP/256px PNG-in-ICO/PDF/AVIF-probe, PDF pages/text, DOCX/MD/HTML/TXT w/ `DOMPurify` + Unicode `NotoSans` PDF, and XLSX/XLS/CSV/TSV/JSON/YAML/XML w/ CWE-1236 `neutralizeCsvRows` + `combineImagesToSinglePdf`) and `tests/universal-converter.test.ts` (5 unit tests).
  - Built `src/tools/UniversalConverterTool.tsx` (mixed queue, per-file compatible `CustomSelect`, bulk category setter, Combine Images to 1 PDF, `.accordion-grid` options, sequential queue + Cancel + ZIP + Free WASM RAM, `publishOutput` handoff) wired into `toolsCatalog.ts` (`universal-converter`), `ToolRouter.tsx`, `toolContracts.ts`, `FileOpenWithModal.tsx`, `App.tsx`, and `tests/all-tools.test.ts`.
  - Created SSR-safe `src/hooks/useSlidingPill.ts` + `src/components/CopyIconButton.tsx` (160ms blur-crossfade + emerald ring) wired into `ImageTools`, `CsvStudioTool`, `PdfVerifySignTool`, `DevStudioTools`, and `UniversalConverterTool`; refined `src/index.css` with `--ease-enter`/`--ease-move`/`--ease-exit`, pointer-guarded hover lifts, tactile 110ms press, `.dark .card-paper` border clarity, `.accordion-grid`, `.tabular-nums-fluid`, and reduced-motion guards (`36/36` test files, `135/135` tests, `243` SEO pages).
- **Repo Presentation & Documentation Polish:**
  - Upgraded `README.md` with hero/showcase image references (`docs/assets/paperdesk-hero.png`, `docs/assets/paperdesk-showcase.png`), shields badges, flagship studio breakdown (`220+` visible tools / `243` routes), privacy model, and quick-start verification guide.
  - Added `CONTRIBUTING.md`, GitHub issue templates (`.github/ISSUE_TEMPLATE/bug_report.md`, `.github/ISSUE_TEMPLATE/feature_request.md`), and `description` + `homepage` fields in `package.json` without touching `src/`, `public/`, or `.github/workflows/`.

## Known Issues & Limitations

- **No Playwright/Chromium binary in container:** Live DOM & Vitest tests run in `jsdom` + Node (`36/36` files, `135/135` tests); real GPU/Canvas/WebAssembly execution (`ffmpeg.wasm`, webcam capture, Android PWA Share Target, Service Worker offline reload) still requires a real Chromium browser when running outside this container.
- **Partial-scope features by design:**
  - `pdf-verify-sign`: cryptographically verifies PKCS#7/CMS math & ByteRange integrity in-browser; OS root trust stores are not exposed by browsers, so trust verification uses optional user-uploaded Root/CA `.pem`/`.cer` certificates.
  - `bg-remover`: chroma-key / clicked color removal only (not on-device ML portrait segmentation).
  - `office-studio` (`Alpha`): intentionally untouched for now (docs & xlsx preserved as-is per user direction).
- **Devanagari OCR in `searchable-pdf`:** Tesseract recognizes Hindi text cleanly in the extracted text preview, while the invisible PDF text layer uses WinAnsi-safe Latin words (full embedded Devanagari invisible font mapping is future work).

## Next 3 Priorities

1. **Office Studio v2 (When User Approves — Docs + XLSX only):** Upgrade `ExcelSheetEngine` (rich formula engine, conditional formatting, freeze panes, charts, styling round-trip) and build a Word-grade paginated DOCX editor (`TipTap`/`ProseMirror` + `.docx` export).
2. **Real Browser Playwright Pass (Local/CI):** Run `scripts/e2e-browser-audit.mjs` in Chromium across mobile (`390x844`), tablet (`768x1024`), and desktop (`1440x900`) viewports plus `ffmpeg.wasm`, PWA `share_target`, and offline SW reload.
3. **Next High-Impact Pending Tools (`docs/PENDING_FEATURES.md`):** Bank Statement to Excel with Balance Check, GSTR-2B vs Purchase Register Reconciliation, Aadhaar/PAN Auto-Masking, and Passport/Visa 4×6 Printable Photo Sheet.
