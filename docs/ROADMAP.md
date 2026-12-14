# PaperDesk Roadmap

## Completed Phases (v1.x Launch Readiness)

- [x] **Phase 1: Trust and correctness**
  - Upgraded vulnerable dependencies (`xlsx@0.20.3`, `jspdf@4.2.1`, `jspdf-autotable@5.0.9`) — 0 prod advisories.
  - Honest PDF Verify & Sign (`"Signature present, not verified"`, `Beta` badge, removed fake stamp).
  - Real AES-256 PDF Protect via `qpdf-wasm` (10 MB fixture tested).
  - Honest PDF Flatten (`"No form fields found"`).
  - Lossless/image-only PDF Compress preserving selectable text layer.
  - Character-level PDF Redact with split-text support, preview, warnings, and rasterized text removal.
  - DOMPurify XSS sanitization for SVG (`<img>`), DOCX, Markdown, and KaTeX.
  - Lazy `libheif-js` HEIC decoder + honest rename to Plain Background Remover.
  - Lazy single-threaded `ffmpeg.wasm` for Video Compress / Trim / Convert / Mute / Extract Audio.
  - Self-hosted `@fontsource/*` fonts & `tesseract.js` assets (zero runtime CDN deps).
  - Workbox PWA (`vite-plugin-pwa`) + "Download for offline" heavy-engine manager.
  - Fixture-based test suite + honest `docs/TOOL_STATUS.md`.
  - **Done when:** All unit/fixture tests pass, `npm run build` succeeds, and 0 prod audit vulnerabilities remain.

- [x] **Phase 2: Interconnectivity**
  - Tool contracts (`accepts`/`produces`) in `src/lib/toolContracts.ts`.
  - IndexedDB File Tray (`FileTrayContext`, `FileTrayBar`) with size limit, clear, and opt-out setting.
  - Fixed `initialFile` handoffs across PDF Extended, Image Design, Media Studio, and Archive/Encrypt tools.
  - Contract-driven "Send to" strip (up to 3 compatible tools + "More").
  - Fixed broken workflow ID `video-gif` → `video-to-gif` + test verifying every workflow ID exists.
  - My Details store & Settings card + local Document Register with Excel export.
  - Single-file JSON Backup export/import.
  - **Done when:** Files flow between tools via tray/handoff and all workflow IDs pass automated checks.

- [x] **Phase 3: Make it simple**
  - Natural-language & Hinglish search aliases (`src/lib/searchAliases.ts`) wired into Command Palette.
  - India-friendly defaults (`₹`, `A4`, `18% GST`, `en-IN` lakh/crore helpers in `src/lib/indiaFormat.ts`).
  - Mobile overflow guard, touch-friendly controls, hidden keyboard hints on coarse pointers, `:focus-visible` outlines.
  - **Done when:** Common Hindi/English task phrases find the right tool and Invoice defaults match India conventions.

- [x] **Phase 4: Animation and slide tray**
  - Bottom File Tray bar slides open smoothly; finished files animate in via `.tray-sheet-in`.
  - Restrained 150–250ms transform/opacity feedback (`.drop-lift`, `.btn-press`, `.tick-draw`).
  - Full `prefers-reduced-motion: reduce` support.
  - **Done when:** Tray animations respect motion preferences and never obstruct mobile keyboards or downloads.

- [x] **Phase 5: Pending features & roadmap docs**
  - `docs/PENDING_FEATURES.md` (CA/accounts, general utility, later research).
  - `docs/ROADMAP.md` (this file).
  - **Done when:** Both docs exist with no unapproved new tools implemented.

