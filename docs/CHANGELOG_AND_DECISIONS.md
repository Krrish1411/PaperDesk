# LocalBox — Changelog, User Instructions & Architectural Decisions

This log documents every user instruction/prompt, design feedback, architectural decision, and exact file change made in this repository so any developer or AI assistant inspecting the project has complete context.

---

## Session Timeline & Instructions

### Prompt 1 — Initial Vision & 100+ Tool Ideation
- **User Request:** Build an all-in-one browser-based toolkit (PDF merge/split/resize/compress/sign, Excel, calculators, etc.) where nothing is uploaded to any server, suggest 100+ client-side tools, and explain how to host it on GitHub Pages (short and to the point).
- **Outcome:** Suggested 115 client-side tools across 8 domains and outlined the static Vite + React + Tailwind + GitHub Pages architecture using lazy-loaded browser engines.

### Prompt 2 — Dual-Engine PDF↔Excel + OCR, In-Browser Office Suite, Shortcuts & Search
- **User Request:**
  - Add **PDF → Excel** and **Excel → PDF** with **Dual Engine and OCR**.
  - Build an **In-Browser Office Studio** where users can preview/open Doc, PDF, and Excel files with Microsoft Office shortcuts.
  - Provide smart search with descriptions of what each tool does, frequently used tools on top, good icons, animations, and a lightweight Vite + React + TypeScript + Tailwind stack.
- **Initial Build Implemented:**
  - Scaffolded Vite + React 19 + TypeScript + Tailwind CSS v4 project (`package.json`, `vite.config.ts`, `tsconfig.json`, `.github/workflows/deploy.yml`).
  - Created `src/lib/pdfToExcelEngine.ts` (Native PDF.js coordinate clustering + Tesseract.js OCR) and `src/lib/excelToPdfEngine.ts` (Vector AutoTable + Visual Canvas Grid).
  - Created `src/tools/OfficeStudio.tsx`, `src/tools/PdfToExcelTool.tsx`, `src/tools/ExcelToPdfTool.tsx`, `src/tools/PdfMergeSplitTool.tsx`, `src/tools/PdfSignTool.tsx`, `src/tools/ImageTools.tsx`, `src/tools/JsonFormatterTool.tsx`, `src/tools/QrGeneratorTool.tsx`, `src/tools/QuickCalcTool.tsx`, `src/tools/HashUuidTool.tsx`.
  - Created `src/data/toolsCatalog.ts` (117 catalogued tools), `src/hooks/useToolUsage.ts`, `src/components/CommandPalette.tsx`.

### Prompt 3 — Deep UI Overhaul, 3D Tactile Aesthetic, 60fps Excel Engine, Organization & Documentation
- **User Feedback & Requirements:**
  1. **UI / Aesthetic / 3D Depth / Typography / Icons:** Previous UI felt "white-coded" (vibe-coded/outdated), lacked spacing, modern fonts, colorful gradient text, dark/light contrast depth, and proper icon containers. Requested 3D shadowed cards, vibrant colors, proper spacing, and clean modern vector icons (no outdated emojis).
  2. **Introductory / Landing Page:** Needed a dedicated welcome/intro page instead of dropping straight into a wall of cards.
  3. **Office Studio Performance & Full Microsoft Excel Features:** Opening/editing spreadsheets in Office Studio lagged heavily. Requested Microsoft-smooth performance plus Excel controls & shortcuts: `Shift+Click`, `Shift+Arrow`, `Ctrl+Arrow`, `Ctrl+Shift+Arrow`, `Ctrl+A`, `Ctrl+Space`, `Shift+Space`, `Ctrl+D`/`Ctrl+R`, `Ctrl+Z`/`Ctrl+Y`, `Alt+Down` column dropdowns/AutoFilter, sorting, cell formatting dropdowns, and `Alt+=` AutoSum.
  4. **Proper Organization ("All" view + No Fake Clutter):** Clicking "All" previously dumped 117 cards unorganized, mixed with 100+ non-working "Blueprint" cards and redundant self-explanatory text (`"Auto-adapts as you use tools"`, `"Live"`, `"Blueprint"`, checklist icons). Requested structured sub-pages, automatic category organization inside `All Tools`, and clean separation of live vs upcoming items.
  5. **Workflows & Comprehensive Repo `.md` Files:** Requested workflow suggestions and Markdown documentation explaining the tool, instructions given, and exact changes made so any AI reading the repo understands LocalBox.

