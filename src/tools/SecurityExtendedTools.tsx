import { useState } from 'react';
import { Dices, Download, Trash2, Upload } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { OfflineEnginesCard } from '../components/OfflineEnginesCard';

export type SecurityExtMode = 'checksum' | 'stego' | 'random' | 'storage';

export default function SecurityExtendedTools({ mode }: { mode: SecurityExtMode }) {
  const [fileHash, setFileHash] = useState('');
  const [expectedHash, setExpectedHash] = useState('');
  const [secretMsg, setSecretMsg] = useState('PaperDesk Secret');
  const [decodedMsg, setDecodedMsg] = useState('');
  const [stegoImgUrl, setStegoImgUrl] = useState('');
  const [namesText, setNamesText] = useState('Alice\nBob\nCara\nDevon\nElena');
  const [picked, setPicked] = useState('');
  const [diceVal, setDiceVal] = useState<number | null>(null);
  const [storageKeys, setStorageKeys] = useState<string[]>(() => Object.keys(localStorage));

  const hashFile = async (f: File) => {
    const digest = await crypto.subtle.digest('SHA-256', await f.arrayBuffer());
    setFileHash(Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join(''));
  };

  const encodeStego = (f: File) => {
    const img = new Image();
    const srcUrl = URL.createObjectURL(f);
    img.onerror = () => URL.revokeObjectURL(srcUrl);
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, c.width, c.height);
      const bytes = new TextEncoder().encode(secretMsg + '\0');
      let bitIdx = 0;
      for (const b of bytes) {
        for (let bit = 7; bit >= 0; bit--) {
          const idx = bitIdx * 4;
          if (idx < imgData.data.length) {
            imgData.data[idx] = (imgData.data[idx] & 0xfe) | ((b >> bit) & 1);
          }
          bitIdx++;
        }
      }
      ctx.putImageData(imgData, 0, 0);
      setStegoImgUrl(c.toDataURL('image/png'));
      URL.revokeObjectURL(srcUrl);
    };
    img.src = srcUrl;
  };

  const decodeStego = (f: File) => {
    const img = new Image();
    const srcUrl = URL.createObjectURL(f);
    img.onerror = () => URL.revokeObjectURL(srcUrl);
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      const outBytes: number[] = [];
      for (let i = 0; i + 32 < data.length; i += 32) {
        let ch = 0;
        for (let b = 0; b < 8; b++) {
          ch = (ch << 1) | (data[i + b * 4] & 1);
        }
        if (ch === 0) break;
        outBytes.push(ch);
      }
      setDecodedMsg(new TextDecoder().decode(new Uint8Array(outBytes)));
      URL.revokeObjectURL(srcUrl);
    };
    img.src = srcUrl;
  };

  if (mode === 'checksum') {
    const match = fileHash && expectedHash.trim().toLowerCase() === fileHash.toLowerCase();
    return (
      <div className="space-y-4 max-w-xl text-xs">
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl p-6 cursor-pointer">
          <Upload className="w-6 h-6 text-indigo-400 mb-1" />
          <span>Select any file to compute SHA-256 checksum</span>
          <input type="file" className="hidden" onChange={(e) => e.target.files?.[0] && hashFile(e.target.files[0])} />
        </label>
        {fileHash && <div className="p-3 rounded-xl border font-mono break-all bg-zinc-50 dark:bg-zinc-950">{fileHash}</div>}
        <input value={expectedHash} onChange={(e) => setExpectedHash(e.target.value)} placeholder="Paste expected SHA-256 to verify..." className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono" />
        {expectedHash && fileHash && (
          <div className={`font-semibold ${match ? 'text-emerald-500' : 'text-rose-500'}`}>
            {match ? '✓ Checksum matches exactly!' : '✕ Checksum mismatch'}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'stego') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="font-semibold text-sm">Hide Message inside PNG</div>
          <input value={secretMsg} onChange={(e) => setSecretMsg(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" />
          <input type="file" accept="image/png" onChange={(e) => e.target.files?.[0] && encodeStego(e.target.files[0])} />
          {stegoImgUrl && (
            <button onClick={() => fetch(stegoImgUrl).then((r) => r.blob()).then((b) => triggerDownload(b, 'stego.png'))} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white">
              <Download className="w-3.5 h-3.5" /> Download Stego PNG
            </button>
          )}
        </div>
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="font-semibold text-sm">Reveal Hidden Message</div>
          <input type="file" accept="image/png" onChange={(e) => e.target.files?.[0] && decodeStego(e.target.files[0])} />
          {decodedMsg && <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400 font-mono">{decodedMsg}</div>}
        </div>
      </div>
    );
  }

  if (mode === 'random') {
    const pickRandom = () => {
      const list = namesText.split('\n').map((s) => s.trim()).filter(Boolean);
      if (!list.length) return;
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      setPicked(list[arr[0] % list.length]);
    };
    const rollDice = () => {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      setDiceVal((arr[0] % 6) + 1);
    };
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="space-y-3">
          <textarea rows={6} value={namesText} onChange={(e) => setNamesText(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3" />
          <button onClick={pickRandom} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium">Pick Fair Winner</button>
          {picked && <div className="text-base font-bold text-emerald-500">Winner: {picked}</div>}
        </div>
        <div className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 flex flex-col items-center justify-center gap-3">
          <Dices className="w-10 h-10 text-indigo-400" />
          <button onClick={rollDice} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-medium">Roll Cryptographic Dice</button>
          {diceVal !== null && <div className="text-3xl font-extrabold">{diceVal}</div>}
        </div>
      </div>
    );
  }

  // Storage & Offline Service Worker Manager
  const swReady = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  return (
    <div className="space-y-4 max-w-lg text-xs">
      <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
        <div>
          <div className="font-semibold">Offline Service Worker</div>
          <div className="text-zinc-500">Precaches the app shell automatically; download heavy engines below for offline OCR &amp; video</div>
        </div>
        <span className={`px-2 py-0.5 rounded font-semibold ${swReady ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-zinc-500/15 text-zinc-500'}`}>
          {swReady ? 'Supported' : 'Unavailable'}
        </span>
      </div>
      <OfflineEnginesCard />
      <div className="space-y-2">
        {storageKeys.length === 0 ? (
          <div className="text-zinc-500">No PaperDesk keys stored.</div>
        ) : (
          storageKeys.map((k) => (
            <div key={k} className="flex items-center justify-between px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 font-mono">
              <span className="truncate">{k}</span>
              <button
                onClick={() => {
                  localStorage.removeItem(k);
                  setStorageKeys(Object.keys(localStorage));
                }}
                className="text-rose-400 hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
      <button
        onClick={() => {
          localStorage.clear();
          setStorageKeys([]);
        }}
        className="px-4 py-2 rounded-xl border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 font-medium"
      >
        Clear All Local Storage
      </button>
    </div>
  );
}
