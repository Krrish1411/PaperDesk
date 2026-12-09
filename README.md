# PaperDesk — Private In-Browser Office Studio & Zero-Upload Toolkit

**PaperDesk** is a 100% client-side, zero-upload web application built with **Vite + React + TypeScript + Tailwind CSS v4** and hosted statically on **GitHub Pages**. Every document, PDF, spreadsheet, image, OCR scan, and encryption operation executes entirely inside the user's browser RAM.

## Highlights

- **Zero Server Uploads:** Files never leave the user's device. Powered by `pdf-lib`, `pdfjs-dist`, `xlsx`, `jspdf`, `tesseract.js`, `mammoth`, `jszip`, `qrcode`, HTML5 Canvas, and Web Crypto API.
- **Office Studio (Alpha Development) (`src/tools/OfficeStudio.tsx` + `src/tools/office/ExcelSheetEngine.tsx`):**
  - Virtualized 60fps Spreadsheet Grid with `Shift+Click`, `Shift+Arrow`, `Ctrl+Shift+Arrow`, `Ctrl+A`, `Ctrl+Space`, `Shift+Space`, `Alt+Down` AutoFilter & Sort dropdowns, `Alt+=` AutoSum, `Ctrl+D`/`Ctrl+R`, Undo/Redo, multi-cell TSV clipboard compatible with Excel, and live `Count/Avg/Min/Max/Sum` range stats.
  - Word/Document Mode (`.docx`, `.md`, `.txt`) with contextual ribbon & `Ctrl+B/I/U`, headings, tables, print/PDF export, and word/char count.
  - PDF Viewer with DPR-aware rendering and cancelled-task protection for zero-lag zooming/paging.
- **Dual-Engine PDF ↔ Excel + OCR:**
  - `PDF → Excel`: Auto-switches between native coordinate clustering (`pdfjs-dist`) and high-DPI `tesseract.js` OCR for scanned documents.
  - `Excel → PDF`: Choice between searchable Vector Tables (`jsPDF AutoTable`) and Visual Grid Sheet canvas rendering.
- **191 Live Working Tools** organized cleanly across 9 domain sections + **Custom Workflow Pipelines**.
- **Full-Width Responsive Studio + Live PDF Visual Previews:** Rounded collapsible sidebar, mobile/tablet drawer, clickable PDF page thumbnails (Merge, Split, Rotate/Reorder, Sign/Watermark, Crop, Page Numbers), Settings customization, and Privacy Policy page.
- **Power-User UX & Pipeline:** Global drag-and-drop overlay, `Ctrl+V` paste-anywhere auto-routing, `Ctrl+K` Command Palette, `npm test` (Vitest deep engine audit), and `npm run check` route/icon integrity validator.

## Local Development & Build

```bash
npm install
npm run dev      # Start local Vite dev server
npm run build    # Typecheck (tsc -b) + production bundle into dist/
```

## GitHub Pages Deployment

Configured via `.github/workflows/deploy.yml` with relative asset base (`base: './'` in `vite.config.ts`). Push to `main` and enable **Settings → Pages → Source: GitHub Actions**.

## Repository Documentation (For Developers & AI Agents)

- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — Lazy chunking, virtualized spreadsheet engine, PDF/OCR pipeline, and how to add new tools.
- [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md) — 3D tactile card surfaces, typography, color palette, dark/light tokens, and anti-clutter rules.
- [`docs/WORKFLOWS.md`](./docs/WORKFLOWS.md) — Recommended multi-tool browser pipelines and CI/CD workflows.
- [`docs/CHANGELOG_AND_DECISIONS.md`](./docs/CHANGELOG_AND_DECISIONS.md) — Complete chronological record of user prompts, feedback, architectural decisions, and file-by-file changes.
