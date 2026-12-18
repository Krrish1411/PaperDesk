# PaperDesk v2.2 — `NumericSlider` Keyboard Inputs & Zero-Lag On-Demand Engine Execution (Master Execution Prompt)

- **Project:** `krrish1411/PaperDesk` (Browser-only PWA / Standalone Web App)
- **Base Commit:** `4f822ca` (v2.1)
- **Target Version:** `v2.2`
- **Styling Stack:** Tailwind CSS v4 (`tailwindcss@^4.0.9` + `@tailwindcss/vite@^4.0.9` — already installed; do NOT reinstall or change Tailwind config)

## Strict Guardrails (DO NOT VIOLATE)

1. **Browser-Only PWA:** Never add Tauri, Electron, desktop wrappers, or Android APK files.
2. **8 GB RAM & Mobile Performance:** Every created `ObjectURL` must be revoked on replacement and unmount. Never leave unbounded canvas/blob allocations or uncancelled timers/rAF loops.
3. **Zero Regressions:** Do NOT touch `src/tools/OfficeStudioTool.tsx` (Alpha), `.github/workflows/deploy.yml`, or `.github/workflows/cleanup-runs-artifacts.yml`.
4. **Package Manager:** Use `npm` only (`package-lock.json`). Never create `bun.lock`.
5. **Single Source of Truth for Sliders:** After this pass, **zero raw `<input type="range">` elements** should remain in `src/tools/*.tsx` — every slider must use the shared `NumericSlider` component so users can either drag OR type exact values from the keyboard.
6. **Mandatory Gate:** Run `npm run check && npm test && npm run build` and ensure all 3 pass with exit code `0`.

---

## FEATURE 1: Shared `useDebouncedValue` Hook & `NumericSlider` Component

### Why
Currently 21 tool files contain 62 raw `<input type="range">` sliders with **no keyboard number input**. Changing a `0–100%` slider by `1%` with a mouse or trackpad is frustrating and imprecise. Creating one shared Tailwind v4 component fixes all 62 sliders consistently and provides an `onCommit` hook for heavy tools.

### Exact Files to Create

**1.1 Create `src/hooks/useDebouncedValue.ts`**

```ts
import { useEffect, useState } from 'react';

export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(id);
  }, [value, delayMs]);

  return debounced;
}
```

**1.2 Create `src/components/NumericSlider.tsx`**

```tsx
import { useEffect, useId, useState } from 'react';

export interface NumericSliderProps {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  /** Fires on slider release (pointerUp/keyUp) or number input Enter/blur. */
  onCommit?: (value: number) => void;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
  /** Optional display formatter when showing decimals or percentages. */
  ariaLabel?: string;
}

function clampAndSnap(raw: number, min: number, max: number, step: number): number {
  if (!Number.isFinite(raw)) return min;
  const clamped = Math.min(max, Math.max(min, raw));
  const decimals = (String(step).split('.')[1] ?? '').length;
  const snapped = Math.round((clamped - min) / step) * step + min;
  return Number(Math.min(max, Math.max(min, snapped)).toFixed(decimals));
}

export function NumericSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
  onCommit,
  disabled = false,
  className = '',
  compact = false,
  ariaLabel,
}: NumericSliderProps) {
  const inputId = useId();
  const [draft, setDraft] = useState<string>(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  const commitDraft = (rawStr: string) => {
    const parsed = Number(rawStr);
    if (rawStr.trim() === '' || Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const next = clampAndSnap(parsed, min, max, step);
    setDraft(String(next));
    if (next !== value) onChange(next);
    onCommit?.(next);
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <label htmlFor={inputId} className="font-medium text-[var(--ink-2)] truncate">
            {label}
          </label>
          <div className="inline-flex items-center gap-1 shrink-0">
            <input
              id={inputId}
              type="number"
              inputMode="decimal"
              min={min}
              max={max}
              step={step}
              disabled={disabled}
              aria-label={ariaLabel ?? label}
              value={draft}
              onFocus={() => setFocused(true)}
              onChange={(e) => {
                const raw = e.target.value;
                setDraft(raw);
                const parsed = Number(raw);
                if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= min && parsed <= max) {
                  onChange(parsed);
                }
              }}
              onBlur={() => {
                setFocused(false);
                commitDraft(draft);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                } else if (e.key === 'ArrowUp' && e.shiftKey) {
                  e.preventDefault();
                  const next = clampAndSnap(value + step * 10, min, max, step);
                  setDraft(String(next));
                  onChange(next);
                  onCommit?.(next);
                } else if (e.key === 'ArrowDown' && e.shiftKey) {
                  e.preventDefault();
                  const next = clampAndSnap(value - step * 10, min, max, step);
                  setDraft(String(next));
                  onChange(next);
                  onCommit?.(next);
                }
              }}
              className={`rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] text-[var(--ink)] font-mono text-right outline-none focus:border-[var(--brand-accent)] transition-colors disabled:opacity-50 ${
                compact ? 'w-16 px-1.5 py-0.5 text-[11px]' : 'w-20 px-2 py-1 text-xs'
              }`}
            />
            {unit && (
              <span className="text-[11px] font-mono text-[var(--ink-3)] select-none min-w-[1.25rem]">
                {unit}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          aria-label={ariaLabel ?? label ?? 'Slider'}
          value={value}
          onChange={(e) => {
            const next = Number(e.target.value);
            setDraft(String(next));
            onChange(next);
          }}
          onPointerUp={(e) => onCommit?.(Number(e.currentTarget.value))}
          onKeyUp={(e) => {
            if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') {
              onCommit?.(Number(e.currentTarget.value));
            }
          }}
          className="w-full accent-[var(--brand-accent)] cursor-pointer disabled:opacity-50"
        />
        {!label && (
          <div className="inline-flex items-center gap-1 shrink-0">
            <input
              id={inputId}
              type="number"
              inputMode="decimal"
              min={min}
              max={max}
              step={step}
              disabled={disabled}
              aria-label={ariaLabel ?? 'Numeric value'}
              value={draft}
              onFocus={() => setFocused(true)}
              onChange={(e) => {
                const raw = e.target.value;
                setDraft(raw);
                const parsed = Number(raw);
                if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= min && parsed <= max) {
                  onChange(parsed);
                }
              }}
              onBlur={() => {
                setFocused(false);
                commitDraft(draft);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              className="w-16 rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] text-[var(--ink)] font-mono text-[11px] text-right px-1.5 py-0.5 outline-none focus:border-[var(--brand-accent)]"
            />
            {unit && <span className="text-[11px] font-mono text-[var(--ink-3)]">{unit}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
```

