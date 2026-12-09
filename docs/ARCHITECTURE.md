# PaperDesk Architecture Guide

## 1. Core Principles

1. **Zero Backend / Zero Upload:** All file parsing and generation happens in browser memory (`ArrayBuffer`, `Blob`, Canvas, Web Crypto, WebAssembly).
2. **Strict Lazy Loading:** The initial shell (`src/App.tsx`, `LandingPage.tsx`, `CommandPalette.tsx`) stays lightweight (~100 KB gzipped). Heavy engines are dynamically imported only when a user launches a matching tool via `React.lazy` in `src/components/ToolRouter.tsx` and split into isolated chunks in `vite.config.ts`:
   - `engine-pdf-lib` (`pdf-lib`)
   - `engine-pdfjs` (`pdfjs-dist` + local bundled `pdf.worker.min.mjs`)
   - `engine-xlsx` (`xlsx`)
   - `engine-jspdf` (`jspdf` + `jspdf-autotable`)
   - `engine-ocr` (`tesseract.js`)
   - `engine-docx` (`mammoth`)
   - `engine-zip` (`jszip`)

## 2. Directory Structure

```text
src/
├── App.tsx                       # App shell, sidebar nav, sub-page router, Ctrl+K & theme
├── index.css                     # Tailwind v4 + 3D tactile surface CSS variables & animations
├── data/toolsCatalog.ts          # Typed registry of 117 tools + 9 category definitions
├── hooks/
│   ├── useTheme.ts               # Light/Dark mode persisted in localStorage
│   └── useToolUsage.ts           # Tracks pinned & recently/frequently used tools
├── components/
│   ├── LandingPage.tsx           # Hero, Smart Dropzone auto-router, Bento showcase, Quick Launch
│   ├── ToolCard.tsx              # 3D tactile tool card with category gradient icon squircle
│   ├── CommandPalette.tsx        # Raycast-style Ctrl+K search with "Engine Details" preview pane
│   ├── ToolRouter.tsx            # React.lazy dynamic module loader
│   ├── WorkflowsPage.tsx         # Chained multi-tool pipelines page
│   ├── │   └── DynamicIcon.tsx           # Tree-shaken explicit Lucide icon lookup map
├── lib/
│   ├── pdfWorker.ts              # Offline-safe local pdfjs-dist worker loader
│   ├── pdfToExcelEngine.ts       # Dual Engine (Native XY clustering + Tesseract OCR)
│   └── excelToPdfEngine.ts       # Dual Engine (Vector AutoTable + Visual Canvas Grid)
└── tools/
    ├── OfficeStudio.tsx          # Unified Doc / Excel / PDF Workspace + MS Office shortcuts
    ├── office/ExcelSheetEngine.tsx # 60fps virtualized Spreadsheet grid + AutoFilter + Undo/Redo
    ├── PdfToExcelTool.tsx        # PDF -> Excel UI + preview
    ├── ExcelToPdfTool.tsx        # Excel -> PDF UI + preview
    ├── PdfMergeSplitTool.tsx     # Merge & split/extract PDFs
    ├── PdfSignTool.tsx           # Draw signature & diagonal watermark onto PDF
    ├── PdfProTools.tsx           # Rotate/delete, PDF->PNG ZIP, Images->PDF, Text, Metadata
    ├── ImageTools.tsx            # Resize, compress, WebP/JPG/PNG conversion
    ├── ImageOcrZipTools.tsx      # Image OCR, EXIF stripper, ZIP archive, AES-256 encrypt, Pomodoro
    ├── DataDevTools.tsx          # CSV<->JSON, Base64, Regex, JWT, URL, Timestamp, Chmod, Base
    ├── DocTextTools.tsx          # Text case/line/count, Diff, Markdown preview, Invoice PDF
    ├── JsonFormatterTool.tsx     # JSON pretty-print / minify / validator
    ├── QrGeneratorTool.tsx       # QR PNG/SVG generator
    ├── QuickCalcTool.tsx         # EMI, SIP, Percentage, Unit converter
    └── HashUuidTool.tsx          # SHA-1/256/512, UUID v4, crypto password generator
```

## 3. Office Studio Performance Architecture

Earlier versions lagged because every cell re-rendered on selection moves and formulas recalculated inline. `src/tools/office/ExcelSheetEngine.tsx` solves this via:
- **Row Virtualization:** Only ~25–35 visible rows (plus 10 overscan rows) render inside the DOM at `ROW_HEIGHT = 28px`, allowing 1,000+ row sheets to scroll smoothly at 60fps.
- **`React.memo` Row Components (`SheetRow`):** Moving the cursor only updates affected rows.
- **Pre-cached Formula Evaluation:** `evaluatedRows` only recomputes when cell data actually changes, never on pointer/keyboard navigation.
- **PDF Render Cancellation:** `OfficeStudio.tsx` cancels any in-flight `pdfjs` `renderTask` before starting a new zoom/page render.

## 4. How to Add a New Tool

1. Create a self-contained React component under `src/tools/`. Keep heavy dependencies dynamically imported inside handlers (`await import('...')`).
2. Add or update its entry in `src/data/toolsCatalog.ts` with `implemented: true`.
3. Map its `id` in `src/components/ToolRouter.tsx`.
4. Ensure any new Lucide icon name is imported and registered in `src/components/DynamicIcon.tsx`.
5. Run `npm run build` to verify TypeScript and Vite bundle splitting.
