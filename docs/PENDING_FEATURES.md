# PaperDesk — Pending Features (Documentation Only)

> **Important:** None of the items in the pending sections below are implemented yet. Completed tools have been moved out of the pending list and summarized in the "Recently Implemented" note at the bottom. Each pending item lists scope, inputs/outputs, tray integration, library candidates, difficulty (`S`/`M`/`L`), priority (`P1`/`P2`/`P3`), and risks.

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

### 3. Ledger & Bank Reconciliation (BRS)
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

### 5. Depreciation Calculator (Companies Act / Income Tax Act)
- **Problem solved:** Generating WDV / SLM depreciation schedules across asset blocks.
- **Who needs it:** CAs, audit assistants.
- **Inputs:** Asset register (`.xlsx` or manual table), method, rate/life.
- **Outputs:** Schedule `.xlsx` and printable PDF.
- **Tray connection:** Accepts `spreadsheet` → produces `spreadsheet`, `pdf`.
- **Possible library:** `xlsx`, `jspdf`.
- **Difficulty:** `S` | **Priority:** `P2`
- **Risks:** Mid-year additions (180-day rule in IT Act) must be clearly labeled.

### 6. TDS & Income Tax Calculators (Dated Editable Rate File)
- **Problem solved:** Quick TDS section lookup and Old vs New regime tax comparison using transparent, dated JSON rate tables users can inspect or update.
- **Who needs it:** Tax practitioners, salaried professionals, CFOs.
- **Inputs:** Income/deductions or payment section + amount.
- **Outputs:** Summary PDF / CSV breakdown.
- **Tray connection:** Produces `pdf`, `text`.
- **Possible library:** Pure TypeScript + versioned `src/data/taxRates.json` (with `effectiveDate`).
- **Difficulty:** `M` | **Priority:** `P2`
- **Risks:** Stale tax slabs after Union Budget updates; must show effective date prominently.

### 7. Ageing Report (Debtors / Creditors)
- **Problem solved:** Bucketing receivables/payables into 0–30, 31–60, 61–90, 90+ days.
- **Who needs it:** Accounts teams, auditors.
- **Inputs:** Invoice ledger `.xlsx`/`.csv`.
- **Outputs:** Ageing summary `.xlsx` + chart PDF.
- **Tray connection:** Accepts `spreadsheet` → produces `spreadsheet`, `pdf`.
- **Possible library:** `xlsx`, `jspdf`.
- **Difficulty:** `S` | **Priority:** `P2`
- **Risks:** Date parsing inconsistencies (`DD/MM/YYYY` vs `MM/DD/YYYY`).

### 8. Working Paper Index
- **Problem solved:** Generating a standardized audit working paper index with cross-references to supporting files.
- **Who needs it:** Audit teams, CA firms.
- **Inputs:** File list / `.xlsx` checklist.
- **Outputs:** Formatted index PDF + `.xlsx`.
- **Tray connection:** Accepts `any-file`, `spreadsheet` → produces `pdf`, `spreadsheet`.
- **Possible library:** `xlsx`, `jspdf`.
- **Difficulty:** `S` | **Priority:** `P3`
- **Risks:** Low.

### 9. UAE VAT Invoice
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

### 10. Passport / Visa Photo Maker (4×6 Printable Sheet)
- **Problem solved:** Cropping and tiling photos to country-specific passport/visa specs (India, US, UK, Schengen) on a 4×6 or A4 printable sheet with cut marks.
- **Who needs it:** General public, travelers, photo shops.
- **Inputs:** Portrait photo (`image`).
- **Outputs:** Single spec photo + printable tiled sheet (`image` / `pdf`).
- **Tray connection:** Accepts `image` → produces `image`, `pdf`.
- **Possible library:** HTML5 Canvas + `jspdf`.
- **Difficulty:** `M` | **Priority:** `P1`
- **Risks:** Biometric rejection if lighting/background is poor; show spec checklist.

### 11. Aadhaar / PAN Auto-Masking Tool
- **Problem solved:** Detecting and permanently masking Aadhaar (first 8 digits) and PAN numbers on PDFs/images before sharing KYC docs.
- **Who needs it:** Indian citizens, HR/finance teams.
- **Inputs:** `pdf` or `image`.
- **Outputs:** Permanently rasterized, masked `pdf` or `image`.
- **Tray connection:** Accepts `pdf`, `image` → produces `pdf`, `image`.
- **Possible library:** Existing `pdfRedactEngine.ts` + `tesseractLocal` regex patterns.
- **Difficulty:** `M` | **Priority:** `P1`
- **Risks:** False negatives on blurry scans — require mandatory visual preview before export.

### 12. Mail-Merge Certificates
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

### 13. Real Cryptographic Digital Signature Verification
- **Problem solved:** Truly verifying PKCS#7 / CMS signatures and certificate chains on signed PDFs instead of `"signature present, not verified"`.
- **Who needs it:** Legal, CA, government portals.
- **Inputs:** Signed `pdf` + optional CA root trust store.
- **Outputs:** Detailed signature & byte-range integrity report.
- **Tray connection:** Accepts `pdf` → produces `text` / report.
- **Possible library:** `pkijs` + `asn1js` + Web Crypto API.
- **Difficulty:** `L` | **Priority:** `P2`
- **Risks:** Browsers do not expose OS root trust stores; users must understand bundled vs custom CA trust lists.

### 14. On-Device ML Background Removal
- **Problem solved:** Cleanly cutting out people/objects from busy photos (beyond the current Plain Background Remover color-picker/chroma key).
- **Who needs it:** Designers, e-commerce sellers, passport photo users.
- **Inputs:** `image`.
- **Outputs:** Transparent PNG (`image`).
- **Tray connection:** Accepts `image` → produces `image`.
- **Possible library:** `onnxruntime-web` + quantized U2Net/RMBG model (~4–40 MB, optional offline download).
- **Difficulty:** `L` | **Priority:** `P2`
- **Risks:** Large model download size and slower inference on low-end phones.

---

## Recently Implemented (Moved Out of Pending)
- **Indian GST Tax Invoice Builder** (`gst-invoice`) — Auto CGST+SGST vs IGST split, HSN/SAC summary, 15-digit GSTIN validation, UPI QR, Indian Lakh/Crore amount in words, Unicode `₹` PDF export.
- **Form Photo & Signature to Exact KB** (`form-photo-kb`) — SSC, UPSC, IBPS, NEET, PAN, Passport presets, binary-search exact-KB JPEG targeting, signature ink enhancer, optional Name + Date of Photo bar.
- **PDF Form Filler** (`pdf-form-filler`) — AcroForm text, checkbox, dropdown, option list, and radio inspection/editing with optional flattening.
- **Document Scanner with Perspective Crop** (`doc-scanner`) — Interactive 4-corner homography deskew, live camera capture, Magic Scan / B&W / Grayscale filters, multi-page A4 PDF export.
- **Searchable Scanned PDF (OCR Layer)** (`searchable-pdf`) — Page-by-page local Tesseract OCR embedding invisible selectable word layers over scanned PDFs.
- **Bulk File Renamer (ZIP)** (`bulk-rename`) — Prefix, suffix, find/replace/regex, case styles, sequential numbering, date stamps, collision deduplication, ZIP export.
