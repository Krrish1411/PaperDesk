import { useEffect, useRef, useState } from 'react';
import { Check, Download, Upload } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { sanitizeSvg } from '../lib/sanitize';
import { decodeHeicBytes, isHeicBytes, isHeicExtension } from '../lib/heicDecoder';
import { CustomSelect } from '../components/CustomSelect';
import { NumericSlider } from '../components/NumericSlider';
import { useDebouncedValue } from '../hooks/useDebouncedValue';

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

function cloneCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = src.width;
  copy.height = src.height;
  copy.getContext('2d')!.drawImage(src, 0, 0);
  return copy;
}

function applyBgKey(
  src: HTMLCanvasElement,
  tolerance: number,
  keyRgb?: [number, number, number] | null,
): string {
  const canvas = cloneCanvas(src);
  const ctx = canvas.getContext('2d')!;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = data.data;
  const br = keyRgb ? keyRgb[0] : d[0];
  const bg = keyRgb ? keyRgb[1] : d[1];
  const bb = keyRgb ? keyRgb[2] : d[2];
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.abs(d[i] - br) + Math.abs(d[i + 1] - bg) + Math.abs(d[i + 2] - bb);
    if (dist < tolerance * 3) d[i + 3] = 0;
  }
  ctx.putImageData(data, 0, 0);
  return canvas.toDataURL('image/png');
}

function renderWatermark(src: HTMLCanvasElement, text: string): string {
  const c = cloneCanvas(src);
  const ctx = c.getContext('2d')!;
  ctx.save();
  ctx.font = `bold ${Math.max(20, Math.floor(c.width / 16))}px sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.rotate(-0.35);
  for (let y = 0; y < c.height * 1.5; y += 140) {
    for (let x = -c.width; x < c.width * 1.5; x += 260) {
      ctx.fillText(text || 'PAPERDESK', x, y);
    }
  }
  ctx.restore();
  return c.toDataURL('image/png');
}

function renderCensorBlur(src: HTMLCanvasElement, blurPx: number): string {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d')!;
  ctx.filter = `blur(${blurPx}px)`;
  ctx.drawImage(src, 0, 0);
  return c.toDataURL('image/png');
}

function renderMeme(src: HTMLCanvasElement, top: string, bot: string): string {
  const c = cloneCanvas(src);
  const ctx = c.getContext('2d')!;
  const fs = Math.max(24, Math.floor(c.width / 14));
  ctx.font = `900 ${fs}px Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = Math.max(3, fs / 10);
  ctx.strokeStyle = '#000';
  ctx.fillStyle = '#fff';
  if (top.trim()) {
    ctx.strokeText(top, c.width / 2, fs + 16);
    ctx.fillText(top, c.width / 2, fs + 16);
  }
  if (bot.trim()) {
    ctx.strokeText(bot, c.width / 2, c.height - 20);
    ctx.fillText(bot, c.width / 2, c.height - 20);
  }
  return c.toDataURL('image/png');
}

