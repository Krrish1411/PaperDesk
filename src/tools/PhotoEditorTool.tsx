import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Circle,
  Crop,
  Download,
  FlipHorizontal,
  FlipVertical,
  ImagePlus,
  Minus,
  MousePointer,
  Pen,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Type,
  Undo2,
} from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { CustomSelect } from '../components/CustomSelect';

type ToolMode = 'select' | 'crop' | 'adjust' | 'filters' | 'text' | 'shapes' | 'draw';
type AspectPreset = 'orig' | '1:1' | '16:9' | '4:3' | '9:16';

interface Adjustments {
  exposure: number;
  brightness: number;
  contrast: number;
  highlights: number;
  shadows: number;
  saturation: number;
  vibrance: number;
  temperature: number;
  tint: number;
  sharpness: number;
  blur: number;
  vignette: number;
  grain: number;
}

const DEFAULT_ADJ: Adjustments = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  saturation: 0,
  vibrance: 0,
  temperature: 0,
  tint: 0,
  sharpness: 0,
  blur: 0,
  vignette: 0,
  grain: 0,
};

const FILTER_PRESETS: { id: string; label: string; patch: Partial<Adjustments> }[] = [
  { id: 'none', label: 'Original', patch: {} },
  { id: 'vivid', label: 'Vivid', patch: { contrast: 14, saturation: 22, vibrance: 18 } },
  { id: 'warm', label: 'Golden', patch: { temperature: 24, exposure: 6, saturation: 10 } },
  { id: 'cool', label: 'Nordic', patch: { temperature: -22, tint: 8, contrast: 8 } },
  { id: 'mono', label: 'B&W Crisp', patch: { saturation: -100, contrast: 20, shadows: -10 } },
  { id: 'vintage', label: 'Vintage', patch: { temperature: 18, contrast: -8, vignette: 28, grain: 18 } },
  { id: 'cinema', label: 'Cinema', patch: { contrast: 18, highlights: -14, shadows: -8, temperature: -10, vignette: 24 } },
];

interface OverlayItem {
  id: string;
  kind: 'text' | 'rect' | 'circle' | 'arrow';
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  color: string;
  text?: string;
  fontSize?: number;
}

interface DrawStroke {
  color: string;
  size: number;
  points: { x: number; y: number }[];
}