- **Changes Made in Response to Prompt 3:**
  - **Fonts & 3D Design Tokens:**
    - Updated `index.html` to load `Plus Jakarta Sans`, `Inter`, and `JetBrains Mono`.
    - Rewrote `src/index.css` with `.card-3d`, `.surface-3d`, `.icon-3d`, `.mesh-bg`, and `.text-gradient-brand` supporting both Light and Dark themes.
  - **60fps Virtualized Excel Engine (`src/tools/office/ExcelSheetEngine.tsx`) + Updated `src/tools/OfficeStudio.tsx`:**
    - Replaced unmemoized full-table DOM rendering with **row virtualization** (`ROW_HEIGHT = 28px`, overscan 10 rows) and `React.memo` `SheetRow` components.
    - Pre-cached formula evaluations so selection/navigation causes zero formula recomputation.
    - Added full Excel selection (`Shift+Click`, drag-select, `Shift+Arrow`, `Ctrl+Arrow`, `Ctrl+Shift+Arrow`, `Ctrl+A`, `Ctrl+Space`, `Shift+Space`), multi-cell TSV clipboard (`Ctrl+C/X/V`), Undo/Redo stack (`Ctrl+Z/Y`), Fill Down/Right (`Ctrl+D/R`), `Alt+=` AutoSum, `Alt+Down` Column AutoFilter & Sort dropdowns, Ribbon tabs (`Home`, `Insert`, `Data`), Color/Number Format dropdowns, and live `Count / Avg / Min / Max / Sum` status bar.
    - Added PDF render task cancellation + DPR scaling in `OfficeStudio.tsx` and expanded Word ribbon controls (Heading/Size dropdowns, Strikethrough, Table insert).
  - **Expanded Live Toolset (11 → 43 Live Tools):**
    - Installed `jszip` (`package.json`, `vite.config.ts` `engine-zip` chunk).
    - Added `src/tools/PdfProTools.tsx` (Rotate/Delete pages, PDF→PNG ZIP, Images→PDF, PDF→Text, PDF Metadata editor/stripper).
    - Added `src/tools/ImageOcrZipTools.tsx` (Image OCR, EXIF Stripper, ZIP Creator/Extractor, AES-256 Encrypt/Decrypt, Pomodoro).
    - Added `src/tools/DataDevTools.tsx` (CSV↔JSON, Base64↔File, Regex Tester, JWT Decoder, URL Encoder, Unix Timestamp, Chmod, Number Base).
    - Added `src/tools/DocTextTools.tsx` (Word/Case/Line Studio, Text Diff, Markdown Live Preview, Invoice PDF Maker).
    - Updated `src/components/ToolRouter.tsx` and `src/data/toolsCatalog.ts` (`implemented: true` on 43 tools + category `gradient` & `description` metadata).
  - **Structured Multi-Page App & Anti-Clutter UI:**
    - Created `src/components/LandingPage.tsx` (Introductory Hero, Smart File Dropzone auto-routing files to Office Studio/Image/ZIP, Bento Flagship cards, Quick Launch dock).
    - Created `src/components/WorkflowsPage.tsx` (Chained browser pipelines).
    - Created `src/components/RoadmapPage.tsx` (Dedicated page for the 74 queued modules so `All Tools` remains 100% live).
    - Updated `src/components/ToolCard.tsx`, `src/components/CommandPalette.tsx`, and `src/App.tsx` (Left navigation rail, automatic category grouping in `All Tools`, 3D gradient icon tiles, removed redundant badges/filler text).
  - **Documentation Suite:**
    - Created `README.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN_SYSTEM.md`, `docs/WORKFLOWS.md`, and `docs/CHANGELOG_AND_DECISIONS.md`.

### Prompt 4 — Full 117-Tool Coverage (Zero Unmapped Tools)
- **User Request:** Noticed `scientific-calc` and unmapped roadmap items showed `"Plug module into src/tools/"`; requested making every tool working.
- **Changes Made:**
  - Implemented all remaining modules across 8 domain suites:
    - `src/tools/CalculatorsSuite.tsx` (`scientific-calc`, `gst-vat-calc`, `salary-calc`, `tip-splitter`, `date-age-calc`, `timezone-planner`, `bmi-bmr-calc`, `data-size-calc`, `fuel-cost-calc`, `aspect-ppi-calc`).
    - `src/tools/PdfExtendedTools.tsx` (`pdf-compress`, `pdf-page-numbers`, `pdf-protect`, `pdf-unlock`, `pdf-crop`, `pdf-flatten`, `pdf-redact`, `pdf-nup`, `pdf-compare`).
    - `src/tools/SpreadsheetExtendedTools.tsx` (`csv-xlsx-convert`, `json-yaml-xml`, `csv-cleaner`, `csv-merge-split`, `csv-chart`, `sql-on-csv`, `markdown-table`, `html-table-csv`, `json-diff`, `mock-data`).
    - `src/tools/ImageDesignTools.tsx` (`svg-optimizer`, `bg-remover`, `image-watermark`, `color-palette`, `image-censor`, `screenshot-mockup`, `image-grid-split`, `image-collage`, `favicon-gen`, `qr-scanner`, `barcode-gen`, `heic-to-jpg`, `meme-maker`).
    - `src/tools/DocExtendedTools.tsx` (`regex-replace`, `lorem-ipsum`, `richtext-markdown`, `speech-to-text`, `text-to-speech`, `resume-builder`, `scratchpad`, `typing-test`).
    - `src/tools/DevExtendedTools.tsx` (`code-minify`, `cron-parser`, `color-contrast`, `css-playground`, `html-entities`, `cidr-calc`, `browser-info`, `svg-to-jsx`).
    - `src/tools/SecurityExtendedTools.tsx` (`checksum-verify`, `image-stego`, `random-wheel`, `pwa-offline-check`).
    - `src/tools/MediaStudioTools.tsx` (All 12 audio/video tools using Web Audio API WAV encoding, Canvas + MediaRecorder, `getDisplayMedia`, `getUserMedia`, and SRT/VTT shifting).
  - Mapped all **117 / 117** catalog tools in `src/components/ToolRouter.tsx` and marked `implemented: true` on all 117 entries in `src/data/toolsCatalog.ts`.
  - Updated `src/components/RoadmapPage.tsx` to showcase V2 WebGPU / DuckDB-Wasm / FFmpeg.wasm upgrades.

### Prompt 5 — Tactile Studio Sketch UI (Zero Gradients + Handwritten Accents), Real Client Libraries, Power-User UX & 18 Pro Tools
- **User Request:**
  - Keep crisp borders, badges, strong typography, 3D depth/offset shadows, **no gradient styling**, and add a **handwritten accent style** without copying Jellykit's exact UI.
  - Install real client-side libraries, add productive power-user UX and build pipeline checks, explain Declarative Batch Registry + Shared Parameterized Engines (without refactoring to batch manifests yet), and add high-demand tools from Jellykit.
