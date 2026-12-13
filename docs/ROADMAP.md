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