export default function ImageDesignTools({ mode, initialFile }: { mode: ImageDesignMode; initialFile?: File | null }) {
  const [svgCode, setSvgCode] = useState('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="48" fill="#6366f1"/></svg>');
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [imgFiles, setImgFiles] = useState<File[]>([]);
  const [previewUrl, setPreviewUrl] = useState('');
  const [palette, setPalette] = useState<string[]>([]);
  const [copiedHex, setCopiedHex] = useState('');
  const [wmText, setWmText] = useState('PAPERDESK');
  const [memeTop, setMemeTop] = useState('ZERO SERVER UPLOADS');
  const [memeBot, setMemeBot] = useState('100% BROWSER POWER');
  const [barcodeVal, setBarcodeVal] = useState('LB-2026-8492');
  const [scanResult, setScanResult] = useState('');
  const [bgTolerance, setBgTolerance] = useState(35);
  const [pickedBgRgb, setPickedBgRgb] = useState<[number, number, number] | null>(null);
  const [wmBatchFiles, setWmBatchFiles] = useState<File[]>([]);
  const [wmBatchBusy, setWmBatchBusy] = useState(false);
  const [blurAmt, setBlurAmt] = useState(14);
  const [gridN, setGridN] = useState(3);
  const [outFormat, setOutFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [jpgQuality, setJpgQuality] = useState(0.9);
  const [heicOutSize, setHeicOutSize] = useState<number | null>(null);
  const [heicBlob, setHeicBlob] = useState<Blob | null>(null);
  const [heicEstimating, setHeicEstimating] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const barcodeSvgRef = useRef<SVGSVGElement | null>(null);
  const previewObjUrlRef = useRef('');
  const heicSeqRef = useRef(0);
  const heicEncodedKeyRef = useRef('');

  const debouncedBgTolerance = useDebouncedValue(bgTolerance, 200);
  const debouncedBlurAmt = useDebouncedValue(blurAmt, 180);
  const debouncedJpgQuality = useDebouncedValue(jpgQuality, 250);

  const setSafePreviewUrl = (nextUrl: string) => {
    if (previewObjUrlRef.current && previewObjUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(previewObjUrlRef.current);
      previewObjUrlRef.current = '';
    }
    if (nextUrl.startsWith('blob:')) {
      previewObjUrlRef.current = nextUrl;
    }
    setPreviewUrl(nextUrl);
  };

  useEffect(() => {
    return () => {
      if (previewObjUrlRef.current) URL.revokeObjectURL(previewObjUrlRef.current);
    };
  }, []);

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

  const renderCanvasToBlob = (
    c: HTMLCanvasElement,
    format: 'image/jpeg' | 'image/png',
    quality: number,
  ): Promise<Blob | null> => {
    if (format === 'image/jpeg') {
      const out = document.createElement('canvas');
      out.width = c.width;
      out.height = c.height;
      const octx = out.getContext('2d')!;
      octx.fillStyle = '#ffffff';
      octx.fillRect(0, 0, out.width, out.height);
      octx.drawImage(c, 0, 0);
      return new Promise((resolve) => out.toBlob((b) => resolve(b), 'image/jpeg', quality));
    }
    return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
  };

  const renderHeicPreviewBlob = async (
    c: HTMLCanvasElement,
    fmt: 'image/jpeg' | 'image/png',
    q: number,
  ) => {
    const seq = ++heicSeqRef.current;
    const key = `${fmt}|${q}|${c.width}x${c.height}`;
    setHeicEstimating(true);
    try {
      const blob = await renderCanvasToBlob(c, fmt, q);
      if (seq !== heicSeqRef.current || !blob) return;
      heicEncodedKeyRef.current = key;
      setHeicBlob(blob);
      setHeicOutSize(blob.size);
      setSafePreviewUrl(URL.createObjectURL(blob));
    } finally {
      if (seq === heicSeqRef.current) setHeicEstimating(false);
    }
  };

  const downloadDataUrl = async (dataUrl: string, filename: string) => {
    const res = await fetch(dataUrl);
    triggerDownload(await res.blob(), filename);
  };

  // Live re-render effects from unmutated sourceCanvasRef
  useEffect(() => {
    if (mode !== 'bg-remove' || !sourceCanvasRef.current) return;
    setSafePreviewUrl(applyBgKey(sourceCanvasRef.current, debouncedBgTolerance, pickedBgRgb));
  }, [debouncedBgTolerance, pickedBgRgb, mode]);

  useEffect(() => {
    if (mode !== 'watermark' || !sourceCanvasRef.current) return;
    setSafePreviewUrl(renderWatermark(sourceCanvasRef.current, wmText));
  }, [wmText, mode]);

  useEffect(() => {
    if (mode !== 'censor' || !sourceCanvasRef.current) return;
    setSafePreviewUrl(renderCensorBlur(sourceCanvasRef.current, debouncedBlurAmt));
  }, [debouncedBlurAmt, mode]);

  useEffect(() => {
    if (mode !== 'meme' || !sourceCanvasRef.current) return;
    setSafePreviewUrl(renderMeme(sourceCanvasRef.current, memeTop, memeBot));
  }, [memeTop, memeBot, mode]);

  useEffect(() => {
    if (mode !== 'heic-convert' || !sourceCanvasRef.current) return;
    void renderHeicPreviewBlob(sourceCanvasRef.current, outFormat, debouncedJpgQuality);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outFormat, debouncedJpgQuality, mode]);

  // Barcode live render
  useEffect(() => {
    if (mode !== 'barcode' || !barcodeSvgRef.current) return;
    const el = barcodeSvgRef.current;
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
  }, [mode, barcodeVal]);

  // Accept dropped/pasted/tray initialFile
  useEffect(() => {
    if (!initialFile) return;
    if (mode === 'svg-opt' && /\.svg$/i.test(initialFile.name)) {
      initialFile.text().then(setSvgCode).catch(() => {});
    } else if (mode === 'grid-split' || mode === 'favicon') {
      setImgFile(initialFile);
    } else if (mode === 'collage') {
      setImgFiles((prev) => (prev.length === 0 ? [initialFile] : prev));
    } else if (mode !== 'barcode' && mode !== 'svg-opt') {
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
        setPickedBgRgb(null);
        setPreviewUrl(applyBgKey(c, bgTolerance, null));
      } else if (mode === 'watermark') {
        setPreviewUrl(renderWatermark(c, wmText));
      } else if (mode === 'censor') {
        setPreviewUrl(renderCensorBlur(c, blurAmt));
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
        setPreviewUrl(renderMeme(c, memeTop, memeBot));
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
        await renderHeicPreviewBlob(c, outFormat, jpgQuality);
      } else {
        setSafePreviewUrl(c.toDataURL('image/png'));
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
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => triggerDownload(new Blob([cleanSvg], { type: 'image/svg+xml' }), 'optimized.svg')} className="btn-primary px-4 py-2 rounded-xl font-medium">Download Optimized SVG</button>
          <button type="button" onClick={rasterize} className="btn-paper px-4 py-2 rounded-xl bg-[var(--surface)] font-medium">Export 512px PNG</button>
        </div>
      </div>
    );
  }

  if (mode === 'barcode') {
    const downloadBarcodeSvg = () => {
      if (!barcodeSvgRef.current) return;
      const svgStr = new XMLSerializer().serializeToString(barcodeSvgRef.current);
      triggerDownload(new Blob([svgStr], { type: 'image/svg+xml' }), `barcode-${barcodeVal || 'code'}.svg`);
    };
    const downloadBarcodePng = () => {
      if (!barcodeSvgRef.current) return;
      const svgStr = new XMLSerializer().serializeToString(barcodeSvgRef.current);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = Math.max(300, img.naturalWidth * 2);
        c.height = Math.max(120, img.naturalHeight * 2);
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => b && triggerDownload(b, `barcode-${barcodeVal || 'code'}.png`), 'image/png');
      };
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
    };
    return (
      <div className="space-y-4 max-w-md text-xs">
        <input value={barcodeVal} onChange={(e) => setBarcodeVal(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm" />
        <div className="p-6 rounded-xl bg-white text-black flex flex-col items-center border border-zinc-300">
          <svg ref={barcodeSvgRef} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={downloadBarcodePng} className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold">
            <Download className="w-3.5 h-3.5" /> Download PNG
          </button>
          <button type="button" onClick={downloadBarcodeSvg} className="btn-paper inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--surface)] font-semibold">
            <Download className="w-3.5 h-3.5" /> Download SVG
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'collage') {
    const buildCollage = async () => {
      if (imgFiles.length === 0) return;
      setErrorMsg('');
      try {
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
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to build collage.');
      }
    };
    return (
      <div className="space-y-4 text-xs">
        <label className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-6 cursor-pointer">
          <Upload className="w-6 h-6 text-[var(--brand-accent)] mb-1.5" />
          <span className="font-semibold">{imgFiles.length ? `${imgFiles.length} image(s) selected` : 'Select 2+ images to stitch horizontally'}</span>
          <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && setImgFiles(Array.from(e.target.files))} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={buildCollage} disabled={imgFiles.length === 0} className="btn-primary px-4 py-2 rounded-xl font-semibold disabled:opacity-40">Stitch Horizontal Collage</button>
          {previewUrl && (
            <button type="button" onClick={() => void downloadDataUrl(previewUrl, 'collage.png')} className="btn-paper inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--surface)] font-semibold">
              <Download className="w-3.5 h-3.5" /> Download PNG
            </button>
          )}
        </div>
        {errorMsg && <p className="text-rose-500 font-medium">{errorMsg}</p>}
        {previewUrl && <img src={previewUrl} alt="Collage preview" className="max-h-72 rounded-xl border border-[var(--edge)]" />}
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
        <label className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-6 cursor-pointer">
          <Upload className="w-6 h-6 text-[var(--brand-accent)] mb-1.5" />
          <span className="font-semibold">{imgFile ? imgFile.name : 'Select an image'}</span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && setImgFile(e.target.files[0])} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          {mode === 'grid-split' && (
            <label className="inline-flex items-center gap-2">Grid: <input type="number" min={2} max={6} value={gridN} onChange={(e) => setGridN(Math.max(2, Math.min(6, Number(e.target.value))))} className="w-16 rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] px-2 py-1" /></label>
          )}
          <button type="button" disabled={!imgFile} onClick={runPack} className="btn-primary px-4 py-2 rounded-xl font-semibold disabled:opacity-40">
            {mode === 'favicon' ? 'Generate Favicon Pack (ZIP)' : `Slice ${gridN}×${gridN} Grid (ZIP)`}
          </button>
        </div>
      </div>
    );
  }

  const runBatchWatermarkZip = async () => {
    if (wmBatchFiles.length < 2) return;
    setWmBatchBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      for (const f of wmBatchFiles) {
        const img = await loadBitmap(f);
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        c.getContext('2d')!.drawImage(img, 0, 0);
        const dataUrl = renderWatermark(c, wmText);
        const blob = await (await fetch(dataUrl)).blob();
        zip.file(f.name.replace(/\.[^.]+$/, '') + '_watermarked.png', blob);
      }
      triggerDownload(await zip.generateAsync({ type: 'blob' }), `watermarked_${wmBatchFiles.length}_images.zip`);
      setStatusMsg(`Watermarked ${wmBatchFiles.length} images and packed into ZIP.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Batch watermark failed.');
    } finally {
      setWmBatchBusy(false);
    }
  };

  const baseName = imgFile ? imgFile.name.replace(/\.[^.]+$/, '') : 'paperdesk_image';
  const downloadExt = mode === 'heic-convert' && outFormat === 'image/jpeg' ? 'jpg' : 'png';
  const downloadLabel = mode === 'heic-convert' && outFormat === 'image/jpeg' ? 'Download JPG' : 'Download PNG';

  return (
    <div className="space-y-4 text-xs">
      <canvas ref={canvasRef} className="hidden" />
      <label className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-6 cursor-pointer transition">
        <Upload className="w-6 h-6 text-amber-400 mb-1.5" />
        <span className="text-sm font-medium">
          {mode === 'watermark' && wmBatchFiles.length > 1
            ? `${wmBatchFiles.length} images queued for batch watermark`
            : imgFile
              ? imgFile.name
              : mode === 'heic-convert'
                ? 'Select or drop a HEIC, HEIF, AVIF, or image file'
                : mode === 'watermark'
                  ? 'Select 1 or more images to watermark (Batch ZIP supported)'
                  : 'Select or drop an image'}
        </span>
        <input
          type="file"
          multiple={mode === 'watermark'}
          accept={mode === 'heic-convert' ? 'image/*,.heic,.heif,.avif' : 'image/*'}
          className="hidden"
          onChange={(e) => {
            const list = e.target.files ? Array.from(e.target.files) : [];
            if (list.length > 0) {
              if (mode === 'watermark') setWmBatchFiles(list);
              void handleImagePick(list[0]);
            }
          }}
        />
      </label>

      {mode === 'bg-remove' && (
        <div className="space-y-2.5">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-700 dark:text-amber-300">
            <strong>Limit:</strong> Plain Background Remover keys out pixels similar to the <strong>selected background colour</strong> (defaults to top-left corner). Click anywhere on the preview image to sample a different solid background colour.
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <NumericSlider
              label="Key Tolerance"
              value={bgTolerance}
              min={10}
              max={90}
              step={1}
              onChange={setBgTolerance}
              className="w-64 max-w-full"
            />
            {pickedBgRgb && (
              <div className="inline-flex items-center gap-2">
                <span className="w-4 h-4 rounded-full border border-black/20" style={{ backgroundColor: `rgb(${pickedBgRgb.join(',')})` }} />
                <span className="font-mono opacity-75">rgb({pickedBgRgb.join(', ')})</span>
                <button type="button" onClick={() => setPickedBgRgb(null)} className="btn-paper px-2 py-0.5 rounded-lg bg-[var(--surface)] font-semibold">
                  Reset to corner
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'heic-convert' && (
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span>Output:</span>
            <CustomSelect
              size="sm"
              value={outFormat}
              onChange={(v) => setOutFormat(v as 'image/jpeg' | 'image/png')}
              aria-label="HEIC Output Format"
              options={[
                { value: 'image/jpeg', label: 'JPG' },
                { value: 'image/png', label: 'PNG' },
              ]}
            />
          </div>
          {outFormat === 'image/jpeg' && (
            <NumericSlider
              label="Quality"
              value={Math.round(jpgQuality * 100)}
              min={50}
              max={100}
              step={1}
              unit="%"
              onChange={(pct) => setJpgQuality(pct / 100)}
              className="w-64 max-w-full"
            />
          )}
          {(heicOutSize !== null || heicEstimating) && (
            <span className="px-2.5 py-1 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] font-mono text-[11px]">
              {heicOutSize !== null ? `${(heicOutSize / 1024).toFixed(1)} KB` : '...'}
              {(heicEstimating || jpgQuality !== debouncedJpgQuality) && ' · Calculating...'}
            </span>
          )}
        </div>
      )}

      {mode === 'watermark' && (
        <div className="flex flex-wrap items-center gap-2">
          <input value={wmText} onChange={(e) => setWmText(e.target.value)} placeholder="Watermark text" className="rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-2 text-sm min-w-[220px]" />
          {wmBatchFiles.length > 1 && (
            <button
              type="button"
              disabled={wmBatchBusy}
              onClick={runBatchWatermarkZip}
              className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold disabled:opacity-45"
            >
              <Download className="w-4 h-4" />
              {wmBatchBusy ? 'Processing Batch...' : `Watermark All ${wmBatchFiles.length} Images (ZIP)`}
            </button>
          )}
        </div>
      )}
      {mode === 'censor' && (
        <NumericSlider
          label="Blur Radius"
          value={blurAmt}
          min={4}
          max={40}
          step={1}
          unit="px"
          onChange={setBlurAmt}
          className="w-64 max-w-full"
        />
      )}
      {mode === 'meme' && (
        <div className="grid grid-cols-2 gap-2 max-w-md">
          <input value={memeTop} onChange={(e) => setMemeTop(e.target.value)} placeholder="Top caption" className="rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-2" />
          <input value={memeBot} onChange={(e) => setMemeBot(e.target.value)} placeholder="Bottom caption" className="rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-2" />
        </div>
      )}

      {statusMsg && <p className="text-emerald-600 dark:text-emerald-400 font-medium">{statusMsg}</p>}
      {errorMsg && <p className="text-rose-500 font-medium">{errorMsg}</p>}

      {palette.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {palette.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(hex).catch(() => {});
                setCopiedHex(hex);
                window.setTimeout(() => setCopiedHex(''), 1200);
              }}
              title="Click to copy hex"
              className="btn-paper flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--surface)] font-mono"
            >
              <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: hex }} />
              <span>{copiedHex === hex ? 'Copied!' : hex}</span>
              {copiedHex === hex && <Check className="w-3 h-3 text-emerald-500" />}
            </button>
          ))}
        </div>
      )}

      {scanResult && <pre className="p-3 rounded-xl border border-[var(--edge)] font-mono whitespace-pre-wrap">{scanResult}</pre>}

      {previewUrl && (
        <div className="space-y-3">
          <img
            src={previewUrl}
            alt="Processed"
            onClick={(e) => {
              if (mode !== 'bg-remove' || !sourceCanvasRef.current) return;
              const rect = e.currentTarget.getBoundingClientRect();
              if (!rect.width || !rect.height) return;
              const sx = Math.max(0, Math.min(sourceCanvasRef.current.width - 1, Math.floor(((e.clientX - rect.left) / rect.width) * sourceCanvasRef.current.width)));
              const sy = Math.max(0, Math.min(sourceCanvasRef.current.height - 1, Math.floor(((e.clientY - rect.top) / rect.height) * sourceCanvasRef.current.height)));
              const px = sourceCanvasRef.current.getContext('2d')!.getImageData(sx, sy, 1, 1).data;
              setPickedBgRgb([px[0], px[1], px[2]]);
            }}
            title={mode === 'bg-remove' ? 'Click any background area to pick its color' : undefined}
            className={`max-h-72 rounded-xl border border-[var(--edge)] ${mode === 'bg-remove' ? 'cursor-crosshair' : ''}`}
          />
          <button
            type="button"
            disabled={downloading}
            onClick={async () => {
              if (mode === 'heic-convert' && sourceCanvasRef.current) {
                const c = sourceCanvasRef.current;
                const exactKey = `${outFormat}|${jpgQuality}|${c.width}x${c.height}`;
                if (heicBlob && heicEncodedKeyRef.current === exactKey) {
                  triggerDownload(heicBlob, `${baseName}.${downloadExt}`);
                  return;
                }
                setDownloading(true);
                try {
                  const fresh = await renderCanvasToBlob(c, outFormat, jpgQuality);
                  if (fresh) triggerDownload(fresh, `${baseName}.${downloadExt}`);
                } finally {
                  setDownloading(false);
                }
                return;
              }
              await downloadDataUrl(previewUrl, `${baseName}.${downloadExt}`);
            }}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold disabled:opacity-50"
          >
            <Download className="w-4 h-4" /> {downloading ? 'Encoding...' : downloadLabel}
          </button>
        </div>
      )}
    </div>
  );
}