- **Changes Made:**
  - **Tactile Sketch 3D Aesthetic (`index.html`, `src/index.css`, `ToolCard.tsx`, `LandingPage.tsx`, `App.tsx`, `CommandPalette.tsx`):**
    - Removed all gradients (`text-gradient-brand`, `bg-gradient-*`); switched to solid flat pastel paper icon tiles (`tileBg` in `src/types/tool.ts` & `src/data/toolsCatalog.ts`), `1.75px` ink borders, `3px 3px 0` / `5px 5px 0` tactile 3D offset shadows, dot-grid studio paper background (`.sketch-bg`), and `Caveat` handwritten annotations + SVG underline squiggle.
  - **Client-Side Libraries Integrated:**
    - Installed `papaparse`, `js-yaml`, `fast-xml-parser`, `jsqr`, `jsbarcode`, `upng-js`, `exifr`, `marked`, `dompurify`, `turndown`, `katex`, `sql-formatter`, `diff`.
    - Upgraded `ImageDesignTools.tsx` (`jsqr` + `jsbarcode`), `SpreadsheetExtendedTools.tsx` (`js-yaml` + `fast-xml-parser`), and `DocExtendedTools.tsx` (`turndown`).
  - **18 New Tools (`src/tools/ProExpansionTools.tsx`) → 135 Live Tools Total:**
    - Added `latex-editor` (KaTeX), `sql-formatter`, `curl-converter`, `http-status-ref`, `descriptive-stats`, `ascii-unicode-table`, `totp-authenticator`, `keypair-gen`, `pii-redactor`, `hex-viewer`, `magic-bytes`, `margin-roi-calc`, `quote-po-maker`, `color-blindness`, `social-resizer`, `thread-splitter`, `morse-nato`, `slugify-reverse`.
  - **Power-User UX & Build Pipeline:**
    - Added Global Drop-Anywhere overlay and `Ctrl+V` Paste-Anywhere router in `src/App.tsx`.
    - Added `scripts/check-catalog.mjs`, `public/.nojekyll`, `npm run check`, and `cp dist/index.html dist/404.html` in `.github/workflows/deploy.yml`.

### Prompt 6 — Declarative Batch Registry + Shared Parameterized Engines + Jellykit Tool Selection Guide
- **User Request:** Implement the **Declarative Batch Registry + Shared Parameterized Engines** architecture and advise which remaining Jellykit tools are worth adding vs bloat.
- **Changes Made:**
  - Added typed `EngineConfig` union in `src/types/tool.ts`.
  - Created `src/tools/ParameterizedEngines.tsx` (shared UI + engines for `image-preset`, `unit-preset`, `text-transform`, `calc-preset`, `css-gen`, `code-image`, `batch-rename`, `conventional-commit`).
  - Created `src/tools/registry.ts` using Vite `import.meta.glob('./batches/batch-*.ts', { eager: true })` to auto-discover batch manifests.
  - Created 3 declarative manifests (`src/tools/batches/batch-images.ts`, `batch-calc-units.ts`, `batch-text-dev.ts`) adding 38 parameterized tools (bringing total to **173 live tools**).
  - Updated `ToolRouter.tsx`, `App.tsx`, `WorkflowsPage.tsx`, `RoadmapPage.tsx`, and `scripts/check-catalog.mjs` to validate and route the unified batch registry.

### Prompt 7 — Full-Width Responsive Layout, Live PDF Visual Previews, High-Utility Tools, Deep Audit Tests, Rounded Sidebar, Settings & Privacy Pages
- **User Request:**
  - Eliminate left/right blank whitespace, make layout mobile & tablet ready.
  - Add real live visual previews on PDF Split, Merge, Rotate, Sign, Crop, Page Numbers, etc.
  - Add remaining high-utility tools from Jellykit (binaural beats, duplicate finder, contact sheet, audio waveform, CSV quality, Base32, GraphQL, JSON Schema, Credit Note, etc.).
  - Perform a deep functional audit & test suite (no surface-only stubs).
  - Add a rounded customizable Sidebar, Settings page, and Privacy Policy page.
- **Changes Made:**
  - **Full-Width Responsive Shell & Rounded Sidebar (`src/App.tsx`, `src/components/Sidebar.tsx`):**
    - Removed `max-w-[1440px]` margins so the workspace expands across 100% of screen width (`1` to `5` grid columns on ultrawide, collapsible `w-[74px]`/`w-64` floating rounded sidebar, slide-over drawer on mobile/tablet).
  - **Live PDF Visual Previews (`src/components/PdfPagePreviews.tsx` + PDF tool upgrades):**
    - `PdfMergeSplitTool.tsx`: Page 1 live thumbnails in Merge queue; clickable multi-page thumbnail grid in Split/Extract synced with page range input.
    - `PdfProTools.tsx`: Live rotated thumbnails in Rotate/Reorder/Delete; page thumbnails in PDF→Images, Text, and Metadata.
    - `PdfSignTool.tsx`: Real-time PDF page canvas showing live signature image & diagonal watermark overlay at chosen X/Y coordinates.
    - `PdfExtendedTools.tsx`: Live Page 1 preview with Crop Margin dashed box overlay and Page Number preview badge.
  - **12 High-Utility Tools (`src/tools/HighUtilityTools.tsx`, `src/tools/batches/batch-high-utility.ts`) → 185 Live Tools Total:**
    - Added `binaural-beats`, `duplicate-finder`, `contact-sheet`, `audio-waveform`, `csv-missing`, `csv-delimiter`, `base32-encoder`, `graphql-formatter`, `json-schema-validator`, `css-button-gen`, `credit-note`, `md-to-pdf`.
  - **Deep Audit Fixes & Automated Test Suite (`tests/core.test.ts`):**
    - Fixed `video-to-gif` in `MediaStudioTools.tsx` to output genuine animated `.gif` bytes via `gifenc`.
    - Extracted and upgraded `src/lib/csvSqlEngine.ts` with full `SELECT`, `WHERE`, `GROUP BY`, `ORDER BY`, and `LIMIT` execution.
    - Upgraded `DocTextTools.tsx` to real `marked` + `DOMPurify` and `diff` (`diffLines`).
    - Added Vitest suite `tests/core.test.ts` testing PDF creation/merge/split/rotate, XLSX round-trip, SQL-on-CSV, JSON↔YAML↔XML, GIF binary encoding, Markdown/Diff, Web Crypto AES-256-GCM, and 185-tool registry integrity.
  - **Settings & Privacy Pages (`src/hooks/useUiSettings.ts`, `src/components/SettingsPage.tsx`, `src/components/PrivacyPage.tsx`):**
    - Live UI customization (theme, accent color, corner radius, density, dot-grid toggle, handwritten accents toggle) and transparent Privacy Policy with one-click local storage wipe.