### Edge Cases & Safety Checks
- Users can clear the number input and type `"72"` without premature clamping while typing; clamping happens cleanly on `blur` or `Enter`.
- `Shift + ArrowUp` / `Shift + ArrowDown` jumps by `10 × step`.
- Works in Light, Dark, and High-Contrast themes and fits comfortably at `360px` mobile width.

---

## FIX 1: `src/tools/ImageTools.tsx` — Eliminate Full-Res Re-Encoding Hang on Slider Drag + Live Size Estimate + On-Demand Download

### What Was Broken (Root Cause)
In `src/tools/ImageTools.tsx` (lines 118–205 & 408–424):
- Dragging the Quality slider (`onChange` at line 416–420) or typing Width/Height (`lines 183–205`) calls `reprocess(...)` → `renderImageToBlob(...)` (a full-resolution `canvas.toBlob()`) **immediately on EVERY single 1% drag tick** with zero debounce and zero stale-encode cancellation.
- On a 4K / 12 MP photo, sliding from `90%` to `40%` fires **50 overlapping full-res encodes**, freezing the browser tab and spiking RAM on 8 GB PCs.

### Exact File Path & Line Numbers
- `src/tools/ImageTools.tsx` (lines 1–20, 90–215, 395–460)

### Exact Changes

1. **Import `NumericSlider` and `useDebouncedValue`** at the top of `src/tools/ImageTools.tsx`:
   ```ts
   import { NumericSlider } from '../components/NumericSlider';
   import { useDebouncedValue } from '../hooks/useDebouncedValue';
   ```
2. **Add monotonic sequence guard + dirty/estimating state** (near lines 92–97):
   ```ts
   const [estimating, setEstimating] = useState(false);
   const [downloading, setDownloading] = useState(false);
   const encodeSeqRef = useRef(0);
   const encodedKeyRef = useRef('');
   ```