- [x] **Phase 6: README and project files**
  - Rewritten `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, `.github/ISSUE_TEMPLATE/`.
  - **Done when:** Docs accurately reflect verified behavior, privacy model, and Beta/Untested statuses.

- [x] **Phase 7: GitHub Pages, SEO, and CI**
  - Single site URL config, pre-rendered tool metadata script, `sitemap.xml`, `404.html`, `.nojekyll`, CI workflow.
  - **Done when:** CI blocks deployment on failing tests and builds cleanly for project-page base path.

- [x] **Phase 8: Implementation Plan (T0–T13)**
  - **T0:** Added real `pdf`, `png`, `jpg`, `csv`, formula `xlsx`, and `docx` fixtures + `tests/phase0-fixtures.test.ts` (CI-gated).
  - **T1:** Self-hosted `NotoSans` Regular/Bold TTFs in `public/fonts/` + `pdfUnicodeFont.ts` so `₹` renders cleanly in Business & Excel/Doc PDFs (`tests/t1-rupee-pdf.test.ts`).
  - **T2:** Preserved original SheetJS workbook in `OfficeStudio` (`excelPreserveEngine.ts`) so `=B2*5` formulas, numbers, dates, and sheets survive save (`tests/t2-excel-preserve.test.ts`).
  - **T3:** Indian Lakh/Crore + Paise `numberToWords` default with International option (`tests/t3-amount-words.test.ts`).
  - **T4:** Fixed `"X% larger"` compression delta, PNG export for favicon/Apple touch/PWA/server-icon presets, and `ffmpegEngine` MP3/M4A conversion in `audio-convert` (`tests/t4-small-outputs.test.ts`).
  - **T5:** Unified `publishOutput` sink routing every tool download into IndexedDB File Tray (`tests/t5-file-tray-publish.test.ts`).
  - **T6:** Contract-gated `Send to` carrying latest output (max 3, only after result, never on calculators/generators) (`tests/t6-send-to-output.test.ts`).
  - **T7:** Interactive step-by-step `WorkflowRunner` passing each step's output to next input with review, retry, and back (`tests/t7-workflows-run.test.ts`).
  - **T8:** Removed 12 duplicate IDs with hash/lookup redirects (`tests/t8-dedupe-redirects.test.ts`).
  - **T9:** Merged 6 preset families into dropdown hubs with searchable old names & deep-link preset selection (`tests/t9-merged-families.test.ts`).
  - **T10:** Simplified sidebar to 5 groups, Home to dropzone + 5 tasks, collapsed ToolGuideSection, non-overlapping bottom-right FileTrayBar (`tests/t10-nav-clutter.test.ts`).
  - **T11:** India `₹` calculator defaults + currency selector, hidden `"Ctrl+V"` sentence on touch, 44px mobile targets (`tests/t11-india-mobile.test.ts`).
  - **T12:** `/tools/<slug>/` pre-rendered pages load SPA at canonical URL with zero redirect (`tests/t12-seo-no-redirect.test.ts`).
  - **T13:** Reduced Workbox first-visit precache from `10.97 MB` (263 entries) to `2.99 MB` (147 entries); heavy engines cached on demand.

---

## Upcoming Releases (from `docs/PENDING_FEATURES.md`)

### Priority P1 — Core CA & High-Demand India Tools
- Bank statement to Excel with balance check — *done when sample multi-page Indian bank PDF reconciles debit/credit/balance flags.*
- GSTR-2B vs purchase register reconciliation — *done when matched, mismatched, and missing invoices export cleanly to XLSX.*
- Ledger & bank reconciliation (BRS) — *done when unmatched book/bank entries produce a printable BRS PDF.*
- Excel to Tally XML — *done when generated XML imports cleanly into TallyPrime.*
- GST invoice (HSN/SAC, CGST/SGST/IGST, amount in words) — *done when intra-state and inter-state tax splits validate.*
- Aadhaar / PAN masking — *done when detected numbers are permanently rasterized and non-extractable.*
- Form photo & signature to exact KB — *done when output stays strictly within requested `[minKB, maxKB]`.*
- Passport / visa photo maker — *done when output matches target pixel ratio and 4×6 print sheet.*

### Priority P2 — Productivity & Verification
- Depreciation, TDS & income tax calculators (dated editable rate JSON) — *done when rate tables display effective dates.*
- Ageing report (debtors/creditors) — *done when 0–30 / 31–60 / 61–90 / 90+ buckets reconcile to ledger total.*
- PDF form filler, searchable scanned PDF, document scanner with auto-crop, bulk rename — *done when fixture tests validate each output.*
- Real PKCS#7 digital signature verification & on-device ML background removal — *done when verified against real signed PDFs and portrait photos.*

### Priority P3 — Extended Templates
- Working paper index, UAE VAT invoice, mail-merge certificates — *done when templates export cleanly to PDF/ZIP.*
