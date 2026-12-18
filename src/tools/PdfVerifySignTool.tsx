import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSearch,
  Info,
  KeyRound,
  PenTool,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Upload,
  X,
} from 'lucide-react';
import { getPdfJs } from '../lib/pdfWorker';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { inspectPdfSignatureBytes, PdfSigInspection } from '../lib/pdfCryptoGuard';
import type { PdfCryptoReport } from '../lib/pdfCryptoVerify';
import { CopyIconButton } from '../components/CopyIconButton';
import { CustomSelect } from '../components/CustomSelect';
import { useSlidingPill } from '../hooks/useSlidingPill';

interface SigBox {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

export default function PdfVerifySignTool({ initialFile }: { initialFile?: File | null }) {
  const [file, setFile] = useState<File | null>(null);
  const [rawBytes, setRawBytes] = useState<Uint8Array | null>(null);
  const [report, setReport] = useState<PdfSigInspection | null>(null);
  const [cryptoReport, setCryptoReport] = useState<PdfCryptoReport | null>(null);
  const [caFiles, setCaFiles] = useState<Array<{ name: string; bytes: Uint8Array }>>([]);
  const [tab, setTab] = useState<'inspect' | 'sign'>('inspect');
  const { containerRef: tabContainerRef, registerItem: registerTabItem, pillStyle: tabPillStyle } =
    useSlidingPill(tab, Boolean(report));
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

  const runVerification = async (
    bytes: Uint8Array,
    fileName: string,
    cas: Array<{ name: string; bytes: Uint8Array }>,
  ) => {
    const [inspected, pkiMod] = await Promise.all([
      inspectPdfSignatureBytes(bytes, fileName),
      import('../lib/pdfCryptoVerify'),
    ]);
    const trustedCerts = cas.length > 0 ? pkiMod.parseCertificatesFromBytes(cas) : [];
    const verified = await pkiMod.verifyPdfPkcs7Signatures(bytes, fileName, trustedCerts);
    setReport(inspected);
    setCryptoReport(verified);
  };

  const inspectPdf = async (f: File) => {
    setErrorMsg('');
    try {
      setFile(f);
      const bytes = new Uint8Array(await f.arrayBuffer());
      setRawBytes(bytes);
      await runVerification(bytes, f.name, caFiles);
      setPreviewPage(1);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to inspect PDF file.');
    }
  };

  const handleCaUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg('');
    try {
      const nextCas: Array<{ name: string; bytes: Uint8Array }> = [...caFiles];
      for (const f of Array.from(fileList)) {
        nextCas.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
      }
      setCaFiles(nextCas);
      if (rawBytes && file) {
        await runVerification(rawBytes, file.name, nextCas);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse Root CA certificate.');
    }
  };

  useEffect(() => {
    if (initialFile) inspectPdf(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  if (!report || !cryptoReport) {
    return (
      <div className="space-y-3">
        <label className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-12 cursor-pointer text-center min-h-[340px]">
          <ShieldCheck className="w-10 h-10 text-[var(--brand-accent)] mb-3" />
          <div className="text-base font-bold">Drop any PDF to Verify PKCS#7 Signatures or Add a Visual Stamp</div>
          <div className="text-xs opacity-65 mt-1 max-w-lg">
            Verifies CMS / PKCS#7 signature math, ByteRange SHA-256 integrity, X.509 certificate metadata, and optional custom Root CA chains locally via Web Crypto.
          </div>
          <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && inspectPdf(e.target.files[0])} />
        </label>
        {errorMsg && <p className="text-xs text-rose-500 font-semibold">{errorMsg}</p>}
      </div>
    );
  }

  const statusTone =
    cryptoReport.overallStatus === 'intact-trusted'
      ? {
          wrap: 'border-emerald-500/45 bg-emerald-500/10',
          icon: <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-emerald-500" />,
        }
      : cryptoReport.overallStatus === 'intact-untrusted'
        ? {
            wrap: 'border-sky-500/45 bg-sky-500/10',
            icon: <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-sky-500" />,
          }
        : cryptoReport.overallStatus === 'modified-after-sign'
          ? {
              wrap: 'border-amber-500/45 bg-amber-500/10',
              icon: <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-500" />,
            }
          : cryptoReport.overallStatus === 'tampered'
            ? {
                wrap: 'border-rose-500/50 bg-rose-500/10',
                icon: <ShieldX className="w-5 h-5 shrink-0 mt-0.5 text-rose-500" />,
              }
            : {
                wrap: 'border-[var(--edge)] bg-[var(--paper-2)]',
                icon: <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 opacity-65" />,
              };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--edge)]">
        <div
          ref={tabContainerRef}
          className="relative inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]"
        >
          <div
            aria-hidden="true"
            style={tabPillStyle}
            className="sliding-pill rounded-lg bg-[var(--brand-accent)]/15 border border-[var(--brand-accent)]/60"
          />
          <button
            ref={registerTabItem('inspect')}
            type="button"
            onClick={() => setTab('inspect')}
            className={`relative z-10 px-3.5 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 transition-colors ${
              tab === 'inspect' ? 'text-[var(--brand-accent)]' : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
            }`}
          >
            <FileSearch className="w-3.5 h-3.5" /> Cryptographic Verifier
          </button>
          <button
            ref={registerTabItem('sign')}
            type="button"
            onClick={() => setTab('sign')}
            className={`relative z-10 px-3.5 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 transition-colors ${
              tab === 'sign' ? 'text-[var(--brand-accent)]' : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
            }`}
          >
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
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_370px] gap-4 items-start">
          {/* PDF Page Viewer with Signature Field Marker */}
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
            <div className="rounded-2xl border border-[var(--edge)] bg-[#0c0c0e] p-4 flex justify-center overflow-auto min-h-[460px] max-h-[75vh]">
              {pageImageUrl && (
                <div className="relative inline-block shadow-2xl">
                  <img src={pageImageUrl} alt="PDF Page" className="max-h-[68vh] w-auto block rounded" />
                  {(report.hasAcroSig || cryptoReport.signatures.length > 0) &&
                    sigBoxes.map((b, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSigModalOpen(true)}
                        title={cryptoReport.headline}
                        style={{
                          left: `${b.xPct}%`,
                          top: `${b.yPct}%`,
                          width: `${Math.max(b.wPct, 18)}%`,
                          height: `${Math.max(b.hPct, 8)}%`,
                        }}
                        className="group absolute rounded border border-sky-400/80 bg-sky-500/10 hover:bg-sky-500/20 transition cursor-pointer"
                      >
                        <span className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-sky-500 text-[#0c0c0e] shadow flex items-center justify-center">
                          <Info className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Cryptographic Verification Panel */}
          <div className="space-y-3">
            <div className={`p-4 rounded-2xl border flex items-start gap-3 ${statusTone.wrap}`}>
              {statusTone.icon}
              <div className="space-y-1">
                <div className="font-bold text-sm">{cryptoReport.headline}</div>
                <div className="opacity-80 text-[11px] leading-relaxed">
                  {cryptoReport.signatures.length > 0
                    ? `${cryptoReport.signatures.length} embedded CMS/PKCS#7 signature(s) inspected locally via Web Crypto.`
                    : 'No embedded /ByteRange signature dictionary found. Switch to "Add Visual Signature Stamp" to place an unverified visual signature image.'}
                </div>
              </div>
            </div>

            {/* 3-Part Cryptographic Report Card */}
            <div className="p-3 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-2">
              <div className="text-[10px] uppercase opacity-60 font-bold">3-Part Cryptographic Verification</div>
              <div className="p-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]">
                <div className="text-[10px] font-bold uppercase opacity-60">1. Document Integrity (ByteRange)</div>
                <div className="font-medium text-[11px] mt-0.5">{cryptoReport.integritySummary}</div>
              </div>
              <div className="p-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]">
                <div className="text-[10px] font-bold uppercase opacity-60">2. PKCS#7 / CMS Signature Math</div>
                <div className="font-medium text-[11px] mt-0.5">{cryptoReport.mathSummary}</div>
              </div>
              <div className="p-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]">
                <div className="text-[10px] font-bold uppercase opacity-60">3. X.509 Certificate Trust Chain</div>
                <div className="font-medium text-[11px] mt-0.5">{cryptoReport.trustSummary}</div>
              </div>
            </div>

            {/* Optional Root / Intermediate CA Upload */}
            <div className="p-3 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[11px] inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
                  Root / CA Trust Store (.pem / .cer)
                </span>
                {caFiles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCaFiles([]);
                      if (rawBytes && file) void runVerification(rawBytes, file.name, []);
                    }}
                    className="text-[10px] text-rose-500 font-semibold hover:underline"
                  >
                    Clear CAs
                  </button>
                )}
              </div>
              <label className="btn-paper w-full py-2 px-3 rounded-xl bg-[var(--surface)] cursor-pointer inline-flex items-center justify-center gap-1.5 font-semibold text-[11px]">
                <Upload className="w-3.5 h-3.5" />
                {caFiles.length > 0
                  ? `${caFiles.length} CA Cert Loaded (${caFiles.map((c) => c.name).join(', ')})`
                  : 'Verify Against Root/CA Certificate (.pem / .cer)'}
                <input
                  type="file"
                  accept=".pem,.cer,.crt,.der"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleCaUpload(e.target.files)}
                />
              </label>
            </div>