export default function PhotoEditorTool({ initialFile }: { initialFile?: File | null }) {
  const [file, setFile] = useState<File | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [tool, setTool] = useState<ToolMode>('adjust');
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [rotateDeg, setRotateDeg] = useState<0 | 90 | 180 | 270>(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [aspect, setAspect] = useState<AspectPreset>('orig');

  const [adj, setAdj] = useState<Adjustments>(DEFAULT_ADJ);
  const [history, setHistory] = useState<Adjustments[]>([DEFAULT_ADJ]);
  const [histIdx, setHistIdx] = useState(0);

  const [overlays, setOverlays] = useState<OverlayItem[]>([]);
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<DrawStroke | null>(null);

  // Text & Shape controls
  const [textDraft, setTextDraft] = useState('PaperDesk');
  const [overlayColor, setOverlayColor] = useState('#ffe766');
  const [brushSize, setBrushSize] = useState(6);

  // Export panel
  const [showExport, setShowExport] = useState(false);
  const [exportFmt, setExportFmt] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [exportQuality, setExportQuality] = useState(92);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadPhoto = useCallback((f: File) => {
    setFile(f);
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      setImgEl(img);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, []);

  useEffect(() => {
    if (initialFile && /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(initialFile.name)) {
      loadPhoto(initialFile);
    }
  }, [initialFile, loadPhoto]);

  const commitAdj = (next: Adjustments) => {
    setAdj(next);
    const sliced = history.slice(0, histIdx + 1);
    setHistory([...sliced, next]);
    setHistIdx(sliced.length);
  };

  const setSlider = (key: keyof Adjustments, val: number) => {
    setAdj((prev) => ({ ...prev, [key]: val }));
  };

  const finalizeSlider = () => {
    const sliced = history.slice(0, histIdx + 1);
    setHistory([...sliced, adj]);
    setHistIdx(sliced.length);
  };

  const undo = () => {
    if (histIdx <= 0) return;
    const idx = histIdx - 1;
    setHistIdx(idx);
    setAdj(history[idx]);
  };

  const redo = () => {
    if (histIdx >= history.length - 1) return;
    const idx = histIdx + 1;
    setHistIdx(idx);
    setAdj(history[idx]);
  };

  const resetAll = () => {
    commitAdj(DEFAULT_ADJ);
    setRotateDeg(0);
    setFlipH(false);
    setFlipV(false);
    setAspect('orig');
    setOverlays([]);
    setStrokes([]);
  };

  const buildFilterString = useCallback((a: Adjustments) => {
    const bright = 100 + a.exposure * 0.9 + a.brightness * 0.7 + a.highlights * 0.25 + a.shadows * 0.2;
    const cont = 100 + a.contrast * 1.1;
    const sat = Math.max(0, 100 + a.saturation + a.vibrance * 0.65);
    const sepia = a.temperature > 0 ? Math.min(45, a.temperature * 0.45) : 0;
    const hue = a.tint * 0.45 + (a.temperature < 0 ? a.temperature * 0.35 : 0);
    const blurPx = a.blur > 0 ? a.blur * 0.14 : 0;
    return `brightness(${Math.max(20, bright).toFixed(1)}%) contrast(${Math.max(20, cont).toFixed(1)}%) saturate(${sat.toFixed(1)}%) sepia(${sepia.toFixed(1)}%) hue-rotate(${hue.toFixed(1)}deg) blur(${blurPx.toFixed(2)}px)`;
  }, []);

  const renderToCanvas = useCallback(
    (targetCanvas: HTMLCanvasElement, fullRes: boolean) => {
      if (!imgEl) return;
      let sx = 0;
      let sy = 0;
      let sw = imgEl.width;
      let sh = imgEl.height;
      if (aspect !== 'orig') {
        const ratio =
          aspect === '1:1' ? 1 : aspect === '16:9' ? 16 / 9 : aspect === '4:3' ? 4 / 3 : 9 / 16;
        const cur = imgEl.width / imgEl.height;
        if (cur > ratio) {
          sw = Math.round(imgEl.height * ratio);
          sx = Math.round((imgEl.width - sw) / 2);
        } else {
          sh = Math.round(imgEl.width / ratio);
          sy = Math.round((imgEl.height - sh) / 2);
        }
      }

      const swap = rotateDeg === 90 || rotateDeg === 270;
      const maxDim = fullRes ? 4096 : 960;
      const downscale = fullRes ? 1 : Math.min(1, maxDim / Math.max(sw, sh));
      const dw = Math.max(1, Math.round(sw * downscale));
      const dh = Math.max(1, Math.round(sh * downscale));

      targetCanvas.width = swap ? dh : dw;
      targetCanvas.height = swap ? dw : dh;
      const ctx = targetCanvas.getContext('2d')!;
      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

      ctx.save();
      ctx.filter = buildFilterString(adj);
      ctx.translate(targetCanvas.width / 2, targetCanvas.height / 2);
      ctx.rotate((rotateDeg * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(imgEl, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();

      // Temperature cooling tint pass
      if (adj.temperature < 0) {
        ctx.save();
        ctx.fillStyle = `rgba(56, 189, 248, ${Math.min(0.24, Math.abs(adj.temperature) / 350)})`;
        ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
        ctx.restore();
      }

      // Vignette overlay
      if (adj.vignette > 0) {
        ctx.save();
        const cx = targetCanvas.width / 2;
        const cy = targetCanvas.height / 2;
        const r = Math.hypot(cx, cy);
        const grad = ctx.createRadialGradient(cx, cy, r * 0.35, cx, cy, r);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, adj.vignette / 110)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
        ctx.restore();
      }

      // Film grain
      if (adj.grain > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.22, adj.grain / 320);
        const step = Math.max(2, Math.floor(targetCanvas.width / 180));
        for (let y = 0; y < targetCanvas.height; y += step * 2) {
          for (let x = 0; x < targetCanvas.width; x += step * 2) {
            if (((x * 37 + y * 17) & 7) === 0) {
              ctx.fillStyle = '#fff';
              ctx.fillRect(x, y, step, step);
            }
          }
        }
        ctx.restore();
      }

      // Overlays (text & shapes)
      for (const ov of overlays) {
        const x = (ov.xPct / 100) * targetCanvas.width;
        const y = (ov.yPct / 100) * targetCanvas.height;
        const w = (ov.wPct / 100) * targetCanvas.width;
        const h = (ov.hPct / 100) * targetCanvas.height;
        ctx.save();
        ctx.strokeStyle = ov.color;
        ctx.fillStyle = ov.color;
        ctx.lineWidth = Math.max(2, targetCanvas.width * 0.004);
        if (ov.kind === 'text' && ov.text) {
          const fs = Math.max(16, Math.round((ov.fontSize ?? 36) * (targetCanvas.width / 700)));
          ctx.font = `800 ${fs}px Inter, system-ui, sans-serif`;
          ctx.fillText(ov.text, x, y);
        } else if (ov.kind === 'rect') {
          ctx.strokeRect(x, y, w, h);
        } else if (ov.kind === 'circle') {
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (ov.kind === 'arrow') {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + w, y + h);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Brush strokes
      const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;
      for (const st of allStrokes) {
        if (st.points.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = st.color;
        ctx.lineWidth = st.size * (targetCanvas.width / 700);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        st.points.forEach((p, idx) => {
          const px = (p.x / 100) * targetCanvas.width;
          const py = (p.y / 100) * targetCanvas.height;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.restore();
      }
    },
    [imgEl, aspect, rotateDeg, flipH, flipV, adj, overlays, strokes, activeStroke, buildFilterString],
  );

  useEffect(() => {
    const c = canvasRef.current;
    if (c && imgEl) renderToCanvas(c, false);
  }, [imgEl, renderToCanvas]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    if (tool === 'draw') {
      setActiveStroke({ color: overlayColor, size: brushSize, points: [{ x: xPct, y: yPct }] });
    } else if (tool === 'text') {
      setOverlays((prev) => [
        ...prev,
        { id: `${Date.now()}`, kind: 'text', xPct, yPct, wPct: 20, hPct: 8, color: overlayColor, text: textDraft, fontSize: 38 },
      ]);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool !== 'draw' || !activeStroke) return;
    const c = canvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    setActiveStroke((prev) => (prev ? { ...prev, points: [...prev.points, { x: xPct, y: yPct }] } : null));
  };

  const handleCanvasPointerUp = () => {
    if (activeStroke) {
      setStrokes((prev) => [...prev, activeStroke]);
      setActiveStroke(null);
    }
  };

  const exportPhoto = () => {
    if (!imgEl) return;
    const out = document.createElement('canvas');
    renderToCanvas(out, true);
    const ext = exportFmt.split('/')[1];
    out.toBlob(
      (b) => {
        if (!b) return;
        const base = (file?.name || 'paperdesk_photo').replace(/\.\w+$/, '');
        triggerDownload(b, `${base}_edited.${ext}`);
        setShowExport(false);
      },
      exportFmt,
      exportQuality / 100,
    );
  };

  const sliderGroups: { title: string; items: { key: keyof Adjustments; label: string; min: number; max: number }[] }[] = useMemo(
    () => [
      {
        title: 'Light',
        items: [
          { key: 'exposure', label: 'Exposure', min: -50, max: 50 },
          { key: 'brightness', label: 'Brightness', min: -50, max: 50 },
          { key: 'contrast', label: 'Contrast', min: -50, max: 50 },
          { key: 'highlights', label: 'Highlights', min: -50, max: 50 },
          { key: 'shadows', label: 'Shadows', min: -50, max: 50 },
        ],
      },
      {
        title: 'Color',
        items: [
          { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
          { key: 'vibrance', label: 'Vibrance', min: -100, max: 100 },
          { key: 'temperature', label: 'Temperature', min: -60, max: 60 },
          { key: 'tint', label: 'Tint', min: -60, max: 60 },
        ],
      },
      {
        title: 'Detail & Effects',
        items: [
          { key: 'blur', label: 'Blur', min: 0, max: 40 },
          { key: 'vignette', label: 'Vignette', min: 0, max: 80 },
          { key: 'grain', label: 'Grain', min: 0, max: 60 },
        ],
      },
    ],
    [],
  );

  const railButtons: { id: ToolMode; label: string; icon: typeof MousePointer }[] = [
    { id: 'select', label: 'Inspect', icon: MousePointer },
    { id: 'crop', label: 'Crop & Rotate', icon: Crop },
    { id: 'adjust', label: 'Adjust Light & Color', icon: SlidersHorizontal },
    { id: 'filters', label: 'Presets', icon: Sparkles },
    { id: 'text', label: 'Add Text', icon: Type },
    { id: 'shapes', label: 'Shapes', icon: Square },
    { id: 'draw', label: 'Freehand Brush', icon: Pen },
  ];

  const zoomScale = zoom === 'fit' ? 1 : zoom / 100;

  return (
    <div className="space-y-3 text-xs">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && loadPhoto(e.target.files[0])}
      />

      {/* Top Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--edge)]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-paper inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold"
          >
            <ImagePlus className="w-3.5 h-3.5" /> {file ? 'Change Photo' : 'Open Photo'}
          </button>
          <button
            type="button"
            onClick={undo}
            disabled={histIdx <= 0}
            title="Undo"
            className="btn-paper p-1.5 rounded-lg bg-[var(--surface)] disabled:opacity-35"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={histIdx >= history.length - 1}
            title="Redo"
            className="btn-paper p-1.5 rounded-lg bg-[var(--surface)] disabled:opacity-35"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={resetAll}
            className="btn-paper inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--surface)] font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset all
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold">
            ● Local
          </span>
          <button
            type="button"
            disabled={!imgEl}
            onClick={() => setShowExport((v) => !v)}
            className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-semibold disabled:opacity-45"
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        </div>
      </div>

      {showExport && imgEl && (
        <div className="p-4 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 font-semibold">
              <span>Format</span>
              <CustomSelect
                size="sm"
                value={exportFmt}
                onChange={(v) => setExportFmt(v as typeof exportFmt)}
                aria-label="Export Format"
                options={[
                  { value: 'image/png', label: 'PNG (Lossless)' },
                  { value: 'image/jpeg', label: 'JPEG' },
                  { value: 'image/webp', label: 'WebP' },
                ]}
              />
            </div>
            {exportFmt !== 'image/png' && (
              <label className="flex items-center gap-2 font-semibold">
                <span>Quality {exportQuality}%</span>
                <input
                  type="range"
                  min={40}
                  max={100}
                  value={exportQuality}
                  onChange={(e) => setExportQuality(Number(e.target.value))}
                  className="accent-[var(--brand-accent)]"
                />
              </label>
            )}
          </div>
          <button
            type="button"
            onClick={exportPhoto}
            className="btn-primary px-4 py-1.5 rounded-xl font-semibold"
          >
            Download Full Resolution
          </button>
        </div>
      )}

      {!imgEl ? (
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) loadPhoto(f);
          }}
          className="dropzone-warm rounded-2xl p-12 flex flex-col items-center justify-center text-center cursor-pointer min-h-[340px]"
        >
          <ImagePlus className="w-8 h-8 mb-3 opacity-80" />
          <div className="text-base font-bold">Drop any photo to open Non-Destructive Photo Editor</div>
          <p className="text-xs opacity-70 mt-1">
            Crop, light &amp; color sliders, presets, text, shapes, and brush — runs 100% locally in browser RAM.
          </p>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && loadPhoto(e.target.files[0])} />
        </label>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[48px_minmax(0,1fr)_268px] gap-3 lg:h-[calc(100vh-14rem)] min-h-[560px]">
          {/* Left Vertical Tool Rail */}
          <div className="flex lg:flex-col gap-1.5 p-1.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] overflow-x-auto">
            {railButtons.map((rb) => {
              const Icon = rb.icon;
              const active = tool === rb.id;
              return (
                <button
                  key={rb.id}
                  type="button"
                  title={rb.label}
                  onClick={() => setTool(rb.id)}
                  className={`p-2 rounded-lg flex items-center justify-center shrink-0 transition ${
                    active ? 'btn-primary' : 'hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>

          {/* Center Canvas Stage */}
          <div className="relative rounded-xl border border-[var(--edge)] bg-[#141311] flex flex-col justify-between overflow-hidden min-h-[480px] h-full">
            <div className="flex-1 overflow-auto flex items-center justify-center p-4">
              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                style={{
                  transform: `scale(${zoomScale})`,
                  transformOrigin: 'center center',
                  cursor: tool === 'draw' || tool === 'text' ? 'crosshair' : 'default',
                }}
                className="max-w-full max-h-full object-contain rounded shadow-2xl transition-transform duration-150"
              />
            </div>

            {/* Bottom Floating Zoom Pill */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-t border-white/10 bg-black/40 text-zinc-300 text-[11px]">
              <span className="font-mono">
                {imgEl.width} × {imgEl.height} · {file ? `${(file.size / 1024).toFixed(0)} KB` : ''}
              </span>

              <div className="inline-flex items-center gap-1 rounded-lg bg-zinc-900/90 border border-white/15 px-2 py-0.5">
                <button type="button" onClick={() => setZoom((z) => (z === 'fit' ? 75 : Math.max(25, z - 25)))} className="p-0.5 hover:text-white"><Minus className="w-3 h-3" /></button>
                {[25, 50, 100, 200].map((pct) => (
                  <button key={pct} type="button" onClick={() => setZoom(pct)} className={`px-1.5 rounded ${zoom === pct ? 'bg-white/20 text-white font-bold' : 'opacity-70 hover:opacity-100'}`}>
                    {pct}%
                  </button>
                ))}
                <button type="button" onClick={() => setZoom('fit')} className={`px-1.5 rounded ${zoom === 'fit' ? 'bg-white/20 text-white font-bold' : 'opacity-70 hover:opacity-100'}`}>
                  Fit
                </button>
                <button type="button" onClick={() => setZoom((z) => (z === 'fit' ? 125 : Math.min(200, z + 25)))} className="p-0.5 hover:text-white"><Plus className="w-3 h-3" /></button>
              </div>

              <span className="text-emerald-400 font-medium hidden sm:inline">Runs in this browser · nothing uploaded</span>
            </div>
          </div>

          {/* Right Contextual Inspector */}
          <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 space-y-4 overflow-y-auto max-h-[540px]">
            {tool === 'crop' && (
              <div className="space-y-3">
                <div className="font-bold uppercase tracking-wider text-[10px] opacity-60">Crop &amp; Transform</div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setRotateDeg((r) => ((r + 90) % 360) as 0 | 90 | 180 | 270)} className="btn-paper px-2.5 py-1.5 rounded-lg bg-[var(--surface)] inline-flex items-center gap-1 font-semibold">
                    <RotateCw className="w-3.5 h-3.5" /> {rotateDeg}°
                  </button>
                  <button type="button" onClick={() => setFlipH((v) => !v)} className={`btn-paper px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 font-semibold ${flipH ? 'bg-[var(--brand-accent)] text-white' : 'bg-[var(--surface)]'}`}>
                    <FlipHorizontal className="w-3.5 h-3.5" /> Flip H
                  </button>
                  <button type="button" onClick={() => setFlipV((v) => !v)} className={`btn-paper px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 font-semibold ${flipV ? 'bg-[var(--brand-accent)] text-white' : 'bg-[var(--surface)]'}`}>
                    <FlipVertical className="w-3.5 h-3.5" /> Flip V
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['orig', '1:1', '16:9', '4:3', '9:16'] as AspectPreset[]).map((ar) => (
                    <button key={ar} type="button" onClick={() => setAspect(ar)} className={`py-1.5 rounded-lg font-semibold ${aspect === ar ? 'btn-primary' : 'btn-paper bg-[var(--surface)]'}`}>
                      {ar === 'orig' ? 'Free' : ar}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tool === 'filters' && (
              <div className="space-y-2.5">
                <div className="font-bold uppercase tracking-wider text-[10px] opacity-60">Filter Presets</div>
                <div className="grid grid-cols-2 gap-2">
                  {FILTER_PRESETS.map((p) => (
                    <button key={p.id} type="button" onClick={() => commitAdj({ ...DEFAULT_ADJ, ...p.patch })} className="btn-paper px-3 py-2 rounded-lg bg-[var(--surface)] font-semibold text-left">
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(tool === 'text' || tool === 'shapes' || tool === 'draw') && (
              <div className="space-y-3 border-b border-[var(--edge)] pb-3">
                <div className="font-bold uppercase tracking-wider text-[10px] opacity-60">
                  {tool === 'text' ? 'Click Canvas to Stamp Text' : tool === 'draw' ? 'Drag on Canvas to Draw' : 'Add Shape'}
                </div>
                <label className="flex items-center justify-between gap-2 font-semibold">
                  <span>Color</span>
                  <input type="color" value={overlayColor} onChange={(e) => setOverlayColor(e.target.value)} className="w-8 h-6 rounded" />
                </label>
                {tool === 'text' && (
                  <input value={textDraft} onChange={(e) => setTextDraft(e.target.value)} placeholder="Text overlay..." className="w-full rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] px-2.5 py-1.5" />
                )}
                {tool === 'draw' && (
                  <label className="block space-y-1">
                    <span className="font-semibold">Brush Size ({brushSize}px)</span>
                    <input type="range" min={2} max={28} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} className="w-full accent-[var(--brand-accent)]" />
                  </label>
                )}
                {tool === 'shapes' && (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setOverlays((p) => [...p, { id: `${Date.now()}`, kind: 'rect', xPct: 25, yPct: 25, wPct: 30, hPct: 25, color: overlayColor }])} className="btn-paper flex-1 py-1.5 rounded-lg bg-[var(--surface)] inline-flex items-center justify-center gap-1"><Square className="w-3.5 h-3.5" /> Rect</button>
                    <button type="button" onClick={() => setOverlays((p) => [...p, { id: `${Date.now()}`, kind: 'circle', xPct: 30, yPct: 30, wPct: 25, hPct: 25, color: overlayColor }])} className="btn-paper flex-1 py-1.5 rounded-lg bg-[var(--surface)] inline-flex items-center justify-center gap-1"><Circle className="w-3.5 h-3.5" /> Circle</button>
                    <button type="button" onClick={() => setOverlays((p) => [...p, { id: `${Date.now()}`, kind: 'arrow', xPct: 20, yPct: 50, wPct: 35, hPct: -15, color: overlayColor }])} className="btn-paper flex-1 py-1.5 rounded-lg bg-[var(--surface)] inline-flex items-center justify-center gap-1"><ArrowUpRight className="w-3.5 h-3.5" /> Line</button>
                  </div>
                )}
              </div>
            )}

            {/* Light / Color / Detail / Effects Sliders */}
            <div className="space-y-4">
              {sliderGroups.map((grp) => (
                <div key={grp.title} className="space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider opacity-60">{grp.title}</div>
                  {grp.items.map((item) => (
                    <div key={item.key} className="space-y-0.5">
                      <div
                        onDoubleClick={() => commitAdj({ ...adj, [item.key]: 0 })}
                        title="Double-click to reset"
                        className="flex justify-between text-[11px] font-medium cursor-pointer select-none"
                      >
                        <span>{item.label}</span>
                        <span className="font-mono opacity-75">
                          {adj[item.key] > 0 ? `+${adj[item.key]}` : adj[item.key]}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        value={adj[item.key]}
                        onChange={(e) => setSlider(item.key, Number(e.target.value))}
                        onMouseUp={finalizeSlider}
                        onTouchEnd={finalizeSlider}
                        className="w-full h-1.5 accent-[var(--brand-accent)]"
                      />
                    </div>
                  ))}
                </div>
              ))}
              <p className="text-[10px] opacity-55 leading-relaxed pt-1 border-t border-[var(--edge)]">
                Double-click any label to reset. Edits stay non-destructive until you export.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
