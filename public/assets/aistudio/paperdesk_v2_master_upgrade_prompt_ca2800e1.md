# PaperDesk v2 — Master Upgrade, Surface-Tool Hardening & 6 Advanced Features Execution Prompt

**Target Repository:** `krrish1411/PaperDesk`  
**Platform Strategy:** 100% Standalone Browser Web App + PWA ONLY (**NO Tauri v2, NO Electron, NO desktop wrapper, NO Android APK**).  
**Hardware Constraint:** 8 GB RAM PCs & Mobile Browsers (lazy-load all heavy engines, zero ObjectURL leaks, zero main-thread lockups).  
**Execution Rule:** Execute **Phase A → Phase B → Phase C → Phase D → Phase E → Phase F** strictly in order. Run `npm run check && npm test && npm run build` after EVERY phase before continuing.

---

## GLOBAL RULES (DO NOT BREAK)

1. Read `AGENTS.md`, `memory/DO_NOT_BREAK.md`, and `memory/STATE.md` first.
2. Keep `grep -rn '<select' src/` = `0` (use `src/components/CustomSelect.tsx` for every dropdown).
3. Keep `scripts/check-catalog.mjs` passing (`0` dupes, `0` unmapped routes, `0` missing icons).
4. Keep `ToolRouter.tsx` `return <Component ... />;` lines single-line.
5. Keep all reusable exports wired through `publishOutput()` (`src/lib/publishOutput.ts`) or `triggerDownload()`.
6. Zero external runtime CDN calls; every new library/WASM asset must be bundled locally or cached in `paperdesk-heavy-engines-v1`.
7. After all phases pass, update `memory/STATE.md`, `memory/CHANGELOG.md`, `memory/DO_NOT_BREAK.md`, and `memory/PROJECT_MAP.md`.

---

## PHASE A — Remaining P2/P3 Fixes & Surface-Level Tool Hardening

### Task A.1 — Fix `ffmpegEngine.ts` Rejected `loadPromise` Poisoning & Listener Safety
- **File:** `src/lib/ffmpegEngine.ts` (lines 149–162 and 197–210)
- **Bug:** If `instance.load(...)` fails once (e.g. user is offline), `loadPromise` stays rejected forever until full reload. Also `opts.inputFile.arrayBuffer()` runs outside `try`, leaving `handleProgress` attached if reading throws.
- **Exact Fix:**
  1. In `getFFmpeg()` (lines 149–161), attach `.catch((err) => { loadPromise = null; throw err; })` to `loadPromise`.
  2. In `runFFmpegJob()`, move `const inputBytes = new Uint8Array(await opts.inputFile.arrayBuffer());` **before** `ffmpeg.on('progress', handleProgress);` (or inside the `try` block) so `finally` always removes `handleProgress`.

### Task A.2 — Fix Real Export Bugs in `src/tools/VideoEditorTool.tsx` (Lines 535–588)
- **Bugs Found in Code Audit:**
  1. Added `audioTracks[]` (background music / voiceover) play in preview but are **completely dropped on export** (lines 553–557 only capture `v.captureStream()`).
  2. Multiple timeline `clips[]` exist in UI, but `exportVideo()` only exports `activeClip` (1 clip).
  3. Hardcoded `video/webm` fails in Safari and offers no MP4 export even though `ffmpegEngine.ts` is already built in.
- **Exact Fix:**
  1. **Mix `audioTracks` into export via `AudioContext.createMediaStreamDestination()`:**
     - Create an `AudioContext` + `dest = audioCtx.createMediaStreamDestination()`.
     - Connect the `<video>` element (if `!activeClip.muted`) and each non-muted `audioTrack` audio element (scheduled at `tr.startOffset` with `GainNode` set to `tr.volume / 100`) into `dest`.
     - Add `dest.stream.getAudioTracks()` to the `MediaRecorder` `stream` instead of raw `v.captureStream()` audio tracks. Close `audioCtx` in `finally`.
  2. **Multi-Clip Sequential Export:** Loop through all `clips` in timeline order (not just `activeClip`) during export, seeking each clip from `clip.trimStart` to `clip.trimEnd` while keeping `MediaRecorder` recording continuously so the entire timeline stitches into one file.
  3. **Safari Fallback + Optional MP4 Conversion:** Check `MediaRecorder.isTypeSupported` in order: `video/webm;codecs=${exportCodec}` → `video/webm` → `video/mp4`. Add an `"Export as MP4 (FFmpeg)"` toggle that pipes the recorded WebM blob through `runFFmpegJob` (`buildVideoConvertArgs({ format: 'mp4' })`) for universal playback!