            {/* Per-Signature X.509 Details */}
            {cryptoReport.signatures.map((sig) => (
              <div key={sig.index} className="p-3 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs">Signature #{sig.index} ({sig.subFilter || 'CMS'})</span>
                  <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${sig.signatureMathValid ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/15 text-rose-500'}`}>
                    {sig.signatureMathValid ? 'Math OK' : 'Math Failed'}
                  </span>
                </div>
                {sig.cert && (
                  <div className="space-y-1 text-[11px]">
                    <div><span className="opacity-65">Subject CN:</span> <strong>{sig.cert.commonName || sig.signerTag || '—'}</strong></div>
                    {sig.cert.organization && <div><span className="opacity-65">Org:</span> {sig.cert.organization}</div>}
                    <div><span className="opacity-65">Issuer:</span> {sig.cert.issuerCn || sig.cert.issuerOrg || '—'}</div>
                    <div><span className="opacity-65">Algorithm:</span> <span className="font-mono">{sig.cert.signatureAlgorithm}</span></div>
                    <div>
                      <span className="opacity-65">Validity:</span>{' '}
                      <span className="font-mono">{sig.cert.validFrom.slice(0, 10)} → {sig.cert.validTo.slice(0, 10)}</span>
                      {sig.cert.isExpiredNow && <span className="ml-1.5 text-rose-500 font-bold">(Expired)</span>}
                    </div>
                  </div>
                )}
                {!sig.cert && (
                  <div className="text-[11px] opacity-75">Signer Tag: {sig.signerTag || report.signerName || '—'}</div>
                )}
                {sig.errorMessage && (
                  <div className="text-[11px] text-rose-500 font-semibold">{sig.errorMessage}</div>
                )}
              </div>
            ))}

            <div className="p-2.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[10px] uppercase opacity-60 font-bold">Document SHA-256</div>
                <CopyIconButton text={cryptoReport.sha256} label="Copy" copiedLabel="Copied" ariaLabel="Copy Document SHA-256" />
              </div>
              <div className="font-mono font-semibold break-all text-[11px]">{cryptoReport.sha256}</div>
            </div>
          </div>

          {/* Signature Properties Popup Modal */}
          {sigModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setSigModalOpen(false)}>
              <div className="surface-paper w-full max-w-md rounded-2xl p-5 space-y-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between border-b border-[var(--edge)] pb-2.5">
                  <div className="font-extrabold text-sm inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[var(--brand-accent)]" /> {cryptoReport.headline}
                  </div>
                  <button type="button" onClick={() => setSigModalOpen(false)} className="p-1 rounded-lg hover:bg-black/5"><X className="w-4 h-4" /></button>
                </div>
                <div className="space-y-2 text-xs">
                  <div><strong>Integrity:</strong> {cryptoReport.integritySummary}</div>
                  <div><strong>Signature Math:</strong> {cryptoReport.mathSummary}</div>
                  <div><strong>Trust Chain:</strong> {cryptoReport.trustSummary}</div>
                  <div><strong>Signer tag:</strong> {report.signerName || '—'}</div>
                  <div><strong>Reason tag:</strong> {report.reason || '—'}</div>
                  <div><strong>Location tag:</strong> {report.location || '—'}</div>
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
