import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Sparkles,
  Upload,
} from 'lucide-react';
import { CustomSelect } from '../components/CustomSelect';
import {
  encodeCanvasToExactKb,
  EXAM_PRESETS,
  ExamFormPreset,
} from '../lib/exactKbEncoder';
import { publishOutput } from '../lib/publishOutput';
import { notifyToast } from '../context/ToastContext';

interface FormPhotoKbToolProps {
  initialFile?: File | null;
}

export function FormPhotoKbTool({ initialFile }: FormPhotoKbToolProps) {
  const [presetId, setPresetId] = useState<string>('ssc-photo');
  const [width, setWidth] = useState<number>(413);
  const [height, setHeight] = useState<number>(531);
  const [minKB, setMinKB] = useState<number>(20);
  const [maxKB, setMaxKB] = useState<number>(50);
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover');
  const [bgColor, setBgColor] = useState<'#ffffff' | '#e0f2fe'>('#ffffff');
  const [signatureEnhance, setSignatureEnhance] = useState<boolean>(false);
  const [captionName, setCaptionName] = useState<string>('');
  const [captionDate, setCaptionDate] = useState<string>('');

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [resultInfo, setResultInfo] = useState<{
    bytes: Uint8Array;
    url: string;
    sizeKB: number;
    width: number;
    height: number;
    quality: number;
    withinRange: boolean;
    downscaled: boolean;
    padded: boolean;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prevUrlRef = useRef<string | null>(null);

  const activePreset: ExamFormPreset | undefined = useMemo(
    () => EXAM_PRESETS.find((p) => p.id === presetId),
    [presetId]
  );

  const applyPreset = (id: string) => {
    setPresetId(id);
    const p = EXAM_PRESETS.find((x) => x.id === id);
    if (!p || p.id === 'custom') return;
    setWidth(p.width);
    setHeight(p.height);
    setMinKB(p.minKB);
    setMaxKB(p.maxKB);
    setSignatureEnhance(Boolean(p.signatureEnhance));
    setFitMode(p.category === 'Signature' ? 'contain' : 'cover');
  };

  const loadFile = useCallback((file: File) => {
    setSourceFile(file);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      setSourceImg(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      notifyToast('Could not read image', {
        description: 'Please upload a valid JPG, PNG, or WebP photo/signature.',
        tone: 'error',
      });
    };
    img.src = url;
  }, []);

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      loadFile(initialFile);
    }
  }, [initialFile, loadFile]);

  useEffect(() => {
    return () => {
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    };
  }, []);

  // Re-render & binary-search encode whenever settings or image change
  useEffect(() => {
    if (!sourceImg) return;
    let cancelled = false;
    setProcessing(true);

    const timer = window.setTimeout(async () => {
      try {
        const targetW = Math.max(60, Math.min(2000, Math.round(width)));
        const targetH = Math.max(40, Math.min(2000, Math.round(height)));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, targetW, targetH);

        const hasCaption = Boolean(captionName.trim() || captionDate.trim());
        const captionBarH = hasCaption ? Math.max(36, Math.round(targetH * 0.14)) : 0;
        const drawAreaH = targetH - captionBarH;

        const scaleX = targetW / sourceImg.width;
        const scaleY = drawAreaH / sourceImg.height;
        const scale = fitMode === 'cover' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
        const drawW = sourceImg.width * scale;
        const drawH = sourceImg.height * scale;
        const dx = (targetW - drawW) / 2;
        const dy = (drawAreaH - drawH) / 2;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(sourceImg, dx, dy, drawW, drawH);

        // Optional signature enhancement: brighten paper background to crisp white, darken ink
        if (signatureEnhance) {
          const imgData = ctx.getImageData(0, 0, targetW, drawAreaH);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            if (lum > 185) {
              d[i] = 255;
              d[i + 1] = 255;
              d[i + 2] = 255;
            } else {
              // Darken ink slightly for crisp legibility
              d[i] = Math.max(0, Math.round(d[i] * 0.62));
              d[i + 1] = Math.max(0, Math.round(d[i + 1] * 0.62));
              d[i + 2] = Math.max(0, Math.round(d[i + 2] * 0.62));
            }
          }
          ctx.putImageData(imgData, 0, 0);
        }

        // Optional SSC / Exam Name & Date of Photo (DOP) bar
        if (hasCaption) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, drawAreaH, targetW, captionBarH);
          ctx.strokeStyle = '#d4d4d8';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, drawAreaH);
          ctx.lineTo(targetW, drawAreaH);
          ctx.stroke();

          ctx.fillStyle = '#111827';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          const lines = [captionName.trim().toUpperCase(), captionDate.trim()].filter(Boolean);
          const fontSize = Math.max(
            10,
            Math.min(20, Math.round((captionBarH / (lines.length + 0.6)) * 0.78))
          );
          ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
          lines.forEach((line, idx) => {
            const ly = drawAreaH + ((idx + 1) / (lines.length + 1)) * captionBarH;
            ctx.fillText(line, targetW / 2, ly, targetW - 12);
          });
        }

        const encoded = await encodeCanvasToExactKb(canvas, {
          minKB: Math.min(minKB, maxKB - 1),
          maxKB: Math.max(minKB + 1, maxKB),
          allowMinPadding: true,
        });

        if (cancelled) return;
        const blob = new Blob([new Uint8Array(encoded.bytes)], { type: 'image/jpeg' });
        const nextUrl = URL.createObjectURL(blob);
        if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = nextUrl;

        setResultInfo({
          bytes: encoded.bytes,
          url: nextUrl,
          sizeKB: Math.round((encoded.bytes.byteLength / 1024) * 10) / 10,
          width: encoded.width,
          height: encoded.height,
          quality: encoded.quality,
          withinRange: encoded.withinRange,
          downscaled: encoded.downscaled,
          padded: encoded.padded,
        });
      } catch (e) {
        if (!cancelled) {
          notifyToast('Compression error', {
            description: e instanceof Error ? e.message : 'Unable to encode image.',
            tone: 'error',
          });
        }
      } finally {
        if (!cancelled) setProcessing(false);
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sourceImg, width, height, minKB, maxKB, fitMode, bgColor, signatureEnhance, captionName, captionDate]);

  const handleDownload = () => {
    if (!resultInfo) return;
    const base = (sourceFile?.name || 'form_image').replace(/\.[^.]+$/, '');
    const suffix = presetId === 'custom' ? `${resultInfo.sizeKB}kb` : presetId;
    publishOutput(
      new Blob([new Uint8Array(resultInfo.bytes)], { type: 'image/jpeg' }),
      `${base}_${suffix}.jpg`,
      'form-photo-kb'
    );
  };

  return (
    <div className="space-y-5">
      {/* Preset & Upload Bar */}
      <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label className="block text-[11px] font-bold uppercase tracking-wider opacity-65 mb-1.5">
              Exam / Govt Portal Preset
            </label>
            <CustomSelect
              value={presetId}
              onChange={applyPreset}
              searchable
              aria-label="Exam or Portal Preset"
              options={EXAM_PRESETS.map((p) => ({
                value: p.id,
                label: p.label,
                description: `${p.width}×${p.height} px · ${p.note}`,
              }))}
              className="w-full"
            />
          </div>

          <div className="md:col-span-3 grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold opacity-65 mb-1">Min KB</label>
              <input
                type="number"
                min={2}
                max={2000}
                value={minKB}
                onChange={(e) => {
                  setPresetId('custom');
                  setMinKB(Math.max(2, Number(e.target.value) || 2));
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold opacity-65 mb-1">Max KB</label>
              <input
                type="number"
                min={5}
                max={5000}
                value={maxKB}
                onChange={(e) => {
                  setPresetId('custom');
                  setMaxKB(Math.max(5, Number(e.target.value) || 50));
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
              />
            </div>
          </div>

          <div className="md:col-span-4 grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold opacity-65 mb-1">Width (px)</label>
              <input
                type="number"
                min={60}
                max={2000}
                value={width}
                onChange={(e) => {
                  setPresetId('custom');
                  setWidth(Math.max(60, Number(e.target.value) || 200));
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold opacity-65 mb-1">Height (px)</label>
              <input
                type="number"
                min={40}
                max={2000}
                value={height}
                onChange={(e) => {
                  setPresetId('custom');
                  setHeight(Math.max(40, Number(e.target.value) || 200));
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
              />
            </div>
          </div>
        </div>

        {activePreset && (
          <div className="text-[11px] opacity-70 flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--brand-accent)]">{activePreset.category}</span>
            <span>·</span>
            <span>{activePreset.note}</span>
          </div>
        )}
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-5 space-y-4">
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) loadFile(f);
            }}
            className="rounded-2xl border-2 border-dashed border-[var(--edge-strong)] hover:border-[var(--brand-accent)] bg-[var(--surface)] p-6 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) loadFile(f);
              }}
            />
            <Upload className="w-7 h-7 mx-auto mb-2 text-[var(--brand-accent)]" />
            <p className="text-sm font-semibold">
              {sourceFile ? sourceFile.name : 'Upload Photo or Signature'}
            </p>
            <p className="text-xs opacity-60 mt-1">
              {sourceFile
                ? `Original: ${(sourceFile.size / 1024).toFixed(1)} KB (${sourceImg?.width || 0}×${sourceImg?.height || 0} px)`
                : 'JPG, PNG, or WebP · 100% offline in your browser'}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wider opacity-65">
              Framing &amp; Enhancement
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold opacity-70 mb-1">Fit Mode</label>
                <CustomSelect
                  value={fitMode}
                  onChange={(v) => setFitMode(v as 'cover' | 'contain')}
                  options={[
                    { value: 'cover', label: 'Fill & Center Crop' },
                    { value: 'contain', label: 'Fit Inside (No Crop)' },
                  ]}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold opacity-70 mb-1">Background Fill</label>
                <CustomSelect
                  value={bgColor}
                  onChange={(v) => setBgColor(v as '#ffffff' | '#e0f2fe')}
                  options={[
                    { value: '#ffffff', label: 'Pure White (#FFF)' },
                    { value: '#e0f2fe', label: 'Light Blue Studio' },
                  ]}
                  className="w-full"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[var(--paper-2)] border border-[var(--edge)] cursor-pointer">
              <input
                type="checkbox"
                checked={signatureEnhance}
                onChange={(e) => setSignatureEnhance(e.target.checked)}
                className="mt-0.5 rounded accent-[var(--brand-accent)]"
              />
              <div>
                <div className="text-xs font-semibold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
                  Signature Ink Enhancer
                </div>
                <div className="text-[11px] opacity-65">
                  Turns grey paper bright white and darkens pen strokes for clean signature uploads.
                </div>
              </div>
            </label>

            <div className="pt-1 border-t border-[var(--edge)] space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-65">
                Optional Name &amp; Date of Photo (SSC / RRB)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Candidate Name (optional)"
                  value={captionName}
                  onChange={(e) => setCaptionName(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs"
                />
                <input
                  type="text"
                  placeholder="DOP e.g. 14-12-2026"
                  value={captionDate}
                  onChange={(e) => setCaptionDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Preview & Download Column */}
        <div className="lg:col-span-7 rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider opacity-65">
              Output Preview &amp; Exact KB Check
            </h3>
            {resultInfo && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                  resultInfo.withinRange
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                    : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                }`}
              >
                {resultInfo.withinRange ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                {resultInfo.sizeKB.toFixed(1)} KB ({resultInfo.width}×{resultInfo.height} px)
              </span>
            )}
          </div>

          <div className="min-h-[280px] rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] flex items-center justify-center p-6">
            {!sourceImg ? (
              <div className="text-center opacity-55 space-y-2">
                <ImageIcon className="w-10 h-10 mx-auto opacity-45" />
                <p className="text-xs">Upload a passport photo or signature to generate exact-KB JPEG output.</p>
              </div>
            ) : processing && !resultInfo ? (
              <p className="text-xs opacity-65">Optimizing JPEG quality to exact KB…</p>
            ) : resultInfo ? (
              <img
                src={resultInfo.url}
                alt="Exact KB Form Output"
                className="max-h-[340px] max-w-full rounded-lg shadow-md border border-zinc-300 dark:border-zinc-700 bg-white"
              />
            ) : null}
          </div>

          {resultInfo && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl bg-[var(--paper-2)] border border-[var(--edge)] p-2.5">
                  <div className="text-[10px] opacity-60">Target Range</div>
                  <div className="text-xs font-bold font-mono">
                    {minKB}–{maxKB} KB
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--paper-2)] border border-[var(--edge)] p-2.5">
                  <div className="text-[10px] opacity-60">Actual Size</div>
                  <div className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400">
                    {resultInfo.sizeKB.toFixed(1)} KB
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--paper-2)] border border-[var(--edge)] p-2.5">
                  <div className="text-[10px] opacity-60">JPEG Quality</div>
                  <div className="text-xs font-bold font-mono">{Math.round(resultInfo.quality * 100)}%</div>
                </div>
              </div>

              {(resultInfo.downscaled || resultInfo.padded) && (
                <div className="text-[11px] px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-200">
                  {resultInfo.downscaled &&
                    'Image was automatically scaled down slightly to stay under the strict maximum KB ceiling. '}
                  {resultInfo.padded &&
                    'Clean white background compressed below minimum KB — added standard JPEG metadata padding so strict exam portals accept it.'}
                </div>
              )}

              <button
                type="button"
                onClick={handleDownload}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[var(--brand-accent)] text-white text-sm font-bold hover:opacity-95 transition-opacity cursor-pointer shadow-sm"
              >
                <Download className="w-4 h-4" />
                Download Ready-to-Upload JPEG ({resultInfo.sizeKB.toFixed(1)} KB)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default FormPhotoKbTool;

