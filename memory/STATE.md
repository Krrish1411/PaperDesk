# PaperDesk — Current State

**Last Synced:** 2026-12-14 (aligned with `origin/main` commit `801af9f` + deep memory audit)

## Done

- **Phases 1–7 & Implementation Plan T0–T13 complete:**
  - `T0`: Real `pdf`, `png`, `jpg`, `csv`, formula `xlsx`, and `docx` fixtures (`tests/phase0-fixtures.test.ts`).
  - `T1–T4`: Self-hosted `NotoSans` Unicode `₹` PDFs, `OfficeStudio` Excel formula/sheet preservation (`excelPreserveEngine.ts`), Indian Lakh/Crore `numberToWords`, honest image growth label, PNG icon exports, and `MP3`/`M4A`/`WAV` audio conversion.
  - `T5–T7`: Shared `publishOutput` -> IndexedDB File Tray (`FileTrayBar`), output- & contract-gated `Send to` (max 3), and interactive step-by-step `WorkflowRunner`.
  - `T8–T11`: Deduplicated 12 tool IDs with redirects, merged 6 preset families into dropdown hubs, simplified sidebar to 5 groups + Home to 5 tasks + collapsed guide + non-overlapping bottom-right tray, and added `₹` calculator defaults + 44px mobile touch rules.
  - `T12–T13`: Pre-rendered `/tools/<slug>/` SEO pages load SPA directly without JS redirect; Workbox first-visit precache trimmed to `~2.99 MB` with on-demand heavy engine caching (`offlineManager.ts`).
- **Deep Memory Audit & Rules Setup:** Audited all folders, screens, modals, `localStorage`/IndexedDB stores, data flows, and critical invariants; updated `memory/` docs and `AGENTS.md`.
- **Automated Checks:** `npm run check` (`236` unique registry entries: `142` core + `94` explicit declarative batch entries, `0` unmapped routes, `0` missing icons) and `npm test` (`29` test files, `93` tests) pass.

## Known Issues & Limitations

- **No live browser automation verification yet:** Vitest runs in Node/`jsdom`; live browser execution of `ffmpeg.wasm`, `tesseract.js` OCR, and offline SW reload is tracked as unverified in `docs/TOOL_STATUS.md`.
- **Beta / Partial tools by design:**
  - `pdf-verify-sign`: detects signature presence only (`"Signature present, not verified"`), not full cryptographic PKCS#7 chain verification.
  - `bg-remover` (`Plain Background Remover`): keys out top-left corner pixel color only (not ML portrait segmentation).
  - `office-studio` (`Alpha`): preserves formulas, numbers, dates, and all sheets, but rich desktop Excel styling/charts may not round-trip in browser SheetJS.
- **Partial `initialFile` coverage & untested UI tools:** `ToolRouter.tsx` passes `droppedFile` as `initialFile` to primary file tools, while some secondary modules (`PdfProTools`, `SpreadsheetExtendedTools`, `DocTextTools`, `HighUtilityTools`, `ExtractorFontTools`) do not yet accept `initialFile`; ~175 secondary tools are verified only by SSR mount (`tests/all-tools.test.ts`).

## Next 3 Priorities

1. **Live Browser Smoke & Offline Verification:** Verify `ffmpeg.wasm` media tools, `tesseract.js` OCR, `qpdf.wasm` protect/unlock, and Workbox offline reload in a real browser (`scripts/e2e-browser-audit.mjs` or Playwright).
2. **P1 CA & India Utility Features (from `docs/PENDING_FEATURES.md`, when approved):** Build high-demand India workflows starting with GST Tax Invoice (HSN/SAC, CGST/SGST/IGST), Aadhaar/PAN masking (`pdfRedactEngine.ts` + OCR), or Form Photo & Signature to Exact KB.
3. **Expand Functional Tests & File Handoffs:** Add behavioral fixture tests for high-traffic `Untested` tools (`pdf-to-excel`, `excel-to-pdf`, `pdf-sign`, `docx-converter`) and wire `initialFile` to remaining file tools in `ToolRouter.tsx`.
