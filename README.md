# PaperDesk

**Zero-upload, 100% client-side browser studio for PDFs, spreadsheets, images, media, business documents, and developer utilities.**

[![CI](https://github.com/Krrish1411/PaperDesk/actions/workflows/deploy.yml/badge.svg)](https://github.com/Krrish1411/PaperDesk/actions/workflows/deploy.yml)

**Live Demo:** https://krrish1411.github.io/PaperDesk/

---

## Why PaperDesk?

Your files never leave your device. PaperDesk runs every PDF, spreadsheet, image, OCR, encryption, and video engine locally in your browser using WebAssembly and Web APIs — with zero backend servers, zero analytics, and zero runtime CDN requests.

## Features by Category

- **PDF Studio & Utilities:** Merge, split, rotate, reorder, compress (preserves selectable text layer), real AES-256 password protect/unlock (`qpdf-wasm`), flatten forms (honest empty-form detection), character-level redact with live preview & rasterized text removal, page numbers, crop, N-up, compare, and PDF Verify & Sign *(Beta — detects signature presence only, not cryptographic PKCS#7 chain verification)*.
- **Office & Spreadsheets:** In-browser Office Studio *(Alpha — preserves existing formulas, numeric types, dates, and all sheets when saving `.xlsx`)*, dual-engine PDF ↔ Excel (native coordinates + self-hosted OCR), CSV Cleaner & Converter, SheetJS `xlsx@0.20.3` workbook processing.
- **Image & Design:** HEIC/AVIF → JPG/PNG (lazy `libheif-js` WASM decoder), Plain Background Remover *(Beta/Limited — keys out top-left corner pixel color only)*, resize/compress (honest `X% larger` vs `X% saved` delta), PNG export for favicon/Apple touch/PWA/server-icon presets, crop/rotate, EXIF stripper, watermark, censor, palette, collage, favicon pack, grid split, QR scan/generate, barcode, meme, and sanitized SVG optimizer.
- **Media & Audio:** Video Compress / Trim / Convert / Mute / Extract Audio & Audio Format Converter (`MP3`, `M4A`, `WAV`) powered by lazy single-threaded `ffmpeg.wasm` (no COOP/COEP headers required; preserves audio and shows output size/resolution before download), Video to GIF, Screen & Voice Recorders, Subtitle Editor, Audio Trim/Merge.
- **Business Documents (India-friendly defaults):** Invoice, Quote/PO, Receipt, Credit Note, and Packing Slip with self-hosted `NotoSans` Unicode `₹` PDF font embedding, `A4`, `18% GST` defaults, reusable **My Details**, local **Document Register** with Excel export, and one-click Quote → Invoice → Receipt chaining.
- **Security & Privacy:** AES-256-GCM file encrypt/decrypt, SHA-256/SHA-512 checksums, password generator, steganography, local storage/offline engine manager.
- **Unified Preset Hubs (`214` top-level tools + merged preset dropdowns):** Unit Converter, Social & Icon Resizer, Image Converter, Text Transform Suite (with Indian Lakh/Crore + Paise & International Amount-in-Words), Calculator Suite (`₹` default + currency selector), and Generator Suite — all searchable and deep-linkable via old IDs.

## Interconnectivity & Offline

- **File Tray & Publish Output:** Every tool download routes through `publishOutput` into the persistent non-overlapping IndexedDB File Tray (`pb-24` clearance, configurable size limit, clear button, and opt-out setting).
- **Tool Contracts & Workflows:** Every tool declares `accepts` and `produces` types. **Send to** appears only after an output exists (max 3 compatible tools, never on calculators/generators) and carries the latest output. Built-in **Workflows** run step-by-step with file pick, review, retry, and back controls.
- **Hinglish & Natural Search:** Search by task phrase (e.g., `"pdf chhota karo"`, `"photo ka size kam"`, `"bill banao"`) or preset name (`Ctrl+K`).
- **Offline PWA:** Workbox precaches only the app shell and light tools (`~2.99 MB`, down from `~10.97 MB`). Heavy engines (`tesseract.js`, `ffmpeg.wasm`, `qpdf.wasm`, `NotoSans` TTFs) load on demand or via **Settings → Offline engines**.
- **SEO & Pre-rendered Pages:** `/tools/<slug>/` pages load the SPA directly at their canonical URL with `<h1>`, JSON-LD, relative `../../assets/` paths, and `sitemap.xml` (zero JS redirect).
- **Backup:** Export and restore all preferences, My Details, clients, custom workflows, and document register as a single `.json` file.

## Privacy Model

- **Stays on your device:** Every file you drop, edit, encrypt, compress, or convert is processed strictly in browser memory / local workers.
- **Stored locally (optional):** Theme, shortcuts, pinned/recent tools, My Details, Document Register (`localStorage`), and File Tray items (`IndexedDB`, toggleable off in the tray drawer).
- **No servers, no trackers, no runtime CDNs:** Fonts, OCR worker/core/language data, qpdf, libheif, and ffmpeg are all bundled or self-hosted at build time.

## Quick Start

```bash
npm ci
npm run dev      # Start local dev server
npm test         # Run Vitest unit, fixture, and SSR mount tests
npm run build    # Type-check, verify catalog, build dist/ + Workbox SW + pre-rendered SEO pages
```

## Project Structure

```text
src/
  components/    # App shell, ToolRouter, FileTrayBar, Settings, Workflows, CommandPalette
  context/       # FileTrayContext (IndexedDB-backed shared file tray)
  data/          # Tool catalog & category metadata
  lib/           # Pure engines (pdfOperations, pdfRedactEngine, pdfCryptoGuard, heicDecoder, ffmpegEngine, tesseractLocal, sanitize, toolContracts, documentRegister, myDetailsStore, backupManager, offlineManager, searchAliases)
  tools/         # Lazy-loaded tool UIs & declarative batch packs
scripts/         # Catalog integrity check, SEO pre-renderer & sitemap generator
tests/           # Fixture-based tests for PDF, XLSX, HEIC, XSS, ffmpeg, offline/CDN, interconnectivity, and SSR mount audit
docs/            # ARCHITECTURE, TOOL_STATUS, PENDING_FEATURES, ROADMAP
```

## Adding a New Tool

1. Add a `ToolDefinition` in `src/data/toolsCatalog.ts` (include `accepts` and `produces` or rely on `src/lib/toolContracts.ts`).
2. Add its lazy route in `src/components/ToolRouter.tsx` (passing `initialFile={droppedFile}` for file tools).
3. Run `npm test && npm run build` (`scripts/check-catalog.mjs` verifies zero unmapped routes and zero missing icons).

## Documentation & Known Limitations

- [Tool Status Audit](docs/TOOL_STATUS.md) — Honest Working / Partial / Untested breakdown with test evidence.
- [Roadmap](docs/ROADMAP.md) — Completed Phases 1–7 and prioritized upcoming releases.
- [Pending Features](docs/PENDING_FEATURES.md) — Planned CA/accounts, general utility, and research backlog.
- [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security Policy](SECURITY.md)

**Known limitations:** PDF Verify & Sign does not perform cryptographic PKCS#7 chain verification yet (`Beta`). Plain Background Remover only keys out the top-left corner pixel color. Live browser verification of WASM engines (`ffmpeg.wasm`, `tesseract.js`) and offline reload is tracked in `docs/TOOL_STATUS.md`.

## License

License pending confirmation by the repository owner (Krish Patel).
