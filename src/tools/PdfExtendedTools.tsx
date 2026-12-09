import { useState } from 'react';
import { Download, Loader2, Upload } from 'lucide-react';
import { getPdfJs } from '../lib/pdfWorker';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { PdfSinglePagePreview } from '../components/PdfPagePreviews';

export type PdfExtMode =
  | 'compress'
  | 'page-numbers'
  | 'protect'
  | 'unlock'
  | 'crop'
  | 'flatten'
  | 'redact'
  | 'nup'
  | 'compare';

export default function PdfExtendedTools({ mode }: { mode: PdfExtMode }) {
  const [file, setFile] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [quality, setQuality] = useState(65);
  const [password, setPassword] = useState('');
  const [cropMargin, setCropMargin] = useState(24);
  const [nupCount, setNupCount] = useState<2 | 4>(2);
  const [redactText, setRedactText] = useState('CONFIDENTIAL');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [comparePreviews, setComparePreviews] = useState<{ a: string; b: string; diff: string } | null>(null);

  const runCompress = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const pdfjs = await getPdfJs();
      const { PDFDocument } = await import('pdf-lib');
      const src = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const out = await PDFDocument.create();
      for (let p = 1; p <= src.numPages; p++) {
        const page = await src.getPage(p);
        const vp = page.getViewport({ scale: 1.35 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
        const jpgBytes = await fetch(canvas.toDataURL('image/jpeg', quality / 100)).then((r) => r.arrayBuffer());
        const img = await out.embedJpg(jpgBytes);
        const pdfPage = out.addPage([vp.width, vp.height]);
        pdfPage.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      }
      const saved = await out.save();
      const blob = new Blob([new Uint8Array(saved)], { type: 'application/pdf' });
      triggerDownload(blob, file.name.replace(/\.pdf$/i, '') + '_compressed.pdf');
      setMsg(`Compressed ${(file.size / 1024).toFixed(0)} KB → ${(blob.size / 1024).toFixed(0)} KB`);
    } finally {
      setBusy(false);
    }
  };

  const runPageNumbers = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      pages.forEach((p, idx) => {
        const { width } = p.getSize();
        const label = `Page ${idx + 1} of ${pages.length}`;
        p.drawText(label, { x: width / 2 - 28, y: 18, size: 10, font, color: rgb(0.35, 0.35, 0.4) });
      });
      const saved = await doc.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'numbered.pdf');
      setMsg(`Added page numbers to ${pages.length} pages.`);
    } finally {
      setBusy(false);
    }
  };

  const runProtectVault = async () => {
    if (!file || !password) return;
    setBusy(true);
    try {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
      const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await file.arrayBuffer()));
      const b64 = (arr: Uint8Array) => btoa(String.fromCharCode(...arr));
      const html = `<!doctype html><html><body style="font-family:system-ui;max-width:460px;margin:80px auto;text-align:center;">
<h2>Protected PDF Vault</h2><p>${file.name}</p>
<input id="p" type="password" placeholder="Enter password" style="padding:10px;width:100%;margin-bottom:10px;"/>
<button onclick="openPdf()" style="padding:10px 20px;background:#4f46e5;color:#fff;border:0;border-radius:8px;cursor:pointer;">Unlock PDF</button>
<p id="err" style="color:red"></p>
<script>
const S="${b64(salt)}",I="${b64(iv)}",D="${b64(cipher)}";
const dec=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function openPdf(){try{const pw=document.getElementById('p').value;const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:dec(S),iterations:120000,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['decrypt']);const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:dec(I)},k,dec(D));const url=URL.createObjectURL(new Blob([plain],{type:'application/pdf'}));location.href=url;}catch{document.getElementById('err').textContent='Incorrect password';}}
</script></body></html>`;
      triggerDownload(new Blob([html], { type: 'text/html' }), file.name.replace(/\.pdf$/i, '') + '_protected.html');
      setMsg('Exported AES-256 self-decrypting PDF Vault (.html).');
    } finally {
      setBusy(false);
    }
  };

  const runUnlock = async () => {
    if (!file) return;
    setBusy(true);
    setMsg('');
    try {
      const pdfjs = await getPdfJs();
      const { PDFDocument } = await import('pdf-lib');
      const src = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), password }).promise;
      const out = await PDFDocument.create();
      for (let p = 1; p <= src.numPages; p++) {
        const page = await src.getPage(p);
        const vp = page.getViewport({ scale: 1.8 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
        const png = await fetch(canvas.toDataURL('image/png')).then((r) => r.arrayBuffer());
        const img = await out.embedPng(png);
        const np = out.addPage([vp.width, vp.height]);
        np.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      }
      const saved = await out.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'unlocked.pdf');
      setMsg('Saved unlocked PDF.');
    } catch {
      setMsg('Incorrect password or unsupported encryption.');
    } finally {
      setBusy(false);
    }
  };

  const runCrop = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(await file.arrayBuffer());
      doc.getPages().forEach((p) => {
        const { width, height } = p.getSize();
        p.setCropBox(cropMargin, cropMargin, Math.max(50, width - cropMargin * 2), Math.max(50, height - cropMargin * 2));
      });
      const saved = await doc.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'cropped.pdf');
      setMsg(`Cropped ${cropMargin}pt from all edges.`);
    } finally {
      setBusy(false);
    }
  };

  const runFlatten = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(await file.arrayBuffer());
      doc.getForm().flatten();
      const saved = await doc.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'flattened.pdf');
      setMsg('Flattened all form fields.');
    } catch {
      setMsg('No interactive AcroForm fields found (or already flat).');
    } finally {
      setBusy(false);
    }
  };

  const runRedact = async () => {
    if (!file || !redactText.trim()) return;
    setBusy(true);
    try {
      const pdfjs = await getPdfJs();
      const { PDFDocument } = await import('pdf-lib');
      const src = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const out = await PDFDocument.create();
      const needle = redactText.trim().toLowerCase();
      let hits = 0;

      for (let p = 1; p <= src.numPages; p++) {
        const page = await src.getPage(p);
        const vp = page.getViewport({ scale: 1.6 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext('2d')!;
        await page.render({ canvasContext: ctx, viewport: vp }).promise;

        const textContent = await page.getTextContent();
        ctx.fillStyle = '#000000';
        for (const item of textContent.items) {
          if ('str' in item && item.str.toLowerCase().includes(needle)) {
            hits++;
            const [x, y] = vp.convertToViewportPoint(item.transform[4], item.transform[5]);
            const w = (item.width || 60) * 1.6;
            const h = 16 * 1.6;
            ctx.fillRect(x - 2, y - h + 4, w + 4, h + 4);
          }
        }
        const png = await fetch(canvas.toDataURL('image/png')).then((r) => r.arrayBuffer());
        const img = await out.embedPng(png);
        const np = out.addPage([vp.width, vp.height]);
        np.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      }
      const saved = await out.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), 'redacted.pdf');
      setMsg(`Permanently rasterized & blacked out ${hits} match(es).`);
    } finally {
      setBusy(false);
    }
  };

  const runNup = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const src = await PDFDocument.load(await file.arrayBuffer());
      const out = await PDFDocument.create();
      const indices = src.getPageIndices();
      const sheetW = 842;
      const sheetH = 595;
      const cols = 2;
      const rows = nupCount === 4 ? 2 : 1;

      for (let i = 0; i < indices.length; i += nupCount) {
        const slice = indices.slice(i, i + nupCount);
        const embedded = await out.embedPages(slice.map((idx) => src.getPage(idx)));
        const sheet = out.addPage([sheetW, sheetH]);
        embedded.forEach((ep, pos) => {
          const col = pos % cols;
          const row = Math.floor(pos / cols);
          const cellW = sheetW / cols;
          const cellH = sheetH / rows;
          const scale = Math.min((cellW - 20) / ep.width, (cellH - 20) / ep.height);
          const w = ep.width * scale;
          const h = ep.height * scale;
          const x = col * cellW + (cellW - w) / 2;
          const y = sheetH - (row + 1) * cellH + (cellH - h) / 2;
          sheet.drawPage(ep, { x, y, width: w, height: h });
        });
      }
      const saved = await out.save();
      triggerDownload(new Blob([new Uint8Array(saved)], { type: 'application/pdf' }), `${nupCount}up.pdf`);
      setMsg(`Created ${nupCount}-up booklet.`);
    } finally {
      setBusy(false);
    }
  };

  const runCompare = async () => {
    if (!file || !fileB) return;
    setBusy(true);
    try {
      const pdfjs = await getPdfJs();
      const renderPage1 = async (f: File) => {
        const doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
        const page = await doc.getPage(1);
        const vp = page.getViewport({ scale: 1.1 });
        const c = document.createElement('canvas');
        c.width = vp.width;
        c.height = vp.height;
        await page.render({ canvasContext: c.getContext('2d')!, viewport: vp }).promise;
        return c;
      };
      const [ca, cb] = await Promise.all([renderPage1(file), renderPage1(fileB)]);
      const w = Math.min(ca.width, cb.width);
      const h = Math.min(ca.height, cb.height);
      const da = ca.getContext('2d')!.getImageData(0, 0, w, h);
      const db = cb.getContext('2d')!.getImageData(0, 0, w, h);
      const diffCanvas = document.createElement('canvas');
      diffCanvas.width = w;
      diffCanvas.height = h;
      const dctx = diffCanvas.getContext('2d')!;
      const out = dctx.createImageData(w, h);
      for (let i = 0; i < da.data.length; i += 4) {
        const delta = Math.abs(da.data[i] - db.data[i]) + Math.abs(da.data[i + 1] - db.data[i + 1]) + Math.abs(da.data[i + 2] - db.data[i + 2]);
        if (delta > 30) {
          out.data[i] = 244; out.data[i + 1] = 63; out.data[i + 2] = 94; out.data[i + 3] = 255;
        } else {
          out.data[i] = da.data[i]; out.data[i + 1] = da.data[i + 1]; out.data[i + 2] = da.data[i + 2]; out.data[i + 3] = 100;
        }
      }
      dctx.putImageData(out, 0, 0);
      setComparePreviews({ a: ca.toDataURL(), b: cb.toDataURL(), diff: diffCanvas.toDataURL() });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-6 cursor-pointer transition">
        <Upload className="w-6 h-6 text-rose-400 mb-1.5" />
        <span className="text-sm font-medium">{file ? file.name : 'Select Primary PDF'}</span>
        <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} />
      </label>

      {mode === 'compare' && (
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-5 cursor-pointer transition">
          <Upload className="w-5 h-5 text-indigo-400 mb-1" />
          <span className="text-sm font-medium">{fileB ? fileB.name : 'Select Second PDF to Compare'}</span>
          <input type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && setFileB(e.target.files[0])} />
        </label>
      )}

      {mode === 'compress' && (
        <div className="flex items-center gap-4">
          <span>JPEG Quality ({quality}%)</span>
          <input type="range" min={25} max={92} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-48 accent-indigo-500" />
          <button disabled={busy || !file} onClick={runCompress} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">
            {busy ? <Loader2 className="w-4 h-4 animate-spin inline mr-1" /> : <Download className="w-4 h-4 inline mr-1" />} Compress PDF
          </button>
        </div>
      )}

      {mode === 'page-numbers' && (
        <button disabled={busy || !file} onClick={runPageNumbers} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">Stamp Page Numbers</button>
      )}

      {(mode === 'protect' || mode === 'unlock') && (
        <div className="flex flex-wrap gap-2 max-w-md">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="PDF Password" className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
          <button disabled={busy || !file} onClick={mode === 'protect' ? runProtectVault : runUnlock} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">
            {mode === 'protect' ? 'Create AES Vault' : 'Unlock PDF'}
          </button>
        </div>
      )}

      {mode === 'crop' && (
        <div className="flex items-center gap-3">
          <span>Trim Margin (pt):</span>
          <input type="number" value={cropMargin} onChange={(e) => setCropMargin(Number(e.target.value))} className="w-24 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" />
          <button disabled={busy || !file} onClick={runCrop} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">Crop All Pages</button>
        </div>
      )}

      {mode === 'flatten' && (
        <button disabled={busy || !file} onClick={runFlatten} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">Flatten Form Fields</button>
      )}

      {mode === 'redact' && (
        <div className="flex flex-wrap gap-2 max-w-md">
          <input value={redactText} onChange={(e) => setRedactText(e.target.value)} placeholder="Phrase to permanently black out" className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
          <button disabled={busy || !file} onClick={runRedact} className="px-4 py-2 rounded-xl bg-rose-600 text-white font-medium disabled:opacity-40">Redact &amp; Flatten</button>
        </div>
      )}

      {mode === 'nup' && (
        <div className="flex items-center gap-3">
          <select value={nupCount} onChange={(e) => setNupCount(Number(e.target.value) as 2 | 4)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2">
            <option value={2}>2 Pages per Sheet</option>
            <option value={4}>4 Pages per Sheet</option>
          </select>
          <button disabled={busy || !file} onClick={runNup} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">Build N-Up PDF</button>
        </div>
      )}

      {mode === 'compare' && (
        <div className="space-y-4">
          <button disabled={busy || !file || !fileB} onClick={runCompare} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">Compare Page 1 Pixel Diff</button>
          {comparePreviews && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div><div className="mb-1 font-semibold">PDF A</div><img src={comparePreviews.a} className="rounded border" /></div>
              <div><div className="mb-1 font-semibold">PDF B</div><img src={comparePreviews.b} className="rounded border" /></div>
              <div><div className="mb-1 font-semibold text-rose-400">Diff Overlay</div><img src={comparePreviews.diff} className="rounded border" /></div>
            </div>
          )}
        </div>
      )}

      {file && mode !== 'compare' && (
        <div className="pt-2 flex flex-col items-start gap-1.5">
          <div className="text-[11px] font-bold text-zinc-500">Live Page 1 Preview</div>
          <PdfSinglePagePreview
            file={file}
            pageNumber={1}
            scale={0.62}
            overlay={
              mode === 'crop' ? (
                <div
                  className="absolute border-2 border-dashed border-rose-500 bg-rose-500/10 pointer-events-none"
                  style={{
                    inset: `${Math.min(40, Math.round(cropMargin / 4))}px`,
                  }}
                />
              ) : mode === 'page-numbers' ? (
                <div className="absolute bottom-2 inset-x-0 text-center pointer-events-none">
                  <span className="px-2 py-0.5 rounded bg-indigo-600/90 text-white text-[10px] font-mono">
                    Page 1 of N
                  </span>
                </div>
              ) : undefined
            }
          />
        </div>
      )}

      {msg && <p className="text-emerald-500 font-medium">{msg}</p>}
    </div>
  );
}
