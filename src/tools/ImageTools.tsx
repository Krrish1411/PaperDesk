import { useEffect, useRef, useState } from 'react';
import { Download, FileArchive, FlipHorizontal, FlipVertical, ImageDown, RotateCw, Upload } from 'lucide-react';
import JSZip from 'jszip';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { CustomSelect } from '../components/CustomSelect';
import { NumericSlider } from '../components/NumericSlider';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useSlidingPill } from '../hooks/useSlidingPill';

export function formatCompressionDelta(origBytes: number, outBytes: number): { text: string; isSmaller: boolean } {
  if (origBytes <= 0) return { text: '0% saved', isSmaller: true };
  if (outBytes <= origBytes) {
    return { text: `${Math.round((1 - outBytes / origBytes) * 100)}% saved`, isSmaller: true };
  }
  return { text: `${Math.round((outBytes / origBytes - 1) * 100)}% larger`, isSmaller: false };
}

type ImageFormat = 'image/webp' | 'image/jpeg' | 'image/png';
type CropAspect = 'orig' | '1:1' | '16:9' | '4:3';

async function renderImageToBlob(
  img: HTMLImageElement,
  w: number,
  h: number,
  fmt: ImageFormat,
  q: number,
  rot: 0 | 90 | 180 | 270,
  fh: boolean,
  fv: boolean,
  aspect: CropAspect,
): Promise<Blob | null> {
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (aspect !== 'orig') {
    const targetRatio = aspect === '1:1' ? 1 : aspect === '16:9' ? 16 / 9 : 4 / 3;
    const curRatio = img.width / img.height;
    if (curRatio > targetRatio) {
      sw = Math.round(img.height * targetRatio);
      sx = Math.round((img.width - sw) / 2);
    } else {
      sh = Math.round(img.width / targetRatio);
      sy = Math.round((img.height - sh) / 2);
    }
  }

  const baseW = Math.max(1, aspect === 'orig' ? w : sw);
  const baseH = Math.max(1, aspect === 'orig' ? h : sh);
  const swap = rot === 90 || rot === 270;
  const canvas = document.createElement('canvas');
  canvas.width = swap ? baseH : baseW;
  canvas.height = swap ? baseW : baseH;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.scale(fh ? -1 : 1, fv ? -1 : 1);
  ctx.drawImage(img, sx, sy, sw, sh, -baseW / 2, -baseH / 2, baseW, baseH);
  ctx.restore();

  if (fmt === 'image/png') {
    const UPNG = await import('upng-js');
    const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer;
    const encoded = UPNG.default.encode([rgba], canvas.width, canvas.height, 256);
    return new Blob([encoded], { type: 'image/png' });
  }

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), fmt, q / 100);
  });
}

