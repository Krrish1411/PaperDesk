import { useEffect, useState } from 'react';
import {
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

export type ImageSecMode = 'ocr' | 'exif-strip' | 'zip' | 'encrypt' | 'pomodoro';

export default function ImageOcrZipTools({
  mode,
  initialFile,
}: {
  mode: ImageSecMode;
  initialFile?: File | null;
}) {
  const [busy, setBusy] = useState(false);
  const [ocrText, setOcrText] = useState('');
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
    if (!initialFile) return;
    if (mode === 'ocr' && /\.(png|jpe?g|webp|gif|bmp)$/i.test(initialFile.name)) {
      runImageOcr(initialFile);
    } else if (mode === 'encrypt') {
      setEncFile(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile, mode]);

  const runImageOcr = async (file: File) => {
    setBusy(true);
    setOcrText('');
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

  const runExifStrip = async (file: File) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext('2d')!.drawImage(img, 0, 0);
      canvas.toBlob((blob) => {
        if (blob) {
          triggerDownload(blob, 'clean_' + file.name.replace(/\.\w+$/, '.png'));
          setMsg('EXIF, GPS & camera metadata stripped cleanly!');
        }
      }, 'image/png');
    };
    img.src = URL.createObjectURL(file);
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
    try {
      const JSZip = (await import('jszip')).default;
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const list: { name: string; blob: Blob }[] = [];
      for (const [name, entry] of Object.entries(zip.files)) {
        if (!entry.dir) {
          const blob = await entry.async('blob');
          list.push({ name, blob });
        }
      }
      setExtractedList(list);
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
      <div className="space-y-4">
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-7 cursor-pointer transition">
          <ScanText className="w-7 h-7 text-amber-400 mb-2" />
          <span className="text-sm font-medium">Drop any screenshot or photo to extract text (OCR)</span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && runImageOcr(e.target.files[0])} />
        </label>
        {busy && <div className="flex items-center gap-2 text-xs text-indigo-400"><Loader2 className="w-4 h-4 animate-spin" /> Running local Tesseract OCR...</div>}
        {ocrText && <textarea readOnly value={ocrText} rows={10} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono text-xs" />}
      </div>
    );
  }

  if (mode === 'exif-strip') {
    return (
      <div className="space-y-4">
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-7 cursor-pointer transition">
          <ShieldAlert className="w-7 h-7 text-amber-400 mb-2" />
          <span className="text-sm font-medium">Drop photo to strip GPS, EXIF &amp; camera tags</span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && runExifStrip(e.target.files[0])} />
        </label>
        {msg && <p className="text-xs text-emerald-500 font-medium">{msg}</p>}
      </div>
    );
  }

  if (mode === 'zip') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="space-y-3 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
          <h4 className="font-semibold text-sm flex items-center gap-1.5"><FileArchive className="w-4 h-4 text-orange-400" /> Create ZIP</h4>
          <input type="file" multiple onChange={(e) => e.target.files && setZipFiles(Array.from(e.target.files))} className="block w-full" />
          <button disabled={busy || zipFiles.length === 0} onClick={runCreateZip} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">
            Pack {zipFiles.length} File(s)
          </button>
        </div>
        <div className="space-y-3 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
          <h4 className="font-semibold text-sm flex items-center gap-1.5"><Upload className="w-4 h-4 text-emerald-400" /> Extract ZIP</h4>
          <input type="file" accept=".zip" onChange={(e) => e.target.files?.[0] && runOpenZip(e.target.files[0])} className="block w-full" />
          <div className="max-h-48 overflow-y-auto space-y-1">
            {extractedList.map((item) => (
              <div key={item.name} className="flex items-center justify-between py-1 border-b border-zinc-200 dark:border-zinc-800">
                <span className="truncate pr-2">{item.name}</span>
                <button onClick={() => triggerDownload(item.blob, item.name.split('/').pop() || 'file')} className="text-indigo-400 hover:underline shrink-0">
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
        {msg && <p className="text-xs text-emerald-500">{msg}</p>}
      </div>
    );
  }

  if (mode === 'encrypt') {
    return (
      <div className="space-y-4 max-w-md text-xs">
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl p-6 cursor-pointer">
          <LockKeyhole className="w-6 h-6 text-orange-400 mb-1.5" />
          <span className="text-sm font-medium">{encFile ? encFile.name : 'Choose any file to AES-256 encrypt/decrypt'}</span>
          <input type="file" className="hidden" onChange={(e) => e.target.files?.[0] && setEncFile(e.target.files[0])} />
        </label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Encryption passphrase" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
        <div className="flex gap-2">
          <button disabled={busy || !encFile || !password} onClick={() => runEncryptDecrypt('encrypt')} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40">Encrypt (.enc)</button>
          <button disabled={busy || !encFile || !password} onClick={() => runEncryptDecrypt('decrypt')} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-medium disabled:opacity-40">Decrypt</button>
        </div>
        {msg && <p className="text-emerald-500 font-medium">{msg}</p>}
      </div>
    );
  }

  // Pomodoro
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return (
    <div className="flex flex-col items-center py-8 space-y-5">
      <div className="text-6xl font-bold font-mono tracking-tight text-indigo-600 dark:text-amber-300">
        {mm}:{ss}
      </div>
      <div className="flex gap-2">
        <button onClick={() => setRunning((r) => !r)} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-medium">
          <Play className="w-4 h-4" /> {running ? 'Pause' : 'Start Focus'}
        </button>
        <button onClick={() => { setRunning(false); setSeconds(25 * 60); }} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-medium">
          <RotateCcw className="w-4 h-4" /> Reset
        </button>
      </div>
    </div>
  );
}