### Task A.3 — Upgrade Surface-Level Tools (`BusinessUtilityTools.tsx`, `DataDevTools.tsx`, `ProExpansionTools.tsx`)
1. **`src/tools/BusinessUtilityTools.tsx:254-265` (`csp-gen`):**
   - **Bug:** Currently a hardcoded static string with zero customization.
   - **Fix:** Replace with an interactive **CSP Header Builder** using checkboxes/inputs for `default-src`, `script-src` (`'self'`, `'unsafe-inline'`, `'wasm-unsafe-eval'`, `blob:`), `style-src`, `img-src` (`data:`, `blob:`, custom domains), `connect-src`, `font-src`, `frame-ancestors 'none'`, `object-src 'none'`, plus presets (*Strict Static SPA*, *WASM / Offline App*, *API + CDN*) and live policy preview + Copy button.
2. **`src/tools/DataDevTools.tsx:43-65` (`jwt` & `csv-json`):**
   - **Bug 1 (`jwt`, line 47):** `atob(...)` crashes on missing base64 padding `=` or UTF-8 Unicode characters.
   - **Fix 1:** Add proper base64url UTF-8 decoder:
     ```ts
     const decodeBase64Url = (s: string) => {
       const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
       const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
       const bin = atob(b64 + pad);
       const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
       return new TextDecoder().decode(bytes);
     };
     ```
     Also display human-readable `iat` / `exp` timestamps and an `"Expired"` / `"Valid"` badge when `exp` is present.
   - **Bug 2 (`csv-json`, line 59):** Naive `.split(',')` breaks on quoted commas (`"Mumbai, India"`).
   - **Fix 2:** Use dynamic `const Papa = (await import('papaparse')).default;` with `Papa.parse(textA.trim(), { header: true, skipEmptyLines: true })`.
3. **`src/tools/ProExpansionTools.tsx:195-207` (`curl-conv`):**
   - **Fix:** Normalize `\\\n` line continuations first, support `-H` / `--header`, `-d` / `--data` / `--data-raw` (both single and double quotes), infer `POST` when body is present without `-X`, and output **both** `fetch()` and `axios` tabs cleanly.

### Task A.4 — Clean Remaining Token Drift & Expand SEO Prerender
1. Replace remaining hardcoded `bg-zinc-*`/`border-zinc-*`/`text-zinc-*` classes with semantic tokens (`--surface`, `--paper-2`, `--edge`, `--ink`, `--ink-2`) in: `HighUtilityTools.tsx`, `ExcelToPdfTool.tsx`, `PdfToExcelTool.tsx`, `MediaStudioTools.tsx`, `SecurityExtendedTools.tsx`, `InvoiceStudioTool.tsx`, `DocTextTools.tsx`, `QrGeneratorTool.tsx`, `ExtractorFontTools.tsx`, `ImageTools.tsx`, `VideoEditorTool.tsx`.
2. In `scripts/prerender-seo.mjs`:
   - Also extract declarative batch tools from `src/tools/batches/*.ts` so all `242` tools appear in `dist/sitemap.xml` and `/tools/<slug>/index.html`.
   - Add `FAQPage` JSON-LD schema for flagship tools (`gst-invoice`, `form-photo-kb`, `pdf-to-excel`, `searchable-pdf`, `doc-scanner`, `pdf-verify-sign`).

**Phase A Verification:** Run `npm run check && npm test && npm run build`.

---

## PHASE B — Real Cryptographic PDF Digital Signature Verifier (`PdfVerifySignTool.tsx`)

- **Goal:** Upgrade `pdf-verify-sign` from `"Signature present, not verified"` (Beta regex inspection) to **real cryptographic PKCS#7 / CMS signature & byte-range integrity verification** 100% locally in the browser using Web Crypto API.
- **Step 1:** Install `pkijs` and `asn1js`:
  ```bash
  npm install pkijs asn1js
  ```
