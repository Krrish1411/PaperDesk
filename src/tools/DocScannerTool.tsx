import { useCallback, useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  Camera,
  Check,
  Download,
  FilePlus2,
  RotateCcw,
  ScanLine,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CustomSelect } from '../components/CustomSelect';
import {
  applyPerspectiveWarp,
  estimateQuadOutputSize,
  Point2D,
  ScanFilterMode,
} from '../lib/perspectiveWarp';
import { publishOutput } from '../lib/publishOutput';
import { notifyToast } from '../context/ToastContext';

interface ScannedPage {
  id: string;
  dataUrl: string;
  width: number;
  height: number;
}

interface DocScannerToolProps {
  initialFile?: File | null;
}

export function DocScannerTool({ initialFile }: DocScannerToolProps) {
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [sourceName, setSourceName] = useState<string>('document');
  // Normalized 0..1 corners: TL, TR, BR, BL
  const [corners, setCorners] = useState<[Point2D, Point2D, Point2D, Point2D]>([
    { x: 0.08, y: 0.08 },
    { x: 0.92, y: 0.08 },
    { x: 0.92, y: 0.92 },
    { x: 0.08, y: 0.92 },
  ]);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [filterMode, setFilterMode] = useState<ScanFilterMode>('magic');
  const [warpedDataUrl, setWarpedDataUrl] = useState<string>('');
  const [warpedDims, setWarpedDims] = useState<{ width: number; height: number } | null>(null);
  const [processing, setProcessing] = useState(false);
  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const loadImageFromUrl = useCallback((url: string, name: string, revokeAfter = false) => {
    const img = new Image();
    img.onload = () => {
      if (revokeAfter) URL.revokeObjectURL(url);
      setSourceImg(img);
      setSourceName(name.replace(/\.[^.]+$/, ''));
      setCorners([
        { x: 0.08, y: 0.08 },
        { x: 0.92, y: 0.08 },
        { x: 0.92, y: 0.92 },
        { x: 0.08, y: 0.92 },
      ]);
      setWarpedDataUrl('');
      setWarpedDims(null);
    };
    img.onerror = () => {
      if (revokeAfter) URL.revokeObjectURL(url);
      notifyToast('Could not open image', {
        description: 'Please choose a JPG, PNG, or WebP document photo.',
        tone: 'error',
      });
    };
    img.src = url;
  }, []);

  const handleFile = useCallback(
    (file: File) => {
      stopCamera();
      const url = URL.createObjectURL(file);
      loadImageFromUrl(url, file.name, true);
    },
    [loadImageFromUrl, stopCamera]
  );

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      handleFile(initialFile);
    }
  }, [initialFile, handleFile]);

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      notifyToast('Camera not available', {
        description: 'Upload a photo from your device instead.',
        tone: 'error',
      });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1600 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      notifyToast('Camera permission denied', {
        description: 'Allow camera access or upload a document photo.',
        tone: 'error',
      });
    }
  };

  const captureCameraFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const dataUrl = c.toDataURL('image/jpeg', 0.92);
    stopCamera();
    loadImageFromUrl(dataUrl, `scan_${Date.now()}`, false);
  };

  const updateCornerFromPointer = useCallback(
    (clientX: number, clientY: number, idx: number) => {
      const box = overlayRef.current?.getBoundingClientRect();
      if (!box || box.width === 0 || box.height === 0) return;
      const nx = Math.max(0.01, Math.min(0.99, (clientX - box.left) / box.width));
      const ny = Math.max(0.01, Math.min(0.99, (clientY - box.top) / box.height));
      setCorners((prev) => {
        const next = [...prev] as [Point2D, Point2D, Point2D, Point2D];
        next[idx] = { x: nx, y: ny };
        return next;
      });
    },
    []
  );

  useEffect(() => {
    if (draggingIdx === null) return;
    const onMove = (e: PointerEvent) => updateCornerFromPointer(e.clientX, e.clientY, draggingIdx);
    const onUp = () => setDraggingIdx(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [draggingIdx, updateCornerFromPointer]);

  const runWarp = useCallback(() => {
    if (!sourceImg) return;
    setProcessing(true);
    window.setTimeout(() => {
      try {
        // Limit working source to 1800px max edge for instant responsive warping
        const maxSrc = 1800;
        const scale = Math.min(1, maxSrc / Math.max(sourceImg.width, sourceImg.height));
        const sw = Math.max(60, Math.round(sourceImg.width * scale));
        const sh = Math.max(60, Math.round(sourceImg.height * scale));

        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = sw;
        srcCanvas.height = sh;
        const sctx = srcCanvas.getContext('2d');
        if (!sctx) return;
        sctx.drawImage(sourceImg, 0, 0, sw, sh);
        const srcImgData = sctx.getImageData(0, 0, sw, sh);

        const pxCorners: [Point2D, Point2D, Point2D, Point2D] = [
          { x: corners[0].x * sw, y: corners[0].y * sh },
          { x: corners[1].x * sw, y: corners[1].y * sh },
          { x: corners[2].x * sw, y: corners[2].y * sh },
          { x: corners[3].x * sw, y: corners[3].y * sh },
        ];

        const { width: outW, height: outH } = estimateQuadOutputSize(pxCorners, 1400);
        const warped = applyPerspectiveWarp(srcImgData, pxCorners, outW, outH, filterMode);

        const outCanvas = document.createElement('canvas');
        outCanvas.width = outW;
        outCanvas.height = outH;
        const octx = outCanvas.getContext('2d');
        if (!octx) return;
        const outImgData = new ImageData(new Uint8ClampedArray(warped), outW, outH);
        octx.putImageData(outImgData, 0, 0);

        setWarpedDataUrl(outCanvas.toDataURL('image/jpeg', 0.92));
        setWarpedDims({ width: outW, height: outH });
      } catch (e) {
        notifyToast('Warp failed', {
          description: e instanceof Error ? e.message : 'Ensure corners do not cross over each other.',
          tone: 'error',
        });
      } finally {
        setProcessing(false);
      }
    }, 20);
  }, [sourceImg, corners, filterMode]);

  // Auto-run warp on image load or filter change
  useEffect(() => {
    if (sourceImg && draggingIdx === null) {
      runWarp();
    }
  }, [sourceImg, filterMode, draggingIdx, runWarp]);

  const addToMultiPageTray = () => {
    if (!warpedDataUrl || !warpedDims) return;
    setPages((prev) => [
      ...prev,
      {
        id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        dataUrl: warpedDataUrl,
        width: warpedDims.width,
        height: warpedDims.height,
      },
    ]);
    notifyToast(`Page ${pages.length + 1} added to Scan Tray`, {
      description: 'Upload another page or export all pages as a single A4 PDF.',
      tone: 'success',
    });
  };

  const downloadSingleImage = async () => {
    if (!warpedDataUrl) return;
    const res = await fetch(warpedDataUrl);
    const bytes = new Uint8Array(await res.arrayBuffer());
    publishOutput(new Blob([bytes], { type: 'image/jpeg' }), `${sourceName}_scanned.jpg`, 'doc-scanner');
  };

  const exportMultiPagePdf = async () => {
    const list =
      pages.length > 0
        ? pages
        : warpedDataUrl && warpedDims
        ? [{ id: 'single', dataUrl: warpedDataUrl, ...warpedDims }]
        : [];
    if (list.length === 0) return;

    const pdf = await PDFDocument.create();
    const A4_W = 595.28;
    const A4_H = 841.89;
    const margin = 18;

    for (const pg of list) {
      const res = await fetch(pg.dataUrl);
      const jpgBytes = new Uint8Array(await res.arrayBuffer());
      const embedded = await pdf.embedJpg(jpgBytes);
      const isLandscape = pg.width > pg.height * 1.15;
      const pageW = isLandscape ? A4_H : A4_W;
      const pageH = isLandscape ? A4_W : A4_H;
      const page = pdf.addPage([pageW, pageH]);

      const maxW = pageW - margin * 2;
      const maxH = pageH - margin * 2;
      const scale = Math.min(maxW / pg.width, maxH / pg.height);
      const drawW = pg.width * scale;
      const drawH = pg.height * scale;
      page.drawImage(embedded, {
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }

    const pdfBytes = await pdf.save();
    publishOutput(
      new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' }),
      `${sourceName}_scanned_${list.length}p.pdf`,
      'doc-scanner'
    );
  };

  const cornerLabels = ['TL', 'TR', 'BR', 'BL'];

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--edge)] bg-[var(--surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--brand-accent)] text-white text-xs font-bold hover:opacity-95 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Upload Document Photo
          </button>
          <button
            type="button"
            onClick={cameraOpen ? stopCamera : startCamera}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--edge-strong)] text-xs font-semibold hover:bg-[var(--paper-2)] cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" /> {cameraOpen ? 'Close Camera' : 'Use Camera'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-44">
            <CustomSelect
              size="sm"
              value={filterMode}
              onChange={(v) => setFilterMode(v as ScanFilterMode)}
              options={[
                { value: 'magic', label: 'Magic Scan (Clean Paper)' },
                { value: 'bw', label: 'Crisp Black & White' },
                { value: 'grayscale', label: 'Grayscale Document' },
                { value: 'original', label: 'Original Color' },
              ]}
              className="w-full"
            />
          </div>
          {sourceImg && (
            <button
              type="button"
              onClick={() =>
                setCorners([
                  { x: 0.04, y: 0.04 },
                  { x: 0.96, y: 0.04 },
                  { x: 0.96, y: 0.96 },
                  { x: 0.04, y: 0.96 },
                ])
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--edge)] text-xs hover:bg-[var(--paper-2)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Corners
            </button>
          )}
        </div>
      </div>

      {/* Live Camera Capture Panel */}
      {cameraOpen && (
        <div className="rounded-2xl border border-[var(--edge-strong)] bg-black p-4 space-y-3 text-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className="max-h-[420px] mx-auto rounded-xl"
          />
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={captureCameraFrame}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 text-white text-xs font-bold hover:bg-emerald-600 cursor-pointer"
            >
              <Check className="w-4 h-4" /> Capture Page
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-200 text-xs font-semibold hover:bg-zinc-700 cursor-pointer"
            >
              <X className="w-4 h-4" /> Cancel
            </button>
          </div>
        </div>
      )}

      {/* Dual Pane: Interactive Corner Selector + Warped Scan Preview */}
      {!sourceImg && !cameraOpen ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
          className="rounded-2xl border-2 border-dashed border-[var(--edge-strong)] hover:border-[var(--brand-accent)] bg-[var(--surface)] p-12 text-center cursor-pointer transition-colors"
        >
          <ScanLine className="w-10 h-10 mx-auto mb-3 text-[var(--brand-accent)] opacity-85" />
          <p className="text-sm font-semibold">Upload a Tilted Document Photo or Use Camera</p>
          <p className="text-xs opacity-60 mt-1 max-w-md mx-auto">
            Drag the 4 page corners to flatten skewed bills, notes, or IDs into clean A4 scans — 100% offline.
          </p>
        </div>
      ) : sourceImg ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Left: Corner Dragging Canvas */}
          <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider opacity-65">
                1. Drag the 4 Page Corners
              </span>
              <span className="text-[11px] opacity-60">Mouse or Touch</span>
            </div>

            <div className="flex justify-center bg-[var(--paper-2)] rounded-xl p-3 overflow-hidden select-none">
              <div ref={overlayRef} className="relative inline-block max-w-full touch-none">
                <img
                  src={sourceImg.src}
                  alt="Document source"
                  draggable={false}
                  className="block max-h-[420px] max-w-full rounded-lg pointer-events-none select-none"
                />

                {/* SVG Polygon Overlay */}
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  <polygon
                    points={corners.map((c) => `${c.x * 100},${c.y * 100}`).join(' ')}
                    fill="rgba(59, 130, 246, 0.14)"
                    stroke="#3b82f6"
                    strokeWidth="0.8"
                  />
                </svg>

                {/* 4 Draggable Corner Handles */}
                {corners.map((c, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Drag corner ${cornerLabels[idx]}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      setDraggingIdx(idx);
                    }}
                    style={{
                      left: `${c.x * 100}%`,
                      top: `${c.y * 100}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 border-white shadow-md flex items-center justify-center text-[9px] font-bold text-white cursor-grab active:cursor-grabbing transition-transform ${
                      draggingIdx === idx
                        ? 'bg-emerald-500 scale-115'
                        : 'bg-blue-600 hover:scale-110'
                    }`}
                  >
                    {cornerLabels[idx]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Perspective-Corrected Result */}
          <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider opacity-65">
                2. Rectified Scan Output
              </span>
              {warpedDims && (
                <span className="text-[11px] font-mono opacity-65">
                  {warpedDims.width}×{warpedDims.height} px
                </span>
              )}
            </div>

            <div className="min-h-[300px] rounded-xl bg-[var(--paper-2)] border border-[var(--edge)] flex items-center justify-center p-3">
              {processing && !warpedDataUrl ? (
                <span className="text-xs opacity-65">Straightening perspective…</span>
              ) : warpedDataUrl ? (
                <img
                  src={warpedDataUrl}
                  alt="Perspective rectified scan"
                  className="max-h-[420px] max-w-full rounded-lg shadow-md border border-zinc-200 dark:border-zinc-700"
                />
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={addToMultiPageTray}
                disabled={!warpedDataUrl}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[var(--edge-strong)] text-xs font-semibold hover:bg-[var(--paper-2)] disabled:opacity-45 cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" /> Add to Multi-Page ({pages.length})
              </button>
              <button
                type="button"
                onClick={downloadSingleImage}
                disabled={!warpedDataUrl}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[var(--edge)] text-xs font-semibold hover:bg-[var(--paper-2)] disabled:opacity-45 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Save JPG
              </button>
              <button
                type="button"
                onClick={exportMultiPagePdf}
                disabled={!warpedDataUrl && pages.length === 0}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[var(--brand-accent)] text-white text-xs font-bold hover:opacity-95 disabled:opacity-45 cursor-pointer shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                {pages.length > 0 ? `Export ${pages.length}-Page PDF` : 'Export A4 PDF'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Multi-Page Scan Tray */}
      {pages.length > 0 && (
        <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider opacity-65">
              Multi-Page Scan Queue ({pages.length} page{pages.length === 1 ? '' : 's'})
            </h3>
            <button
              type="button"
              onClick={exportMultiPagePdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--brand-accent)] text-white text-xs font-bold hover:opacity-95 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download Combined A4 PDF
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {pages.map((pg, i) => (
              <div
                key={pg.id}
                className="relative rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-2 space-y-1"
              >
                <img
                  src={pg.dataUrl}
                  alt={`Scanned page ${i + 1}`}
                  className="w-full h-28 object-contain rounded bg-white"
                />
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold opacity-70">Page {i + 1}</span>
                  <button
                    type="button"
                    aria-label={`Remove page ${i + 1}`}
                    onClick={() => setPages((prev) => prev.filter((x) => x.id !== pg.id))}
                    className="text-rose-500 hover:bg-rose-500/10 p-1 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default DocScannerTool;

