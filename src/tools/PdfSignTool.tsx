import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  ImagePlus,
  Info,
  Loader2,
  PenTool,
  Type,
  Upload,
} from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { PdfSinglePagePreview } from '../components/PdfPagePreviews';
import { CustomSelect } from '../components/CustomSelect';
import { NumericSlider } from '../components/NumericSlider';

type SigMode = 'draw' | 'type' | 'upload';
type InkColor = '#1e1b4b' | '#111827' | '#0369a1';

export default function PdfSignTool({ initialFile }: { initialFile?: File | null }) {
  const [pdfFile, setPdfFile] = useState<File | null>(initialFile ?? null);
  const [pageCount, setPageCount] = useState(1);
  const [sigMode, setSigMode] = useState<SigMode>('draw');
  const [inkColor, setInkColor] = useState<InkColor>('#1e1b4b');
  const [typedName, setTypedName] = useState('');
  const [hasDrawnInk, setHasDrawnInk] = useState(false);
  const [uploadedSigUrl, setUploadedSigUrl] = useState('');

  // Honest optional sign-off metadata (never a fake cryptographic badge)
  const [includeSignMeta, setIncludeSignMeta] = useState(true);
  const [signerName, setSignerName] = useState('');
  const [signPlace, setSignPlace] = useState('');
  const [signDate, setSignDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [watermarkText, setWatermarkText] = useState('');
  const [targetPage, setTargetPage] = useState<'last' | 'first' | 'specific' | 'all'>('last');
  const [specificPage, setSpecificPage] = useState(1);
  const [previewPageNum, setPreviewPageNum] = useState(1);
  const [sigXPercent, setSigXPercent] = useState(72);
  const [sigYPercent, setSigYPercent] = useState(14);
  const [sigWidthPt, setSigWidthPt] = useState(140);
  const [sigPreviewUrl, setSigPreviewUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const loadPdfMeta = async (f: File) => {
    setPdfFile(f);
    setError('');
    setStatus('');
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
      const count = Math.max(1, doc.getPageCount());
      setPageCount(count);
      setSpecificPage((p) => Math.min(count, Math.max(1, p)));
    } catch {
      setPageCount(1);
      setError('Could not read PDF page count. Ensure the PDF is unlocked and valid.');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.name.toLowerCase().endsWith('.pdf')) {
      void loadPdfMeta(initialFile);
    }
  }, [initialFile]);

  useEffect(() => {
    if (targetPage === 'first') setPreviewPageNum(1);
    else if (targetPage === 'specific') setPreviewPageNum(Math.min(pageCount, Math.max(1, specificPage)));
    else setPreviewPageNum(pageCount);
  }, [targetPage, specificPage, pageCount]);

  // Render typed signature cleanly onto transparent PNG
  useEffect(() => {
    if (sigMode !== 'type') return;
    if (!typedName.trim()) {
      setSigPreviewUrl('');
      return;
    }
    const c = document.createElement('canvas');
    c.width = 440;
    c.height = 140;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = inkColor;
    ctx.font = 'italic 700 54px "Caveat", "Brush Script MT", Georgia, cursive';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(typedName.trim(), c.width / 2, c.height / 2);
    setSigPreviewUrl(c.toDataURL('image/png'));
  }, [sigMode, typedName, inkColor]);

  useEffect(() => {
    if (sigMode === 'upload') {
      setSigPreviewUrl(uploadedSigUrl);
    } else if (sigMode === 'draw') {
      setSigPreviewUrl(hasDrawnInk && sigCanvasRef.current ? sigCanvasRef.current.toDataURL('image/png') : '');
    }
  }, [sigMode, uploadedSigUrl, hasDrawnInk]);

  const syncSigPreview = () => {
    if (sigCanvasRef.current && hasDrawnInk) {
      setSigPreviewUrl(sigCanvasRef.current.toDataURL('image/png'));
    }
  };

  const getCanvasPoint = (canvas: HTMLCanvasElement, e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / (rect.width || 1)),
      y: (e.clientY - rect.top) * (canvas.height / (rect.height || 1)),
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const pt = getCanvasPoint(canvas, e);
    const ctx = canvas.getContext('2d')!;
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    drawing.current = true;
    setHasDrawnInk(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !sigCanvasRef.current) return;
    const pt = getCanvasPoint(sigCanvasRef.current, e);
    const ctx = sigCanvasRef.current.getContext('2d')!;
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (sigCanvasRef.current) {
      setSigPreviewUrl(sigCanvasRef.current.toDataURL('image/png'));
    }
  };

  const clearSig = () => {
    const canvas = sigCanvasRef.current;
    if (canvas) canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawnInk(false);
    setSigPreviewUrl('');
  };

  const handleUploadSig = (file: File) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      // Automatically clean near-white paper background so uploaded paper signatures look authentic
      const data = ctx.getImageData(0, 0, c.width, c.height);
      const d = data.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) {
          d[i + 3] = 0;
        }
      }
      ctx.putImageData(data, 0, 0);
      const dataUrl = c.toDataURL('image/png');
      setUploadedSigUrl(dataUrl);
      setSigPreviewUrl(dataUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError('Could not load signature image.');
    };
    img.src = url;
  };

  const applyAndDownload = async () => {
    if (!pdfFile) return;
    if (!sigPreviewUrl && !watermarkText.trim()) {
      setError('Draw, type, or upload a signature (or enter a watermark) before exporting.');
      return;
    }
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const { PDFDocument, rgb, degrees, StandardFonts } = await import('pdf-lib');
      const pdfDoc = await PDFDocument.load(await pdfFile.arrayBuffer());
      const pages = pdfDoc.getPages();
      const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

      let sigImage: Awaited<ReturnType<typeof pdfDoc.embedPng>> | null = null;
      if (sigPreviewUrl) {
        const sigBytes = await fetch(sigPreviewUrl).then((r) => r.arrayBuffer());
        sigImage = await pdfDoc.embedPng(sigBytes);
      }

      const indices =
        targetPage === 'all'
          ? pages.map((_, i) => i)
          : targetPage === 'first'
            ? [0]
            : targetPage === 'specific'
              ? [Math.min(pages.length - 1, Math.max(0, specificPage - 1))]
              : [pages.length - 1];

      if (sigImage) {
        for (const idx of indices) {
          const page = pages[idx];
          const { width, height } = page.getSize();
          const sigW = sigWidthPt;
          const sigH = (sigImage.height / sigImage.width) * sigW;
          const x = Math.max(8, Math.min(width - sigW - 8, (width * sigXPercent) / 100 - sigW / 2));
          const y = Math.max(24, Math.min(height - sigH - 8, (height * sigYPercent) / 100));

          page.drawImage(sigImage, { x, y, width: sigW, height: sigH });

          if (includeSignMeta && (signerName.trim() || signDate.trim() || signPlace.trim())) {
            const captionLines: string[] = [];
            if (signerName.trim()) captionLines.push(signerName.trim());
            const subParts = [signDate.trim() ? `Date: ${signDate.trim()}` : '', signPlace.trim()].filter(Boolean);
            if (subParts.length) captionLines.push(subParts.join(' · '));

            page.drawLine({
              start: { x, y: y - 3 },
              end: { x: x + sigW, y: y - 3 },
              thickness: 0.6,
              color: rgb(0.45, 0.45, 0.5),
            });
            captionLines.forEach((line, li) => {
              page.drawText(line, {
                x,
                y: y - 12 - li * 9.5,
                size: 7.5,
                font: li === 0 && signerName.trim() ? fontBold : fontRegular,
                color: rgb(0.28, 0.28, 0.32),
              });
            });
          }
        }
      }

      if (watermarkText.trim()) {
        for (const page of pages) {
          const { width, height } = page.getSize();
          page.drawText(watermarkText.trim(), {
            x: width * 0.2,
            y: height * 0.42,
            size: 42,
            font: fontBold,
            color: rgb(0.5, 0.5, 0.5),
            opacity: 0.22,
            rotate: degrees(35),
          });
        }
      }

      const saved = await pdfDoc.save();
      triggerDownload(
        new Blob([new Uint8Array(saved)], { type: 'application/pdf' }),
        pdfFile.name.replace(/\.pdf$/i, '') + '_signed.pdf',
      );
      setStatus('Signed PDF downloaded!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sign PDF. If password-protected, unlock it first.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Honest Legal & Trust Disclosure */}
      <div className="rounded-xl border border-sky-500/35 bg-sky-500/8 px-3.5 py-2.5 text-xs flex items-start gap-2.5">
        <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-bold">Visual e-Signature (Not a Cryptographic DSC):</span> Places your handwritten, typed, or scanned signature cleanly onto the PDF for everyday forms, invoices, and approvals. It does <strong>not</strong> attach a government Aadhaar eSign / PKCS#7 certificate and never adds a fake &ldquo;Verified&rdquo; stamp.
        </div>
      </div>

      <label className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-6 cursor-pointer transition">
        <Upload className="w-6 h-6 text-[var(--brand-accent)] mb-1.5" />
        <span className="text-sm font-semibold">
          {pdfFile ? `${pdfFile.name} (${pageCount} ${pageCount === 1 ? 'page' : 'pages'})` : 'Select PDF to sign or watermark (with Live Page Preview)'}
        </span>
        <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && void loadPdfMeta(e.target.files[0])} />
      </label>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          {/* Signature Source Tabs */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1 p-1 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
                {([
                  ['draw', 'Draw', PenTool],
                  ['type', 'Type', Type],
                  ['upload', 'Upload Scan', ImagePlus],
                ] as const).map(([m, lbl, Icon]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSigMode(m)}
                    className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 transition ${
                      sigMode === m ? 'btn-primary' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {lbl}
                  </button>
                ))}
              </div>

              {sigMode !== 'upload' && (
                <div className="flex items-center gap-1.5">
                  <span className="opacity-65">Ink:</span>
                  {([
                    ['#1e1b4b', 'Royal Blue'],
                    ['#111827', 'Black'],
                    ['#0369a1', 'Pen Blue'],
                  ] as const).map(([hex, label]) => (
                    <button
                      key={hex}
                      type="button"
                      title={label}
                      onClick={() => setInkColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`w-5 h-5 rounded-full border-2 ${inkColor === hex ? 'border-[var(--brand-accent)] scale-110' : 'border-white/70'}`}
                    />
                  ))}
                </div>
              )}
            </div>

            {sigMode === 'draw' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] opacity-70">
                  <span>Sign smoothly with mouse, trackpad, or finger</span>
                  <button type="button" onClick={clearSig} className="inline-flex items-center gap-1 hover:text-rose-500 font-semibold">
                    <Eraser className="w-3 h-3" /> Clear Pad
                  </button>
                </div>
                <canvas
                  ref={sigCanvasRef}
                  width={420}
                  height={140}
                  onPointerDown={startDraw}
                  onPointerMove={moveDraw}
                  onPointerUp={endDraw}
                  onPointerLeave={() => { endDraw(); syncSigPreview(); }}
                  className="w-full h-36 rounded-xl border-2 border-[var(--edge-strong)] bg-white touch-none cursor-crosshair"
                />
              </div>
            )}

            {sigMode === 'type' && (
              <div className="space-y-2">
                <input
                  value={typedName}
                  onChange={(e) => {
                    setTypedName(e.target.value);
                    if (!signerName) setSignerName(e.target.value);
                  }}
                  placeholder="Type your signature name..."
                  className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-2 text-sm"
                />
                {sigPreviewUrl && (
                  <div className="p-3 rounded-xl border border-[var(--edge)] bg-white flex justify-center">
                    <img src={sigPreviewUrl} alt="Typed signature preview" className="h-20 object-contain" />
                  </div>
                )}
              </div>
            )}

            {sigMode === 'upload' && (
              <div className="space-y-2">
                <label className="dropzone-warm flex flex-col items-center justify-center rounded-xl p-4 cursor-pointer text-xs text-center">
                  <ImagePlus className="w-5 h-5 text-[var(--brand-accent)] mb-1" />
                  <span className="font-semibold">Upload PNG or photo of signature on white paper</span>
                  <span className="opacity-65 text-[11px]">White paper background is automatically made transparent</span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUploadSig(e.target.files[0])} />
                </label>
                {uploadedSigUrl && (
                  <div className="p-2 rounded-xl border border-[var(--edge)] bg-white flex justify-center">
                    <img src={uploadedSigUrl} alt="Uploaded signature" className="h-20 object-contain" />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Optional Signer Name & Date Line */}
          <div className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-2.5 text-xs">
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={includeSignMeta}
                onChange={(e) => setIncludeSignMeta(e.target.checked)}
                className="accent-[var(--brand-accent)]"
              />
              <span>Include Signer Name &amp; Date line below signature</span>
            </label>
            {includeSignMeta && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="Full Name (optional)"
                  className="rounded-lg border border-[var(--edge)] bg-[var(--surface)] px-2.5 py-1.5"
                />
                <input
                  type="date"
                  value={signDate}
                  onChange={(e) => setSignDate(e.target.value)}
                  className="rounded-lg border border-[var(--edge)] bg-[var(--surface)] px-2.5 py-1.5"
                />
                <input
                  value={signPlace}
                  onChange={(e) => setSignPlace(e.target.value)}
                  placeholder="City / Reason"
                  className="rounded-lg border border-[var(--edge)] bg-[var(--surface)] px-2.5 py-1.5"
                />
              </div>
            )}
          </div>

          {/* Placement & Watermark Controls */}
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="opacity-70 block mb-1">Apply Signature To</span>
                <CustomSelect
                  value={targetPage}
                  onChange={(v) => setTargetPage(v as 'last' | 'first' | 'specific' | 'all')}
                  aria-label="Apply Signature To"
                  className="w-full"
                  options={[
                    { value: 'last', label: `Last Page (Page ${pageCount})` },
                    { value: 'first', label: 'First Page (Page 1)' },
                    { value: 'specific', label: 'Specific Page Number' },
                    { value: 'all', label: 'All Pages' },
                  ]}
                />
              </div>
              {targetPage === 'specific' && (
                <label className="block">
                  <span className="opacity-70 block mb-1">Page Number (1–{pageCount})</span>
                  <input
                    type="number"
                    min={1}
                    max={pageCount}
                    value={specificPage}
                    onChange={(e) => setSpecificPage(Math.min(pageCount, Math.max(1, Number(e.target.value) || 1)))}
                    className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-2"
                  />
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <NumericSlider
                compact
                label="Horizontal"
                value={sigXPercent}
                min={12}
                max={88}
                step={1}
                unit="%"
                onChange={setSigXPercent}
              />
              <NumericSlider
                compact
                label="Bottom"
                value={sigYPercent}
                min={5}
                max={88}
                step={1}
                unit="%"
                onChange={setSigYPercent}
              />
              <NumericSlider
                compact
                label="Size"
                value={sigWidthPt}
                min={80}
                max={220}
                step={1}
                unit="pt"
                onChange={setSigWidthPt}
              />
            </div>

            <label className="block">
              <span className="opacity-70 block mb-1">Optional Diagonal Watermark</span>
              <input
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="e.g. CONFIDENTIAL or DRAFT"
                className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-2"
              />
            </label>

            <button
              type="button"
              disabled={!pdfFile || busy}
              onClick={applyAndDownload}
              className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl disabled:opacity-40 text-sm font-bold"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {busy ? 'Signing PDF…' : 'Sign & Download PDF'}
            </button>
          </div>
        </div>

        {/* Live Interactive PDF Page Preview (Click anywhere to place signature) */}
        <div className="lg:col-span-6 flex flex-col items-center">
          {pdfFile ? (
            <div className="space-y-2 text-center">
              <div className="text-xs font-bold opacity-75">
                Live Placement Preview (Page {previewPageNum} of {pageCount}) · Click page to position
              </div>
              <div
                className="relative inline-block cursor-crosshair select-none"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  if (!rect.width || !rect.height) return;
                  const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
                  const yFromBottom = Math.round((1 - (e.clientY - rect.top) / rect.height) * 100);
                  setSigXPercent(Math.max(12, Math.min(88, x)));
                  setSigYPercent(Math.max(5, Math.min(88, yFromBottom)));
                }}
              >
                <PdfSinglePagePreview
                  file={pdfFile}
                  pageNumber={previewPageNum}
                  scale={0.75}
                  overlay={
                    <div className="absolute inset-0 pointer-events-none overflow-hidden">
                      {watermarkText.trim() && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-2xl font-black text-zinc-700/25 -rotate-35 select-none">
                            {watermarkText}
                          </span>
                        </div>
                      )}
                      {sigPreviewUrl && (
                        <div
                          style={{
                            left: `${sigXPercent}%`,
                            bottom: `${sigYPercent}%`,
                            transform: 'translateX(-50%)',
                            width: `${Math.round((sigWidthPt / 595) * 100)}%`,
                          }}
                          className="absolute border border-dashed border-[var(--brand-accent)] bg-white/40 rounded px-1 py-0.5 text-left"
                        >
                          <img src={sigPreviewUrl} alt="Signature overlay" className="w-full object-contain" />
                          {includeSignMeta && (signerName.trim() || signDate.trim() || signPlace.trim()) && (
                            <div className="border-t border-zinc-500/60 mt-0.5 pt-0.5 text-[7px] leading-tight text-zinc-800 truncate">
                              {signerName.trim() && <div className="font-bold truncate">{signerName.trim()}</div>}
                              <div className="truncate">
                                {[signDate.trim() ? `Date: ${signDate.trim()}` : '', signPlace.trim()].filter(Boolean).join(' · ')}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  }
                />
              </div>
            </div>
          ) : (
            <div className="w-full h-64 rounded-2xl border-2 border-dashed border-[var(--edge-strong)] flex items-center justify-center text-xs opacity-60">
              Select a PDF to preview and click-to-place your signature live
            </div>
          )}
        </div>
      </div>

      {error && <p className="text-xs text-rose-500 font-bold">{error}</p>}
      {status && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">{status}</p>}
    </div>
  );
}
