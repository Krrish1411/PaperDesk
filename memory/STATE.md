# PaperDesk — Current State

**Last Synced:** 2026-12-16 (4-Phase Master Fix Complete: Deep-Link Assets, Security Hardening, RAM/WASM Hygiene, Zero-FOUC & PWA Icons, Token Refactor & App Split)

## Done

- **Phases 1–7 & Implementation Plan T0–T13 complete:**
  - `T0–T4`: Real fixtures, self-hosted `NotoSans` Unicode `₹` PDFs, `OfficeStudio` Excel formula/sheet preservation (`excelPreserveEngine.ts`), Indian Lakh/Crore `numberToWords` & `amountToIndianWords`, honest image growth label, PNG icon exports, and `MP3`/`M4A`/`WAV` audio conversion.
  - `T5–T7`: Shared `publishOutput` -> IndexedDB File Tray (`FileTrayBar`), output- & contract-gated `Send to` (max 3), and interactive step-by-step `WorkflowRunner`.
  - `T8–T13`: Deduplicated 12 tool IDs with redirects, merged 6 preset families into dropdown hubs, simplified sidebar/home, `₹` defaults + 44px mobile touch rules, direct `/tools/<slug>/` SEO prerender, and ~2.99 MB Workbox precache with on-demand heavy engine caching.
- **Zero Native `<select>` Dropdowns (`CustomSelect` Rollout):**
  - Built SSR-safe, accessible, theme-synced `src/components/CustomSelect.tsx` and replaced all native `<select>` elements across the entire codebase (`grep -rn '<select' src/` = `0`).
- **Platform-Wide UX Enhancements (Section C):**
  - **Global Toast Notifications (`ToastContext.tsx`, `ToastContainer.tsx`):** Accessible `aria-live="polite"` toasts anchored top-right (mobile full-width inset, zero overlap with sidebar or `FileTrayBar`) auto-firing on every file saved via `publishOutput`.
  - **Tool Collections / Favorites Packs (`useToolCollections.ts`, `CollectionPicker.tsx`):** Persistent `paperdesk_collections_v1` collections with default packs ("Daily CA & GST Pack", "Exam & Govt Forms"), inline create/filter/delete in All Tools, and active-tool header picker.
  - **Batch Processing Mode:** Added multi-file batch queues with ZIP output to `pdf-compress`, `image-watermark`, and `exif-stripper`.
- **Responsive Mobile / Tablet / PC Overhaul & Mobile Bottom Nav:**
  - Fixed mobile upper header clipping on narrow phones (removed invalid `xs:` classes, added compact mobile Search icon button `sm:hidden`, responsive brand/toolbar hiding across `sm`/`md`/`xl`).
  - Upgraded mobile Sidebar drawer (`Sidebar.tsx`) to full-height `fixed inset-0 z-[70]` with `h-[100dvh]`, sticky `PaperDesk` header + Close `X` button, safe-area padding, smooth internal scroll (`overflow-y-auto overscroll-contain`), `Escape` dismiss, and body scroll lock.
  - Fixed mobile yellow highlight box bug (`.editorial-highlight` switched from `inline-block` to `inline` with `box-decoration-break: clone`, removed harsh `-webkit-tap-highlight-color` & sticky touch `:focus` outlines in `src/index.css`).
  - Added `src/components/MobileBottomNav.tsx` (*Home · Tools · Search · Tray* with live count badge & safe-area bottom inset) and shifted `FileTrayBar` above it on mobile (`bottom-[4.75rem] md:bottom-4`).
- **Unified Tool Layout Standard (`src/components/ToolWorkspace.tsx`):**
  - Created reusable layout primitives (`ToolSplitLayout`, `ToolStageLayout`, `ToolSectionCard`, `ToolDropzone`) and adopted them consistently across `PdfExtendedTools.tsx`, `PdfProTools.tsx`, `ImageOcrZipTools.tsx`, and `SpreadsheetExtendedTools.tsx` (without touching `OfficeStudio`).
  - Expanded `WIDE_TOOL_IDS` in `src/App.tsx` so split/stage tools open cleanly at comfortable desktop width while stacking cleanly on mobile & tablet.
  - Added missing `aria-label` accessibility attributes to `Place of Supply` (`GstInvoiceTool`) and `Exam or Portal Preset` (`FormPhotoKbTool`).
- **Anti-Fraud PDF Sign Upgrade, Existing Tool Upgrades & 6 Newly Shipped Tools:**
  - `PdfSignTool.tsx` (honest non-DSC banner, Draw/Type/Upload Scan with paper-white removal, transparent caption, live page placement), upgraded `pdf-rotate-reorder`, `pdf-crop`, `bg-remover`, `csv-chart`, and shipped `gst-invoice`, `form-photo-kb`, `pdf-form-filler`, `doc-scanner`, `searchable-pdf`, and `bulk-rename`.