### Prompt 8 — Warm Editorial Paper Craft UI (`jellykit.site` Alignment), Recent Files, Enhanced Sidebar/Settings/Privacy & 6 Tools
- **User Request:** Adopt `jellykit.site`’s cleaner Warm Editorial Paper UI/UX, Sidebar, Settings, and Privacy Center patterns while keeping LocalBox's rounded sidebar and tooling.
- **Changes Made:**
  - **Warm Editorial Paper Theme (`src/index.css`, `src/components/ToolCard.tsx`, `src/components/CommandPalette.tsx`):**
    - Switched to `#f7f5f0` / `#f2efe8` / `#fdfcf9` (Light) and `#161513` / `#121110` / `#1e1d1b` (Dark) warm stone surfaces, `1px` `--edge` hairline borders, soft multi-layer shadows (`--sh`, `--sh-lg`), and `color-mix` archival category tints.
  - **Home Flow & Recent Files (`src/hooks/useRecentFiles.ts`, `src/components/LandingPage.tsx`, `src/App.tsx`):**
    - Added 2-column Editorial Hero + Warm Tinted Dropzone (`dropzone-warm`), Quick Actions, **Recent Files** (with session file caching for 1-click re-open), **Your Tools**, **Most Used**, and plain-English **Common Tasks**.
  - **Sidebar, Settings & Privacy Upgrades (`src/components/Sidebar.tsx`, `src/components/SettingsPage.tsx`, `src/components/PrivacyPage.tsx`, `src/hooks/useUiSettings.ts`):**
    - Rounded sidebar now includes integrated `Ctrl+K` Search pill, archival category dots, and pinned footer (`Settings`, `Privacy`, `Roadmap`).
    - Settings adds `Recent files` / `Keep copies` / `Recently used tools` / `Sidebar` controls + live `navigator.storage.estimate()` meter.
    - Privacy Center adds live browser capability probes (`WebAssembly`, `Web Crypto`, `Canvas`, `Web Audio`, `ImageDecoder`, `SpeechSynthesis`), network/offline status, honest limitations, and one-click data wipe.
  - **6 New Tools (`src/tools/ExtractorFontTools.tsx`, `src/tools/batches/batch-extractors.ts`) → 191 Live Tools Total:**
    - Added `extract-emails`, `extract-urls`, `extract-hashtags`, `gif-frames`, `font-pairing`, `expense-report`.

### Prompt 9 — Docked Sidebar, Fixed Hero Highlight Collision, Human-Friendly Copy, Polished Buttons & Kinetic Scroll/Startup Motion
- **User Request:**
  - Attach the sidebar flush to the left edge & header instead of floating.
  - Fix the yellow `"right in your browser."` highlight colliding with `"Everything you need,"` above it.
  - Replace robotic/AI-sounding tool descriptions with natural, human-friendly text.
  - Polish button styling and add smooth directional fade/slide animations, automatic startup typewriter intro, and scroll-triggered reveal/exit animations.
- **Changes Made:**
  - **Docked Sidebar (`src/components/Sidebar.tsx`, `src/App.tsx`):** Attached sidebar flush (`sticky top-14 h-[calc(100vh-3.5rem)] border-r border-[var(--edge)] bg-[var(--paper-2)]`) with collapsible `w-[68px]`/`w-64` rail and mobile slide-over drawer.
  - **Fixed Hero Highlight & Startup Kinetic Intro (`src/components/LandingPage.tsx`, `src/index.css`):** Increased `h1` line-height (`leading-[1.16]`) and added clean `mt-2` separation on `.editorial-highlight`. Added automatic startup typewriter animation on the hero headline + staggered reveal of subcopy, buttons, and right-sliding Dropzone.
  - **Scroll & Page Motion (`src/components/ScrollReveal.tsx`, `src/index.css`, `src/App.tsx`):** Added `IntersectionObserver`-driven `ScrollReveal` (`up`/`left`/`right`) that smoothly fades/slides sections in and out on scroll, plus `animate-page-in` transitions when switching pages or opening tools.
  - **Buttons & Human Copy (`src/index.css`, `src/data/toolsCatalog.ts`, `src/tools/batches/*.ts`):** Upgraded `.btn-paper` and `.btn-primary` tactile hover/press states and replaced technical/robotic tool explanations with clear human descriptions.

### Prompt 10 — Full Kinetic DOM Startup Assembly Choreography
- **User Request:** Make every DOM box, sidebar item, card, and text block assemble organically from varied directions and timings on startup (before settling into a static page).
- **Changes Made:**
  - Created `src/utils/motion.ts` (`getAssembleStyle`, `getAssembleClass`, `markStartupDone`) generating deterministic pseudo-random directional offsets (`--dx`, `--dy`) and staggered `--delay` values.
  - Added `@keyframes assembleIn` + `.assemble-item` in `src/index.css`.
  - Wired `.assemble-item` across Header controls (`App.tsx`), Sidebar search/nav/categories/footer (`Sidebar.tsx`), Hero text/buttons/Dropzone/Quick Actions/Workspace/Most Used/Common Tasks (`LandingPage.tsx`), and Tool cards (`ToolCard.tsx`).

