# PaperDesk — Pending Features (Documentation Only)

> **Important:** None of the items below are implemented yet. This backlog follows Rule 5: new tool ideas are documented here with scope, inputs/outputs, tray integration, library candidates, difficulty (`S`/`M`/`L`), priority (`P1`/`P2`/`P3`), and risks.

---

## CA / Accounts

### 1. Bank Statement to Excel with Balance Check
- **Problem solved:** Converting multi-page PDF bank statements into clean Excel ledgers where running balances actually reconcile.
- **Who needs it:** Chartered Accountants, bookkeepers, SME owners.
- **Inputs:** PDF bank statement (text or scanned).
- **Outputs:** `.xlsx` with columns (`Date`, `Narration`, `Debit`, `Credit`, `Balance`, `Check Flag`).
- **Tray connection:** Accepts `pdf` → produces `spreadsheet` (send directly to Office Studio or Reconciliation).
- **Possible library:** `pdfjs-dist` + `tesseractLocal` + `xlsx`.
- **Difficulty:** `L` | **Priority:** `P1`
- **Risks:** Bank PDF formats vary widely across Indian banks; OCR digit errors can break balance checks if unreviewed.

### 2. GSTR-2B vs Purchase Register Reconciliation
- **Problem solved:** Matching supplier invoices between GSTR-2B JSON/Excel and internal purchase registers to spot mismatches before claiming ITC.
- **Who needs it:** CAs, GST practitioners, finance teams.
- **Inputs:** GSTR-2B `.json`/`.xlsx` + Purchase Register `.xlsx`/`.csv`.
- **Outputs:** `.xlsx` reconciliation report (Matched / Mismatched Amount / Missing in 2B / Missing in Books).
- **Tray connection:** Accepts `spreadsheet`, `json` → produces `spreadsheet`.
- **Possible library:** `xlsx`, `papaparse`.
- **Difficulty:** `M` | **Priority:** `P1`
- **Risks:** Fuzzy invoice number matching (leading zeros, slashes) needs clear manual override rules.

### 3. Ledger & Bank Reconciliation
- **Problem solved:** Comparing bank statement entries against book ledger entries to produce a BRS (Bank Reconciliation Statement).
- **Who needs it:** Accountants, auditors, SMEs.
- **Inputs:** Two `.xlsx`/`.csv` files (bank + book).
- **Outputs:** BRS summary PDF + `.xlsx` unmatched items sheet.
- **Tray connection:** Accepts `spreadsheet` → produces `spreadsheet`, `pdf`.
- **Possible library:** `xlsx`, `jspdf`.
- **Difficulty:** `M` | **Priority:** `P1`
- **Risks:** Duplicate amounts on the same date require user confirmation.

### 4. Excel to Tally XML
- **Problem solved:** Importing bulk sales/purchase/receipt vouchers from Excel into TallyPrime without manual entry.
- **Who needs it:** Tally users, accounting firms.
- **Inputs:** Mapped `.xlsx`/`.csv` voucher sheet.
- **Outputs:** Tally-compatible `.xml` voucher import file.
- **Tray connection:** Accepts `spreadsheet` → produces `text` (`.xml`).
- **Possible library:** `xlsx`, `fast-xml-parser`.
- **Difficulty:** `M` | **Priority:** `P1`
- **Risks:** Ledger names must match Tally company master names verbatim.

### 5. GST Invoice (HSN/SAC, CGST/SGST/IGST, Amount in Words)
- **Problem solved:** Full Indian GST-compliant tax invoice with automatic intra-state (CGST+SGST) vs inter-state (IGST) split, HSN/SAC summary table, and INR amount in words.
- **Who needs it:** Indian freelancers, agencies, SMEs, CAs.
- **Inputs:** My Details + client GSTIN + line items with HSN/SAC & GST rate.
- **Outputs:** A4 PDF tax invoice + Register `.xlsx` entry.
- **Tray connection:** Produces `pdf`, `spreadsheet`.
- **Possible library:** `jspdf`, `jspdf-autotable`, existing `myDetailsStore` & `documentRegister`.
- **Difficulty:** `M` | **Priority:** `P1`
- **Risks:** GST rules and state code validations change periodically; keep rate/state tables editable.

### 6. Depreciation Calculator (Companies Act / Income Tax Act)
- **Problem solved:** Generating WDV / SLM depreciation schedules across asset blocks.
- **Who needs it:** CAs, audit assistants.
- **Inputs:** Asset register (`.xlsx` or manual table), method, rate/life.
- **Outputs:** Schedule `.xlsx` and printable PDF.
- **Tray connection:** Accepts `spreadsheet` → produces `spreadsheet`, `pdf`.
- **Possible library:** `xlsx`, `jspdf`.
- **Difficulty:** `S` | **Priority:** `P2`
- **Risks:** Mid-year additions (180-day rule in IT Act) must be clearly labeled.

