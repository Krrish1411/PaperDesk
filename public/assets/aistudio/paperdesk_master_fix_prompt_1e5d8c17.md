# PaperDesk — Complete 4-Phase Master Fix Execution Prompt (Zero-Guesswork Blueprint)

**Target Repository:** `krrish1411/PaperDesk`  
**Platform Constraint:** 100% Standalone Browser Web App + PWA ONLY. **DO NOT** add Tauri v2, Electron, desktop wrappers, or Android APK configs.  
**Hardware Constraint:** Optimize for 8 GB RAM PCs & mobile browsers.  
**Execution Mode:** Execute **Phase 1 → Phase 2 → Phase 3 → Phase 4** strictly in order. Do **NOT** skip verification commands between phases.

---

## GLOBAL RULES (READ BEFORE TOUCHING ANY FILE)

1. **Read First:** Read `AGENTS.md`, `memory/DO_NOT_BREAK.md`, and `memory/STATE.md` before editing.
2. **Never Break Existing Guarantees:**
   - Keep `grep -rn '<select' src/` = `0` (only use `CustomSelect`).
   - Keep `scripts/check-catalog.mjs` passing (`242` tools, `0` unmapped routes, `0` missing icons).
   - Keep all `ToolRouter.tsx` `return <Component ... />;` lines single-line.
   - Keep `OfficeStudio.tsx` (`Alpha`) Excel formula preservation untouched.
   - Zero external runtime CDNs, zero backend APIs, zero file uploads.
3. **After Completing All Phases:** Update `memory/STATE.md`, prepend a 3-bullet entry to `memory/CHANGELOG.md`, and add new verified protections to `memory/DO_NOT_BREAK.md` per `AGENTS.md`.
4. **Verification Gate After EVERY Phase:**
   ```bash
   npm run check && npm test && npm run build
   ```
   Do **not** move to the next phase until all three commands exit with code `0`.

---

## PHASE 1 — P0 Deep-Link Asset 404s & Critical Security Hardening

### Task 1.1 — Create Shared Root Asset Resolver (`src/lib/assetUrl.ts`)
- **Error:** `vite.config.ts:83` uses `base: './'`. On prerendered SEO pages (`/PaperDesk/tools/<slug>/index.html`), `new URL('./ffmpeg/...', window.location.href)` resolves to `/PaperDesk/tools/<slug>/ffmpeg/...` → **HTTP 404**, breaking FFmpeg, Tesseract OCR, NotoSans `₹` PDF fonts, `offlineManager`, and `sw.js`.
- **Action:** Create a new file `src/lib/assetUrl.ts` with the exact code below:

```ts
/**
 * Resolves static assets hosted at the app root (ffmpeg/, tesseract/, fonts/, qpdf/, sw.js)
 * safely from BOTH `/` and prerendered deep links like `/tools/<slug>/`.
 */
export function resolveRootAsset(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');

  // In production Vite builds, chunks live under `<root>/assets/*.js`, so `../` is always `<root>/`.
  if (typeof import.meta !== 'undefined' && typeof import.meta.url === 'string' && import.meta.url.includes('/assets/')) {
    return new URL(/* @vite-ignore */ `../${clean}`, import.meta.url).href;
  }

  // Browser fallback (Vite dev server or non-bundled context): strip `/tools/<slug>/` if present.
  if (typeof window !== 'undefined' && window.location?.href) {
    const url = new URL(window.location.href);
    const rootPath = url.pathname.replace(/\/tools\/[^/]+\/?$/, '/').replace(/\/[^/]*\.html$/, '/');
    const normalizedRoot = rootPath.endsWith('/') ? rootPath : `${rootPath}/`;
    return new URL(`${normalizedRoot}${clean}`, url.origin).href;
  }

  return `./${clean}`;
}
```

### Task 1.2 — Wire `resolveRootAsset` Into All 5 Broken Locations
Edit each of the following 5 files exactly as specified:

1. **`src/lib/ffmpegEngine.ts` (lines 136–139)**
   - **Import at top:** `import { resolveRootAsset } from './assetUrl';`
   - **Replace:**
     ```ts
     function resolveFfmpegAssetUrl(filename: string): string {
       const base = import.meta.env.BASE_URL || './';
       return new URL(`${base}ffmpeg/${filename}`, window.location.href).href;
     }
     ```
   - **With:**
     ```ts
     function resolveFfmpegAssetUrl(filename: string): string {
       return resolveRootAsset(`ffmpeg/${filename}`);
     }
     ```

2. **`src/lib/tesseractLocal.ts` (lines 12–24)**
   - **Import at top:** `import { resolveRootAsset } from './assetUrl';`
   - **Replace `getTesseractLocalPaths`:**
     ```ts
     export function getTesseractLocalPaths(baseHref?: string): TesseractLocalPaths {
       if (baseHref) {
         const normalized = baseHref.endsWith('/') ? baseHref : `${baseHref}/`;
         return {
           workerPath: `${normalized}tesseract/worker.min.js`,
           corePath: `${normalized}tesseract/`,
           langPath: `${normalized}tesseract/lang`,
         };
       }
       return {
         workerPath: resolveRootAsset('tesseract/worker.min.js'),
         corePath: resolveRootAsset('tesseract/'),
         langPath: resolveRootAsset('tesseract/lang'),
       };
     }
     ```

3. **`src/lib/pdfUnicodeFont.ts` (lines 19–29)**
   - **Import at top:** `import { resolveRootAsset } from './assetUrl';`
   - **Replace lines 20–21:**
     ```ts
     const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';
     const url = `${base.replace(/\/$/, '')}/fonts/${filename}`;
     ```
   - **With:**
     ```ts
     const url = resolveRootAsset(`fonts/${filename}`);
     ```

4. **`src/lib/offlineManager.ts` (lines 16–54, 68, 87)**
   - **Import at top:** `import { resolveRootAsset } from './assetUrl';`
   - **In `isEngineGroupCached` (line 68) and `downloadEngineGroup` (line 87):**
     Replace `new URL(url, window.location.href).href` and `new URL(group.urls[i], window.location.href).href` with:
     ```ts
     const abs = resolveRootAsset(url.replace(/^\.\//, ''));
     ```
     (and `const absUrl = resolveRootAsset(group.urls[i].replace(/^\.\//, ''));` on line 87).

5. **`src/main.tsx` (lines 36–40)**
   - **Import at top:** `import { resolveRootAsset } from './lib/assetUrl';`
   - **Replace line 39:**
     ```ts
     .register('./sw.js')
     ```
   - **With:**
     ```ts
     .register(resolveRootAsset('sw.js'))
     ```

### Task 1.3 — Zip-Bomb & Zip-Slip Protection (`src/tools/ImageOcrZipTools.tsx`, lines 153–169)
- **Error:** `runOpenZip` decompresses every ZIP entry into RAM with no entry count limit, no cumulative byte cap, and raw `../` filenames — a crafted 50 KB zip bomb crashes an 8 GB RAM browser tab.
- **Action:** Replace `runOpenZip` (lines 153–169) with:

```ts
const MAX_ZIP_ENTRIES = 500;
const MAX_ZIP_UNCOMPRESSED_BYTES = 250 * 1024 * 1024; // 250 MB safety cap for 8 GB RAM tabs

function sanitizeZipEntryName(rawName: string): string {
  const parts = rawName
    .replace(/\\/g, '/')
    .split('/')
    .filter((seg) => seg && seg !== '.' && seg !== '..');
  return parts.join('/') || 'unnamed_file';
}

const runOpenZip = async (file: File) => {
  setBusy(true);
  setMsg('');
  try {
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const entries = Object.entries(zip.files).filter(([, entry]) => !entry.dir);
    if (entries.length > MAX_ZIP_ENTRIES) {
      throw new Error(`Archive contains ${entries.length} files (limit: ${MAX_ZIP_ENTRIES}). Extract smaller archives to protect browser memory.`);
    }
    const list: { name: string; blob: Blob }[] = [];
    let totalBytes = 0;
    for (const [rawName, entry] of entries) {
      const blob = await entry.async('blob');
      totalBytes += blob.size;
      if (totalBytes > MAX_ZIP_UNCOMPRESSED_BYTES) {
        throw new Error('Archive exceeds the 250 MB uncompressed safety limit (possible zip bomb). Extraction aborted.');
      }
      list.push({ name: sanitizeZipEntryName(rawName), blob });
    }
    setExtractedList(list);
    setMsg(`Extracted ${list.length} file(s) safely (${(totalBytes / (1024 * 1024)).toFixed(2)} MB).`);
  } catch (e) {
    setExtractedList([]);
    setMsg(e instanceof Error ? e.message : 'Failed to extract ZIP archive.');
  } finally {
    setBusy(false);
  }
};
```

### Task 1.4 — CSV Formula Injection (CWE-1236) Guard
- **Error:** `Papa.unparse(...)` in `src/tools/HighUtilityTools.tsx:380` and `src/tools/SpreadsheetExtendedTools.tsx:217` exports cells starting with `=`, `+`, `-`, `@`, `\t`, `\r` verbatim, allowing Excel/Sheets formula execution.
- **Action 1:** Create `src/lib/csvSafe.ts`:
```ts
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function neutralizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  return FORMULA_PREFIX.test(str) ? `'${str}` : str;
}

export function neutralizeCsvRows(rows: string[][]): string[][] {
  return rows.map((row) => row.map((cell) => neutralizeCsvCell(cell)));
}
```
- **Action 2:**
  - In `src/tools/HighUtilityTools.tsx:377-381`: import `neutralizeCsvRows` from `../lib/csvSafe` and change line 380 to:
    `setTextB(Papa.unparse(neutralizeCsvRows(parsed.data), { delimiter: delimOut }));`
  - In `src/tools/SpreadsheetExtendedTools.tsx:203-218`: import `neutralizeCsvRows` from `../lib/csvSafe` and change line 217 to:
    `setTextA(Papa.unparse(neutralizeCsvRows(cleanedRows)));`

### Task 1.5 — Add Strict Content-Security-Policy (CSP) Meta Tag
- **Error:** Neither `index.html` nor `scripts/prerender-seo.mjs` enforces CSP.
- **Action:** Add the following `<meta>` tag inside `<head>` right after `<meta name="viewport" ... />` in **BOTH** `index.html` (after line 5) and `scripts/prerender-seo.mjs` (after line 79):

```html
<meta
  http-equiv="Content-Security-Policy"
  content="default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self' blob: data:; object-src 'none'; base-uri 'self';"
/>
```
*(Note: `'unsafe-inline'` in `script-src` is required for the inline `window.__PAPERDESK_INITIAL_TOOL__` and FOUC-prevention theme script; zero external domains are permitted anywhere.)*

**Phase 1 Verification:** Run `npm run check && npm test && npm run build`.

---

## PHASE 2 — 8 GB RAM Memory Leak & WASM Hygiene

### Task 2.1 — Fix FFmpeg Progress Listener Leak & Add Idle Auto-Terminate (`src/lib/ffmpegEngine.ts`)
- **Error:** `getFFmpeg(onProgress)` (lines 141–170) calls `ffmpegInstance.on('progress', ...)` on every invocation and never calls `.off('progress', ...)`, leaking closures & keeping 30–100 MB WASM heap allocated forever.
- **Action:** Replace lines 133–226 in `src/lib/ffmpegEngine.ts` with:
  1. Remove `onProgress` parameter from `getFFmpeg()` so it only loads/returns the singleton instance.
  2. Add `let idleTimer: ReturnType<typeof setTimeout> | null = null;` and `const IDLE_TERMINATE_MS = 180_000;` (3 minutes).
  3. Inside `runFFmpegJob`:
     - Clear `idleTimer` at start.
     - Define `const handleProgress = ({ progress }: { progress: number }) => opts.onProgress?.(Math.max(0, Math.min(1, progress || 0)));`
     - Attach `ffmpeg.on('progress', handleProgress);` before `writeFile`.
     - Inside `finally`: call `ffmpeg.off('progress', handleProgress);`, delete `inputName` and `opts.outputName`, and schedule `idleTimer = setTimeout(() => terminateFFmpeg(), IDLE_TERMINATE_MS);`.
  4. Inside `terminateFFmpeg()`: also clear `idleTimer` if set.

### Task 2.2 — Fix All `URL.createObjectURL` Memory Leaks Across 6 Tool Files
Fix each file precisely:

1. **`src/tools/VideoEditorTool.tsx` (lines 183, 768, 779, 804)**
   - Add a `const createdUrlsRef = useRef<Set<string>>(new Set());` and helper:
     ```ts
     const trackUrl = (blob: Blob) => {
       const u = URL.createObjectURL(blob);
       createdUrlsRef.current.add(u);
       return u;
     };
     ```
   - Add unmount cleanup:
     ```ts
     useEffect(() => {
       return () => {
         createdUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
         createdUrlsRef.current.clear();
       };
     }, []);
     ```
   - Replace `URL.createObjectURL(f)` at lines **183** and **804** with `trackUrl(f)`.
   - At lines **768** and **779** (image `onload`): store `const objUrl = URL.createObjectURL(f);`, call `URL.revokeObjectURL(objUrl)` inside both `img.onload` and `img.onerror` after setting state.
   - When removing a clip or audio track, call `URL.revokeObjectURL(removed.url)` and `createdUrlsRef.current.delete(removed.url)`.

2. **`src/tools/ParameterizedEngines.tsx` (lines 128, 134, 522, 525)**
   - Add `const previewUrlRef = useRef<string | null>(null);` and unmount cleanup:
     ```ts
     useEffect(() => () => { if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current); }, []);
     ```
   - Helper `const updatePreviewUrl = (blob: Blob) => { if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current); const next = URL.createObjectURL(blob); previewUrlRef.current = next; setPreviewUrl(next); };`
   - Replace lines **128** and **522** (`setPreviewUrl(URL.createObjectURL(b))`) with `updatePreviewUrl(b)`.
   - At lines **134** and **525**: assign `const srcUrl = URL.createObjectURL(f); img.src = srcUrl;` and call `URL.revokeObjectURL(srcUrl)` inside `img.onload` (after `canvas.toBlob` or `drawImage`) and `img.onerror`.

3. **`src/tools/SecurityExtendedTools.tsx` (lines 47 and 70)**
   - In `encodeStego` (line 47) and `decodeStego` (line 70): assign `const srcUrl = URL.createObjectURL(f);`, call `URL.revokeObjectURL(srcUrl)` at the end of `img.onload`, and add `img.onerror = () => URL.revokeObjectURL(srcUrl);`.

4. **`src/tools/HighUtilityTools.tsx` (lines 291–295)**
   - Inside the `for (let i = 0; i < list.length; i++)` loop, change lines 291–295 to:
     ```ts
     const img = await new Promise<HTMLImageElement>((res, rej) => {
       const im = new Image();
       const u = URL.createObjectURL(list[i]);
       im.onload = () => { URL.revokeObjectURL(u); res(im); };
       im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('Failed to load image')); };
       im.src = u;
     });
     ```

5. **`src/tools/ScreenshotStudioTool.tsx` (lines 38–41)**
   - Change lines 38–41 to:
     ```ts
     const img = new Image();
     const u = URL.createObjectURL(f);
     img.onload = () => { URL.revokeObjectURL(u); setImgEl(img); };
     img.onerror = () => URL.revokeObjectURL(u);
     img.src = u;
     ```

6. **`src/tools/MediaStudioTools.tsx` (line 139)**
   - Add a `useEffect` cleanup for `recordedUrl`:
     ```ts
     useEffect(() => {
       return () => {
         if (recordedUrl) URL.revokeObjectURL(recordedUrl);
       };
     }, [recordedUrl]);
     ```

### Task 2.3 — Remove Unused Eager Font & Dead Dependencies
1. **`src/main.tsx` (lines 13–14):** Delete these 2 unused imports (`Space Grotesk` is never used in `src/index.css`):
   ```ts
   import '@fontsource/space-grotesk/600.css';
   import '@fontsource/space-grotesk/700.css';
   ```
2. **`package.json`:** Remove `@fontsource/space-grotesk`, `exifr`, and `workbox-window` from `"dependencies"` (verify with `grep -rn "exifr\|workbox-window\|space-grotesk" src/` = `0`), then run `npm install` to update `package-lock.json`.

**Phase 2 Verification:** Run `npm run check && npm test && npm run build`.

---

## PHASE 3 — UI/UX Polish, Zero-FOUC & Chromium PWA Installability

### Task 3.1 — Eliminate Light-Mode Theme FOUC (`index.html` & `scripts/prerender-seo.mjs`)
- **Error:** `index.html:2` hardcodes `<html lang="en" class="dark">`, causing Light-mode users to see a dark flash before React mounts.
- **Action:**
  1. Remove `class="dark"` from `<html>` in `index.html:2` and `scripts/prerender-seo.mjs:76` (change to `<html lang="en">`).
  2. Add this blocking 1-line inline theme script inside `<head>` right before `</head>` in **both** `index.html` and `scripts/prerender-seo.mjs`:
     ```html
     <script>(function(){try{var t=localStorage.getItem('paperdesk_theme')||localStorage.getItem('localbox_theme');var d=t?t==='dark':!window.matchMedia('(prefers-color-scheme: light)').matches;if(d)document.documentElement.classList.add('dark');}catch(e){document.documentElement.classList.add('dark');}})();</script>
     ```

### Task 3.2 — Fix Hero LCP Delay & Reduced-Motion (`src/components/LandingPage.tsx`, lines 66–85)
- **Error:** `typedCount` starts at `0` and ticks every 22ms regardless of `prefers-reduced-motion`, delaying hero `<h1>` LCP by ~1 second.
- **Action:** Initialize `typedCount` immediately to `fullLen` when `prefers-reduced-motion: reduce` matches or on first paint:
  ```ts
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const fullLen = HERO_LINE_1.length + HERO_LINE_2.length;
  const [typedCount, setTypedCount] = useState(() =>
    hasPlayedStartup || prefersReducedMotion ? fullLen : fullLen,
  );
  ```
  *(Render the full headline immediately for instant LCP; remove the `setInterval` typewriter timer so `<h1>` paints in frame 1 with zero layout shift.)*

### Task 3.3 — Fix Dark-Mode KaTeX Glare (`src/tools/ProExpansionTools.tsx`, line 170)
- **Error:** Line 170 hardcodes `bg-white text-zinc-900`, creating a blinding white rectangle in Dark mode.
- **Action:** Replace line 170 with:
  ```tsx
  <div className="p-8 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-[var(--ink)] overflow-x-auto" dangerouslySetInnerHTML={{ __html: texHtml }} />
  ```

### Task 3.4 — Add Drag-Over Visual State to `ToolDropzone` (`src/components/ToolWorkspace.tsx`, lines 134–170)
- **Error:** `ToolDropzone` does not show visual feedback when a file is dragged over it.
- **Action:** Add `const [isDragging, setIsDragging] = useState(false);` inside `ToolDropzone`, attach `onDragEnter={() => setIsDragging(true)}`, `onDragLeave={() => setIsDragging(false)}`, set `setIsDragging(false)` in `onDrop`, and add `data-dragging={isDragging}` + `drop-lift` class plus `${isDragging ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/8' : ''}` on the `<label>`.

### Task 3.5 — Upgrade `public/manifest.webmanifest` & Sync Tool Counts (`242`)
1. Generate `public/icon-192.png` (192×192), `public/icon-512.png` (512×512), and `public/icon-512-maskable.png` (512×512 with 15% safe padding) from `public/favicon.svg` (using Node/sharp or Python/Pillow/cairosvg).
2. Update `public/manifest.webmanifest`:
   - Update `"description"` from `191` to `242` client-side tools.
   - Add the 3 PNG icons (`sizes: "192x192"`, `"512x512"`, and `"purpose": "maskable"`) alongside `favicon.svg`.
   - Add `"file_handlers"` for PDF & images so installed browser-PWA users can open local files directly in PaperDesk:
     ```json
     "file_handlers": [
       {
         "action": "./",
         "accept": {
           "application/pdf": [".pdf"],
           "image/*": [".png", ".jpg", ".jpeg", ".webp", ".heic"]
         }
       }
     ]
     ```
3. Update `index.html` lines **8** and **14**: replace `214` with `242`.

**Phase 3 Verification:** Run `npm run check && npm test && npm run build`.

---

## PHASE 4 — Design-System Standardization, Refactoring & Regression Tests

### Task 4.1 — Eliminate Hardcoded Gray Token Drift Across Top 8 Tool Files
In each of these 8 files, systematically replace hardcoded Tailwind gray classes with PaperDesk semantic CSS tokens:
- `src/tools/CalculatorsSuite.tsx` (116 hits)
- `src/tools/ProExpansionTools.tsx` (92 hits)
- `src/tools/DataDevTools.tsx` (72 hits)
- `src/tools/ParameterizedEngines.tsx` (62 hits)
- `src/tools/DocExtendedTools.tsx` (58 hits)
- `src/tools/DevExtendedTools.tsx` (54 hits)
- `src/tools/QuickCalcTool.tsx` (53 hits)
- `src/tools/GstInvoiceTool.tsx` (45 hits)

**Exact Token Replacement Mapping:**
- `bg-white dark:bg-zinc-900` or `bg-white dark:bg-zinc-950` → `bg-[var(--surface)]`
- `bg-zinc-50 dark:bg-zinc-950` or `bg-zinc-100 dark:bg-zinc-900` → `bg-[var(--paper-2)]`
- `border-zinc-200 dark:border-zinc-800` or `border-zinc-300 dark:border-zinc-700` → `border-[var(--edge)]`
- `text-zinc-900 dark:text-zinc-100` → `text-[var(--ink)]`
- `text-zinc-500 dark:text-zinc-400` or `text-zinc-600 dark:text-zinc-400` → `text-[var(--ink-2)]`
- Adopt `<ToolSectionCard>` and `<ToolDropzone>` from `../components/ToolWorkspace` wherever file inputs or control panels appear in these files.

### Task 4.2 — Decompose `src/App.tsx` (1,449 lines)
Extract 3 clean, self-contained components from `src/App.tsx` without changing behavior or props:
1. `src/components/LockedPdfModal.tsx` (extract lines ~1345–1400 locked-PDF password unlock prompt).
2. `src/components/ShortcutsHelpModal.tsx` (extract lines ~1402–1445 keyboard shortcuts help modal).
3. `src/components/AppHeader.tsx` (extract top sticky header bar around line 509).

### Task 4.3 — Add Regression Tests (`tests/audit-fixes.test.ts`)
Create `tests/audit-fixes.test.ts` covering:
1. **`resolveRootAsset` deep-link test:** Verify `resolveRootAsset('ffmpeg/ffmpeg-core.js')`, `resolveRootAsset('tesseract/worker.min.js')`, `resolveRootAsset('fonts/NotoSans-Regular.ttf')`, and `resolveRootAsset('sw.js')` resolve to root `/PaperDesk/...` (never `/PaperDesk/tools/gst-invoice/...`) when `window.location.href` is `https://krrish1411.github.io/PaperDesk/tools/gst-invoice/`.
2. **CSV Formula Injection test:** Verify `neutralizeCsvRows([['=SUM(A1:A2)', '+123', '-cmd', '@foo', 'normal']])` returns `[["'=SUM(A1:A2)", "'+123", "'-cmd", "'@foo", 'normal']]`.
3. **ZIP path traversal sanitizer test:** Verify `../../../etc/passwd` sanitizes to `etc/passwd`.
4. **CSP & Manifest integrity test:** Verify `index.html` contains `Content-Security-Policy`, has no hardcoded `class="dark"` on `<html>`, and `public/manifest.webmanifest` declares `192x192` and `512x512` PNG icons.

---

## FINAL ACCEPTANCE CHECKLIST (RUN ALL COMMANDS)

```bash
npm run check
npm test
npm run build
grep -rn '<select' src/ | wc -l   # MUST be 0
```

Confirm:
- All tests pass (including new `tests/audit-fixes.test.ts`).
- `dist/tools/gst-invoice/index.html` contains the CSP meta tag and inline theme script.
- `memory/STATE.md`, `memory/CHANGELOG.md`, and `memory/DO_NOT_BREAK.md` are synced per `AGENTS.md`.