### Prompt 11 — 4-Variant Randomized Motion Engine & Configurable Page Trigger Mode
- **User Request:** Clarify whether kinetic box assembly should run on first load or every page click, and add 2–3 more animation styles randomized across DOM elements.
- **Changes Made:**
  - **4 Randomized Kinetic Variants (`src/index.css`, `src/utils/motion.ts`):** Added `assembleFlipIn` (3D perspective paper tilt `.assemble-v1`), `assemblePopSpring` (tactile stamp spring overshoot `.assemble-v2`), and `assembleUnfold` (editorial fold reveal `.assemble-v3`) alongside directional glide (`assembleIn` `.assemble-v0`). Every seeded DOM box now randomly draws one of the 4 variants, randomized direction (`--dx`/`--dy`), randomized tilt/skew physics (`--rx`, `--ry`, `--rot`, `--skew`), randomized duration (`--dur`), and stagger delay (`--delay`).
  - **Configurable Motion Mode (`src/hooks/useUiSettings.ts`, `src/components/SettingsPage.tsx`, `src/App.tsx`):** Kept **`First Load Only`** (`startup`) as the recommended default so initial load builds the full interface kinetically while subsequent clicks stay fast via `animate-page-in` + `ScrollReveal`, and added a selector in **Settings -> Appearance & Craft** allowing users to switch to **`Every Page Click`** (`every-page`, incrementing `motionEpoch` on page/category switches) or **`Minimal`** (`minimal`).
  - **All Seeded Call Sites & Tests (`src/components/LandingPage.tsx`, `src/components/Sidebar.tsx`, `src/components/ToolCard.tsx`, `src/components/WorkflowsPage.tsx`, `src/components/PrivacyPage.tsx`, `tests/motion.test.ts`):** Passed unique element seeds to `getAssembleClass(seed)` everywhere and added unit coverage in `tests/motion.test.ts`.

### Prompt 12 — Buy Me a Coffee, Sidebar Credit, Contact Link & Clean Settings Copy
- **User Request:** Add the Buy Me a Coffee button (`Krrish1411`, `#FFDD00`/`#000000`), `"Crafted By Krish Patel"` at the end of the sidebar, main website link (`https://krrish1411.github.io/`) in Settings Contact Us, and remove the `(4 Randomized Variants)` label phrasing.
- **Changes Made:**
  - Created `src/components/BuyMeCoffeeButton.tsx` (React-safe button matching the requested BMC `#FFDD00` / `#000000` styling and `https://www.buymeacoffee.com/Krrish1411` link without relying on `document.write()` third-party script execution).
  - Updated `src/components/Sidebar.tsx` footer with `BuyMeCoffeeButton` (compact icon when collapsed, full button when expanded) and `"Crafted By Krish Patel"` linking to `https://krrish1411.github.io/`.
  - Updated `src/components/SettingsPage.tsx` to replace `"Kinetic Motion Engine (4 Randomized Variants)"` with `"Page Animations"` and added a **Contact & Support** section with `https://krrish1411.github.io/` and `BuyMeCoffeeButton`.

### Prompt 13 — 2x Post-Startup Motion Speedup
- **User Request:** Keep initial startup speed as-is, double motion speed (2x) after the first motion so navigation never feels annoying, and suggest fresh product names beyond LocalBox.
- **Changes Made:**
  - Updated `src/utils/motion.ts` with `getMotionDurationScale()` (`1x` on initial load, `0.5x` = **2x speed** once `markStartupDone()` or `bumpMotionEpoch()` runs) and `data-motion-speed="2x"` sync on `:root`.
  - Updated `src/index.css` so `.assemble-item`, `.animate-page-in`, `.animate-from-right`, `.animate-from-left`, `.animate-fade-up`, `.animate-modal-pop`, and `.scroll-reveal` scale cleanly by `var(--motion-scale)` (`0.5` after first motion).
  - Triggered `markStartupDone()` on `navigate`, `selectCategoryFilter`, and `openTool` in `src/App.tsx`, and added unit assertions in `tests/motion.test.ts`.

### Prompt 14 — PaperDesk Rebrand, Refresh Fix, Centered Tool Workbench, Office Studio (Alpha), Workflow Builder & 191-Tool Audit
- **User Request:** Adopt **PaperDesk** branding, remove V2 Roadmap (and implement what makes sense cleanly), mark Office Studio in Alpha development, fix page refresh when entering certain tools, center awkward inside-tool layouts, audit all 191 tools via automated script, configure git (`krrish1411` / `tablenovo1411@gmail.com`), and surface pre-GitHub gaps & enhancements.
- **Changes Made:**
  - **PaperDesk Branding & PWA Manifest (`index.html`, `public/favicon.svg`, `public/manifest.webmanifest`, `src/App.tsx`, `src/components/PrivacyPage.tsx`, `src/hooks/*`, `src/tools/*`, `README.md`, `docs/*`):** Rebranded from LocalBox (`LB`) to **PaperDesk** (`PD`) with backward-compatible storage migration (`paperdesk_*` with `localbox_*` fallback).
  - **Stopped Tool-Open Refreshes (`vite.config.ts`, `src/components/ToolErrorBoundary.tsx`, `src/components/ToolRouter.tsx`, `src/App.tsx`):** Added `optimizeDeps.include` for all runtime libraries so Vite dev never triggers mid-session reloads on lazy chunk loads, added `ToolErrorBoundary` to isolate tool runtime errors safely, and added hash history navigation (`#tool=<id>`, `#page=<view>`) + `popstate` support so Browser Back works smoothly inside the SPA.
  - **Centered Tool Workbench (`src/App.tsx`, `src/index.css`):** Added `max-w-5xl mx-auto` centering for standard tools and `max-w-7xl mx-auto` for wide studio/PDF/canvas tools with a `Centered` / `Wide` toggle pill and unified focus styling inside `.tool-workbench`.
  - **Office Studio Marked Alpha (`src/tools/OfficeStudio.tsx`, `src/data/toolsCatalog.ts`, `src/App.tsx`, `src/components/LandingPage.tsx`):** Added explicit `Alpha` / `Alpha Development` badges and notes.
  - **Removed `RoadmapPage.tsx` & Built Custom Pipeline Builder (`src/components/Sidebar.tsx`, `src/components/WorkflowsPage.tsx`):** Replaced static V2 Roadmap cards with an interactive **Custom Tool Pipeline Builder** persisted in `localStorage`.
  - **Exhaustive 191-Tool Audit & E2E Script (`tests/all-tools.test.ts`, `scripts/e2e-browser-audit.mjs`, `src/tools/DataDevTools.tsx`, `src/tools/ProExpansionTools.tsx`):** Added an automated mount + DOM audit test rendering all 191 tools via `renderToStaticMarkup`; caught and fixed a stale Base64 payload in `jwt-decoder` and added search/copy controls to `http-status-ref`, `ascii-unicode-table`, and `browser-info`.

