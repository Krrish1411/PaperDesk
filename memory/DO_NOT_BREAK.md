# PaperDesk — Do Not Break

## Working Features & Critical Flows (Verified)

1. **Catalog, Route & Icon Integrity (`npm run check` & `tests/all-tools.test.ts`):**
   - `scripts/check-catalog.mjs` must pass with `0` duplicate IDs, `0` unmapped core routes in `ToolRouter.tsx`, and `0` missing icons in `DynamicIcon.tsx`.
   - Every tool in `ALL_TOOLS` must mount cleanly in SSR without throwing, leaking `"LocalBox"` copy, or rendering empty UI, and `ToolErrorBoundary` must catch runtime tool errors cleanly.
2. **Unified Output Sink & Non-Overlapping File Tray (`T5`, `T10`):**
   - Reusable tool downloads must route through `publishOutput()` (`src/lib/publishOutput.ts`, or `triggerDownload()` which wraps it) so outputs automatically enter the File Tray, **Send to**, and **WorkflowRunner**.
   - `FileTrayBar` (`src/components/FileTrayBar.tsx`) stays anchored bottom-right (`left-auto right-3`) so it never covers the left sidebar, respects the `keepFiles` opt-out (`idbClearTray`), and enforces `maxTotalMb` eviction in IndexedDB (`paperdesk-file-tray-v1`).
3. **Output- & Contract-Gated "Send to" (`T6`):**
   - `getSendToSuggestionsForOutput` (`src/lib/toolContracts.ts`) must ONLY show **Send to** after the active tool produces an output file (`latestOutput.toolId === activeTool.id`), suggest at most `3` compatible tools, pass `latestOutput.file`, and NEVER appear on calculators or generators.
4. **Step-by-Step Chained Workflows (`T7`):**
   - `WorkflowRunner` (`src/lib/workflowRunner.ts`) must pass each step's `publishOutput` file directly into the next step's `initialFile`, keeping `Back`, `Retry`, `Next Step`, and `Finish`/`Exit` working; every built-in `WORKFLOWS` tool ID must exist in `ALL_TOOLS`.
5. **Merged Preset Hubs & Legacy Redirects (`T8`, `T9`):**
   - The 6 merged family hubs (`unit-converter`, `social-resizer`, `image-compress-resize`, `text-transform`, `calc-suite`, `gen-suite`) must keep old preset IDs and the 12 deduplicated IDs (`TOOL_ID_REDIRECTS`, `PRESET_REDIRECTS` in `src/tools/registry.ts`) resolving cleanly, deep-linkable, and searchable in `CommandPalette`.
6. **PDF Security, Compression, Redaction & Honest Verification:**
   - `pdf-protect` / `pdf-unlock` and `App.tsx` locked-PDF guard must use real AES-256 via `@neslinesli93/qpdf-wasm` (`public/qpdf/qpdf.wasm`).
   - `pdf-compress` must preserve selectable text and return the original file when compression does not shrink it.
   - `pdf-flatten` must report `"No form fields found"` instead of emitting a blank flattened PDF.
   - `pdf-redact` must locate character-level boxes across split text runs and rasterize redacted regions so text cannot be extracted.
   - `pdf-verify-sign` must stay labeled `Beta` and report `"Signature present, not verified"` (never a fake `"Signature Valid"` stamp).
7. **Unicode `₹` PDFs, Excel Formula Preservation & Indian Defaults (`T1`, `T2`, `T3`, `T11`):**
   - `ensureUnicodePdfFont` (`src/lib/pdfUnicodeFont.ts`) must embed self-hosted `NotoSans-Regular.ttf` / `NotoSans-Bold.ttf` so `₹` renders properly in Invoice, Quote, Receipt, Credit Note, Packing Slip, Excel, and Doc PDFs.
   - `OfficeStudio` (`src/lib/excelPreserveEngine.ts`) must preserve existing formulas (`=B2*5`), numeric values, dates, and all workbook sheets on `.xlsx` save.
   - `numberToWords` defaults to Indian Lakh/Crore + Paise with an International toggle; Invoice Studio (`₹`, `A4`, `18% GST`) and calculators (`₹` default + currency selector) keep Indian defaults.
8. **Image & Audio Correctness (`T4`):**
   - `ImageTools` must report honest compression deltas (`"X% larger"` when larger, `"X% saved"` when smaller) and export valid PNG bytes for favicon/Apple touch/PWA/server-icon presets (`upng-js` quantization).
   - `audio-convert` must support `MP3`, `M4A`, and `WAV` via `ffmpegEngine.ts`; `heic-to-jpg` decodes via lazy `libheif-js`; `bg-remover` keeps its `"Plain Background Remover"` Beta/Limited scope label.
9. **XSS Sanitization & Zero Runtime CDN Dependencies:**
   - SVG (`<img>` instead of `dangerouslySetInnerHTML`), DOCX (`mammoth`), Markdown (`marked`), and KaTeX HTML sinks must pass through `src/lib/sanitize.ts` (`DOMPurify`).
   - Zero runtime CDN links in `index.html`, fonts, `tesseract.js`, `qpdf.wasm`, or `ffmpeg-core`.
10. **Navigation Simplicity, Mobile, SEO & PWA Precache (`T10`, `T11`, `T12`, `T13`):**
    - Sidebar keeps exactly 5 category groups (`PDF`, `Sheets & Docs`, `Images & Media`, `Business`, `More`); Home keeps dropzone + 5 common tasks; `ToolGuideSection` stays collapsed by default (`<details>`).
    - Touch devices (`(pointer: coarse)`) hide `"Also press Ctrl+V anywhere."` and enforce `44px` minimum touch targets.
    - `scripts/prerender-seo.mjs` must NEVER emit `window.location.replace`; `/tools/<slug>/index.html` must boot SPA directly with canonical URL, `<h1>`, and `../../assets/`.
    - Workbox precache in `vite.config.ts` must keep heavy engines excluded (`~2.99 MB` first-visit precache, `maximumFileSizeToCacheInBytes: 3 MB`) and runtime-cached in `paperdesk-heavy-engines-v1`.
11. **Local Storage Migration & Backup Safety:**
    - `paperdesk_*` `localStorage` hooks must keep their `localbox_*` read fallbacks, and `backupManager.ts` must continue backing up/restoring `paperdesk_*` / `paperdesk-*` keys cleanly without touching non-PaperDesk data.

---

## Strict Rules

- **Zero Upload / Privacy Rule:** Never add backend APIs, file uploads, analytics, or external CDN dependencies.
- **No Unapproved Scope:** Never implement items from `docs/PENDING_FEATURES.md` without explicit user approval.
- **Verification Gate:** Always run `npm run check && npm test` (plus `npm run build` for routing, Vite/PWA, or SEO changes) after edits.