- **Real Interactive User Journey Tests & Automated Checks:**
  - Added `tests/live-user-journeys.test.tsx` mounting the real `<App />` in `jsdom` to execute interactive clicks, mobile drawer & bottom nav checks, CustomSelect dropdown flows (`gst-invoice` CGST+SGST -> IGST, `form-photo-kb` preset switch), real AcroForm PDF upload & detection (`pdf-form-filler`), multi-file collision-safe rename (`bulk-rename`), collections persistence, and unified-layout tool mount sweeps.
  - Verified live HTTP 200 on `http://localhost:3000` (`/`, `/favicon.svg`, `/fonts/NotoSans-Regular.ttf`, `/qpdf/qpdf.wasm`), `grep -rn '<select' src/` = `0`, `npm run check` clean, and `npm test` (`32` test files, `117` tests passing).
- **4-Phase Master Fix Complete (Phases 1–4):**
  - **Phase 1 (Deep-Link Assets & Security):** Created `src/lib/assetUrl.ts` (`resolveRootAsset`) and wired it across `ffmpegEngine.ts`, `tesseractLocal.ts`, `pdfUnicodeFont.ts`, `offlineManager.ts`, and `main.tsx` (`sw.js`) so `/tools/<slug>/` prerendered pages never 404; added zip-bomb (500 entries / 250 MB) and zip-slip guards (`sanitizeZipEntryName`) in `ImageOcrZipTools.tsx`; created `src/lib/csvSafe.ts` (CWE-1236 guard) for `HighUtilityTools.tsx` and `SpreadsheetExtendedTools.tsx`; enforced strict local-only Content Security Policy meta tag in `index.html` and `scripts/prerender-seo.mjs`.
  - **Phase 2 (8 GB RAM & WASM Hygiene):** Fixed FFmpeg progress listener accumulation and added 3-minute idle WASM auto-termination in `ffmpegEngine.ts`; eliminated `URL.createObjectURL` leaks across `VideoEditorTool.tsx`, `ParameterizedEngines.tsx`, `SecurityExtendedTools.tsx`, `HighUtilityTools.tsx`, `ScreenshotStudioTool.tsx`, and `MediaStudioTools.tsx`; pruned unused `@fontsource/space-grotesk`, `exifr`, and `workbox-window` dependencies.
  - **Phase 3 (Zero-FOUC, Instant LCP, PWA & Icons):** Removed hardcoded `class="dark"` and added blocking theme script before `</head>` in `index.html` and `scripts/prerender-seo.mjs`; removed hero typewriter timer in `LandingPage.tsx` for frame-1 LCP; switched KaTeX preview in `ProExpansionTools.tsx` to semantic tokens; added drag-over state to `ToolDropzone`; generated `public/icon-192.png`, `public/icon-512.png`, and `public/icon-512-maskable.png`, added Chromium PWA `file_handlers`, and synced `242` tool counts.
  - **Phase 4 (Design-System Tokens, App Decomposition & Regression Tests):** Replaced hardcoded `zinc-*` drift with semantic CSS tokens and adopted `ToolSectionCard`/`ToolDropzone` across all 8 tool files (`CalculatorsSuite`, `ProExpansionTools`, `DataDevTools`, `ParameterizedEngines`, `DocExtendedTools`, `DevExtendedTools`, `QuickCalcTool`, `GstInvoiceTool`); extracted `AppHeader.tsx`, `LockedPdfModal.tsx`, and `ShortcutsHelpModal.tsx` from `App.tsx`; added `tests/audit-fixes.test.ts` and verified `npm run check && npm test && npm run build`.

## Known Issues & Limitations

- **No Playwright/Chromium binary in container:** Live DOM interactive tests run in Vitest `jsdom` + HTTP 200 dev-server probes; real GPU/Canvas/WebAssembly execution (`ffmpeg.wasm`, webcam capture, Service Worker offline reload) still requires a real Chromium browser when running outside this container.
- **Beta / Partial tools by design:**
  - `pdf-verify-sign`: detects signature presence only (`"Signature present, not verified"`), not full cryptographic PKCS#7 chain verification.
  - `bg-remover`: chroma-key / clicked color removal only (not on-device ML portrait segmentation).
  - `office-studio` (`Alpha`): intentionally untouched for now (docs & xlsx preserved as-is per user direction).
- **Devanagari OCR in `searchable-pdf`:** Tesseract recognizes Hindi text cleanly in the extracted text preview, while the invisible PDF text layer uses WinAnsi-safe Latin words (full embedded Devanagari invisible font mapping is future work).

## Next 3 Priorities

1. **Office Studio v2 (When User Approves — Docs + XLSX only):** Upgrade `ExcelSheetEngine` (rich formula engine, conditional formatting, freeze panes, charts, styling round-trip) and build a Word-grade paginated DOCX editor (`TipTap`/`ProseMirror` + `.docx` export).
2. **Real Browser Playwright Pass (Local/CI):** Run `scripts/e2e-browser-audit.mjs` in Chromium across mobile (`390x844`), tablet (`768x1024`), and desktop (`1440x900`) viewports plus `ffmpeg.wasm` and offline SW reload.
3. **Next High-Impact Pending Tools (`docs/PENDING_FEATURES.md`):** Bank Statement to Excel with Balance Check, GSTR-2B vs Purchase Register Reconciliation, Aadhaar/PAN Auto-Masking, and Passport/Visa 4×6 Printable Photo Sheet.