### Prompt 15 — Custom Vector Logo, Intro Page, Spacious Sidebar, Service Worker, Batch Image ZIP & Human English Tool Details
- **User Request:** Design a minimal aesthetic PaperDesk logo & tab favicon, build an Introduction page right above Settings inspired by the creator's local-first projects (`LifeLog`, `KhataGhar`, `Aegis Vault`), expand sidebar Tools sizing & spacing cleanly, rewrite technical tool `details` into plain human English, add offline Service Worker caching & remaining high-impact polish (batch image ZIP), and provide a testing guide.
- **Changes Made:**
  - **Brand Logo & Tab Icon (`src/components/BrandLogo.tsx`, `public/favicon.svg`, `index.html`, `src/App.tsx`):** Created a minimal folded-paper vector mark (`#ffe766` + `#fdfcf9` + `#18181b` stroke) for the navbar, Intro hero, and browser tab icon + added OpenGraph tags.
  - **Introduction Page & Spacious Sidebar (`src/components/IntroPage.tsx`, `src/components/Sidebar.tsx`, `src/components/LandingPage.tsx`, `src/App.tsx`):** Placed `Introduction` directly above `Settings` in the sidebar footer, expanded sidebar category typography (`text-[13px]`, `py-2`, even vertical spacing), and created an editorial local-first Introduction view with SaaS-vs-local contrast, 4 bento pillars, telemetry proof, and creator credit.
  - **Service Worker & Batch Image ZIP (`public/sw.js`, `src/main.tsx`, `src/tools/SecurityExtendedTools.tsx`, `src/tools/ImageTools.tsx`):** Registered an offline-capable Service Worker (`paperdesk-cache-v1`) in production builds, surfaced live Service Worker status inside `pwa-offline-check`, and added multi-image ZIP batch export inside `ImageTools.tsx`.
  - **Human-Friendly Tool Details (`src/data/toolsCatalog.ts`, `src/tools/batches/*.ts`):** Rewrote technical/jargon `details` entries into plain, user-friendly English across core and batch catalogs.

### Prompt 16 — Bento Showcase Organization, Custom Vector Tool Graphics & Colored Sidebar Icon Badges
- **User Request:** Match `jellykit.site`'s rich visual organization, custom mini-graphics on featured cards, and crisp colored category icon badges in the sidebar inside PaperDesk.
- **Changes Made:**
  - **Custom Vector Illustrations (`src/components/ToolVisual.tsx`):** Added lightweight SVG/typographic preview illustrations tailored per featured tool (soundwave equalizer bars, scissors trimmer badge, filmstrip frames, aspect-ratio frames, spreadsheet grid, PDF→XLSX flow, live signature flourish, QR matrix, calculator readouts, cipher strength, etc.).
  - **Featured + Compact + Grid Card Modes (`src/components/ToolCard.tsx`, `src/App.tsx`):** Upgraded `All Tools` sections with numbered headers (`01`..`09` badge + count + `→` drilldown button), 3 Featured visual showcase cards + 2 stacked Compact cards per bento row, and expandable full grids.
  - **Sidebar Category Icon Tiles (`src/components/Sidebar.tsx`):** Replaced plain dots + monochrome icons with pastel-tinted rounded square icon tiles (`w-6 h-6 rounded-lg`) and count + chevron indicators.

