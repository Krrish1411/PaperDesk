import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileSearch,
  Info,
  PenTool,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { getPdfJs } from '../lib/pdfWorker';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { inspectPdfSignatureBytes, PdfSigInspection } from '../lib/pdfCryptoGuard';
import { CustomSelect } from '../components/CustomSelect';

interface SigBox {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

export default function PdfVerifySignTool({ initialFile }: { initialFile?: File | null }) {
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<PdfSigInspection | null>(null);
  const [tab, setTab] = useState<'inspect' | 'sign'>('inspect');
  const [previewPage, setPreviewPage] = useState(1);
  const [pageImageUrl, setPageImageUrl] = useState('');
  const [sigBoxes, setSigBoxes] = useState<SigBox[]>([]);
  const [sigModalOpen, setSigModalOpen] = useState(false);

  // Visual Signature Annotation
  const [signerName, setSignerName] = useState('Signer Name');
  const [reason, setReason] = useState('Reviewed & Signed');
  const [location, setLocation] = useState('PaperDesk');
  const [targetPage, setTargetPage] = useState<'last' | 'first'>('last');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const inspectPdf = async (f: File) => {
    setErrorMsg('');
    try {
      setFile(f);
      const bytes = new Uint8Array(await f.arrayBuffer());
      const inspected = await inspectPdfSignatureBytes(bytes, f.name);
      setReport(inspected);
      setPreviewPage(1);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to inspect PDF file.');
    }
  };

  useEffect(() => {
    if (initialFile) inspectPdf(initialFile);
  }, [initialFile]);

  // Render active PDF page + locate interactive /Sig widget boxes
  useEffect(() => {
    if (!file || !report || tab !== 'inspect') return;
    let cancelled = false;
    (async () => {
      const pdfjs = await getPdfJs();
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const pNum = Math.max(1, Math.min(doc.numPages, previewPage));
      const page = await doc.getPage(pNum);
      const vp = page.getViewport({ scale: 1.45 });
      const c = document.createElement('canvas');
      c.width = vp.width;
      c.height = vp.height;
      await page.render({ canvasContext: c.getContext('2d')!, viewport: vp }).promise;

      const annots = (await page.getAnnotations()) as Array<{
        subtype?: string;
        fieldType?: string;
        rect?: number[];
      }>;
      const boxes: SigBox[] = [];
      for (const a of annots) {
        if (a.fieldType === 'Sig' && Array.isArray(a.rect) && a.rect.length === 4) {
          const [x1, y1, x2, y2] = vp.convertToViewportRectangle(a.rect);
          const left = Math.min(x1, x2);
          const top = Math.min(y1, y2);
          const w = Math.abs(x2 - x1);
          const h = Math.abs(y2 - y1);
          if (w > 8 && h > 8) {
            boxes.push({
              xPct: (left / vp.width) * 100,
              yPct: (top / vp.height) * 100,
              wPct: (w / vp.width) * 100,
              hPct: (h / vp.height) * 100,
            });
          }
        }
      }
      if (!cancelled) {
        setPageImageUrl(c.toDataURL('image/png'));
        setSigBoxes(boxes);
      }
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [file, report, previewPage, tab]);

  const clearPad = () => {
    const c = sigCanvasRef.current;
    if (!c) return;
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  };

  const getCanvasPoint = (c: HTMLCanvasElement, e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = c.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (c.width / (r.width || 1)),
      y: (e.clientY - r.top) * (c.height / (r.height || 1)),
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = sigCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const pt = getCanvasPoint(c, e);
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    drawingRef.current = true;
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !sigCanvasRef.current) return;
    const pt = getCanvasPoint(sigCanvasRef.current, e);
    const ctx = sigCanvasRef.current.getContext('2d')!;
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const exportVisualSignedPdf = async () => {
    if (!file || !report) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
      const srcBytes = await file.arrayBuffer();
      const doc = await PDFDocument.load(srcBytes);
      const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
      const fontReg = await doc.embedFont(StandardFonts.Helvetica);
      const safe = (s: string) => s.replace(/[^\x20-\xFF]/g, '?');
      const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

      const pageIdx = targetPage === 'first' ? 0 : doc.getPageCount() - 1;
      const page = doc.getPage(pageIdx);
      const { width } = page.getSize();
      const boxW = 250;
      const boxH = 82;
      const x = Math.max(24, width - boxW - 28);
      const y = 28;

      // Visual signature annotation box (not a cryptographic PKCS#7 signature)
      page.drawRectangle({
        x,
        y,
        width: boxW,
        height: boxH,
        color: rgb(0.97, 0.97, 0.98),
        borderColor: rgb(0.28, 0.34, 0.45),
        borderWidth: 1.25,
      });

      const pad = sigCanvasRef.current;
      if (pad) {
        const pngUrl = pad.toDataURL('image/png');
        const pngBytes = await fetch(pngUrl).then((r) => r.arrayBuffer());
        const sigImg = await doc.embedPng(pngBytes);
        page.drawImage(sigImg, { x: x + 8, y: y + 32, width: 92, height: 38 });
      }

      page.drawText('VISUAL SIGNATURE ANNOTATION', {
        x: x + 8,
        y: y + boxH - 13,
        size: 7.5,
        font: fontBold,
        color: rgb(0.2, 0.24, 0.35),
      });
      page.drawText(safe(`By: ${signerName || 'Signer'}`), {
        x: x + 106,
        y: y + 50,
        size: 8.5,
        font: fontBold,
        color: rgb(0.1, 0.1, 0.12),
      });
      page.drawText(safe(`Reason: ${reason}`), {
        x: x + 106,
        y: y + 38,
        size: 7.5,
        font: fontReg,
        color: rgb(0.25, 0.25, 0.28),
      });
      page.drawText(safe(`Location: ${location}`), {
        x: x + 106,
        y: y + 27,
        size: 7,
        font: fontReg,
        color: rgb(0.35, 0.35, 0.4),
      });
      page.drawText(`Date: ${nowIso}`, {
        x: x + 8,
        y: y + 16,
        size: 6.8,
        font: fontReg,
        color: rgb(0.3, 0.3, 0.35),
      });
      page.drawText(`Source SHA-256: ${report.sha256.slice(0, 24)}...`, {
        x: x + 8,
        y: y + 6,
        size: 6.5,
        font: fontReg,
        color: rgb(0.3, 0.3, 0.35),
      });

      const outBytes = await doc.save();
      const outBlob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
      triggerDownload(outBlob, file.name.replace(/\.pdf$/i, '') + '-visual-signed.pdf');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export PDF.');
    } finally {
      setBusy(false);
    }
  };

  if (!report) {
    return (
      <div className="space-y-3">
        <label className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-12 cursor-pointer text-center min-h-[340px]">
          <ShieldAlert className="w-10 h-10 text-[var(--brand-accent)] mb-3" />
          <div className="text-base font-bold">Drop any PDF to Inspect Signature Fields or Add a Visual Signature Stamp</div>
          <div className="text-xs opacity-65 mt-1 max-w-lg">
            Reads embedded /Sig metadata, certificate text strings, ByteRange offsets, and file SHA-256 hash locally. Cryptographic PKCS#7 verification is not performed.
          </div>
          <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && inspectPdf(e.target.files[0])} />
        </label>
        {errorMsg && <p className="text-xs text-rose-500 font-semibold">{errorMsg}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--edge)]">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setTab('inspect')} className={`px-3.5 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1.5 ${tab === 'inspect' ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
            <FileSearch className="w-3.5 h-3.5" /> Signature Inspector
          </button>
          <button type="button" onClick={() => setTab('sign')} className={`px-3.5 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1.5 ${tab === 'sign' ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
            <PenTool className="w-3.5 h-3.5" /> Add Visual Signature Stamp
          </button>
        </div>
        <label className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] cursor-pointer inline-flex items-center gap-1.5 font-semibold">
          <Upload className="w-3.5 h-3.5" /> Inspect Another PDF
          <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && inspectPdf(e.target.files[0])} />
        </label>
      </div>

      {errorMsg && <p className="text-rose-500 font-semibold">{errorMsg}</p>}

      {tab === 'inspect' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
          {/* PDF Page Viewer with Neutral Signature Field Marker */}
          <div className="space-y-2.5">
            {report.pageCount > 1 && (
              <div className="flex items-center justify-between px-3 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
                <span className="font-semibold">Page {previewPage} of {report.pageCount}</span>
                <div className="flex gap-1.5">
                  <button type="button" disabled={previewPage <= 1} onClick={() => setPreviewPage((p) => p - 1)} className="btn-paper px-2.5 py-1 rounded-lg bg-[var(--surface)] disabled:opacity-35">Prev</button>
                  <button type="button" disabled={previewPage >= report.pageCount} onClick={() => setPreviewPage((p) => p + 1)} className="btn-paper px-2.5 py-1 rounded-lg bg-[var(--surface)] disabled:opacity-35">Next</button>
                </div>
              </div>
            )}
            <div className="rounded-2xl border border-[var(--edge)] bg-zinc-950 p-4 flex justify-center overflow-auto min-h-[460px] max-h-[75vh]">
              {pageImageUrl && (
                <div className="relative inline-block shadow-2xl">
                  <img src={pageImageUrl} alt="PDF Page" className="max-h-[68vh] w-auto block rounded" />
                  {report.hasAcroSig &&
                    sigBoxes.map((b, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSigModalOpen(true)}
                        title="Signature field present (not cryptographically verified)"
                        style={{
                          left: `${b.xPct}%`,
                          top: `${b.yPct}%`,
                          width: `${Math.max(b.wPct, 18)}%`,
                          height: `${Math.max(b.hPct, 8)}%`,
                        }}
                        className="group absolute rounded border border-amber-500/70 bg-amber-500/10 hover:bg-amber-500/20 transition cursor-pointer"
                      >
                        <span className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-amber-500 text-zinc-950 shadow flex items-center justify-center">
                          <Info className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Signature Inspector */}
          <div className="space-y-3">
            <div className={`p-4 rounded-2xl border flex items-start gap-3 ${report.hasAcroSig ? 'border-amber-500/45 bg-amber-500/10' : 'border-[var(--edge)] bg-[var(--paper-2)]'}`}>
              <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${report.hasAcroSig ? 'text-amber-500' : 'opacity-65'}`} />
              <div className="space-y-1">
                <div className="font-bold text-sm">{report.statusLabel}</div>
                <div className="opacity-75 text-[11px] leading-relaxed">
                  {report.hasAcroSig
                    ? 'Metadata and ByteRange bounds were detected, but PaperDesk does not verify PKCS#7 cryptographic signatures or certificate trust chains.'
                    : 'No embedded /Sig dictionary was found. Switch to "Add Visual Signature Stamp" to place an unverified visual signature image.'}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {[
                ['Signer / Author Tag', report.signerName || '—'],
                ['Signing Date Tag', report.signDate || '—'],
                ['SubFilter', report.subFilter || '—'],
                [
                  'ByteRange Bounds',
                  report.byteRangeCoversFile === true
                    ? 'Covers file length (not cryptographically verified)'
                    : report.byteRangeCoversFile === false
                      ? 'Ends before EOF (trailing bytes present)'
                      : '—',
                ],
                ['Cryptographic Check', 'Not performed (inspection only)'],
                ['Document SHA-256', report.sha256],
              ].map(([k, v]) => (
                <div key={k} className="p-2.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-0.5">
                  <div className="text-[10px] uppercase opacity-60 font-bold">{k}</div>
                  <div className="font-mono font-semibold break-all text-[11px]">{v}</div>
                </div>
              ))}
            </div>

            {report.certStrings.length > 0 && (
              <div className="p-3 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-1.5">
                <div className="text-[10px] uppercase opacity-65 font-bold">Raw Certificate / Issuer Strings</div>
                <div className="flex flex-wrap gap-1">
                  {report.certStrings.map((s, i) => (
                    <span key={i} className="px-2 py-0.5 rounded border border-[var(--edge)] bg-[var(--surface)] font-mono text-[10px]">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Signature Properties Popup Modal */}
          {sigModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setSigModalOpen(false)}>
              <div className="surface-paper w-full max-w-md rounded-2xl p-5 space-y-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between border-b border-[var(--edge)] pb-2.5">
                  <div className="font-extrabold text-sm inline-flex items-center gap-2 text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="w-4 h-4" /> Signature Field Metadata (Unverified)
                  </div>
                  <button type="button" onClick={() => setSigModalOpen(false)} className="p-1 rounded-lg hover:bg-black/5"><X className="w-4 h-4" /></button>
                </div>
                <div className="space-y-2 text-xs">
                  <div><strong>Status:</strong> Signature present, not verified</div>
                  <div><strong>Signer tag:</strong> {report.signerName || '—'}</div>
                  <div><strong>Date tag:</strong> {report.signDate || '—'}</div>
                  <div><strong>Reason tag:</strong> {report.reason || '—'}</div>
                  <div><strong>Location tag:</strong> {report.location || '—'}</div>
                  <div className="pt-1">
                    <div className="text-[10px] uppercase opacity-60 font-bold mb-1">Raw Certificate Strings</div>
                    <div className="max-h-36 overflow-y-auto p-2 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono text-[11px] space-y-0.5">
                      {report.certStrings.length > 0 ? report.certStrings.map((s, i) => <div key={i}>{s}</div>) : <div>SHA-256: {report.sha256}</div>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div className="space-y-3 p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
            <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-[11px]">
              Places a visual signature image and annotation metadata only. This does <strong>not</strong> create a cryptographic PKCS#7 digital signature.
            </div>
            <label className="block space-y-1"><span className="font-semibold">Signer Name</span><input value={signerName} onChange={(e) => setSignerName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]" /></label>
            <label className="block space-y-1"><span className="font-semibold">Signing Reason</span><input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]" /></label>
            <label className="block space-y-1"><span className="font-semibold">Location</span><input value={location} onChange={(e) => setLocation(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]" /></label>
            <div className="block space-y-1">
              <span className="font-semibold block">Stamp Placement Page</span>
              <CustomSelect
                value={targetPage}
                onChange={(v) => setTargetPage(v as 'first' | 'last')}
                aria-label="Stamp Placement Page"
                className="w-full"
                options={[
                  { value: 'last', label: 'Last Page (Bottom Right)' },
                  { value: 'first', label: 'First Page (Bottom Right)' },
                ]}
              />
            </div>
          </div>
          <div className="space-y-3 p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
            <div className="flex justify-between items-center">
              <span className="font-bold">Draw Your Signature</span>
              <button type="button" onClick={clearPad} className="btn-paper px-2.5 py-1 rounded-lg bg-[var(--surface)] font-semibold">Clear</button>
            </div>
            <canvas
              ref={sigCanvasRef}
              width={420}
              height={140}
              onPointerDown={startDraw}
              onPointerMove={moveDraw}
              onPointerUp={() => (drawingRef.current = false)}
              onPointerLeave={() => (drawingRef.current = false)}
              className="w-full h-36 rounded-xl border border-[var(--edge)] bg-white cursor-crosshair touch-none"
            />
            <button type="button" disabled={busy} onClick={exportVisualSignedPdf} className="btn-primary w-full py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-1.5">
              <Download className="w-4 h-4" /> {busy ? 'Applying Stamp...' : 'Export PDF with Visual Signature'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