3. **Create a lightweight preview/estimate helper** so dragging NEVER freezes the main thread:
   - Debounce `(width, height, format, quality, rotateDeg, flipH, flipV, cropAspect)` by **300ms** using `useDebouncedValue`:
     ```ts
     const paramsKey = `${width}x${height}|${format}|${quality}|${rotateDeg}|${flipH}|${flipV}|${cropAspect}`;
     const debouncedParamsKey = useDebouncedValue(paramsKey, 300);
     ```
   - Remove direct `reprocess(...)` calls from the Quality slider `onChange`, `handleWidthChange`, `handleHeightChange`, format `onChange`, rotate/flip/crop handlers! Those handlers should ONLY update React state immediately (`setQuality(q)`, `setWidth(safeW)`, `setHeight(nextH)`, etc.) — zero canvas work inside `onChange`.
   - Add ONE `useEffect` that runs **only when `debouncedParamsKey` or `file` changes** (i.e., 300ms after the user pauses/releases the slider):
     ```ts
     useEffect(() => {
       const img = imgRef.current;
       if (!img || !file) return;
       const seq = ++encodeSeqRef.current;
       setEstimating(true);
       const run = async () => {
         try {
           const blob = await renderImageToBlob(
             img,
             width,
             height,
             format,
             quality,
             rotateDeg,
             flipH,
             flipV,
             cropAspect,
           );
           if (seq !== encodeSeqRef.current) return; // discard stale encode
           if (blob) {
             encodedKeyRef.current = debouncedParamsKey;
             updatePreviewBlob(blob);
           }
         } finally {
           if (seq === encodeSeqRef.current) setEstimating(false);
         }
       };
       void run();
       // eslint-disable-next-line react-hooks/exhaustive-deps
     }, [debouncedParamsKey, file]);
     ```
   - In `loadImage(f)` (line 133), set `imgRef.current = img`, `setOrigDims(...)`, `setWidth(img.width)`, `setHeight(img.height)`, and do NOT manually call `processImage(...)` (the debounced effect handles the initial preview cleanly without double-encoding).
4. **Guarantee exact on-demand full-resolution encode on Download click** (lines 440–453):
   ```tsx
   const handleDownloadSingle = async () => {
     if (!file || !imgRef.current) return;
     const ext = format.split('/')[1];
     const outName = file.name.replace(/\.\w+$/, '') + `.${ext}`;
     // If debounced preview already matches current exact settings, download immediately
     if (outBlob && encodedKeyRef.current === paramsKey) {
       triggerDownload(outBlob, outName);
       return;
     }
     // Otherwise encode exact current settings on demand
     setDownloading(true);
     try {
       const freshBlob = await renderImageToBlob(
         imgRef.current,
         width,
         height,
         format,
         quality,
         rotateDeg,
         flipH,
         flipV,
         cropAspect,
       );
       if (freshBlob) {
         encodedKeyRef.current = paramsKey;
         updatePreviewBlob(freshBlob);
         triggerDownload(freshBlob, outName);
       }
     } finally {
       setDownloading(false);
     }
   };
   ```
   Update the Download button to call `void handleDownloadSingle()`, show `"Encoding..."` while `downloading`, and disable only when `!file || downloading`.
5. **Show live status on the size-estimate badge** (lines 426–438):
   - While `estimating || encodedKeyRef.current !== paramsKey`, show a subtle `"Calculating size..."` pill next to the last size so the user clearly sees the estimate will update 300ms after releasing the slider.
6. **Replace the raw Quality `<input type="range">` (lines 409–423) with `NumericSlider`:**
   ```tsx
   {format !== 'image/png' && (
     <NumericSlider
       label="Quality"
       value={quality}
       min={15}
       max={100}
       step={1}
       unit="%"
       onChange={setQuality}
     />
   )}
   ```

---

## FIX 2: `src/tools/ImageDesignTools.tsx` — Debounce Heavy Pixel/Canvas Effects (`bg-remove`, `censor`, `heic-convert`) + `NumericSlider`

### What Was Broken (Root Cause)
In `src/tools/ImageDesignTools.tsx` (lines 150–182, 548–610):
- `bgTolerance`, `blurAmt`, and `jpgQuality` trigger `useEffect` hooks that call synchronous `renderBgRemove`, `renderCensorBlur`, and `exportCanvasToPreview` (`canvas.toDataURL(...)`) on **every single slider tick**, blocking the main thread on large images.

### Exact File Path & Line Numbers
- `src/tools/ImageDesignTools.tsx` (lines 1–25, 145–183, 545–612)

### Exact Changes

1. Import `NumericSlider` and `useDebouncedValue`.
2. Add debounced values right below state declarations:
   ```ts
   const debouncedBgTolerance = useDebouncedValue(bgTolerance, 200);
   const debouncedBlurAmt = useDebouncedValue(blurAmt, 180);
   const debouncedJpgQuality = useDebouncedValue(jpgQuality, 250);
   ```
