import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileArchive,
  Loader2,
  LockKeyhole,
  Play,
  RotateCcw,
  ScanText,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import {
  ToolDropzone,
  ToolSectionCard,
  ToolSplitLayout,
  ToolStageLayout,
} from '../components/ToolWorkspace';

export type ImageSecMode = 'ocr' | 'exif-strip' | 'zip' | 'encrypt' | 'pomodoro';

const MAX_ZIP_ENTRIES = 500;
const MAX_ZIP_UNCOMPRESSED_BYTES = 250 * 1024 * 1024; // 250 MB safety cap for 8 GB RAM tabs

export function sanitizeZipEntryName(rawName: string): string {
  const parts = rawName
    .replace(/\\/g, '/')
    .split('/')
    .filter((seg) => seg && seg !== '.' && seg !== '..');
  return parts.join('/') || 'unnamed_file';
}

export default function ImageOcrZipTools({
  mode,
  initialFile,
}: {
  mode: ImageSecMode;
  initialFile?: File | null;
}) {
  const [busy, setBusy] = useState(false);
  const [ocrText, setOcrText] = useState('');
  const [ocrImgPreview, setOcrImgPreview] = useState('');
  const [copiedOcr, setCopiedOcr] = useState(false);
  const [zipFiles, setZipFiles] = useState<File[]>([]);
  const [extractedList, setExtractedList] = useState<{ name: string; blob: Blob }[]>([]);
  const [encFile, setEncFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');

  // Pomodoro state
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running || mode !== 'pomodoro') return;
    const id = setInterval(() => {
      setSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [running, mode]);

  useEffect(() => {
    return () => {
      if (ocrImgPreview) URL.revokeObjectURL(ocrImgPreview);
    };
  }, [ocrImgPreview]);

  useEffect(() => {
    if (!initialFile) return;
    if (mode === 'ocr' && /\.(png|jpe?g|webp|gif|bmp)$/i.test(initialFile.name)) {
      void runImageOcr(initialFile);
    } else if (mode === 'exif-strip' && initialFile.type.startsWith('image/')) {
      void runExifStripBatch([initialFile]);
    } else if (mode === 'encrypt') {
      setEncFile(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile, mode]);

  const runImageOcr = async (file: File) => {
    setBusy(true);
    setOcrText('');
    setOcrImgPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    try {
      const { createLocalOcrWorker } = await import('../lib/tesseractLocal');
      const worker = await createLocalOcrWorker('eng');
      const { data } = await worker.recognize(file);
      await worker.terminate();
      setOcrText(data.text.trim() || '(No text detected)');
    } finally {
      setBusy(false);
    }
  };

  const stripSingleImageToBlob = (file: File): Promise<Blob> =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        canvas.getContext('2d')!.drawImage(img, 0, 0);
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error(`Failed to clean ${file.name}`))),
          'image/png',
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error(`Could not decode ${file.name}`));
      };
      img.src = url;
    });

  const runExifStripBatch = async (files: File[]) => {
    if (files.length === 0) return;
    setBusy(true);
    setMsg('');
    try {
      if (files.length === 1) {
        const blob = await stripSingleImageToBlob(files[0]);
        triggerDownload(blob, 'clean_' + files[0].name.replace(/\.\w+$/, '.png'));
        setMsg('EXIF, GPS & camera metadata stripped cleanly!');
      } else {
        const JSZip = (await import('jszip')).default;
        const zip = new JSZip();
        for (const f of files) {
          const blob = await stripSingleImageToBlob(f);
          zip.file('clean_' + f.name.replace(/\.\w+$/, '.png'), blob);
        }
        triggerDownload(await zip.generateAsync({ type: 'blob' }), `clean_${files.length}_photos.zip`);
        setMsg(`Stripped EXIF/GPS metadata from ${files.length} photos (saved as ZIP).`);
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Failed to strip metadata.');
    } finally {
      setBusy(false);
    }
  };

  const runCreateZip = async () => {
    if (zipFiles.length === 0) return;
    setBusy(true);
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      for (const f of zipFiles) zip.file(f.name, await f.arrayBuffer());
      const out = await zip.generateAsync({ type: 'blob' });
      triggerDownload(out, 'archive.zip');
      setMsg(`Packed ${zipFiles.length} files into archive.zip`);
    } finally {
      setBusy(false);
    }
  };

  const runOpenZip = async (file: File) => {
    setBusy(true);
    setMsg('');
    try {
      const JSZip = (await import('jszip')).default;
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = Object.entries(zip.files).filter(([, entry]) => !entry.dir);
      if (entries.length > MAX_ZIP_ENTRIES) {
        throw new Error(`Archive contains ${entries.length} files (limit: ${MAX_ZIP_ENTRIES}). Extract smaller archives to protect browser memory.`);
      }
      const list: { name: string; blob: Blob }[] = [];
      let totalBytes = 0;
      for (const [rawName, entry] of entries) {
        const blob = await entry.async('blob');
        totalBytes += blob.size;
        if (totalBytes > MAX_ZIP_UNCOMPRESSED_BYTES) {
          throw new Error('Archive exceeds the 250 MB uncompressed safety limit (possible zip bomb). Extraction aborted.');
        }
        list.push({ name: sanitizeZipEntryName(rawName), blob });
      }
      setExtractedList(list);
      setMsg(`Extracted ${list.length} file(s) safely (${(totalBytes / (1024 * 1024)).toFixed(2)} MB).`);
    } catch (e) {
      setExtractedList([]);
      setMsg(e instanceof Error ? e.message : 'Failed to extract ZIP archive.');
    } finally {
      setBusy(false);
    }
  };

  const deriveAesKey = async (pw: string, salt: Uint8Array) => {
    const keyMat = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: new Uint8Array(salt), iterations: 120000, hash: 'SHA-256' },
      keyMat,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
  };

  const runEncryptDecrypt = async (action: 'encrypt' | 'decrypt') => {
    if (!encFile || !password) return;
    setBusy(true);
    setMsg('');
    try {
      const buf = new Uint8Array(await encFile.arrayBuffer());
      if (action === 'encrypt') {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await deriveAesKey(password, salt);
        const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, buf));
        const out = new Uint8Array(salt.length + iv.length + cipher.length);
        out.set(salt, 0);
        out.set(iv, 16);
        out.set(cipher, 28);
        triggerDownload(new Blob([out]), encFile.name + '.enc');
        setMsg('Encrypted with AES-256-GCM (.enc)');
      } else {
        const salt = buf.slice(0, 16);
        const iv = buf.slice(16, 28);
        const cipher = buf.slice(28);
        const key = await deriveAesKey(password, salt);
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
        triggerDownload(new Blob([plain]), encFile.name.replace(/\.enc$/i, '') || 'decrypted');
        setMsg('Decrypted successfully!');
      }
    } catch {
      setMsg('Wrong password or invalid encrypted file.');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'ocr') {
    return (
      <ToolSplitLayout
        ratio="5-7"
        controls={
          <>
            <ToolDropzone
              compact={Boolean(ocrImgPreview)}
              accept="image/*"
              icon={<ScanText className="w-6 h-6 text-amber-500" />}
              title="Drop any screenshot or photo to extract text (OCR)"
              subtitle="Powered by local Tesseract OCR · 100% offline"
              onFiles={(list) => list[0] && void runImageOcr(list[0])}
            />
            {ocrImgPreview && (
              <ToolSectionCard muted title="Source Image">
                <img src={ocrImgPreview} alt="OCR source" className="w-full max-h-72 object-contain rounded-xl bg-white border border-[var(--edge)]" />
              </ToolSectionCard>
            )}
          </>
        }
        preview={
          <ToolSectionCard
            title="Extracted Text"
            subtitle={busy ? 'Running local Tesseract OCR...' : ocrText ? `${ocrText.length} characters detected` : 'Upload an image to scan'}
            actions={
              ocrText && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(ocrText).catch(() => {});
                      setCopiedOcr(true);
                      window.setTimeout(() => setCopiedOcr(false), 1400);
                    }}
                    className="btn-paper inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--paper-2)] font-semibold"
                  >
                    {copiedOcr ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedOcr ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerDownload(new Blob([ocrText], { type: 'text/plain;charset=utf-8' }), 'ocr_text.txt')}
                    className="btn-primary inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" /> .txt
                  </button>
                </>
              )
            }
          >
            {busy && (
              <div className="flex items-center gap-2 text-xs text-[var(--brand-accent)] font-semibold">
                <Loader2 className="w-4 h-4 animate-spin" /> Running local Tesseract OCR...
              </div>
            )}
            <textarea
              readOnly
              value={ocrText}
              rows={12}
              placeholder="Extracted text will appear here..."
              className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono text-xs"
            />
          </ToolSectionCard>
        }
      />
    );
  }

  if (mode === 'exif-strip') {
    return (
      <ToolSplitLayout
        ratio="6-6"
        controls={
          <ToolDropzone
            accept="image/*"
            multiple
            icon={<ShieldAlert className="w-7 h-7 text-amber-500" />}
            title="Drop 1 or more photos to strip GPS, EXIF & camera tags"
            subtitle="Single photo downloads as clean PNG · Multiple photos download as a clean ZIP"
            onFiles={(list) => void runExifStripBatch(list)}
          />
        }
        preview={
          <ToolSectionCard muted title="Privacy Cleaning Status">
            <ul className="space-y-1.5 opacity-80 leading-relaxed list-disc pl-4">
              <li>Removes GPS latitude/longitude coordinates before sharing online.</li>
              <li>Strips camera model, lens, shutter speed, timestamps, and software tags.</li>
              <li>Re-encodes pixels locally through HTML5 Canvas with zero network calls.</li>
            </ul>
            {busy && (
              <div className="flex items-center gap-2 text-xs text-[var(--brand-accent)] font-semibold pt-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Stripping metadata locally...
              </div>
            )}
            {msg && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold pt-2">{msg}</p>}
          </ToolSectionCard>
        }
      />
    );
  }

  if (mode === 'zip') {
    return (
      <ToolSplitLayout
        ratio="6-6"
        stickyPreview={false}
        controls={
          <ToolSectionCard title="Create ZIP Archive" subtitle="Bundle multiple files into one archive.zip">
            <ToolDropzone
              compact
              multiple
              icon={<FileArchive className="w-6 h-6 text-orange-500" />}
              title={zipFiles.length ? `${zipFiles.length} file(s) ready to pack` : 'Select files to compress into ZIP'}
              onFiles={(list) => setZipFiles(list)}
            />
            {zipFiles.length > 0 && (
              <div className="max-h-36 overflow-y-auto space-y-1">
                {zipFiles.map((f, i) => (
                  <div key={f.name + i} className="flex justify-between text-[11px] px-2.5 py-1 rounded-lg bg-[var(--paper-2)]">
                    <span className="truncate pr-2">{f.name}</span>
                    <span className="font-mono opacity-65 shrink-0">{(f.size / 1024).toFixed(1)} KB</span>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              disabled={busy || zipFiles.length === 0}
              onClick={runCreateZip}
              className="btn-primary w-full justify-center px-4 py-2.5 rounded-xl font-bold disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Pack {zipFiles.length} File(s)
            </button>
            {msg && <p className="text-xs text-emerald-500 font-semibold">{msg}</p>}
          </ToolSectionCard>
        }
        preview={
          <ToolSectionCard title="Extract ZIP Archive" subtitle="Inspect and download individual files from any .zip">
            <ToolDropzone
              compact
              accept=".zip"
              icon={<Upload className="w-6 h-6 text-emerald-500" />}
              title={extractedList.length ? `${extractedList.length} file(s) extracted` : 'Select a .zip file to browse'}
              onFiles={(list) => list[0] && void runOpenZip(list[0])}
            />
            <div className="max-h-56 overflow-y-auto space-y-1">
              {extractedList.map((item) => (
                <div key={item.name} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--paper-2)]">
                  <span className="truncate pr-2 font-mono text-[11px]">{item.name}</span>
                  <button
                    type="button"
                    onClick={() => triggerDownload(item.blob, item.name.split('/').pop() || 'file')}
                    className="btn-paper px-2 py-1 rounded-lg bg-[var(--surface)] inline-flex items-center gap-1 text-[11px] font-semibold shrink-0"
                  >
                    <Download className="w-3 h-3" /> Save
                  </button>
                </div>
              ))}
            </div>
          </ToolSectionCard>
        }
      />
    );
  }

  if (mode === 'encrypt') {
    return (
      <ToolSplitLayout
        ratio="6-6"
        controls={
          <ToolSectionCard title="AES-256-GCM File Vault" subtitle="Encrypt or decrypt any file locally with PBKDF2 key derivation">
            <ToolDropzone
              compact={Boolean(encFile)}
              icon={<LockKeyhole className="w-6 h-6 text-orange-500" />}
              title={encFile ? encFile.name : 'Choose any file to AES-256 encrypt/decrypt'}
              subtitle={encFile ? `${(encFile.size / 1024).toFixed(1)} KB` : 'Supports documents, archives, images, and .enc files'}
              onFiles={(list) => list[0] && setEncFile(list[0])}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Encryption passphrase"
              className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || !encFile || !password}
                onClick={() => runEncryptDecrypt('encrypt')}
                className="btn-primary flex-1 justify-center px-4 py-2 rounded-xl font-bold disabled:opacity-40"
              >
                Encrypt (.enc)
              </button>
              <button
                type="button"
                disabled={busy || !encFile || !password}
                onClick={() => runEncryptDecrypt('decrypt')}
                className="btn-paper flex-1 justify-center px-4 py-2 rounded-xl bg-[var(--paper-2)] font-bold disabled:opacity-40"
              >
                Decrypt
              </button>
            </div>
            {msg && <p className="text-emerald-500 font-semibold">{msg}</p>}
          </ToolSectionCard>
        }
        preview={
          <ToolSectionCard muted title="How Browser Encryption Works">
            <ul className="space-y-2 opacity-80 leading-relaxed list-disc pl-4">
              <li>Uses Web Crypto API with <strong>PBKDF2-SHA256</strong> (120,000 iterations) and a fresh 16-byte random salt.</li>
              <li>Authenticated encryption via <strong>AES-256-GCM</strong> with a random 12-byte IV prepended to the output.</li>
              <li>Your passphrase never leaves your browser — keep a copy safe, as encrypted files cannot be recovered without it.</li>
            </ul>
          </ToolSectionCard>
        }
      />
    );
  }

  // Pomodoro
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return (
    <ToolStageLayout
      stage={
        <div className="flex flex-col items-center py-8 sm:py-10 space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider opacity-60">
            {running ? 'Focus Session Active' : 'Ready to Focus'}
          </span>
          <div className="text-6xl sm:text-7xl font-bold font-mono tracking-tight text-[var(--brand-accent)] tabular-nums">
            {mm}:{ss}
          </div>
        </div>
      }
      controls={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: '25m Focus', secs: 25 * 60 },
              { label: '50m Deep', secs: 50 * 60 },
              { label: '5m Break', secs: 5 * 60 },
              { label: '15m Long', secs: 15 * 60 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSeconds(p.secs);
                }}
                className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--paper-2)] font-semibold"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold"
            >
              <Play className="w-4 h-4" /> {running ? 'Pause' : 'Start Focus'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSeconds(25 * 60);
              }}
              className="btn-paper inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--surface)] text-sm font-semibold"
            >
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
          </div>
        </div>
      }
    />
  );
}
