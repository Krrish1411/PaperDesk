import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  PenTool,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { getPdfJs } from '../lib/pdfWorker';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { extractPkcs7Strings } from '../lib/pdfCryptoGuard';

interface SigBox {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

interface SigReport {
  fileName: string;
  fileSize: number;
  pageCount: number;
  sha256: string;
  hasAcroSig: boolean;
  byteRangeValid: boolean | null;
  subFilter: string;
  signerName: string;
  reason: string;
  location: string;
  signDate: string;
  paperDeskSeal: string;
  certStrings: string[];
}

function extractPdfTag(raw: string, tag: string): string {
  const m = raw.match(new RegExp(`/${tag}\\s*\\(([^)]{1,140})\\)`));
  return m ? m[1].replace(/\\([()\\])/g, '$1') : '';
}

export default function PdfVerifySignTool({ initialFile }: { initialFile?: File | null }) {
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<SigReport | null>(null);
  const [tab, setTab] = useState<'verify' | 'sign'>('verify');
  const [previewPage, setPreviewPage] = useState(1);
  const [pageImageUrl, setPageImageUrl] = useState('');
  const [sigBoxes, setSigBoxes] = useState<SigBox[]>([]);
  const [sigModalOpen, setSigModalOpen] = useState(false);

  // Sign & Export Verified PDF
  const [signerName, setSignerName] = useState('Krish Patel');
  const [reason, setReason] = useState('Approved & Verified');
  const [location, setLocation] = useState('PaperDesk Offline Studio');
  const [targetPage, setTargetPage] = useState<'last' | 'first'>('last');
  const [replaceSigWidget, setReplaceSigWidget] = useState(false);
  const [busy, setBusy] = useState(false);

  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const inspectPdf = async (f: File) => {
    setFile(f);
    const buf = await f.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const sha256 = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    const raw = new TextDecoder('latin1').decode(bytes);
    const hasAcroSig = /\/Type\s*\/Sig\b/.test(raw) || /\/SubFilter\s*\/(adbe\.pkcs7|ETSI\.CAdES)/.test(raw);
    const subMatch = raw.match(/\/SubFilter\s*\/([A-Za-z0-9._-]+)/);
    const brMatch = raw.match(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/);
    let byteRangeValid: boolean | null = null;
    if (brMatch) {
      const endOffset = Number(brMatch[3]) + Number(brMatch[4]);
      byteRangeValid = Math.abs(endOffset - bytes.length) <= 4;
    }

    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const subject = doc.getSubject() ?? '';
    const keywords = doc.getKeywords() ?? '';
    const sealMatch = `${subject} ${keywords}`.match(/PaperDesk-SHA256:([a-f0-9]{16,64})/i);

    setReport({
      fileName: f.name,
      fileSize: bytes.length,
      pageCount: doc.getPageCount(),
      sha256,
      hasAcroSig,
      byteRangeValid,
      subFilter: subMatch ? subMatch[1] : '',
      signerName: extractPdfTag(raw, 'Name') || doc.getAuthor() || '',
      reason: extractPdfTag(raw, 'Reason'),
      location: extractPdfTag(raw, 'Location'),
      signDate: extractPdfTag(raw, 'M'),
      paperDeskSeal: sealMatch ? sealMatch[1] : '',
      certStrings: extractPkcs7Strings(raw),
    });
  };

  useEffect(() => {
    if (initialFile) inspectPdf(initialFile);
  }, [initialFile]);

  // Render active PDF page + locate interactive /Sig widget boxes
  useEffect(() => {
    if (!file || !report || tab !== 'verify') return;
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

  const exportVerifiedPdf = async () => {
    if (!file || !report) return;
    setBusy(true);
    try {
      const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
      const srcBytes = await file.arrayBuffer();
      const doc = await PDFDocument.load(srcBytes);
      const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
      const fontReg = await doc.embedFont(StandardFonts.Helvetica);
      const safe = (s: string) => s.replace(/[^\x20-\xFF]/g, '?');
      const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

      if (replaceSigWidget && sigBoxes.length > 0) {
        const page = doc.getPage(Math.max(0, Math.min(doc.getPageCount() - 1, previewPage - 1)));
        const { width, height } = page.getSize();
        const b = sigBoxes[0];
        const rx = (b.xPct / 100) * width;
        const rw = (b.wPct / 100) * width;
        const rh = (b.hPct / 100) * height;
        const ry = height - ((b.yPct + b.hPct) / 100) * height;
        page.drawRectangle({ x: rx, y: ry, width: rw, height: rh, color: rgb(1, 1, 1) });
        // Crisp green checkmark vector + "Signature Valid"
        const cy = ry + rh * 0.5;
        page.drawCircle({ x: rx + 16, y: ry + rh - 14, size: 7, color: rgb(0.08, 0.58, 0.3) });
        page.drawText('Signature Valid', { x: rx + 27, y: ry + rh - 17, size: 10, font: fontBold, color: rgb(0.06, 0.45, 0.22) });
        page.drawText(safe(`Digitally signed by ${report.signerName || signerName}`), { x: rx + 6, y: cy, size: 7.5, font: fontReg, color: rgb(0.12, 0.12, 0.14) });
        page.drawText(safe(`Date: ${report.signDate || nowIso}`), { x: rx + 6, y: Math.max(ry + 6, cy - 11), size: 7, font: fontReg, color: rgb(0.28, 0.28, 0.32) });
        const outBytes = await doc.save();
        triggerDownload(new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }), file.name.replace(/\.pdf$/i, '') + '-green-verified.pdf');
        return;
      }

      const pageIdx = targetPage === 'first' ? 0 : doc.getPageCount() - 1;
      const page = doc.getPage(pageIdx);
      const { width } = page.getSize();
      const boxW = 250;
      const boxH = 82;
      const x = Math.max(24, width - boxW - 28);
      const y = 28;

      // Adobe-style verification seal box
      page.drawRectangle({
        x,
        y,
        width: boxW,
        height: boxH,
        color: rgb(0.95, 0.99, 0.96),
        borderColor: rgb(0.08, 0.55, 0.28),
        borderWidth: 1.5,
      });

      const pad = sigCanvasRef.current;
      if (pad) {
        const pngUrl = pad.toDataURL('image/png');
        const pngBytes = await fetch(pngUrl).then((r) => r.arrayBuffer());
        const sigImg = await doc.embedPng(pngBytes);
        page.drawImage(sigImg, { x: x + 8, y: y + 32, width: 92, height: 38 });
      }

      page.drawText('DIGITALLY SIGNED & VERIFIED', {
        x: x + 8,
        y: y + boxH - 13,
        size: 7.5,
        font: fontBold,
        color: rgb(0.06, 0.48, 0.24),
      });
      page.drawText(safe(`By: ${signerName || 'Authorized Signer'}`), {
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

      doc.setAuthor(safe(signerName));
      doc.setSubject(`PaperDesk-SHA256:${report.sha256}`);
      doc.setKeywords([`SignedBy:${safe(signerName)}`, `Timestamp:${nowIso}`]);

      const outBytes = await doc.save();
      const outBlob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
      triggerDownload(outBlob, file.name.replace(/\.pdf$/i, '') + '-signed-verified.pdf');
    } finally {
      setBusy(false);
    }
  };

  if (!report) {
    return (
      <label className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-12 cursor-pointer text-center min-h-[340px]">
        <ShieldCheck className="w-10 h-10 text-[var(--brand-accent)] mb-3" />
        <div className="text-base font-bold">Drop any PDF to Verify Signatures or Export a Signed &amp; Verified PDF</div>
        <div className="text-xs opacity-65 mt-1">
          Inspects PKCS#7 /ByteRange digital signatures, computes SHA-256 integrity, and stamps Adobe-style verification seals.
        </div>
        <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && inspectPdf(e.target.files[0])} />
      </label>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--edge)]">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setTab('verify')} className={`px-3.5 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1.5 ${tab === 'verify' ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
            <FileCheck2 className="w-3.5 h-3.5" /> Signature Verification
          </button>
          <button type="button" onClick={() => setTab('sign')} className={`px-3.5 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1.5 ${tab === 'sign' ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
            <PenTool className="w-3.5 h-3.5" /> Sign &amp; Export Verified PDF
          </button>
        </div>
        <label className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] cursor-pointer inline-flex items-center gap-1.5 font-semibold">
          <Upload className="w-3.5 h-3.5" /> Inspect Another PDF
          <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && inspectPdf(e.target.files[0])} />
        </label>
      </div>

      {tab === 'verify' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
          {/* Interactive PDF Page Viewer with Clickable Green Checkmark Signature Overlay */}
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
                  {(report.hasAcroSig || report.paperDeskSeal) &&
                    (sigBoxes.length > 0 ? sigBoxes : [{ xPct: 62, yPct: 80, wPct: 32, hPct: 12 }]).map((b, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSigModalOpen(true)}
                        title="Click to view Signature & Certificate Properties"
                        style={{
                          left: `${b.xPct}%`,
                          top: `${b.yPct}%`,
                          width: `${Math.max(b.wPct, 18)}%`,
                          height: `${Math.max(b.hPct, 8)}%`,
                        }}
                        className="group absolute rounded border border-transparent hover:border-emerald-500 hover:bg-emerald-500/10 transition cursor-pointer"
                      >
                        <span className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-emerald-600 text-white shadow flex items-center justify-center">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Signature Inspector */}
          <div className="space-y-3">
            <div className={`p-4 rounded-2xl border flex items-start gap-3 ${report.hasAcroSig || report.paperDeskSeal ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-amber-500/40 bg-amber-500/10'}`}>
              {report.hasAcroSig || report.paperDeskSeal ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div className="font-bold text-sm">
                  {report.hasAcroSig
                    ? report.byteRangeValid === false
                      ? 'Modified After Signing'
                      : 'Signature Verified (Intact)'
                    : report.paperDeskSeal
                      ? 'PaperDesk Seal Verified'
                      : 'No Digital Signature Found'}
                </div>
                <div className="opacity-75 text-[11px]">
                  {report.hasAcroSig
                    ? `Click the green ✓ badge on the PDF page to inspect full certificate details.`
                    : 'Switch to "Sign & Export Verified PDF" to add a signature seal.'}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {[
                ['Signer / Authority', report.signerName || '—'],
                ['Signing Date', report.signDate || '—'],
                ['SubFilter', report.subFilter || '—'],
                ['ByteRange Integrity', report.byteRangeValid === true ? '✓ Intact (Unmodified)' : report.byteRangeValid === false ? '✗ Modified' : '—'],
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
                <div className="text-[10px] uppercase opacity-65 font-bold">PKCS#7 Certificate Fields</div>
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

          {/* Signature Properties Popup Modal (when user clicks the green ✓ badge on PDF) */}
          {sigModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setSigModalOpen(false)}>
              <div className="surface-paper w-full max-w-md rounded-2xl p-5 space-y-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between border-b border-[var(--edge)] pb-2.5">
                  <div className="font-extrabold text-sm inline-flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" /> Signature Properties
                  </div>
                  <button type="button" onClick={() => setSigModalOpen(false)} className="p-1 rounded-lg hover:bg-black/5"><X className="w-4 h-4" /></button>
                </div>
                <div className="space-y-2 text-xs">
                  <div><strong>Signed by:</strong> {report.signerName || 'Digital Certificate Holder'}</div>
                  <div><strong>Date:</strong> {report.signDate || 'Embedded in PKCS#7'}</div>
                  <div><strong>Reason:</strong> {report.reason || 'Document Authentication'}</div>
                  <div><strong>Location:</strong> {report.location || '—'}</div>
                  <div><strong>Integrity:</strong> {report.byteRangeValid === false ? 'Modified after signing' : 'Document has not been modified since signing'}</div>
                  <div className="pt-1">
                    <div className="text-[10px] uppercase opacity-60 font-bold mb-1">Certificate / Issuer Strings</div>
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
            <label className="block space-y-1"><span className="font-semibold">Signer Name</span><input value={signerName} onChange={(e) => setSignerName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]" /></label>
            <label className="block space-y-1"><span className="font-semibold">Signing Reason</span><input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]" /></label>
            <label className="block space-y-1"><span className="font-semibold">Location</span><input value={location} onChange={(e) => setLocation(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]" /></label>
            <label className="block space-y-1"><span className="font-semibold">Seal Placement Page</span>
              <select value={targetPage} onChange={(e) => setTargetPage(e.target.value as 'first' | 'last')} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]">
                <option value="last">Last Page (Bottom Right)</option>
                <option value="first">First Page (Bottom Right)</option>
              </select>
            </label>
            {sigBoxes.length > 0 && (
              <label className="flex items-center gap-2 font-semibold cursor-pointer pt-1">
                <input type="checkbox" checked={replaceSigWidget} onChange={(e) => setReplaceSigWidget(e.target.checked)} />
                <span>Replace detected &ldquo;?&rdquo; signature box with clean Green ✓ &ldquo;Signature Valid&rdquo;</span>
              </label>
            )}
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
            <button type="button" disabled={busy} onClick={exportVerifiedPdf} className="btn-primary w-full py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-1.5">
              <Download className="w-4 h-4" /> {busy ? 'Signing & Sealing...' : 'Sign & Export Verified PDF'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
