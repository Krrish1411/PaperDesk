import { useEffect, useState } from 'react';
import { Download, FileArchive, FlipHorizontal, FlipVertical, ImageDown, RotateCw, Upload } from 'lucide-react';
import JSZip from 'jszip';
import { triggerDownload } from '../lib/pdfToExcelEngine';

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
  const [format, setFormat] = useState<'image/webp' | 'image/jpeg' | 'image/png'>('image/webp');
  const [quality, setQuality] = useState(82);
  const [rotateDeg, setRotateDeg] = useState<0 | 90 | 180 | 270>(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [cropAspect, setCropAspect] = useState<'orig' | '1:1' | '16:9' | '4:3'>('orig');
  const [previewUrl, setPreviewUrl] = useState('');
  const [outSize, setOutSize] = useState<number | null>(null);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);

  useEffect(() => {
    setActiveTab(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialFile && /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(initialFile.name)) {
      setBatchFiles([initialFile]);
      loadImage(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const loadImage = (f: File) => {
    setFile(f);
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      setOrigDims({ w: img.width, h: img.height });
      setWidth(img.width);
      setHeight(img.height);
      processImage(img, img.width, img.height, format, quality, rotateDeg, flipH, flipV, cropAspect);
    };
    img.src = url;
  };

  const processImage = (
    img: HTMLImageElement,
    w: number,
    h: number,
    fmt: typeof format,
    q: number,
    rot = rotateDeg,
    fh = flipH,
    fv = flipV,
    aspect = cropAspect,
  ) => {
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

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setOutBlob(blob);
        setOutSize(blob.size);
        setPreviewUrl(URL.createObjectURL(blob));
      },
      fmt,
      q / 100,
    );
  };

  const reprocess = (
    w = width,
    h = height,
    fmt = format,
    q = quality,
    rot = rotateDeg,
    fh = flipH,
    fv = flipV,
    aspect = cropAspect,
  ) => {
    if (!file) return;
    const img = new Image();
    img.onload = () => processImage(img, w, h, fmt, q, rot, fh, fv, aspect);
    img.src = URL.createObjectURL(file);
  };

  const handleWidthChange = (nextW: number) => {
    setWidth(nextW);
    if (lockAspect && origDims.w > 0) {
      const nextH = Math.round((nextW / origDims.w) * origDims.h);
      setHeight(nextH);
      reprocess(nextW, nextH);
    } else {
      reprocess(nextW, height);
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
      for (const f of batchFiles) {
        const blob = await new Promise<Blob | null>((resolve) => {
          const url = URL.createObjectURL(f);
          const img = new Image();
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            c.getContext('2d')!.drawImage(img, 0, 0);
            c.toBlob((b) => {
              URL.revokeObjectURL(url);
              resolve(b);
            }, format, quality / 100);
          };
          img.onerror = () => resolve(null);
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
    <div className="space-y-5">
      <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-7 cursor-pointer transition">
        <Upload className="w-6 h-6 text-amber-400 mb-1.5" />
        <span className="text-sm font-medium">
          {batchFiles.length > 1
            ? `${batchFiles.length} images selected (previewing ${file?.name})`
            : file
              ? file.name
              : 'Drop 1 or multiple PNG, JPG, or WebP images'}
        </span>
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => loadFiles(e.target.files)} />
      </label>

      {file && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('compress')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold ${activeTab === 'compress' ? 'btn-primary' : 'btn-paper bg-[var(--surface)]'}`}
            >
              Resize &amp; Compress
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('crop-rotate')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold ${activeTab === 'crop-rotate' ? 'btn-primary' : 'btn-paper bg-[var(--surface)]'}`}
            >
              Crop, Rotate &amp; Flip
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3 text-xs">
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
                          reprocess(width, height, format, quality, nextRot, flipH, flipV, cropAspect);
                        }}
                        className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] inline-flex items-center gap-1.5 font-semibold"
                      >
                        <RotateCw className="w-3.5 h-3.5" /> Rotate 90° ({rotateDeg}°)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !flipH;
                          setFlipH(next);
                          reprocess(width, height, format, quality, rotateDeg, next, flipV, cropAspect);
                        }}
                        className={`btn-paper px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 font-semibold ${flipH ? 'bg-[var(--brand-accent)] text-white' : 'bg-[var(--surface)]'}`}
                      >
                        <FlipHorizontal className="w-3.5 h-3.5" /> Flip H
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !flipV;
                          setFlipV(next);
                          reprocess(width, height, format, quality, rotateDeg, flipH, next, cropAspect);
                        }}
                        className={`btn-paper px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5 font-semibold ${flipV ? 'bg-[var(--brand-accent)] text-white' : 'bg-[var(--surface)]'}`}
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
                          onClick={() => {
                            setCropAspect(ar);
                            reprocess(width, height, format, quality, rotateDeg, flipH, flipV, ar);
                          }}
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
                      <span className="text-zinc-500 block mb-1">Width (px)</span>
                      <input
                        type="number"
                        value={width}
                        onChange={(e) => handleWidthChange(Number(e.target.value))}
                        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5"
                      />
                    </label>
                    <label>
                      <span className="text-zinc-500 block mb-1">Height (px)</span>
                      <input
                        type="number"
                        value={height}
                        onChange={(e) => {
                          const nh = Number(e.target.value);
                          setHeight(nh);
                          reprocess(width, nh);
                        }}
                        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5"
                      />
                    </label>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={lockAspect} onChange={(e) => setLockAspect(e.target.checked)} className="accent-indigo-500" />
                    <span>Lock aspect ratio ({origDims.w}×{origDims.h})</span>
                  </label>
                </>
              )}

            <label className="block">
              <span className="text-zinc-500 block mb-1">Output Format</span>
              <select
                value={format}
                onChange={(e) => {
                  const f = e.target.value as typeof format;
                  setFormat(f);
                  reprocess(width, height, f, quality);
                }}
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5"
              >
                <option value="image/webp">WebP (Smallest)</option>
                <option value="image/jpeg">JPEG</option>
                <option value="image/png">PNG (Lossless)</option>
              </select>
            </label>

            {format !== 'image/png' && (
              <label className="block">
                <span className="text-zinc-500">Quality ({quality}%)</span>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={quality}
                  onChange={(e) => {
                    const q = Number(e.target.value);
                    setQuality(q);
                    reprocess(width, height, format, q);
                  }}
                  className="w-full accent-indigo-500"
                />
              </label>
            )}

            {outSize !== null && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                <span>
                  {fmtSize(file.size)} → <strong>{fmtSize(outSize)}</strong>
                </span>
                <span className="font-semibold text-emerald-500">
                  {Math.round((1 - outSize / file.size) * 100)}% saved
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                disabled={!outBlob}
                onClick={() => {
                  if (!outBlob) return;
                  const ext = format.split('/')[1];
                  triggerDownload(outBlob, file.name.replace(/\.\w+$/, '') + `.${ext}`);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition"
              >
                <Download className="w-4 h-4" />
                Download Image
              </button>
              {batchFiles.length > 1 && (
                <button
                  type="button"
                  disabled={batchBusy}
                  onClick={downloadBatchZip}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 text-sm font-medium transition"
                >
                  <FileArchive className="w-4 h-4" />
                  {batchBusy ? 'Packing ZIP...' : `Download All ${batchFiles.length} as ZIP`}
                </button>
              )}
            </div>
          </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 flex items-center justify-center bg-zinc-50 dark:bg-zinc-900/40 min-h-[220px]">
              {previewUrl ? (
                <img src={previewUrl} alt="Preview" className="max-h-64 rounded object-contain" />
              ) : (
                <ImageDown className="w-8 h-8 text-zinc-400" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
