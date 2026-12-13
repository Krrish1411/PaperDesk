import { useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { sanitizeSvg } from '../lib/sanitize';
import { decodeHeicBytes, isHeicBytes, isHeicExtension } from '../lib/heicDecoder';

export type ImageDesignMode =
  | 'svg-opt'
  | 'bg-remove'
  | 'watermark'
  | 'palette'
  | 'censor'
  | 'mockup'
  | 'grid-split'
  | 'collage'
  | 'favicon'
  | 'qr-scan'
  | 'barcode'
  | 'heic-convert'
  | 'meme';

function applyBgKey(canvas: HTMLCanvasElement, tolerance: number): string {
  const ctx = canvas.getContext('2d')!;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = data.data;
  // Sample top-left pixel as backdrop chroma key
  const br = d[0], bg = d[1], bb = d[2];
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.abs(d[i] - br) + Math.abs(d[i + 1] - bg) + Math.abs(d[i + 2] - bb);
    if (dist < tolerance * 3) d[i + 3] = 0;
  }
  ctx.putImageData(data, 0, 0);
  return canvas.toDataURL('image/png');
}

export default function ImageDesignTools({ mode, initialFile }: { mode: ImageDesignMode; initialFile?: File | null }) {
  const [svgCode, setSvgCode] = useState('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="48" fill="#6366f1"/></svg>');
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [imgFiles, setImgFiles] = useState<File[]>([]);
  const [previewUrl, setPreviewUrl] = useState('');
  const [palette, setPalette] = useState<string[]>([]);
  const [wmText, setWmText] = useState('PAPERDESK');
  const [memeTop, setMemeTop] = useState('ZERO SERVER UPLOADS');
  const [memeBot, setMemeBot] = useState('100% BROWSER POWER');
  const [barcodeVal, setBarcodeVal] = useState('LB-2026-8492');
  const [scanResult, setScanResult] = useState('');
  const [bgTolerance, setBgTolerance] = useState(35);
  const [blurAmt, setBlurAmt] = useState(14);
  const [gridN, setGridN] = useState(3);
  const [outFormat, setOutFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [jpgQuality, setJpgQuality] = useState(0.9);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadBitmap = (f: File): Promise<HTMLImageElement> =>
    new Promise((res, rej) => {
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        res(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        rej(new Error(`Browser could not decode "${f.name}". Try a different image format.`));
      };
      img.src = url;
    });

  const exportCanvasToPreview = (c: HTMLCanvasElement, format: 'image/jpeg' | 'image/png', quality: number) => {
    if (format === 'image/jpeg') {
      const out = document.createElement('canvas');
      out.width = c.width;
      out.height = c.height;
      const octx = out.getContext('2d')!;
      octx.fillStyle = '#ffffff';
      octx.fillRect(0, 0, out.width, out.height);
      octx.drawImage(c, 0, 0);
      return out.toDataURL('image/jpeg', quality);
    }
    return c.toDataURL('image/png');
  };

  // Re-run chroma key live when bgTolerance changes on a loaded image
  useEffect(() => {
    if (mode !== 'bg-remove' || !sourceCanvasRef.current) return;
    const src = sourceCanvasRef.current;
    const copy = document.createElement('canvas');
    copy.width = src.width;
    copy.height = src.height;
    copy.getContext('2d')!.drawImage(src, 0, 0);
    setPreviewUrl(applyBgKey(copy, bgTolerance));
  }, [bgTolerance, mode]);

  // Re-export live when format or quality changes in HEIC convert mode
  useEffect(() => {
    if (mode !== 'heic-convert' || !sourceCanvasRef.current) return;
    setPreviewUrl(exportCanvasToPreview(sourceCanvasRef.current, outFormat, jpgQuality));
  }, [outFormat, jpgQuality, mode]);

  // Accept dropped/pasted/tray initialFile
  useEffect(() => {
    if (!initialFile) return;
    if (mode === 'grid-split' || mode === 'favicon') {
      setImgFile(initialFile);
    } else if (mode === 'collage') {
      setImgFiles((prev) => (prev.length === 0 ? [initialFile] : prev));
    } else {
      void handleImagePick(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile, mode]);

  const handleImagePick = async (f: File) => {
    setImgFile(f);
    setErrorMsg('');
    setStatusMsg('');
    setScanResult('');
    setPalette([]);

    try {
      const c = document.createElement('canvas');
      let width = 0;
      let height = 0;
      const head = new Uint8Array(await f.slice(0, 64).arrayBuffer());
      const treatAsHeic = isHeicExtension(f.name) || isHeicBytes(head);

      if (treatAsHeic) {
        setStatusMsg('Decoding HEIC image locally...');
        const bytes = new Uint8Array(await f.arrayBuffer());
        const decoded = await decodeHeicBytes(bytes);
        width = decoded.width;
        height = decoded.height;
        c.width = width;
        c.height = height;
        const ctx = c.getContext('2d')!;
        const imgData = ctx.createImageData(width, height);
        imgData.data.set(decoded.rgba);
        ctx.putImageData(imgData, 0, 0);
        setStatusMsg(`Decoded ${width}×${height} HEIC image.`);
      } else {
        const img = await loadBitmap(f);
        width = img.width;
        height = img.height;
        c.width = width;
        c.height = height;
        c.getContext('2d')!.drawImage(img, 0, 0);
      }

      const ctx = c.getContext('2d')!;
      sourceCanvasRef.current = c;

      if (mode === 'palette') {
        const sw = 40;
        const sh = 40;
        const sc = document.createElement('canvas');
        sc.width = sw;
        sc.height = sh;
        const sctx = sc.getContext('2d')!;
        sctx.drawImage(c, 0, 0, sw, sh);
        const data = sctx.getImageData(0, 0, sw, sh).data;
        const counts = new Map<string, number>();
        for (let i = 0; i < data.length; i += 4) {
          const q = (v: number) => Math.round(v / 24) * 24;
          const hex = `#${[q(data[i]), q(data[i + 1]), q(data[i + 2])].map((v) => Math.min(255, v).toString(16).padStart(2, '0')).join('')}`;
          counts.set(hex, (counts.get(hex) ?? 0) + 1);
        }
        setPalette(Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([h]) => h));
        setPreviewUrl(c.toDataURL());
      } else if (mode === 'bg-remove') {
        const copy = document.createElement('canvas');
        copy.width = width;
        copy.height = height;
        copy.getContext('2d')!.drawImage(c, 0, 0);
        setPreviewUrl(applyBgKey(copy, bgTolerance));
      } else if (mode === 'watermark') {
        ctx.font = `bold ${Math.max(20, Math.floor(c.width / 16))}px sans-serif`;
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.rotate(-0.35);
        for (let y = 0; y < c.height * 1.5; y += 140) {
          for (let x = -c.width; x < c.width * 1.5; x += 260) {
            ctx.fillText(wmText, x, y);
          }
        }
        setPreviewUrl(c.toDataURL('image/png'));
      } else if (mode === 'censor') {
        // Blur/pixelate center band (or configurable)
        ctx.filter = `blur(${blurAmt}px)`;
        ctx.drawImage(c, 0, 0);
        setPreviewUrl(c.toDataURL('image/png'));
      } else if (mode === 'mockup') {
        const out = document.createElement('canvas');
        const pad = 64;
        out.width = width + pad * 2;
        out.height = height + pad * 2 + 34;
        const octx = out.getContext('2d')!;
        const grad = octx.createLinearGradient(0, 0, out.width, out.height);
        grad.addColorStop(0, '#6366f1');
        grad.addColorStop(1, '#06b6d4');
        octx.fillStyle = grad;
        octx.fillRect(0, 0, out.width, out.height);
        octx.fillStyle = '#0f172a';
        octx.fillRect(pad, pad, width, 34);
        ['#ef4444', '#f59e0b', '#10b981'].forEach((col, i) => {
          octx.fillStyle = col;
          octx.beginPath();
          octx.arc(pad + 18 + i * 16, pad + 17, 5, 0, Math.PI * 2);
          octx.fill();
        });
        octx.drawImage(c, pad, pad + 34);
        setPreviewUrl(out.toDataURL('image/png'));
      } else if (mode === 'meme') {
        const fs = Math.max(24, Math.floor(c.width / 14));
        ctx.font = `900 ${fs}px Impact, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = Math.max(3, fs / 10);
        ctx.strokeStyle = '#000';
        ctx.fillStyle = '#fff';
        ctx.strokeText(memeTop, c.width / 2, fs + 16);
        ctx.fillText(memeTop, c.width / 2, fs + 16);
        ctx.strokeText(memeBot, c.width / 2, c.height - 20);
        ctx.fillText(memeBot, c.width / 2, c.height - 20);
        setPreviewUrl(c.toDataURL('image/png'));
      } else if (mode === 'qr-scan') {
        setPreviewUrl(c.toDataURL());
        const jsQR = (await import('jsqr')).default;
        const imgData = ctx.getImageData(0, 0, c.width, c.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height);
        if (decoded?.data) {
          setScanResult(decoded.data);
        } else {
          setScanResult('No QR code found in image (try cropping closer to the QR square).');
        }
      } else if (mode === 'heic-convert') {
        setPreviewUrl(exportCanvasToPreview(c, outFormat, jpgQuality));
      } else {
        setPreviewUrl(c.toDataURL('image/png'));
      }
    } catch (err) {
      setPreviewUrl('');
      setStatusMsg('');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process image.');
    }
  };

  if (mode === 'svg-opt') {
    const cleanSvg = sanitizeSvg(svgCode).replace(/<!--[\s\S]*?-->/g, '').replace(/\s{2,}/g, ' ').trim();
    const rasterize = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        c.getContext('2d')!.drawImage(img, 0, 0, 512, 512);
        c.toBlob((b) => b && triggerDownload(b, 'vector.png'), 'image/png');
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cleanSvg);
    };
    return (
      <div className="space-y-3 text-xs">
        <textarea rows={7} value={svgCode} onChange={(e) => setSvgCode(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        <div className="flex gap-2">
          <button onClick={() => triggerDownload(new Blob([cleanSvg], { type: 'image/svg+xml' }), 'optimized.svg')} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium">Download Optimized SVG</button>
          <button onClick={rasterize} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700">Export 512px PNG</button>
        </div>
      </div>
    );
  }

  if (mode === 'barcode') {
    const svgRef = (el: SVGSVGElement | null) => {
      if (!el) return;
      import('jsbarcode').then(({ default: JsBarcode }) => {
        try {
          JsBarcode(el, barcodeVal || '123456', {
            format: 'CODE128',
            width: 2,
            height: 60,
            displayValue: true,
            background: '#ffffff',
            lineColor: '#111111',
          });
        } catch {
          // ignore invalid input mid-typing
        }
      });
    };
    return (
      <div className="space-y-4 max-w-md text-xs">
        <input value={barcodeVal} onChange={(e) => setBarcodeVal(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm" />
        <div className="p-6 rounded-xl bg-white text-black flex flex-col items-center border border-zinc-300">
          <svg ref={svgRef} />
        </div>
      </div>
    );
  }

  if (mode === 'collage') {
    const buildCollage = async () => {
      if (imgFiles.length === 0) return;
      const imgs = await Promise.all(imgFiles.map(loadBitmap));
      const h = Math.max(...imgs.map((i) => i.height));
      const w = imgs.reduce((a, b) => a + b.width, 0);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d')!;
      let x = 0;
      imgs.forEach((im) => { ctx.drawImage(im, x, 0); x += im.width; });
      setPreviewUrl(c.toDataURL('image/png'));
    };
    return (
      <div className="space-y-4 text-xs">
        <input type="file" accept="image/*" multiple onChange={(e) => e.target.files && setImgFiles(Array.from(e.target.files))} />
        <button onClick={buildCollage} disabled={imgFiles.length === 0} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">Stitch Horizontal Collage</button>
        {previewUrl && <img src={previewUrl} className="max-h-72 rounded-xl border" />}
      </div>
    );
  }

  if (mode === 'favicon' || mode === 'grid-split') {
    const runPack = async () => {
      if (!imgFile) return;
      const img = await loadBitmap(imgFile);
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();

      if (mode === 'favicon') {
        for (const sz of [16, 32, 48, 180, 192, 512]) {
          const c = document.createElement('canvas');
          c.width = sz; c.height = sz;
          c.getContext('2d')!.drawImage(img, 0, 0, sz, sz);
          const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));
          zip.file(`favicon-${sz}x${sz}.png`, blob);
        }
        triggerDownload(await zip.generateAsync({ type: 'blob' }), 'favicons.zip');
      } else {
        const tw = Math.floor(img.width / gridN);
        const th = Math.floor(img.height / gridN);
        for (let r = 0; r < gridN; r++) {
          for (let col = 0; col < gridN; col++) {
            const c = document.createElement('canvas');
            c.width = tw; c.height = th;
            c.getContext('2d')!.drawImage(img, col * tw, r * th, tw, th, 0, 0, tw, th);
            const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/png'));
            zip.file(`tile_${r + 1}_${col + 1}.png`, blob);
          }
        }
        triggerDownload(await zip.generateAsync({ type: 'blob' }), 'grid_tiles.zip');
      }
    };
    return (
      <div className="space-y-4 text-xs">
        <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && setImgFile(e.target.files[0])} />
        {mode === 'grid-split' && (
          <label className="inline-flex items-center gap-2 ml-3">Grid: <input type="number" min={2} max={6} value={gridN} onChange={(e) => setGridN(Number(e.target.value))} className="w-16 rounded border px-2 py-1" /></label>
        )}
        <button disabled={!imgFile} onClick={runPack} className="block px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">
          {mode === 'favicon' ? 'Generate Favicon Pack (ZIP)' : `Slice ${gridN}×${gridN} Grid (ZIP)`}
        </button>
      </div>
    );
  }

  const baseName = imgFile ? imgFile.name.replace(/\.[^.]+$/, '') : 'paperdesk_image';
  const downloadExt = mode === 'heic-convert' && outFormat === 'image/jpeg' ? 'jpg' : 'png';
  const downloadLabel = mode === 'heic-convert' && outFormat === 'image/jpeg' ? 'Download JPG' : 'Download PNG';

  return (
    <div className="space-y-4 text-xs">
      <canvas ref={canvasRef} className="hidden" />
      <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-6 cursor-pointer transition">
        <Upload className="w-6 h-6 text-amber-400 mb-1.5" />
        <span className="text-sm font-medium">{imgFile ? imgFile.name : mode === 'heic-convert' ? 'Select or drop a HEIC, HEIF, AVIF, or image file' : 'Select or drop an image'}</span>
        <input
          type="file"
          accept={mode === 'heic-convert' ? 'image/*,.heic,.heif,.avif' : 'image/*'}
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleImagePick(e.target.files[0])}
        />
      </label>

      {mode === 'bg-remove' && (
        <div className="space-y-2">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-700 dark:text-amber-300">
            <strong>Limit:</strong> Plain Background Remover only keys out pixels similar in colour to the <strong>top-left corner pixel</strong>. It works best on flat, solid backgrounds — not complex or busy photos.
          </div>
          <label className="flex items-center gap-3"><span>Key Tolerance ({bgTolerance})</span><input type="range" min={10} max={90} value={bgTolerance} onChange={(e) => setBgTolerance(Number(e.target.value))} className="accent-indigo-500" /></label>
        </div>
      )}

      {mode === 'heic-convert' && (
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2">
            <span>Output:</span>
            <select
              value={outFormat}
              onChange={(e) => setOutFormat(e.target.value as 'image/jpeg' | 'image/png')}
              className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1"
            >
              <option value="image/jpeg">JPG</option>
              <option value="image/png">PNG</option>
            </select>
          </label>
          {outFormat === 'image/jpeg' && (
            <label className="flex items-center gap-2">
              <span>Quality ({Math.round(jpgQuality * 100)}%)</span>
              <input type="range" min={0.5} max={1} step={0.05} value={jpgQuality} onChange={(e) => setJpgQuality(Number(e.target.value))} className="accent-indigo-500" />
            </label>
          )}
        </div>
      )}

      {mode === 'watermark' && <input value={wmText} onChange={(e) => setWmText(e.target.value)} placeholder="Watermark text" className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />}
      {mode === 'censor' && <label className="flex items-center gap-3"><span>Blur Radius ({blurAmt}px)</span><input type="range" min={4} max={40} value={blurAmt} onChange={(e) => setBlurAmt(Number(e.target.value))} className="accent-indigo-500" /></label>}
      {mode === 'meme' && (
        <div className="grid grid-cols-2 gap-2 max-w-md">
          <input value={memeTop} onChange={(e) => setMemeTop(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" />
          <input value={memeBot} onChange={(e) => setMemeBot(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" />
        </div>
      )}

      {statusMsg && <p className="text-emerald-600 dark:text-emerald-400 font-medium">{statusMsg}</p>}
      {errorMsg && <p className="text-rose-500 font-medium">{errorMsg}</p>}

      {palette.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {palette.map((hex) => (
            <div key={hex} className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 font-mono">
              <span className="w-4 h-4 rounded-full" style={{ backgroundColor: hex }} />
              {hex}
            </div>
          ))}
        </div>
      )}

      {scanResult && <pre className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 font-mono">{scanResult}</pre>}

      {previewUrl && (
        <div className="space-y-3">
          <img src={previewUrl} alt="Processed" className="max-h-72 rounded-xl border border-zinc-200 dark:border-zinc-800" />
          <a href={previewUrl} download={`${baseName}.${downloadExt}`} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium">
            <Download className="w-4 h-4" /> {downloadLabel}
          </a>
        </div>
      )}
    </div>
  );
}