- **Step 2:** Create `src/lib/pdfCryptoVerify.ts`:
  - Extract exact `/ByteRange [a b c d]` and `/Contents <HEX>` from PDF bytes (`Uint8Array`).
  - Concatenate signed byte slices `bytes.subarray(a, a + b)` and `bytes.subarray(c, c + d)`.
  - Parse DER-encoded CMS `ContentInfo` → `SignedData` using `asn1js.fromBER(...)` and `new SignedData({ schema })` from `pkijs`.
  - Verify the cryptographic signature & digest against the reconstructed signed byte range using `signedData.verify({ signer: 0, data: signedBytes, checkChain: false })` (and when the user uploads an optional trusted Root/Intermediate CA `.pem`/`.cer` file, run `checkChain: true` with `trustedCerts: [parsedCert]`).
  - Extract structured X.509 signer certificate metadata: `subjectCN`, `issuerCN`, `serialNumber`, `notBefore`, `notAfter`, `digestAlgorithm`, `isExpired`, `byteRangeCoversEntireFile`, `signatureMathValid` (`boolean`), and `chainTrusted` (`'verified-with-custom-ca' | 'unverified-root' | 'invalid'`).
- **Step 3:** Update `src/tools/PdfVerifySignTool.tsx`:
  - Show a clear 3-part verification card:
    1. **Document Integrity (Byte-Range Hash):** `Intact (No tampering since signing)` vs `TAMPERED / Modified after signing`.
    2. **Cryptographic Signature Math:** `Valid PKCS#7 Signature` vs `Invalid Signature`.
    3. **Certificate Trust Chain:** Show signer CN, Issuer, Validity dates, and an optional `"Upload Trusted Root CA (.pem / .cer)"` dropzone (honestly noting that browsers do not expose OS root stores).
  - Never show a fake "Trusted" badge when only math passed without a trusted CA; display `"Cryptographically Intact (Root CA Not Verified)"` vs `"Verified Against Uploaded CA"`.
- **Step 4:** Add `manualChunks` entry `'engine-pki': ['pkijs', 'asn1js']` in `vite.config.ts` so it stays 100% lazy-loaded, and add unit tests in `tests/phase1-pdf-verify.test.ts`.

**Phase B Verification:** Run `npm run check && npm test && npm run build`.

---

## PHASE C — In-Browser SQL Big-Data Studio (`CsvStudioTool.tsx` + `csvSqlEngine.ts`)

- **Goal:** Fix the render-body bug in `CsvStudioTool.tsx:45-47` and upgrade it into a true **In-Browser SQL Big-Data Studio** capable of querying multi-table CSV, TSV, JSON, and Excel files with real SQL.
- **Step 1:** Fix `CsvStudioTool.tsx:45-47`:
  - Replace the render-body `if (initialFile && ...)` block with a proper `useEffect(() => { ... }, [initialFile])`.
  - Replace hand-rolled `parseCsvRows` (lines 12–36) with RFC-4180 `Papa.parse` (handles quoted commas, escaped quotes `""`, and multi-line cells).
  - Sanitize CSV downloads via `neutralizeCsvRows` from `../lib/csvSafe`.
- **Step 2:** Upgrade `src/lib/csvSqlEngine.ts` (zero-bloat pure-TS SQL engine OR lazy `@duckdb/duckdb-wasm` — **pick pure-TS upgraded engine by default for 0 MB bundle bloat, or optional DuckDB-WASM if Parquet is needed**):
  - Support **multiple uploaded tables** (`tables: Record<string, { headers: string[]; rows: Record<string, string>[] }>` — default table `data`, plus each uploaded file registered by sanitized filename e.g. `sales`, `customers`).
  - Support real SQL clauses:
    - `SELECT` with `*`, column list, `AS` aliases, `DISTINCT`, and aggregates `COUNT(*)`, `COUNT(col)`, `SUM(col)`, `AVG(col)`, `MIN(col)`, `MAX(col)`
    - `FROM <tableA>` + `INNER JOIN` / `LEFT JOIN <tableB> ON a.col = b.col`
    - `WHERE` with compound `AND` / `OR`, `=`, `!=`, `<>`, `>`, `<`, `>=`, `<=`, `LIKE`, `IN (...)`, `IS NULL`, `IS NOT NULL`
    - `GROUP BY` (1 or more columns) + `HAVING`
    - `ORDER BY col [ASC|DESC]` (numeric-aware)
    - `LIMIT n OFFSET m`
  - Return execution time (`ms`), row count, and column types.