export default function ImageTools({
  initialMode = 'compress',
  initialFile,
}: {
  initialMode?: 'compress' | 'crop-rotate';
  initialFile?: File | null;
}) {
  const [activeTab, setActiveTab] = useState<'compress' | 'crop-rotate'>(initialMode);
  const [file, setFile] = useState<File | null>(null);
  const [batchFiles, setBatchFiles] = useState<File[]>([]);
  const [batchBusy, setBatchBusy] = useState(false);
  const [origDims, setOrigDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [lockAspect, setLockAspect] = useState(true);
  const [format, setFormat] = useState<ImageFormat>('image/webp');
  const [quality, setQuality] = useState(82);
  const [rotateDeg, setRotateDeg] = useState<0 | 90 | 180 | 270>(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [cropAspect, setCropAspect] = useState<CropAspect>('orig');
  const [previewUrl, setPreviewUrl] = useState('');
  const [outSize, setOutSize] = useState<number | null>(null);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [imgSeq, setImgSeq] = useState(0);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const previewUrlRef = useRef('');
  const encodeSeqRef = useRef(0);
  const encodedKeyRef = useRef('');

  const paramsKey = `${width}x${height}|${format}|${quality}|${rotateDeg}|${flipH}|${flipV}|${cropAspect}|${imgSeq}`;
  const debouncedParamsKey = useDebouncedValue(paramsKey, 300);
  const { containerRef: tabContainerRef, registerItem: registerTabItem, pillStyle: tabPillStyle } =
    useSlidingPill(activeTab, Boolean(file));

  useEffect(() => {
    setActiveTab(initialMode);
  }, [initialMode]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const updatePreviewBlob = (blob: Blob | null) => {
    if (!blob) return;
    setOutBlob(blob);
    setOutSize(blob.size);
    const nextUrl = URL.createObjectURL(blob);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
  };

  useEffect(() => {
    const img = imgRef.current;
    if (!img || !file || imgSeq === 0) return;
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
        if (seq !== encodeSeqRef.current) return;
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
  }, [debouncedParamsKey, file, imgSeq]);

  const loadImage = (f: File) => {
    setFile(f);
    encodedKeyRef.current = '';
    setEstimating(true);
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      imgRef.current = img;
      setOrigDims({ w: img.width, h: img.height });
      setWidth(img.width);
      setHeight(img.height);
      setImgSeq((n) => n + 1);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setEstimating(false);
    };
    img.src = url;
  };

  useEffect(() => {
    if (initialFile && /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(initialFile.name)) {
      setBatchFiles([initialFile]);
      loadImage(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const handleWidthChange = (nextW: number) => {
    const safeW = Math.max(1, nextW || 1);
    setWidth(safeW);
    if (lockAspect && origDims.w > 0) {
      const nextH = Math.max(1, Math.round((safeW / origDims.w) * origDims.h));
      setHeight(nextH);
    }
  };

  const handleHeightChange = (nextH: number) => {
    const safeH = Math.max(1, nextH || 1);
    setHeight(safeH);
    if (lockAspect && origDims.h > 0) {
      const nextW = Math.max(1, Math.round((safeH / origDims.h) * origDims.w));
      setWidth(nextW);
    }
  };

  const handleDownloadSingle = async () => {
    if (!file || !imgRef.current) return;
    const ext = format.split('/')[1];
    const outName = file.name.replace(/\.\w+$/, '') + `.${ext}`;
    if (outBlob && encodedKeyRef.current === paramsKey) {
      triggerDownload(outBlob, outName);
      return;
    }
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

  const loadFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const arr = Array.from(list);
    setBatchFiles(arr);
    loadImage(arr[0]);
  };

  const downloadBatchZip = async () => {
    if (batchFiles.length === 0) return;
    setBatchBusy(true);
    try {
      const zip = new JSZip();
      const ext = format.split('/')[1];
      const scaleW = origDims.w > 0 ? width / origDims.w : 1;
      const scaleH = origDims.h > 0 ? height / origDims.h : 1;
      for (const f of batchFiles) {
        const blob = await new Promise<Blob | null>((resolve) => {
          const url = URL.createObjectURL(f);
          const img = new Image();
          img.onload = async () => {
            URL.revokeObjectURL(url);
            const targetW = Math.max(1, Math.round(img.width * scaleW));
            const targetH = Math.max(1, Math.round(img.height * scaleH));
            const b = await renderImageToBlob(img, targetW, targetH, format, quality, rotateDeg, flipH, flipV, cropAspect);
            resolve(b);
          };
          img.onerror = () => {
            URL.revokeObjectURL(url);
            resolve(null);
          };
          img.src = url;
        });
        if (blob) {
          zip.file(f.name.replace(/\.\w+$/, '') + `.${ext}`, blob);
        }
      }
      const zipped = await zip.generateAsync({ type: 'blob' });
      triggerDownload(zipped, `paperdesk_images_${batchFiles.length}.zip`);
    } finally {
      setBatchBusy(false);
    }
  };

  const fmtSize = (b: number) => (b > 1024 * 1024 ? `${(b / 1048576).toFixed(2)} MB` : `${(b / 1024).toFixed(1)} KB`);

  return (
    <div className="space-y-4">
      <label
        className={`flex items-center justify-center border border-dashed border-[var(--edge-strong)] hover:border-[var(--brand-accent)] rounded-2xl cursor-pointer transition bg-[var(--paper-2)] ${
          file ? 'px-4 py-2.5 flex-row justify-between gap-3' : 'flex-col p-10'
        }`}
      >
        <div className={`flex items-center ${file ? 'gap-2.5' : 'flex-col gap-2 text-center'}`}>
          <Upload className="w-5 h-5 text-[var(--brand-accent)] shrink-0" />
          <span className="text-xs sm:text-sm font-semibold">
            {batchFiles.length > 1
              ? `${batchFiles.length} images selected (${file?.name})`
              : file
                ? file.name
                : 'Drop 1 or multiple PNG, JPG, or WebP images'}
          </span>
        </div>
        {file && (
          <span className="btn-paper px-3 py-1 rounded-lg bg-[var(--surface)] text-xs font-semibold shrink-0">
            Change Image
          </span>
        )}
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => loadFiles(e.target.files)} />
      </label>

      {file && (
        <div className="space-y-4">
          <div
            ref={tabContainerRef}
            className="relative inline-flex flex-wrap gap-1 p-1 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]"
          >
            <div
              aria-hidden="true"
              style={tabPillStyle}
              className="sliding-pill rounded-lg bg-[var(--brand-accent)]/15 border border-[var(--brand-accent)]/60"
            />
            <button
              ref={registerTabItem('compress')}
              type="button"
              onClick={() => setActiveTab('compress')}
              className={`relative z-10 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                activeTab === 'compress' ? 'text-[var(--brand-accent)]' : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              Resize &amp; Compress
            </button>
            <button
              ref={registerTabItem('crop-rotate')}
              type="button"
              onClick={() => setActiveTab('crop-rotate')}
              className={`relative z-10 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                activeTab === 'crop-rotate' ? 'text-[var(--brand-accent)]' : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              Crop, Rotate &amp; Flip
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[330px_minmax(0,1fr)] gap-4 items-stretch">
            <div className="space-y-3 text-xs p-4 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
              {activeTab === 'crop-rotate' ? (
                <>
                  <div className="space-y-1.5">
                    <span className="font-semibold opacity-80 block">Rotate &amp; Mirror</span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const nextRot = ((rotateDeg + 90) % 360) as 0 | 90 | 180 | 270;
                          setRotateDeg(nextRot);
                        }}
                        className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] inline-flex items-center gap-1.5 font-semibold"
                      >
                        <RotateCw className="w-3.5 h-3.5" /> Rotate 90° ({rotateDeg}°)
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlipH((prev) => !prev)}
                        className={`px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 font-semibold ${flipH ? 'btn-primary' : 'btn-paper bg-[var(--surface)]'}`}
                      >
                        <FlipHorizontal className="w-3.5 h-3.5" /> Flip H
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlipV((prev) => !prev)}
                        className={`px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 font-semibold ${flipV ? 'btn-primary' : 'btn-paper bg-[var(--surface)]'}`}
                      >
                        <FlipVertical className="w-3.5 h-3.5" /> Flip V
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <span className="font-semibold opacity-80 block">Aspect Ratio Crop</span>
                    <div className="flex flex-wrap gap-2">
                      {(['orig', '1:1', '16:9', '4:3'] as const).map((ar) => (
                        <button
                          key={ar}
                          type="button"
                          onClick={() => setCropAspect(ar)}
                          className={`px-3 py-1.5 rounded-xl font-semibold ${cropAspect === ar ? 'btn-primary' : 'btn-paper bg-[var(--surface)]'}`}
                        >
                          {ar === 'orig' ? 'Original' : ar}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <label>
                      <span className="text-[var(--ink-3)] block mb-1">Width (px)</span>
                      <input
                        type="number"
                        min={1}
                        value={width}
                        onChange={(e) => handleWidthChange(Number(e.target.value))}
                        className="w-full rounded-lg border border-[var(--edge)] bg-[var(--surface)] px-2.5 py-1.5"
                      />
                    </label>
                    <label>
                      <span className="text-[var(--ink-3)] block mb-1">Height (px)</span>
                      <input
                        type="number"
                        min={1}
                        value={height}
                        onChange={(e) => handleHeightChange(Number(e.target.value))}
                        className="w-full rounded-lg border border-[var(--edge)] bg-[var(--surface)] px-2.5 py-1.5"
                      />
                    </label>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={lockAspect} onChange={(e) => setLockAspect(e.target.checked)} />
                    <span>Lock aspect ratio ({origDims.w}×{origDims.h})</span>
                  </label>
                </>
              )}

              <div className="block">
                <span className="text-[var(--ink-3)] block mb-1">Output Format</span>
                <CustomSelect
                  value={format}
                  onChange={(v) => setFormat(v as ImageFormat)}
                  aria-label="Output Format"
                  className="w-full"
                  options={[
                    { value: 'image/webp', label: 'WebP (Smallest)' },
                    { value: 'image/jpeg', label: 'JPEG' },
                    { value: 'image/png', label: 'PNG (Lossless)' },
                  ]}
                />
              </div>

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

              {(outSize !== null || estimating) && (() => {
                const delta = outSize !== null ? formatCompressionDelta(file.size, outSize) : null;
                const isDirty = estimating || encodedKeyRef.current !== paramsKey;
                return (
                  <div className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${delta?.isSmaller !== false ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-amber-500/10 border-amber-500/25'}`}>
                    <span>
                      {fmtSize(file.size)} → <strong>{outSize !== null ? fmtSize(outSize) : '...'}</strong>
                    </span>
                    <div className="inline-flex items-center gap-1.5">
                      {isDirty && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--surface)] text-[10px] font-medium text-[var(--ink-3)] border border-[var(--edge)]">
                          Calculating size...
                        </span>
                      )}
                      {delta && (
                        <span className={`font-semibold ${delta.isSmaller ? 'text-emerald-500' : 'text-amber-600 dark:text-amber-400'}`}>
                          {delta.text}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={!file || downloading}
                  onClick={() => void handleDownloadSingle()}
                  className="btn-primary flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  {downloading ? 'Encoding...' : 'Download Image'}
                </button>
                {batchFiles.length > 1 && (
                  <button
                    type="button"
                    disabled={batchBusy}
                    onClick={downloadBatchZip}
                    className="btn-paper inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--surface)] text-xs font-semibold"
                  >
                    <FileArchive className="w-4 h-4" />
                    {batchBusy ? 'Packing ZIP...' : `All ${batchFiles.length} (.zip)`}
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[var(--edge)] p-4 flex items-center justify-center bg-[#141311]/90 dark:bg-[#141311] min-h-[440px]">
              {previewUrl ? (
                <img src={previewUrl} alt="Preview" className="max-h-[70vh] max-w-full rounded object-contain shadow-xl" />
              ) : (
                <ImageDown className="w-8 h-8 text-[var(--ink-3)]" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
