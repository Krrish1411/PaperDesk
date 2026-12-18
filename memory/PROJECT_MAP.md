# PaperDesk — Project Map

**Overview:** PaperDesk is a 100% client-side, zero-upload browser studio for PDFs, spreadsheets, Word docs, images, audio/video media, Indian-friendly business documents, calculators, and developer utilities. Everything runs locally in browser memory, Web Workers, and WebAssembly — with zero backend servers, zero analytics, and zero runtime CDN requests.

**GitHub Repo:** `https://github.com/Krrish1411/PaperDesk` (Live: `https://krrish1411.github.io/PaperDesk/`, synced at `origin/main` commit `801af9f`, T0–T13 complete).

---

## Tech Stack

- **App Shell & UI:** React 19, TypeScript 5.7, Vite 6.2, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react` icons, self-hosted `@fontsource/*` fonts (`Inter`, `JetBrains Mono`, `Caveat`).
- **PDF Engines:** `pdf-lib` (merge, split, sign, flatten, crop, N-up), `pdfjs-dist` (local `pdf.worker.min.mjs` for rendering/text extraction), `@neslinesli93/qpdf-wasm` (real AES-256 lock/unlock via `public/qpdf/qpdf.wasm`), `pkijs` + `asn1js` (lazy `engine-pki` chunk for PKCS#7/CMS + X.509 signature verification), `jspdf` + `jspdf-autotable` + self-hosted `public/fonts/NotoSans-{Regular,Bold}.ttf` (Unicode `₹` PDFs).
- **Office & Data:** SheetJS `xlsx@0.20.3` (formulas/types/dates/sheets preserved via `excelPreserveEngine.ts`), `mammoth` (DOCX), `papaparse`, `js-yaml`, `fast-xml-parser`, `sql-formatter`, `marked`, `turndown`, `katex`, `diff`, `dompurify`.
- **Image, OCR & Media:** HTML5 Canvas, `upng-js` (quantized PNGs), `libheif-js` (lazy HEIC/HEIF), `jsqr`, `jsbarcode`, `gifenc`, `jszip`, `tesseract.js` + `@tesseract.js-data/{eng,hin,spa,fra,deu}`, `@ffmpeg/ffmpeg` + `@ffmpeg/core` (lazy single-threaded WASM, no COOP/COEP headers needed).
- **Offline PWA & SEO:** `vite-plugin-pwa` (Workbox `generateSW` + `public/sw-share.js` Web Share Target handler, ~4.0 MB precache + on-demand `paperdesk-heavy-engines-v1` cache), `scripts/prerender-seo.mjs` (all `243` `/tools/<slug>/index.html` pages + `FAQPage` schemas + `sitemap.xml`).
- **Testing & CI:** Vitest 5.1 (`jsdom` + Node fixture tests in `tests/`, 36 test files / 135 tests), GitHub Actions Pages deploy (`.github/workflows/deploy.yml`: `npm audit --omit=dev` -> `npm test` -> `npm run build` -> deploy).

---

## Folder Map

```text
index.html                  # App shell HTML (no external font CDNs)
README.md, CONTRIBUTING.md  # Launch-ready project README, privacy table, & contributor guidelines
vite.config.ts              # Build, manualChunks, local engine asset copy plugin, Workbox PWA rules
.github/
  workflows/deploy.yml      # Test- & audit-gated GitHub Pages CI/CD pipeline
  workflows/cleanup-runs-artifacts.yml # Daily scheduled + manual Actions run & artifact cleaner
  ISSUE_TEMPLATE/           # GitHub bug_report.md & feature_request.md templates
scripts/
  check-catalog.mjs         # Checks 0 duplicate IDs, 0 unmapped core routes, 0 missing icons
  prerender-seo.mjs         # Generates dist/tools/<slug>/index.html (zero redirect) + sitemap.xml
  e2e-browser-audit.mjs     # Browser audit helper script
public/
  favicon.svg, 404.html, manifest.webmanifest, sw-share.js, icon-192.png, icon-512.png, icon-512-maskable.png
  fonts/NotoSans-*.ttf      # Self-hosted ₹ Unicode fonts for jsPDF
  qpdf/qpdf.wasm            # Self-hosted qpdf WASM binary
src/
  main.tsx                  # React mount, FileTrayProvider, @fontsource imports, root-safe sw.js registration
  App.tsx                   # Main shell, hash/path router, paste/drop handlers, Send-to & Workflow bars
  index.css                 # Warm Editorial Paper theme, [data-accent] light/dark tokens, Tailwind v4, motion keyframes, 44px touch rules
  config/site.ts            # Single source of truth for SITE_URL / SITE_NAME
  types/tool.ts             # ToolCategory (14 categories), EngineConfig union, ToolDataKind, ToolDefinition
  data/
    toolsCatalog.ts         # 149 core tools + 14 category definitions
    categoryColors.ts       # Shared category color tokens
  context/
    FileTrayContext.tsx     # React context + IndexedDB File Tray + publishOutput listener
    ToastContext.tsx        # Global toast provider + notifyToast() + auto publishOutput save toasts
  hooks/
    useTheme.ts             # Light/dark theme state
    useUiSettings.ts        # Accent (data-accent), radius, density, dot-grid, handwritten, sidebar, recent toggles, motionMode
    useToolUsage.ts         # Pinned tools & usage frequency/recency tracking
    useToolCollections.ts   # Custom user tool packs (paperdesk_collections_v1)
    useRecentFiles.ts       # Last 8 opened files metadata + in-memory sessionFileCache Map
    useShortcuts.ts         # Customizable keyboard shortcuts (Ctrl+K, Alt+H/T/W/S/D/B/F, Esc, Shift+?)
    useDebouncedValue.ts    # Generic debounced value hook with timer cleanup for live canvas/encode tools
    useSlidingPill.ts       # SSR-safe 2D sliding tab indicator hook (ResizeObserver + translate3d)
  utils/
    motion.ts               # 4-variant kinetic assembly + 2x speedup after first motion
  components/
    AppHeader.tsx           # Extracted sticky top bar (mobile drawer trigger, search, shortcuts, Office Studio, theme)
    LockedPdfModal.tsx      # Extracted encrypted-PDF qpdf-wasm unlock prompt
    ShortcutsHelpModal.tsx  # Extracted keyboard shortcuts cheat-sheet modal
    Sidebar.tsx             # 5-group simplified sidebar (PDF, Sheets & Docs, Images & Media, Business, More)
    LandingPage.tsx         # Focused Home: instant hero LCP, dropzone, 5 common tasks, recent files, pinned/top tools
    ToolRouter.tsx          # React.lazy switcher for all core modules + ParameterizedEngines
    CommandPalette.tsx      # Ctrl+K search across ALL_TOOLS + ALL_PRESET_TOOLS + Hinglish aliases
    FileOpenWithModal.tsx   # Drop/paste smart file preview & recommended tool picker
    FileTrayBar.tsx         # Bottom-right persistent File Tray drawer (never overlaps sidebar or bottom nav)
    MobileBottomNav.tsx     # Mobile-only fixed bottom navigation bar (Home · Tools · Search · Tray)
    ToolWorkspace.tsx       # Unified tool layout primitives (ToolSplitLayout, ToolStageLayout, ToolSectionCard, ToolDropzone w/ drag-over state)
    ToastContainer.tsx      # Top-right non-blocking aria-live global toast notifications
    CollectionPicker.tsx    # Active-tool popover to save/remove tool across custom collections
    WorkflowsPage.tsx       # Built-in chained pipelines + custom visual workflow builder & #workflow= share links
    InlineNextStepBar.tsx   # Context-aware inline "Next Step" output chaining bar (max 3 contract tools)
    SettingsPage.tsx        # Theme, craft, privacy toggles, shortcuts, MyDetailsCard, OfflineEnginesCard
    MyDetailsCard.tsx       # Reusable business profile, client list & single-file JSON Backup export/import
    OfflineEnginesCard.tsx  # Heavy offline engine downloader + 8 GB RAM & Storage Telemetry panel
    PrivacyPage.tsx         # Privacy guarantees, live browser capability probes, Wipe All Site Data
    IntroPage.tsx           # Editorial local-first overview page
    ToolGuideSection.tsx    # Collapsed <details> "How to use" footer below each tool
    ToolErrorBoundary.tsx   # Isolates runtime crashes inside a tool frame with Try Again / Back
    CustomSelect.tsx        # SSR-safe theme-matched custom dropdown (replaces all native <select> elements)
    NumericSlider.tsx       # Keyboard-editable number input + range slider (Shift+Arrow 10x, onCommit)
    CopyIconButton.tsx      # Reusable 160ms blur-crossfade Copy -> Check confirmation button
    ToolCard.tsx, ToolVisual.tsx, PdfPagePreviews.tsx, DynamicIcon.tsx, BrandLogo.tsx,
    BuyMeCoffeeButton.tsx, RollingCounter.tsx, ScrollReveal.tsx
  lib/
    assetUrl.ts             # resolveRootAsset() for root & prerendered /tools/<slug>/ deep links
    csvSafe.ts              # CWE-1236 CSV formula-injection cell/row sanitizer
    publishOutput.ts        # Central export helper: browser download + File Tray + Send-to + Workflow sink
    toolContracts.ts        # accepts/produces contracts + getSendToSuggestionsForOutput (max 3)
    workflowRunner.ts       # Step-by-step workflow state machine (running / review / retry / back)
    fileTrayStore.ts        # IndexedDB store + keepFiles toggle + oldest-first maxTotalMb eviction
    shareInbox.ts           # IndexedDB paperdesk-share-inbox-v1 pop helper for PWA share_target
    memoryTelemetry.ts      # Storage quota, WASM Cache size, Tray bytes, safe Chromium JS Heap & RAM unload
    myDetailsStore.ts       # Reusable business details & saved clients
    documentRegister.ts     # Saved quotes/invoices/receipts/credit notes/packing slips + Excel export
    backupManager.ts        # JSON export/restore for all paperdesk_* localStorage keys
    offlineManager.ts       # Heavy engine Cache Storage downloader (OCR ~16MB, Video ~31MB, PDF/Fonts ~3MB)
    pdfOperations.ts        # Lossless/recompressed PDF compress + AcroForm flatten
    pdfRedactEngine.ts      # Character-level PDF text search boxes + rasterized permanent redaction
    pdfCryptoGuard.ts       # Encrypted PDF detection, qpdf-wasm lock/unlock, signature tag inspection
    pdfCryptoVerify.ts      # Cryptographic PKCS#7/CMS SignedData & X.509 CA trust chain verifier (pkijs/asn1js)
    pdfUnicodeFont.ts       # Registers self-hosted NotoSans Regular/Bold on jsPDF for ₹ support
    pdfWorker.ts            # Local bundled pdfjs-dist worker setup
    pdfToExcelEngine.ts     # Dual-engine (native XY clustering + Tesseract OCR) + triggerDownload alias
    excelToPdfEngine.ts     # Dual-engine (vector AutoTable + visual canvas grid)
    excelPreserveEngine.ts  # Preserves SheetJS workbook formulas, number types, dates, and sheets
    csvSqlEngine.ts         # Multi-table pure-TS SQL query engine (JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT)
    heicDecoder.ts          # Lazy libheif-js HEIC/HEIF decoder
    ffmpegEngine.ts         # Lazy single-threaded ffmpeg.wasm w/ progress listener cleanup & 3-min idle auto-terminate
    tesseractLocal.ts       # Self-hosted Tesseract worker, LSTM core, and 5 traineddata paths
    indiaFormat.ts          # en-IN currency (₹), number formatting & amountToIndianWords helpers
    gstInvoiceEngine.ts     # Indian GSTIN validation, CGST+SGST/IGST split, HSN summary & Unicode PDF builder
    exactKbEncoder.ts       # Binary-search exact-KB JPEG solver, COM padding & Indian exam form presets
    perspectiveWarp.ts      # 3x3 projective homography solver & bilinear perspective scan filter engine
    bulkRenameEngine.ts     # Deterministic batch rename rules (regex, numbering, case) + collision deduping
    sanitize.ts             # DOMPurify HTML/SVG/MathML sanitization helpers
    universalConverter.ts   # Multi-category lazy conversion engine (Video/Audio/Image/PDF/Doc/Data + ICO/BMP)
    searchAliases.ts        # Hinglish & natural-language task search scoring
  tools/
    registry.ts             # Merges TOOLS_CATALOG + batch-*.ts; collapses 6 preset families into hubs
    batches/batch-*.ts      # 8 declarative packs (94 explicit entries + array-generated mega presets)
    ParameterizedEngines.tsx # Shared engine for unit, social, image, text, calc, CSS, generator presets
    OfficeStudio.tsx + office/ExcelSheetEngine.tsx # Virtualized 60fps Excel/Doc/PDF studio (Alpha)
    InvoiceStudioTool.tsx   # 3-column Business Studio (Invoice, Quote/PO, Credit Note, Receipt, Packing Slip)
    GstInvoiceTool.tsx, FormPhotoKbTool.tsx, PdfFormFillerTool.tsx, DocScannerTool.tsx,
    SearchablePdfTool.tsx, BulkRenamerTool.tsx, UniversalConverterTool.tsx,
    Pdf*.tsx, Image*.tsx, PhotoEditorTool.tsx, MediaStudioTools.tsx, VideoEditorTool.tsx,
    ScreenshotStudioTool.tsx, CsvStudioTool.tsx, SpreadsheetExtendedTools.tsx, DataDevTools.tsx,
    Dev*.tsx, Doc*.tsx, QuickCalcTool.tsx, CalculatorsSuite.tsx, HashUuidTool.tsx,
    PasswordGeneratorTool.tsx, UuidGeneratorTool.tsx, QrGeneratorTool.tsx, JsonFormatterTool.tsx,
    ProExpansionTools.tsx, HighUtilityTools.tsx, ExtractorFontTools.tsx, SocialDesignTools.tsx,
    BusinessUtilityTools.tsx, UtilitiesStudioTools.tsx, DesignStudioTools.tsx, SecurityExtendedTools.tsx
tests/                      # 36 Vitest files (135 tests): fixtures, T0-T13, phase1-4, v2/v2.2/v2.3, sql-studio, live journeys, SSR mount audit
docs/                       # ARCHITECTURE.md, TOOL_STATUS.md, ROADMAP.md, PENDING_FEATURES.md, DESIGN_SYSTEM.md
```

---

## Screens, Data Flows & Browser Storage

### Screens & Overlays
- **Pages:** **Home** (`LandingPage`), **All Tools** (14-category bento + sort/filter + custom collections), **Workflows** (`WorkflowsPage` + custom builder), **Introduction** (`IntroPage`), **Settings** (`SettingsPage`), **Privacy Center** (`PrivacyPage`), and **Active Tool Workbench** (open tabs bar up to 5 tools, `Centered`/`Wide` toggle, `Save` collection picker, `Pin`, step bar when running a workflow, `Send to` bar, collapsed `ToolGuideSection`).
- **Global Modals & Overlays:** **Command Palette** (`Ctrl+K`), **File Open With Modal** (on drop or paste), **Locked PDF Password Prompt** (unlocks encrypted PDFs with `qpdf-wasm` before opening a tool), **Keyboard Shortcuts Help** (`Shift+?`), **Global Drag-and-Drop Overlay**, **Mobile Bottom Nav** (`md:hidden`), **Toast Container**, and bottom-right **File Tray Bar**.

### Core Data Flows
1. **Routing & Deep Links:** Hash routes (`#tool=<id>`, `#page=<view>`) and direct pre-rendered `/tools/<slug>/` paths (`window.__PAPERDESK_INITIAL_TOOL__`) resolve through `resolveToolTarget()` (`src/tools/registry.ts`), applying `TOOL_ID_REDIRECTS` and `PRESET_REDIRECTS` without full page reloads.
2. **Input Handoff:** Drag-drop or `Ctrl+V` paste (for files, JWT tokens, or JSON) routes to `FileOpenWithModal` or directly opens the matching tool. If a `.pdf` is encrypted, `checkPdfEncrypted()` prompts for a password and unlocks losslessly via `qpdf-wasm` before passing `initialFile` into `ToolRouter`.
3. **Output Chain (`publishOutput`):** Calling `publishOutput()` (`src/lib/publishOutput.ts`, or `triggerDownload()` in `pdfToExcelEngine.ts`) downloads the file AND sends it to:
   - `FileTrayContext` (adds item to IndexedDB tray drawer),
   - `App.tsx` `latestOutput` (renders max 3 contract-compatible tools in **Send to** via `toolContracts.ts`), and
   - `WorkflowRunState` (captures output for review/retry/next step in `workflowRunner.ts`).
4. **Business Data & Backup:** `MyDetailsCard` + `InvoiceStudioTool` share `myDetailsStore` and `documentRegister` (Quote -> Invoice -> Receipt conversion + Excel export). `backupManager.ts` exports/restores all `paperdesk_*` / `paperdesk-*` `localStorage` keys as one `.json` file.

### Browser Storage & Databases (100% Local)
- **IndexedDB:** `paperdesk-file-tray-v1` (object store `items` — evicted oldest-first when exceeding `maxTotalMb`) and `paperdesk-share-inbox-v1` (temporary Web Share Target inbox cleared on mount).
- **Cache Storage (PWA):** Workbox precache (shell + light tools, `~3.9 MB`) + runtime cache `paperdesk-heavy-engines-v1` (OCR, `ffmpeg.wasm`, `qpdf.wasm`, `NotoSans` TTFs).
- **In-Memory Session Cache:** `sessionFileCache` Map (`useRecentFiles.ts`) holds recent `File` objects for 1-click re-open without bloating `localStorage`.
- **`localStorage` Keys:**
  - `paperdesk_ui_settings_v1`, `paperdesk_theme`, `paperdesk_tool_usage_v1`, `paperdesk_recent_files_v1` (all auto-read legacy `localbox_*` keys on first load)
  - `paperdesk_shortcuts_v1`, `paperdesk_tray_settings_v1`, `paperdesk_collections_v1`
  - `paperdesk_my_details_v1`, `paperdesk_document_register_v1`, `paperdesk_custom_workflows_v1`
  - `paperdesk_scratchpad`, `paperdesk_gst_invoice_v1`, `paperdesk_bizdoc_<docType>` (drafts for `invoice`, `quote`, `credit-note`, `receipt`, `packing-slip`)