3. Update the three `useEffect` hooks (around lines 155–182) to depend on `debouncedBgTolerance`, `debouncedBlurAmt`, and `debouncedJpgQuality` instead of the raw slider states.
4. For `heic-convert` (`mode === 'heic-convert'`), display the **estimated output size** (`outSize` computed from `canvas.toBlob(..., outFormat, debouncedJpgQuality)` with a stale-run `seqRef` guard instead of synchronous `toDataURL`), and ensure the Download button encodes at exact `jpgQuality` if `jpgQuality !== debouncedJpgQuality`.
5. Replace all 3 raw `<input type="range">` controls (lines 550, 583, 605) with `<NumericSlider />`:
   - `bgTolerance`: `label="Key Tolerance"`, `min={10}`, `max={90}`, `step={1}`, `onChange={setBgTolerance}`
   - `jpgQuality`: Display as percentage `Math.round(jpgQuality * 100)` (`min={50}`, `max={100}`, `step={1}`, `unit="%"`, `onChange={(pct) => setJpgQuality(pct / 100)}`) so users can type `85` instead of `0.85`!
   - `blurAmt`: `label="Blur Radius"`, `min={4}`, `max={40}`, `step={1}`, `unit="px"`, `onChange={setBlurAmt}`

---

## FIX 3: `src/tools/UtilitiesStudioTools.tsx` — Cache Decoded Signature Image, Debounce Preview, Full-Res Encode on Download Only

### What Was Broken (Root Cause)
In `src/tools/UtilitiesStudioTools.tsx` (lines 265–300 & 532–544):
- Every 1-unit movement of the `Paper Removal Threshold` slider calls `processSignature(sigFile, v)`, which re-creates an `ObjectURL`, re-decodes the full-res `File` from disk, runs a full-res pixel luminance loop (`getImageData`/`putImageData`), and encodes a full-res PNG via `toBlob` on every tick!

### Exact File Path & Line Numbers
- `src/tools/UtilitiesStudioTools.tsx` (lines 1–25, 264–309, 515–555)

### Exact Changes

1. Import `NumericSlider` and `useDebouncedValue`.
2. Add a `sigImgRef = useRef<HTMLImageElement | null>(null)` and `debouncedSigThresh = useDebouncedValue(sigThresh, 180)`.
3. Split `processSignature` into two clean functions:
   - `loadSignatureFile(file: File)`: decodes the image ONCE into `sigImgRef.current` (revoking the temp `ObjectURL` immediately in `onload`/`onerror`).
   - `renderThresholdCanvas(img: HTMLImageElement, thresh: number, maxDim?: number): HTMLCanvasElement`: draws into a canvas scaled down to `maxDim = 800` for fast preview, or native full resolution (`maxDim = undefined`) for Download.
4. Run a `useEffect([sigFile, debouncedSigThresh])` that renders ONLY the fast `maxDim = 800` preview canvas whenever `debouncedSigThresh` settles.
5. On clicking **"Download Transparent PNG"** (line 550), run `renderThresholdCanvas(sigImgRef.current, sigThresh)` at **full original resolution**, call `toBlob(..., 'image/png')`, and trigger download!
6. Replace the raw `<input type="range">` at lines 532–544 with:
   ```tsx
   <NumericSlider
     label="Paper Removal Threshold"
     value={sigThresh}
     min={80}
     max={240}
     step={1}
     onChange={setSigThresh}
   />
   ```

---

## FIX 4: `src/tools/PhotoEditorTool.tsx` & `src/tools/ScreenshotStudioTool.tsx` — `requestAnimationFrame` Coalescing + `NumericSlider`

### What Was Broken (Root Cause)
- `src/tools/PhotoEditorTool.tsx` (lines 317–320) calls `renderToCanvas(c, false)` synchronously on every slider tick.
- `src/tools/ScreenshotStudioTool.tsx` (lines 49–105) redraws full-res canvas + `ctx.shadowBlur` synchronously on every slider tick.

### Exact Changes

**4.1 `src/tools/PhotoEditorTool.tsx`**
1. Wrap the preview `useEffect` (lines 317–320) in `requestAnimationFrame`:
   ```ts
   useEffect(() => {
     const c = canvasRef.current;
     if (!c || !imgEl) return;
     const raf = requestAnimationFrame(() => renderToCanvas(c, false));
     return () => cancelAnimationFrame(raf);
   }, [imgEl, renderToCanvas]);
   ```
2. Replace all 3 `<input type="range">` elements (lines 500, 654, 685) with `<NumericSlider />` (preserving exact `min`, `max`, `step`, `unit`, and `onChange`).