- **Step 3:** Upgrade `src/tools/CsvStudioTool.tsx` UI using `ToolWorkspace.tsx` (`ToolSplitLayout`, `ToolSectionCard`, `ToolDropzone`):
  - Add **4 tabs:** `SQL Studio` (new default/primary tab with 1-click sample queries, loaded tables sidebar with column pills, syntax-highlighted monospace editor, `Ctrl+Enter` run shortcut, paginated virtualized result table up to 100k rows), `Table Explorer`, `Column Profiler` (null %, unique count, min/max/avg/median), and `JSON / Export` (safe CSV via `csvSafe`, `.xlsx`, `.json` routed through `publishOutput`).
  - Allow dropping **multiple** `.csv`, `.tsv`, `.json`, or `.xlsx` files at once to register them as SQL tables!
- **Step 4:** Add comprehensive SQL unit tests in `tests/sql-studio.test.ts` (quoted commas, `AND`/`OR`, `LEFT JOIN`, `GROUP BY` + `HAVING`, `ORDER BY` + `LIMIT`).

**Phase C Verification:** Run `npm run check && npm test && npm run build`.

---

## PHASE D — Custom Visual Workflow Builder + Inline "Next Step" Chaining Bar

### Task D.1 — Upgrade `src/components/WorkflowsPage.tsx` into a Custom Visual Workflow Builder
- **Current State:** `WorkflowsPage.tsx` already persists `paperdesk_custom_workflows_v1` in `localStorage`.
- **Upgrades to Add:**
  1. **Visual Step Pipeline Editor:**
     - Add **Move Up (`↑`) / Move Down (`↓`)** reorder buttons and **Remove (`×`)** on each step in the custom workflow builder (min 2 steps, max 6 steps).
     - Show **Contract Compatibility Badges** between Step `i` and Step `i+1` using `getToolContract()` from `src/lib/toolContracts.ts` (green `Compatible` pill when `produces` intersects next step's `accepts`; amber `Manual handoff` warning if types differ).
     - Auto-suggest compatible next tools at the top of the `CustomSelect` dropdown when adding Step `i+1`.
  2. **Share & Import Custom Workflows via URL Hash (Zero-Server):**
     - Add a `"Copy Share Link"` button that base64url-encodes `{ title, steps }` into `#workflow=<encoded>` and copies the URL.
     - On mount in `WorkflowsPage.tsx` / `App.tsx`, detect `#workflow=<encoded>`, validate every `toolId` exists in `ALL_TOOLS`, and offer a 1-click `"Save & Run Shared Workflow"` banner.

### Task D.2 — Add Inline "Next Step" Chaining Bar Inside Active Tool View
- **Goal:** Whenever the active tool produces an output via `publishOutput`, display an inline horizontal **"Next Step →"** bar directly inside the active tool container (above/below the tool workspace) so users don't have to hunt for the bottom-right `FileTrayBar`.
- **Files:** `src/components/InlineNextStepBar.tsx` (new), `src/App.tsx`
- **Exact Behavior:**
  - Read `latestOutput` from `useFileTray()`.
  - Render ONLY when `latestOutput && activeTool && latestOutput.toolId === activeTool.id`.
  - Compute `const suggestions = getSendToSuggestionsForOutput(activeTool, latestOutput.file, ALL_TOOLS);` (max 3 tools — preserves `DO_NOT_BREAK.md` rule #3!).
  - Display:
    - Filename + human-readable size (`formatBytes(latestOutput.file.size)`)
    - Up to 3 clickable next-step buttons (`Send to <Tool Name> →`) that immediately call `onOpenTool(targetTool, latestOutput.file)`
    - A dismiss `×` button so it never clutters the workspace.

**Phase D Verification:** Run `npm run check && npm test && npm run build`.

---

## PHASE E — 8 GB RAM & Browser Storage Telemetry Panel

- **Goal:** Give 8 GB RAM PC & mobile browser users live visibility and 1-click memory/storage control.
- **Files:** `src/lib/memoryTelemetry.ts` (new), `src/components/OfflineEnginesCard.tsx`, `src/components/SettingsPage.tsx`
- **Step 1:** Create `src/lib/memoryTelemetry.ts`:
  - `getStorageTelemetry()`: calls `navigator.storage?.estimate?.()` and returns `{ usageBytes, quotaBytes, usagePct, heavyEngineCacheBytes, trayItemCount, trayBytes }` (measuring `paperdesk-heavy-engines-v1` Cache Storage entries safely).
  - `getJsHeapTelemetry()`: reads `(performance as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory` (Chromium-only, returns `null` gracefully on Firefox/Safari without crashing).
  - `freeBrowserMemory()`: calls `terminateFFmpeg()`, revokes any tracked idle resources, and optionally clears the IndexedDB File Tray (`idbClearTray`) if requested, returning a confirmation message.
- **Step 2:** Add a clean **"RAM & Browser Storage"** section card in `OfflineEnginesCard.tsx` (and surface it in `SettingsPage.tsx`):
  - Visual progress bar showing `Storage Used / Quota` (e.g. `34.2 MB / 2.4 GB`), breakdown of *Offline WASM Engines* vs *File Tray (IndexedDB)*, and live *JS Heap* pill on Chromium-based browsers.
  - Two explicit action buttons:
    1. **"Unload Heavy WASM Engines (Free RAM)"** — calls `terminateFFmpeg()` and shows a toast confirming WASM workers were terminated.
    2. **"Clear Cached Engines"** — calls `clearHeavyEngineCache()` and refreshes telemetry.

**Phase E Verification:** Run `npm run check && npm test && npm run build`.

---

## PHASE F — Mobile PWA `share_target` + Global `Ctrl+V` Image/PDF/File Paste

### Task F.1 — Mobile PWA Web Share Target (`public/manifest.webmanifest` + SW + Boot Handler)
- **Step 1:** In `public/manifest.webmanifest`, add `"share_target"`:
  ```json
  "share_target": {
    "action": "./?share-target=1",
    "method": "POST",
    "enctype": "multipart/form-data",
    "params": {
      "title": "title",
      "text": "text",
      "url": "url",
      "files": [
        {
          "name": "shared_files",
          "accept": ["application/pdf", "image/*", "text/csv", ".xlsx", ".docx", "video/*", "audio/*"]
        }
      ]
    }
  }
  ```
- **Step 2:** Configure Workbox / custom SW handler (or `public/sw-share.js` imported via `workbox.importScripts` in `vite.config.ts`):
  - Intercept `POST` requests to `?share-target=1`, read `formData.getAll('shared_files')`, store the first shared `File` into IndexedDB (`paperdesk-share-inbox-v1`), and respond with `Response.redirect('./?shared=1', 303)`.
- **Step 3:** In `src/App.tsx` on mount:
  - If `window.location.search.includes('shared=1')`, pop the shared `File` from `paperdesk-share-inbox-v1`, clean the URL with `history.replaceState`, and open `FileOpenWithModal` directly with that file!

### Task F.2 — Upgrade Global `Ctrl+V` Paste Handler in `src/App.tsx`
- **Current State:** Global `paste` listener in `App.tsx` only routes pasted JSON / JWT text strings.
- **Upgrade:**
  - Inside the global `paste` event listener (skipping when focus is inside `<input>`, `<textarea>`, or `[contenteditable="true"]`):
    1. Check `e.clipboardData?.files` first (or `Array.from(e.clipboardData?.items ?? []).filter(i => i.kind === 'file').map(i => i.getAsFile()).filter(Boolean)`).
    2. If a pasted `File` exists (e.g. a screenshot `image/png` or copied `.pdf`):
       - `e.preventDefault();`
       - If a tool is currently active and accepts that file kind, pass it to `droppedFile`; otherwise call `handleDropRouteFile(file)` so `FileOpenWithModal` pops up immediately!
       - Show a subtle toast: `"Pasted <filename> from clipboard"`.
    3. Keep existing JSON / JWT text paste routing intact as fallback.

### Task F.3 — Regression Tests (`tests/v2-upgrades.test.ts`)
Add Vitest tests verifying:
1. `manifest.webmanifest` contains `share_target` with `POST` + `multipart/form-data`.
2. `csvSqlEngine` handles quoted commas, `AND`/`OR`, `LEFT JOIN`, `GROUP BY`, `HAVING`, `ORDER BY`, `LIMIT`.
3. `decodeBase64Url` in `DataDevTools` decodes unpadded UTF-8 Hindi/Unicode JWT payloads cleanly.
4. `InlineNextStepBar` renders max 3 compatible tools ONLY when `latestOutput.toolId === activeTool.id`.
5. `memoryTelemetry` handles missing `performance.memory` (Firefox/Safari) without throwing.

---

## FINAL ACCEPTANCE GATE

```bash
npm run check
npm test
npm run build
grep -rn '<select' src/ | wc -l   # MUST be 0
```

End your reply with `Memory synced: memory/STATE.md, memory/CHANGELOG.md, memory/DO_NOT_BREAK.md, memory/PROJECT_MAP.md.`