### 7. TDS & Income Tax Calculators (Dated Editable Rate File)
- **Problem solved:** Quick TDS section lookup and Old vs New regime tax comparison using transparent, dated JSON rate tables users can inspect or update.
- **Who needs it:** Tax practitioners, salaried professionals, CFOs.
- **Inputs:** Income/deductions or payment section + amount.
- **Outputs:** Summary PDF / CSV breakdown.
- **Tray connection:** Produces `pdf`, `text`.
- **Possible library:** Pure TypeScript + versioned `src/data/taxRates.json` (with `effectiveDate`).
- **Difficulty:** `M` | **Priority:** `P2`
- **Risks:** Stale tax slabs after Union Budget updates; must show effective date prominently.

### 8. Ageing Report (Debtors / Creditors)
- **Problem solved:** Bucketing receivables/payables into 0–30, 31–60, 61–90, 90+ days.
- **Who needs it:** Accounts teams, auditors.
- **Inputs:** Invoice ledger `.xlsx`/`.csv`.
- **Outputs:** Ageing summary `.xlsx` + chart PDF.
- **Tray connection:** Accepts `spreadsheet` → produces `spreadsheet`, `pdf`.
- **Possible library:** `xlsx`, `jspdf`.
- **Difficulty:** `S` | **Priority:** `P2`
- **Risks:** Date parsing inconsistencies (`DD/MM/YYYY` vs `MM/DD/YYYY`).

### 9. Working Paper Index
- **Problem solved:** Generating a standardized audit working paper index with cross-references to supporting files.
- **Who needs it:** Audit teams, CA firms.
- **Inputs:** File list / `.xlsx` checklist.
- **Outputs:** Formatted index PDF + `.xlsx`.
- **Tray connection:** Accepts `any-file`, `spreadsheet` → produces `pdf`, `spreadsheet`.
- **Possible library:** `xlsx`, `jspdf`.
- **Difficulty:** `S` | **Priority:** `P3`
- **Risks:** Low.

### 10. UAE VAT Invoice
- **Problem solved:** Tax invoice template complying with UAE FTA fields (TRN, 5% VAT breakdown, AED totals).
- **Who needs it:** UAE SMEs and consultants.
- **Inputs:** My Details + TRN + line items.
- **Outputs:** A4 PDF tax invoice.
- **Tray connection:** Produces `pdf`, `spreadsheet`.
- **Possible library:** `jspdf`, `myDetailsStore`.
- **Difficulty:** `S` | **Priority:** `P3`
- **Risks:** Low; bilingual Arabic layout would be `M` if added later.

---

## General Utility

### 11. Passport / Visa Photo Maker
- **Problem solved:** Cropping and tiling photos to country-specific passport/visa specs (India, US, UK, Schengen) on a 4×6 printable sheet.
- **Who needs it:** General public, travelers.
- **Inputs:** Portrait photo (`image`).
- **Outputs:** Single spec photo + printable sheet (`image` / `pdf`).
- **Tray connection:** Accepts `image` → produces `image`, `pdf`.
- **Possible library:** HTML5 Canvas + `jspdf`.
- **Difficulty:** `M` | **Priority:** `P1`
- **Risks:** Biometric rejection if lighting/background is poor; show spec checklist.

### 12. Form Photo & Signature to Exact KB
- **Problem solved:** Compressing/resizing photos and signatures to strict government/exam portal limits (e.g., 20–50 KB, exact pixel dimensions).
- **Who needs it:** Students, job applicants (SSC, UPSC, passport portals).
- **Inputs:** Image (`image`).
- **Outputs:** JPEG/PNG guaranteed within `[minKB, maxKB]` range.
- **Tray connection:** Accepts `image` → produces `image`.
- **Possible library:** Canvas binary-search quality encoder.
- **Difficulty:** `S` | **Priority:** `P1`
- **Risks:** Very low target KB on large images can look pixelated — warn user.

### 13. PDF Form Filler
- **Problem solved:** Filling interactive AcroForm fields in PDFs directly in the browser and flattening if desired.
- **Who needs it:** Everyone.
- **Inputs:** Fillable `pdf`.
- **Outputs:** Filled (optionally flattened) `pdf`.
- **Tray connection:** Accepts `pdf` → produces `pdf`.
- **Possible library:** `pdf-lib` (`getForm()`).
- **Difficulty:** `M` | **Priority:** `P2`
- **Risks:** XFA forms are not supported by `pdf-lib`.