**4.2 `src/tools/ScreenshotStudioTool.tsx`**
1. Wrap the canvas redraw `useEffect` (lines 49–105) inside `const raf = requestAnimationFrame(() => { ... }); return () => cancelAnimationFrame(raf);`.
2. Replace the `<input type="range">` at line 261 (padding / border radius / shadow loop) with `<NumericSlider compact ... />`.

---

## FIX 5: Universal `NumericSlider` Rollout Across All Remaining 16 Tool Files

Replace every remaining raw `<input type="range">` across the following 16 files with `<NumericSlider />` (preserving each slider's exact `min`, `max`, `step`, `value`, `onChange`, and unit label):

| File | Slider Line Numbers | Parameters / Units |
| :--- | :--- | :--- |
| `src/tools/PdfExtendedTools.tsx` | L614, L641, L645, L738 | Redact box W/H (`%`), PDF Compress quality (`%`), watermark/opacity |
| `src/tools/PdfSignTool.tsx` | L473, L477, L481 | `sigXPercent` (`%`), `sigYPercent` (`%`), `sigWidthPt` (`pt`) |
| `src/tools/PdfStudioTool.tsx` | L428, L429 | `boxW` (`%`), `boxH` (`%`) |
| `src/tools/MediaStudioTools.tsx` | L502 | `crf` (`18–38`, Video Quality CRF) |
| `src/tools/VideoEditorTool.tsx` | L857, L888, L910, L931, L977, L982, L1113 | `zoom` (`%`), `maskScale` (`%`), filters, `chromaTolerance`, `volume` (`%`), `timelineZoom` (`x`) |
| `src/tools/DesignStudioTools.tsx` | L240, L297, L298, L328, L389 | `basePx` (`px`), `neuDist` (`px`), `neuRadius` (`px`), `favRadius` (`px`), `noiseVol` |
| `src/tools/DevExtendedTools.tsx` | L113, L114 | `gradAngle` (`°`), `shadowBlur` (`px`) |
| `src/tools/SocialDesignTools.tsx` | L223, L250, L254, L287, L319 | `glassBlur` (`px`), `glassAlpha` (`%`), `waveAmp` (`px`), `gradAngle` (`°`), dynamic sliders |
| `src/tools/ParameterizedEngines.tsx` | L394, L411, L412, L421, L422 | Generator/preset numeric parameters |
| `src/tools/PasswordGeneratorTool.tsx` | L212, L254, L303 | Password length, passphrase word count, PIN length |
| `src/tools/UuidGeneratorTool.tsx` | L76 | `count` (`1–50`) |
| `src/tools/BusinessUtilityTools.tsx` | L459, L501 | `bpm` (`40–220 BPM`), tone frequency (`Hz`) |
| `src/tools/CalculatorsSuite.tsx` | L213, L262 | `tipPct` (`%`), `tzHour` (`h`) |
| `src/tools/DocExtendedTools.tsx` | L73, L135 | `loremCount`, `ttsRate` (`x`) |
| `src/tools/ExtractorFontTools.tsx` | L164 | `headSize` (`px`) |
| `src/tools/HighUtilityTools.tsx` | L208, L215, L222 | `baseHz` (`Hz`), `beatHz` (`Hz`), `binauralVol` |

---

## Verification & Release Checklist

Run every check below and verify exit code `0`:

```bash
# 1. Confirm zero raw type="range" remain in src/tools/
grep -rn 'type="range"' src/tools/ && echo "FAIL: raw sliders left" || echo "OK: 0 raw sliders in src/tools/"

# 2. TypeScript + Catalog Registry check
npm run check

# 3. Unit tests
npm test

# 4. Production build
npm run build
```

### Manual Browser Verification (After `npm run dev`)
1. Open `#tool=image-compress-resize` → drop a large (>3 MB) JPG/PNG → drag Quality slider rapidly from `95%` to `30%`: UI must stay 60fps smooth with zero freeze, then update the estimated size badge ~300ms after release.
2. Click the numeric box next to Quality, type `73`, press `Enter` → slider jumps to `73%` → click **Download Image** → exact `73%` compressed file downloads cleanly.
3. Verify Dark Mode + 360px mobile viewport on `#tool=image-compress-resize`, `#tool=bg-remove`, `#tool=signature-extract`, and `#tool=video-editor`.

### Suggested Commit Message
```bash
git add -A
git commit -m "feat(ui,perf): add keyboard-editable NumericSlider across all 62 sliders and debounce/on-demand heavy image & canvas engines"
```
