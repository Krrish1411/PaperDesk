import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

async function shaHex(algo: 'SHA-1' | 'SHA-256' | 'SHA-512', text: string) {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest(algo, data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function genPassword(len = 18) {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*-_';
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (v) => chars[v % chars.length]).join('');
}

export default function HashUuidTool() {
  const [text, setText] = useState('hello paperdesk');
  const [hashes, setHashes] = useState({ sha1: '', sha256: '', sha512: '' });
  const [uuids, setUuids] = useState<string[]>(() => Array.from({ length: 4 }, () => crypto.randomUUID()));
  const [pw, setPw] = useState(() => genPassword());

  useEffect(() => {
    Promise.all([shaHex('SHA-1', text), shaHex('SHA-256', text), shaHex('SHA-512', text)]).then(
      ([sha1, sha256, sha512]) => setHashes({ sha1, sha256, sha512 }),
    );
  }, [text]);

  return (
    <div className="space-y-6 text-xs">
      <div className="space-y-2">
        <label className="text-zinc-500 block font-medium">Live Hash Input (Web Crypto)</label>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
        />
        <div className="space-y-1.5 font-mono text-[11px] bg-zinc-50 dark:bg-zinc-900/60 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 break-all">
          <div><span className="text-zinc-500">SHA-1:</span> {hashes.sha1}</div>
          <div><span className="text-zinc-500">SHA-256:</span> {hashes.sha256}</div>
          <div><span className="text-zinc-500">SHA-512:</span> {hashes.sha512}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium">UUID v4 Generator</span>
            <button onClick={() => setUuids(Array.from({ length: 4 }, () => crypto.randomUUID()))} className="inline-flex items-center gap-1 text-indigo-400 hover:underline">
              <RefreshCw className="w-3 h-3" /> Regenerate
            </button>
          </div>
          <div className="font-mono text-[11px] space-y-1 text-zinc-400">
            {uuids.map((u) => (
              <div key={u}>{u}</div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium">Cryptographic Password (18 chars)</span>
            <button onClick={() => setPw(genPassword())} className="inline-flex items-center gap-1 text-indigo-400 hover:underline">
              <RefreshCw className="w-3 h-3" /> New
            </button>
          </div>
          <div className="font-mono text-sm p-2.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 select-all break-all">
            {pw}
          </div>
        </div>
      </div>
    </div>
  );
}