### Prompt 17 — Split Standalone Password/UUID/Hash Tools, Security vs Files Categories, Readable Contrast & Expandable Category UI
- **User Request:** Make combined tools standalone & comprehensive (full Password Generator with length slider, character sets, avoid ambiguous, words-only passphrase, PIN, and Strength audit; separate UUID v4/v7; separate Hash & HMAC), split Developer, Security & Privacy, and Files & Archives into clear categories, add expandable sidebar sub-items, Popular strip + Sort bar in categories, and improve dark/light text & icon readability and spacing.
- **Changes Made:**
  - **Standalone Dedicated Tools (`src/tools/PasswordGeneratorTool.tsx`, `src/tools/UuidGeneratorTool.tsx`, `src/tools/HashUuidTool.tsx`, `src/tools/QuickCalcTool.tsx`, `src/tools/DocTextTools.tsx`, `src/tools/ImageTools.tsx`):**
    - Built dedicated `PasswordGeneratorTool` (`password-generator`, `passphrase-generator`, `password-strength`) with length/word sliders, uppercase/lowercase/digit/symbol/avoid-ambiguous toggles, word-only passphrase generator, PIN mode, batch generation, and live entropy/crack-time auditor.
    - Built dedicated `UuidGeneratorTool` (`uuid-generator` — RFC v4 random + v7 timestamp-sortable, batch count, uppercase/hyphen-free export).
    - Focused `HashUuidTool` on live `SHA-1`/`256`/`384`/`512` & `HMAC` signing.
    - Passed exact mode props (`initialTab`, `subFocus`, `initialMode`) so Loan EMI / SIP / Percentage / Unit Converter / Word Counter / Case Converter / Line Tools / Image Crop & Rotate open directly into their focused tool screens.
  - **10 Organized Categories (`src/types/tool.ts`, `src/data/toolsCatalog.ts`, `src/data/categoryColors.ts`, `src/index.css`):** Separated `developer` (Developer), `security` (Security & Privacy), and `files` (Files & Archives) with shared color mapping (`getCategoryColor`) and raised dark-mode `--ink` / `--ink-2` / `--cat-*` contrast levels.
  - **Sidebar Sub-Links & Category Toolbar (`src/components/Sidebar.tsx`, `src/components/ToolCard.tsx`, `src/App.tsx`):** Active sidebar category expands top 3 quick links inline; category views include `Popular` strip, `Sort` controls (`Recommended`, `Recently used`, `A–Z`), and readable 4-column cards.

### Prompt 18 — Smart File "Open With" Modal, Auto-Load Dropped Files, Non-Destructive Photo Editor, Tool Guides, Every-Click Motion Default & Intro Typewriter
- **User Request:** Set every-click motion as default, add typewriter headline animation on the Introduction page, fix dropped/uploaded files not pre-loading inside opened tools, add a smart "Open With" preview dialog when dropping files, build a rich non-destructive Photo Editor inspired by Jellykit, add structured "How to use" guides below every tool, and push to GitHub.
- **Changes Made:**
  - **Every-Click Motion Default & Intro Typewriter (`src/hooks/useUiSettings.ts`, `src/utils/motion.ts`, `src/components/SettingsPage.tsx`, `src/components/IntroPage.tsx`):** Switched `motionMode` default to `'every-page'` (with 2x speed after initial load) and added a typewriter headline with blinking caret on `IntroPage`.
  - **Smart "Open With" Modal & File Auto-Loading (`src/components/FileOpenWithModal.tsx`, `src/components/ToolRouter.tsx`, `src/App.tsx`, `src/tools/ImageTools.tsx`, `src/tools/PdfMergeSplitTool.tsx`, `src/tools/PdfSignTool.tsx`, `src/tools/PdfToExcelTool.tsx`, `src/tools/ExcelToPdfTool.tsx`, `src/tools/ImageOcrZipTools.tsx`):** Dropping or uploading a file on Home now opens a 2-column preview + matching tool picker modal and passes the exact `File` object directly into the chosen tool so it auto-loads immediately without re-picking.
  - **Non-Destructive Photo Editor (`src/tools/PhotoEditorTool.tsx`, `src/data/toolsCatalog.ts`):** Added `photo-editor` (bringing total live tools to **195**) with tool rail (Crop/Rotate/Flip, Light/Color/Detail/Effects sliders with double-click reset, Preset Filters, Text, Shapes, Freehand Brush), dark stage with floating zoom bar (`25%–200%` / `Fit`), Undo/Redo, and full-res PNG/JPEG/WebP export.
  - **Per-Tool Guide Footer (`src/components/ToolGuideSection.tsx`, `src/App.tsx`):** Added structured plain-English `"How to use ... online, with no upload"` breakdown, 3 info cards, and 3 numbered step cards below every opened tool.

### Prompt 19 — Full-Screen Preview Studios, Slider/UI Polish, PNG Quantization Fix & 20 New Jellykit-Inspired Tools (215 Total)
- **User Request:** Make Photo Editor, Image Resizer, and all preview-heavy tools use full screen width/height with compact option bars and large previews; fix UI/UX box alignment and slider styling; fix PNG export growing from ~1.5 MB to ~3 MB; and add missing comprehensive tools across Social, Design, Business, Utilities, Security, Files, and Media.
- **Changes Made:**
  - **Full-Screen Studio & Preview Layout (`src/App.tsx`, `src/tools/PhotoEditorTool.tsx`, `src/tools/ImageTools.tsx`, `src/index.css`):** Expanded `WIDE_TOOL_IDS` across visual/preview tools, removed `max-w-7xl` cap when `isWide` is active, tightened `<main>` and `.tool-workbench` padding, enlarged `PhotoEditorTool` canvas workspace (`lg:h-[calc(100vh-14rem)] min-h-[560px]`), compacted `ImageTools` option column (`lg:grid-cols-[330px_minmax(0,1fr)]`) with a larger preview stage (`min-h-[440px]`, `max-h-[70vh]`), and unified `.tool-workbench input[type="range"]` slider styling with `--brand-accent`.
  - **PNG Export Size Fix (`src/tools/ImageTools.tsx`):** Replaced raw 32-bit RGBA `canvas.toBlob('image/png')` with `upng-js` 256-color palette quantization (`UPNG.default.encode([rgba], width, height, 256)`) so exported PNGs stay compact instead of doubling in file size.
  - **20 New Comprehensive Tools (`src/tools/SocialDesignTools.tsx`, `src/tools/BusinessUtilityTools.tsx`, `src/tools/batches/batch-social-design.ts`, `src/tools/batches/batch-business-utils.ts`, `src/components/ToolRouter.tsx`, `tests/all-tools.test.ts`):** Added Social Character Counter, Caption Formatter, UTM Builder, URL Tracking Cleaner, Box Shadow Generator, Glassmorphism CSS Generator, SVG Wave Generator, Mesh Gradient Generator, Hourly Rate Calculator, Markup vs Margin Calculator, Meeting Cost Calculator, Download Time Calculator, Electricity Cost Calculator, Speed Converter, Pressure Converter, Secret & API Key Scanner, CSP Header Generator, Folder Tree Generator, Metronome & Tap Tempo, and Pitch & Tone Generator (**215** total verified tools).

