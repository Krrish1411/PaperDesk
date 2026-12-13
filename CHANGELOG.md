# Changelog

All notable changes to PaperDesk are documented here.

## Unreleased (Launch Readiness — Phases 1–7)

### Phase 1: Trust and correctness
- Upgraded `xlsx` to SheetJS `0.20.3` bundled tarball, `jspdf` `4.2.1`, `jspdf-autotable` `5.0.9` (0 prod audit vulnerabilities).
- Removed fake `"Signature Valid"` stamp from PDF Verify & Sign; now displays `"Signature present, not verified"` (`Beta`).
- Replaced HTML vault export in PDF Protect with real AES-256 PDF encryption via `qpdf-wasm` (10 MB fixture tested).
- Fixed PDF Flatten to report `"No form fields found in this PDF."` instead of downloading an empty result.
- Reworked PDF Compress to preserve selectable text and keep the original when output is not smaller.
- Reworked PDF Redact for character-level boxes across split text items, live preview, 0-match/scanned warnings, and rasterized text removal.
- Sanitized SVG, DOCX, Markdown, and KaTeX HTML sinks with DOMPurify and replaced SVG `dangerouslySetInnerHTML` with `<img>`.
- Added lazy `libheif-js` HEIC/HEIF decoder and renamed Background Remover to Plain Background Remover with explicit limit notice.
- Integrated lazy single-threaded `ffmpeg.wasm` for Video Compress/Trim/Convert/Mute/Extract Audio with audio preservation and pre-download size/resolution summary.
- Self-hosted Google Fonts (`@fontsource/*`) and `tesseract.js` assets (worker, LSTM cores, 5 languages).
- Replaced legacy service worker with `vite-plugin-pwa` (Workbox `generateSW`, 239 precached entries) and added "Download for offline" engine manager.
- Added fixture-based test suite and `docs/TOOL_STATUS.md`.

### Phase 2: Interconnectivity
- Added `accepts`/`produces` tool contracts, IndexedDB File Tray (`FileTrayBar`), and contract-driven "Send to" bar.
- Fixed `initialFile` handoffs across PDF Extended, Image Design, Media Studio, and Archive/Encrypt tools.
- Fixed broken workflow ID `video-gif` → `video-to-gif` with automated validation test.
- Added My Details store, local Document Register with Excel export, Quote → Invoice → Receipt helper, and JSON Backup export/import.

### Phase 3 & 4: Simplicity & Animation
- Added natural-language and Hinglish search aliases (`CommandPalette`).
- Switched Invoice Studio defaults to India-friendly `₹`, `A4`, and `18% GST`.
- Added mobile overflow/touch rules, `:focus-visible` outlines, and `prefers-reduced-motion`-safe File Tray slide & micro-animations.

### Phase 5–7: Docs, SEO & GitHub Pages
- Added `docs/PENDING_FEATURES.md`, `docs/ROADMAP.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, and issue templates.
- Added `src/config/site.ts`, pre-rendered `/tools/<slug>/index.html` SEO pages, `sitemap.xml`, `404.html`, `.nojekyll`, and CI-gated GitHub Pages deployment workflow.
