import { useMemo, useState } from 'react';
import { triggerDownload } from '../lib/pdfToExcelEngine';

export type DataDevMode =
  | 'csv-json'
  | 'base64'
  | 'regex'
  | 'jwt'
  | 'url'
  | 'timestamp'
  | 'chmod'
  | 'base';

export default function DataDevTools({ mode }: { mode: DataDevMode }) {
  const [textA, setTextA] = useState('');
  const [textB, setTextB] = useState('');
  const [regexPattern, setRegexPattern] = useState('\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b');
  const [regexFlags, setRegexFlags] = useState('gi');
  const [jwtToken, setJwtToken] = useState(
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IlBhcGVyRGVzayBVc2VyIiwiaWF0IjoxNzMzNzI4MDAwfQ.signature',
  );
  const [epochInput, setEpochInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [perms, setPerms] = useState([true, true, true, true, false, true, true, false, true]); // 755
  const [decNum, setDecNum] = useState('255');

  // Regex matches
  const regexResult = useMemo(() => {
    if (mode !== 'regex') return { matches: [] as string[], error: '' };
    try {
      const re = new RegExp(regexPattern, regexFlags);
      const sample = textA || 'Contact support@paperdesk.app or admin@example.org for offline tools.';
      const found = Array.from(sample.matchAll(re.global ? re : new RegExp(regexPattern, regexFlags + 'g'))).map(
        (m) => m[0],
      );
      return { matches: found, error: '' };
    } catch (e) {
      return { matches: [], error: e instanceof Error ? e.message : 'Invalid regex' };
    }
  }, [mode, regexPattern, regexFlags, textA]);

  // JWT decode
  const jwtDecoded = useMemo(() => {
    if (mode !== 'jwt') return null;
    try {
      const [h, p] = jwtToken.split('.');
      const dec = (s: string) => JSON.stringify(JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))), null, 2);
      return { header: dec(h), payload: dec(p), error: '' };
    } catch {
      return { header: '', payload: '', error: 'Invalid JWT format' };
    }
  }, [mode, jwtToken]);

  if (mode === 'csv-json') {
    const csvToJson = () => {
      const lines = textA.trim().split('\n').map((l) => l.split(',').map((c) => c.trim()));
      if (lines.length < 2) return;
      const headers = lines[0];
      const out = lines.slice(1).map((row) =>
        Object.fromEntries(headers.map((h, i) => [h, row[i] ?? ''])),
      );
      setTextB(JSON.stringify(out, null, 2));
    };
    const jsonToCsv = () => {
      try {
        const arr = JSON.parse(textB) as Record<string, unknown>[];
        if (!Array.isArray(arr) || arr.length === 0) return;
        const keys = Object.keys(arr[0]);
        const rows = [keys.join(','), ...arr.map((o) => keys.map((k) => String(o[k] ?? '')).join(','))];
        setTextA(rows.join('\n'));
      } catch {
        // ignore
      }
    };
    return (
      <div className="space-y-3 text-xs">
        <div className="flex gap-2">
          <button onClick={csvToJson} className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-medium">CSV → JSON</button>
          <button onClick={jsonToCsv} className="px-3.5 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 font-medium">JSON → CSV</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={12} value={textA} onChange={(e) => setTextA(e.target.value)} placeholder="name,role&#10;Alice,Admin&#10;Bob,Editor" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
          <textarea rows={12} value={textB} onChange={(e) => setTextB(e.target.value)} placeholder='[{"name":"Alice","role":"Admin"}]' className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        </div>
      </div>
    );
  }

  if (mode === 'base64') {
    const onFile = (file: File) => {
      const reader = new FileReader();
      reader.onload = () => setTextB(String(reader.result ?? ''));
      reader.readAsDataURL(file);
    };
    return (
      <div className="space-y-4 text-xs">
        <input type="file" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={8} value={textA} onChange={(e) => { setTextA(e.target.value); setTextB(btoa(unescape(encodeURIComponent(e.target.value)))); }} placeholder="Plain text to Base64..." className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
          <textarea rows={8} value={textB} onChange={(e) => setTextB(e.target.value)} placeholder="Base64 / Data URI output..." className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        </div>
        {textB.startsWith('data:') && (
          <button onClick={() => fetch(textB).then((r) => r.blob()).then((b) => triggerDownload(b, 'decoded_file'))} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium">
            Download Decoded File
          </button>
        )}
      </div>
    );
  }

  if (mode === 'regex') {
    return (
      <div className="space-y-4 text-xs">
        <div className="flex gap-2">
          <input value={regexPattern} onChange={(e) => setRegexPattern(e.target.value)} className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm" />
          <input value={regexFlags} onChange={(e) => setRegexFlags(e.target.value)} className="w-20 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm" />
        </div>
        {regexResult.error && <div className="text-rose-400">{regexResult.error}</div>}
        <textarea rows={6} value={textA} onChange={(e) => setTextA(e.target.value)} placeholder="Contact support@paperdesk.app or admin@example.org for offline tools." className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800">
          <div className="font-semibold mb-1.5">Matches ({regexResult.matches.length})</div>
          <div className="flex flex-wrap gap-1.5">
            {regexResult.matches.map((m, i) => (
              <span key={i} className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-400 font-mono">{m}</span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'jwt') {
    return (
      <div className="space-y-4 text-xs">
        <textarea rows={3} value={jwtToken} onChange={(e) => setJwtToken(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        {jwtDecoded?.error ? (
          <div className="text-rose-400">{jwtDecoded.error}</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <pre className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 overflow-auto">{jwtDecoded?.header}</pre>
            <pre className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 overflow-auto">{jwtDecoded?.payload}</pre>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'url') {
    return (
      <div className="space-y-3 text-xs">
        <textarea rows={4} value={textA} onChange={(e) => setTextA(e.target.value)} placeholder="https://example.com/search?q=hello world&tag=local" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        <div className="flex gap-2">
          <button onClick={() => setTextB(encodeURIComponent(textA))} className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-medium">Encode</button>
          <button onClick={() => { try { setTextB(decodeURIComponent(textA)); } catch { setTextB('Invalid URI'); } }} className="px-3.5 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 font-medium">Decode</button>
        </div>
        <textarea readOnly rows={4} value={textB} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
      </div>
    );
  }

  if (mode === 'timestamp') {
    const n = Number(epochInput);
    const ms = epochInput.length > 11 ? n : n * 1000;
    const d = Number.isFinite(ms) ? new Date(ms) : new Date();
    return (
      <div className="space-y-3 max-w-lg text-xs">
        <input value={epochInput} onChange={(e) => setEpochInput(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm" />
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-1.5 font-mono">
          <div><span className="text-zinc-500">ISO-8601:</span> {d.toISOString()}</div>
          <div><span className="text-zinc-500">Local:</span> {d.toLocaleString()}</div>
          <div><span className="text-zinc-500">UTC:</span> {d.toUTCString()}</div>
        </div>
      </div>
    );
  }

  if (mode === 'chmod') {
    const val = (i: number) => (perms[i] ? 4 : 0) + (perms[i + 1] ? 2 : 0) + (perms[i + 2] ? 1 : 0);
    const octal = `${val(0)}${val(3)}${val(6)}`;
    const sym = perms.map((p, idx) => (p ? ['r', 'w', 'x'][idx % 3] : '-')).join('');
    return (
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-3 gap-3 max-w-md">
          {['Owner', 'Group', 'Public'].map((grp, gIdx) => (
            <div key={grp} className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2">
              <div className="font-semibold">{grp}</div>
              {['Read (4)', 'Write (2)', 'Exec (1)'].map((lbl, bIdx) => {
                const pos = gIdx * 3 + bIdx;
                return (
                  <label key={lbl} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={perms[pos]} onChange={() => setPerms((p) => p.map((v, i) => (i === pos ? !v : v)))} className="accent-indigo-500" />
                    <span>{lbl}</span>
                  </label>
                );
              })}
            </div>
          ))}
        </div>
        <div className="text-lg font-mono font-bold text-indigo-400">
          chmod {octal} <span className="text-zinc-500 text-sm">({sym})</span>
        </div>
      </div>
    );
  }

  // Number base
  const num = parseInt(decNum || '0', 10) || 0;
  return (
    <div className="space-y-3 max-w-md text-xs font-mono">
      <label className="block">
        <span className="text-zinc-500 block mb-1">Decimal</span>
        <input type="number" value={decNum} onChange={(e) => setDecNum(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
      </label>
      <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-1.5">
        <div><span className="text-zinc-500">Binary:</span> {num.toString(2)}</div>
        <div><span className="text-zinc-500">Octal:</span> {num.toString(8)}</div>
        <div><span className="text-zinc-500">Hex:</span> 0x{num.toString(16).toUpperCase()}</div>
      </div>
    </div>
  );
}
