<div align="center">

<img src="docs/assets/paperdesk-hero.png" alt="PaperDesk — 220+ Private Offline Browser Tools" width="100%" />

# PaperDesk

**220+ private, zero-upload browser tools for PDFs, Universal File Conversion, SQL Analytics, Images, Video/Audio, Business Docs, and Developer Utilities — 100% offline in your browser.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-PaperDesk-3554f5?style=for-the-badge&logo=googlechrome&logoColor=white)](https://krrish1411.github.io/PaperDesk/)
[![Deploy CI](https://img.shields.io/github/actions/workflow/status/krrish1411/PaperDesk/deploy.yml?style=for-the-badge&label=Deploy&logo=githubactions&logoColor=white)](https://github.com/krrish1411/PaperDesk/actions/workflows/deploy.yml)
[![Offline PWA](https://img.shields.io/badge/Offline-PWA_Ready-10b981?style=for-the-badge&logo=pwa&logoColor=white)](https://krrish1411.github.io/PaperDesk/)
[![Zero Uploads](https://img.shields.io/badge/Privacy-Zero_Server_Uploads-0f172a?style=for-the-badge&logo=shield&logoColor=34d399)](#privacy-model)

[Launch PaperDesk](https://krrish1411.github.io/PaperDesk/) · [Report a Bug](https://github.com/krrish1411/PaperDesk/issues/new?template=bug_report.md) · [Request a Tool](https://github.com/krrish1411/PaperDesk/issues/new?template=feature_request.md)

</div>

---

## Why PaperDesk?

Most online PDF, video, and file converters upload your personal documents, invoices, and media to remote cloud servers, slap on file-size paywalls, and track you. **PaperDesk runs 100% locally inside your browser** using WebAssembly, Web Crypto, and native Browser APIs — zero backend servers, zero accounts, zero analytics, and zero runtime CDN calls.

<div align="center">
  <img src="docs/assets/paperdesk-showcase.png" alt="PaperDesk Feature Showcase" width="100%" />
</div>

| Feature | Typical Cloud Tool Sites | PaperDesk (Browser PWA) |
| :--- | :--- | :--- |
| **File Privacy** | Uploaded to third-party servers | **0 bytes leave your device** |
| **Works Offline** | Requires internet | **Installable PWA — works offline** |
| **File Limits & Watermarks** | Daily caps, paywalls, watermarks | **Free, unlimited, zero watermarks** |
| **8 GB RAM / Mobile Tuning** | Heavy ads & trackers | **Lazy WASM engines + 1-click Free RAM** |
| **Multi-Tool Chaining** | Download & re-upload every step | **Persistent File Tray + Visual Workflows** |

---

## Flagship Studios & Tool Categories (`220+` Visible Tools · `243` Registry Routes)

### 1. Universal File Converter Hub (`#tool=universal-converter`)
Drop mixed files (Video, Audio, Images, PDFs, Documents, Spreadsheets) into one queue and convert offline sequentially:
- **Video → Audio / Video / GIF:** `MP4, WebM, MOV, MKV, AVI, M4V` → **`MP3, WAV, M4A (AAC), OGG, FLAC`** (Audio Extractor), **`MP4, WebM, GIF`**, and **Thumbnail (`JPG/PNG`)**.
- **Audio ↔ Audio:** `MP3, WAV, FLAC, OGG, M4A, AAC` with selectable bitrate (`128 / 192 / 320 kbps`).
- **Image ↔ Image / ICO / PDF:** `PNG, JPG, WebP, AVIF, HEIC/HEIF, BMP, GIF, SVG, ICO` → any image format, `256px ICO` favicon, or **Combine All Images into 1 PDF**.
- **PDF ↔ Images / Text / Markdown / HTML:** High-DPI page rasterization (`150 / 200 / 300 DPI`) with automatic ZIP bundling + text/Markdown extraction.
- **Documents & Data:** `DOCX, MD, HTML, TXT ↔ PDF/HTML/MD/TXT` and `XLSX, XLS, CSV, TSV, JSON, YAML, XML` cross-conversion with CWE-1236 CSV formula protection.

### 2. Cryptographic PDF Verifier & Full PDF Suite (`#tool=pdf-verify-sign`)
- **Web Crypto CMS / PKCS#7 Verification:** Parses `/ByteRange` and `/Contents` locally, detects post-signing tampering, validates X.509 certificates and optional custom Root CA (`.pem` / `.cer`) chains, and computes SHA-256 hashes.
- **PDF Utilities:** Merge, split, rotate, reorder, compress (preserves selectable text), real AES-256 protect/unlock (`qpdf-wasm`), interactive AcroForm filler, perspective Document Scanner, OCR Searchable PDF (`tesseract.js`), character-level redaction, N-up, crop, compare, and visual e-signature stamping.

### 3. SQL Big-Data Studio & Office Spreadsheets (`#tool=sql-on-csv`)
- **4-Tab SQL Studio:** Load multiple local CSV/JSON tables, run multi-table `SELECT`, `JOIN`, `GROUP BY`, `HAVING`, and `ORDER BY` queries, inspect column min/max/median/null stats in **Column Profiler**, paginate large tables in **Table Explorer**, and export formula-safe CSV/JSON.
- **Office Studio (Alpha) & PDF ↔ Excel:** Edit `.xlsx` workbooks while preserving formulas, numeric types, and sheets; extract tables from native or scanned PDFs into Excel.

### 4. Image, Design & Media Studios
- **Zero-Lag Controls:** Every slider across all tools uses keyboard-editable **`NumericSlider`** inputs with debounced live size estimates and on-demand full-resolution encoding.
- **Photo & Video Editors:** Multi-clip canvas Video Editor (Safari-safe export + FFmpeg MP4 option), Photo Editor, Screenshot Studio, HEIC decoder (`libheif-js`), EXIF stripper, watermark, QR/barcode, SVG optimizer, and Bulk File Renamer (ZIP).

### 5. India-Friendly Business & Security Utilities
- **GST Invoice & Document Suite:** GST Invoice (`18%` default, CGST/SGST/IGST auto-split, `₹` Unicode `NotoSans` PDF embedding, A4 layout), Quotes, Receipts, Credit Notes, Packing Slips, reusable **My Details**, and local **Document Register** with Excel export.
- **Security & Dev Tools:** AES-256-GCM file encryption, SHA-256/512 checksums, Password & Passphrase generator, JWT decoder, Regex tester, JSON/YAML/XML formatter, Diff checker, and CSP Header builder.

### 6. Interconnectivity, Workflows & 8 GB RAM Hygiene
- **Custom Visual Workflows + Inline Next Step:** Chain multiple tools step-by-step (e.g., *Merge PDF → Redact → Verify Signature*) with automatic file handoff via IndexedDB File Tray.
- **Mobile PWA Share Target & Global `Ctrl+V`:** Share files directly from Android/iOS share sheets into PaperDesk, or paste files/screenshots anywhere with `Ctrl+V`.
- **Live RAM & Storage Telemetry (`#page=settings`):** Monitor browser heap + Cache/IndexedDB usage and unload heavy WASM engines (`ffmpeg.wasm`, `tesseract.js`, `qpdf-wasm`) with one click.
- **Polished Themes & Hinglish Search:** Light, Dark, and High-Contrast modes with 5 WCAG AA accent themes, `Ctrl+K` Command Palette with natural Hinglish task search (e.g., *"pdf chhota karo"*, *"video se mp3"*), and 360px mobile-first UX.

---

## Tech Stack (100% Client-Side)

| Layer | Technologies |
| :--- | :--- |
| **Core UI** | React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4, Lucide Icons |
| **PDF & OCR** | `pdf-lib`, `pdfjs-dist`, `@neslinesli93/qpdf-wasm`, `jspdf`, `tesseract.js`, `pkijs` / `asn1js` |
| **Media & Images** | `@ffmpeg/ffmpeg` (`@ffmpeg/core`), `libheif-js`, `upng-js`, `gifenc`, Canvas API |
| **Docs & Data** | `xlsx` (SheetJS), `mammoth`, `marked`, `turndown`, `papaparse`, `js-yaml`, `fast-xml-parser`, `jszip` |
| **PWA & Quality** | `vite-plugin-pwa` (Workbox), Vitest + jsdom, GitHub Actions CI + Daily Auto-Cleanup |

---

## Privacy Model

- **Zero Server Uploads:** Every byte you drop, convert, compress, or verify stays strictly inside local browser memory and Web Workers.
- **Optional Local Storage Only:** Preferences, theme, custom workflows, and My Details live in `localStorage`; File Tray items live in `IndexedDB` (can be disabled or wiped anytime from **Settings**).
- **Zero Tracking:** No analytics scripts, no cookies, no telemetry beacons, and no runtime external CDNs.

---

## Quick Start (Local Development)

Requires **Node.js 22+** and `npm`.

```bash
git clone https://github.com/krrish1411/PaperDesk.git
cd PaperDesk
npm ci
npm run dev       # Start Vite dev server
```

### Verification Commands

```bash
npm run check     # TypeScript check + 243-tool catalog/route/icon registry verification
npm test          # Run Vitest unit & integration test suite
npm run build     # Production build + SEO static page prerender
```

---

## Contributing

Contributions, bug reports, and privacy-first tool ideas are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.