### Prompt 20 — Live Dynamic Binaural Beats, 14 Detailed Categories, Scrollable Sidebar, Lightweight Video Editor & 437 Live Working Tools
- **User Request:** Expand tools & categories with dedicated Design, Business, Social, and Utilities sections; add a lightweight browser Video Editor; fix Binaural Beats so sliders/presets update live without pausing; fix mismatched slider/checkbox bars; make the expanded sidebar category list scrollable so Introduction/Settings stay pinned; and remove the Page Animations toggle from Settings while keeping every-click motion as default.
- **Changes Made:**
  - **Live Dynamic Binaural Beats & Slider Consistency (`src/tools/HighUtilityTools.tsx`, `src/index.css`, `src/tools/ImageTools.tsx`, `src/tools/ParameterizedEngines.tsx`):** Stored `oscLRef`, `oscRRef`, `gainRef` with a `useEffect` calling `setTargetAtTime` so Carrier Frequency, Binaural Offset, Volume, Waveform, and brainwave presets (`Delta 2Hz` – `Gamma 40Hz`) update live while playing, plus unmount cleanup. Unified range/checkbox accent styling across `.tool-workbench`.
  - **14 Detailed Categories & Scrollable Sidebar (`src/types/tool.ts`, `src/data/toolsCatalog.ts`, `src/data/categoryColors.ts`, `src/components/DynamicIcon.tsx`, `src/components/Sidebar.tsx`, `src/components/SettingsPage.tsx`):** Added `design`, `business`, `social`, and `utilities` categories; made the sidebar `Tools` category list `flex-1 min-h-0 overflow-y-auto` so top/bottom nav stay pinned; removed the Page Animations selector from `SettingsPage.tsx` (`every-page` remains default).
  - **Lightweight Video Editor & Mega Parameterized Pack (`src/tools/VideoEditorTool.tsx`, `src/tools/parameterizedHelpers.ts`, `src/tools/ParameterizedEngines.tsx`, `src/tools/batches/batch-mega-pack.ts`, `src/components/ToolRouter.tsx`, `src/App.tsx`, `tests/all-tools.test.ts`):** Built a 100% client-side Video Editor (trim, speed, rotate/flip, color filters, text overlay, WebM export) and added 221 parameterized tools (35 social image presets, 75 unit converters, 44 business/fitness/everyday calculators, 36 text/dev transformers, 16 generators/fun utilities, 15 image presets) bringing `ALL_TOOLS` to **437** live working tools.

### Prompt 21 — Full-Screen 3-Column Business Suite & Jellykit Flagship Studio Parity (452+ Tools)
- **User Request:** Inspect `https://jellykit.site/` thoroughly, upgrade Invoice & basic tools from minimal forms into rich multi-column studios, and bring in Jellykit's missing high-utility Design, Business, Media, Security, and Utilities tools.
- **Changes Made:**
  - **3-Column Business Document Studio (`src/tools/InvoiceStudioTool.tsx`, `src/App.tsx`, `src/components/ToolRouter.tsx`):** Built a full-screen 3-column studio (Left reorderable/duplicatable Line Items + live subtotal/tax/discount; Center Letter/A4 paper preview with logo upload, 3 templates `Classic` / `Modern` / `Minimal`, custom accent color, diagonal status stamps; Right Document / Parties / Tax & Notes inspector; Top `New` / `Save` / `Print` / `Export PDF` bar) powering `invoice-gen`, `quote-po-maker`, `credit-note`, `receipt-gen`, and `packing-slip`.
  - **Utilities & Privacy Studio (`src/tools/UtilitiesStudioTools.tsx`):** Added `signature-extractor` (transparent PNG signature from paper photo), `stopwatch-timer`, `countdown-timer`, `spin-wheel`, `wifi-qr-gen`, `vcard-qr-gen`, `text-redactor` (PII masker), and upgraded `pomodoro-timer`.
  - **Design & Media Studio (`src/tools/DesignStudioTools.tsx`):** Added `svg-viewer-opt` (minify + 1x/2x/4x PNG export), `type-scale-gen`, `neumorphism-gen` (Neumorphism + Neo-Brutalism), `noise-gen` (live White/Pink/Brown Web Audio noise), `audio-inspector` (metadata + waveform), `webcam-photo`, and upgraded `favicon-gen`.

### Prompt 22 — Dedicated Screenshot Studio, Social Image Studio & CSV Data Studio
- **User Request:** Upgrade basic shared-form tools to dedicated full-screen studio layouts.
- **Changes Made:**
  - **Screenshot & Social Image Studio (`src/tools/ScreenshotStudioTool.tsx`, `src/components/ToolRouter.tsx`, `tests/all-tools.test.ts`):** Replaced the basic mockup/social forms for `screenshot-mockup` and `social-resizer` with a dedicated full-screen 2-column studio featuring macOS Dark/Light & Browser window frames, aspect ratio presets (`Auto`, `1:1`, `16:9`, `9:16`, `4:5`), gradient backdrops, padding/radius/shadow sliders, headline overlay, and PNG/WebP export.
  - **CSV & Data Studio (`src/tools/CsvStudioTool.tsx`, `src/App.tsx`):** Upgraded `csv-json-convert` into a full-screen studio with live Table Explorer (search + column sorting), Column Profiler (type, unique, missing, min/max), bidirectional CSV ↔ JSON editor, and CSV/JSON/Excel (`.xlsx`) export.
