import { useEffect, useRef, useState } from 'react';
import { Download, Eraser, PenTool, Upload } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { PdfSinglePagePreview } from '../components/PdfPagePreviews';

export default function PdfSignTool({ initialFile }: { initialFile?: File | null }) {
  const [pdfFile, setPdfFile] = useState<File | null>(initialFile ?? null);

  useEffect(() => {
    if (initialFile && initialFile.name.toLowerCase().endsWith('.pdf')) {
      setPdfFile(initialFile);
    }
  }, [initialFile]);
  const [watermarkText, setWatermarkText] = useState('');
  const [targetPage, setTargetPage] = useState<'last' | 'first' | 'all'>('last');
  const [previewPageNum, setPreviewPageNum] = useState(1);
  const [sigXPercent, setSigXPercent] = useState(65);
  const [sigYPercent, setSigYPercent] = useState(15);
  const [sigPreviewUrl, setSigPreviewUrl] = useState('');
  const [status, setStatus] = useState('');
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const syncSigPreview = () => {
    if (sigCanvasRef.current) {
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
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    drawing.current = true;
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !sigCanvasRef.current) return;
    const pt = getCanvasPoint(sigCanvasRef.current, e);
    const ctx = sigCanvasRef.current.getContext('2d')!;
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endDraw = () => {
    drawing.current = false;
    syncSigPreview();
  };

  const clearSig = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height);
    setSigPreviewUrl('');
  };

  const onFileSelect = async (f: File) => {
    setPdfFile(f);
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(await f.arrayBuffer());
    setPreviewPageNum(targetPage === 'first' ? 1 : doc.getPageCount());
  };

  const applyAndDownload = async () => {
    if (!pdfFile || !sigCanvasRef.current) return;
    const { PDFDocument, rgb, degrees, StandardFonts } = await import('pdf-lib');
    const pdfDoc = await PDFDocument.load(await pdfFile.arrayBuffer());
    const pages = pdfDoc.getPages();

    const sigDataUrl = sigCanvasRef.current.toDataURL('image/png');
    const sigBytes = await fetch(sigDataUrl).then((r) => r.arrayBuffer());
    const sigImage = await pdfDoc.embedPng(sigBytes);
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const indices =
      targetPage === 'all'
        ? pages.map((_, i) => i)
        : targetPage === 'first'
          ? [0]
          : [pages.length - 1];

    for (const idx of indices) {
      const page = pages[idx];
      const { width, height } = page.getSize();
      const sigW = 140;
      const sigH = (sigImage.height / sigImage.width) * sigW;
      page.drawImage(sigImage, {
        x: (width * sigXPercent) / 100 - sigW / 2,
        y: (height * sigYPercent) / 100,
        width: sigW,
        height: sigH,
      });
    }

    if (watermarkText.trim()) {
      for (const page of pages) {
        const { width, height } = page.getSize();
        page.drawText(watermarkText.trim(), {
          x: width * 0.2,
          y: height * 0.42,
          size: 42,
          font,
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
  };

  return (
    <div className="space-y-5">
      <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-6 cursor-pointer transition">
        <Upload className="w-6 h-6 text-indigo-500 mb-1.5" />
        <span className="text-sm font-semibold">{pdfFile ? pdfFile.name : 'Select PDF to sign or watermark (with Live Page Preview)'}</span>
        <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && onFileSelect(e.target.files[0])} />
      </label>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold flex items-center gap-1.5"><PenTool className="w-3.5 h-3.5 text-indigo-500" /> Draw Signature</span>
              <button onClick={clearSig} className="inline-flex items-center gap-1 text-zinc-500 hover:text-rose-500"><Eraser className="w-3 h-3" /> Clear</button>
            </div>
            <canvas
              ref={sigCanvasRef}
              width={360}
              height={140}
              onPointerDown={startDraw}
              onPointerMove={moveDraw}
              onPointerUp={endDraw}
              onPointerLeave={endDraw}
              className="w-full h-36 rounded-xl border-2 border-zinc-300 dark:border-zinc-700 bg-white touch-none cursor-crosshair"
            />
          </div>

          <div className="space-y-3 text-xs">
            <label className="block">
              <span className="text-zinc-500 block mb-1">Apply Signature To</span>
              <select
                value={targetPage}
                onChange={(e) => setTargetPage(e.target.value as 'last' | 'first' | 'all')}
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2"
              >
                <option value="last">Last Page</option>
                <option value="first">First Page</option>
                <option value="all">All Pages</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="text-zinc-500">Horizontal ({sigXPercent}%)</span>
                <input type="range" min={15} max={85} value={sigXPercent} onChange={(e) => setSigXPercent(Number(e.target.value))} className="w-full accent-indigo-500" />
              </label>
              <label>
                <span className="text-zinc-500">Bottom Offset ({sigYPercent}%)</span>
                <input type="range" min={5} max={85} value={sigYPercent} onChange={(e) => setSigYPercent(Number(e.target.value))} className="w-full accent-indigo-500" />
              </label>
            </div>

            <label className="block">
              <span className="text-zinc-500 block mb-1">Optional Diagonal Watermark</span>
              <input
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="e.g. CONFIDENTIAL"
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2"
              />
            </label>

            <button
              disabled={!pdfFile}
              onClick={applyAndDownload}
              className="btn-3d inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 disabled:opacity-40 text-white text-sm font-bold"
            >
              <Download className="w-4 h-4" /> Sign &amp; Download PDF
            </button>
          </div>
        </div>

        {/* Live PDF Page + Signature & Watermark Overlay Preview */}
        <div className="lg:col-span-6 flex flex-col items-center">
          {pdfFile ? (
            <div className="space-y-2 text-center">
              <div className="text-xs font-bold text-zinc-500">Live Placement Preview (Page {previewPageNum})</div>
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
                      <img
                        src={sigPreviewUrl}
                        alt="Signature overlay"
                        style={{
                          left: `${sigXPercent}%`,
                          bottom: `${sigYPercent}%`,
                          transform: 'translateX(-50%)',
                        }}
                        className="absolute w-28 border border-dashed border-indigo-500/70 bg-indigo-500/5 rounded"
                      />
                    )}
                  </div>
                }
              />
            </div>
          ) : (
            <div className="w-full h-64 rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-800 flex items-center justify-center text-xs text-zinc-400">
              Select a PDF to preview signature placement live
            </div>
          )}
        </div>
      </div>

      {status && <p className="text-xs text-emerald-500 font-bold">{status}</p>}
    </div>
  );
}