### 14. Searchable Scanned PDF (OCR Layer)
- **Problem solved:** Embedding an invisible selectable text layer into scanned PDFs so Ctrl+F works.
- **Who needs it:** Legal, CA, students, archivists.
- **Inputs:** Scanned `pdf`.
- **Outputs:** Searchable `pdf`.
- **Tray connection:** Accepts `pdf` → produces `pdf`.
- **Possible library:** `pdfjs-dist` + `tesseractLocal` + `pdf-lib`.
- **Difficulty:** `L` | **Priority:** `P2`
- **Risks:** Memory usage on long PDFs; process page-by-page with cancel support.

### 15. Document Scanner with Auto-Crop
- **Problem solved:** Perspective-correcting phone photos of paper documents and enhancing contrast.
- **Who needs it:** Students, field staff, accountants.
- **Inputs:** Camera/uploaded `image`.
- **Outputs:** Cropped, deskewed `image` or multi-page `pdf`.
- **Tray connection:** Accepts `image` → produces `image`, `pdf`.
- **Possible library:** Canvas homography transform (manual corners first, optional OpenCV.js WASM later).
- **Difficulty:** `M` | **Priority:** `P2`
- **Risks:** OpenCV.js is large (~8 MB); lazy-load only if auto-edge detection is enabled.

### 16. Aadhaar / PAN Masking Tool
- **Problem solved:** Detecting and permanently masking Aadhaar (first 8 digits) and PAN numbers on PDFs/images before sharing KYC docs.
- **Who needs it:** Indian citizens, HR/finance teams.
- **Inputs:** `pdf` or `image`.
- **Outputs:** Permanently rasterized, masked `pdf` or `image`.
- **Tray connection:** Accepts `pdf`, `image` → produces `pdf`, `image`.
- **Possible library:** Existing `pdfRedactEngine.ts` + `tesseractLocal` regex patterns.
- **Difficulty:** `M` | **Priority:** `P1`
- **Risks:** False negatives on blurry scans — require mandatory visual preview before export.

### 17. Bulk Rename (ZIP Download)
- **Problem solved:** Renaming dozens of files using patterns (prefix, numbering, date, regex) and downloading them as a ZIP.
- **Who needs it:** Photographers, accountants, office staff.
- **Inputs:** Multiple files (`any-file`).
- **Outputs:** Renamed files packed in `archive` (`.zip`).
- **Tray connection:** Accepts `any-file` → produces `archive`.
- **Possible library:** `jszip`.
- **Difficulty:** `S` | **Priority:** `P2`
- **Risks:** Filename collisions must be resolved automatically.

### 18. Mail-Merge Certificates
- **Problem solved:** Generating personalized PDF certificates from a template image/PDF and an Excel/CSV participant list, bundled into a ZIP.
- **Who needs it:** Educators, event organizers, HR teams.
- **Inputs:** Template `image`/`pdf` + `.xlsx`/`.csv`.
- **Outputs:** `.zip` of personalized PDFs.
- **Tray connection:** Accepts `spreadsheet`, `image`, `pdf` → produces `archive`.
- **Possible library:** `xlsx`, `pdf-lib`, `jszip`.
- **Difficulty:** `M` | **Priority:** `P3`
- **Risks:** Long names wrapping outside template bounds.

---

## Later / Research

### 19. Real Cryptographic Digital Signature Verification
- **Problem solved:** Truly verifying PKCS#7 / CMS signatures and certificate chains on signed PDFs instead of `"signature present, not verified"`.
- **Who needs it:** Legal, CA, government portals.
- **Inputs:** Signed `pdf` + optional CA root trust store.
- **Outputs:** Detailed signature & byte-range integrity report.
- **Tray connection:** Accepts `pdf` → produces `text` / report.
- **Possible library:** `pkijs` + `asn1js` + Web Crypto API.
- **Difficulty:** `L` | **Priority:** `P2`
- **Risks:** Browsers do not expose OS root trust stores; users must understand bundled vs custom CA trust lists.

### 20. On-Device ML Background Removal
- **Problem solved:** Cleanly cutting out people/objects from busy photos (beyond the current Plain Background Remover top-left chroma key).
- **Who needs it:** Designers, e-commerce sellers, passport photo users.
- **Inputs:** `image`.
- **Outputs:** Transparent PNG (`image`).
- **Tray connection:** Accepts `image` → produces `image`.
- **Possible library:** `onnxruntime-web` + quantized U2Net/RMBG model (~4–40 MB, optional offline download).
- **Difficulty:** `L` | **Priority:** `P2`
- **Risks:** Large model download size and slower inference on low-end phones.
