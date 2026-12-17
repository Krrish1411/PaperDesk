import { useMemo, useState } from 'react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { ToolDropzone, ToolSectionCard } from '../components/ToolWorkspace';

export type DataDevMode =
  | 'csv-json'
  | 'base64'
  | 'regex'
  | 'jwt'
  | 'url'
  | 'timestamp'
  | 'chmod'
  | 'base';

export function decodeBase64Url(s: string): string {
  const base64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4;
  const padded = pad ? base64 + '='.repeat(4 - pad) : base64;
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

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
      const parts = jwtToken.trim().split('.');
      if (parts.length < 2) return { header: '', payload: '', error: 'JWT must contain at least header and payload segments.' };
      const headerObj = JSON.parse(decodeBase64Url(parts[0])) as Record<string, unknown>;
      const payloadObj = JSON.parse(decodeBase64Url(parts[1])) as Record<string, unknown>;
      const iat = typeof payloadObj.iat === 'number' ? new Date(payloadObj.iat * 1000).toLocaleString() : null;
      const expMs = typeof payloadObj.exp === 'number' ? payloadObj.exp * 1000 : null;
      const expStr = expMs !== null ? new Date(expMs).toLocaleString() : null;
      const isExpired = expMs !== null ? expMs < Date.now() : null;
      return {
        header: JSON.stringify(headerObj, null, 2),
        payload: JSON.stringify(payloadObj, null, 2),
        iat,
        expStr,
        isExpired,
        error: '',
      };
    } catch {
      return { header: '', payload: '', iat: null, expStr: null, isExpired: null, error: 'Invalid JWT format' };
    }
  }, [mode, jwtToken]);

  const boxCls = 'w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono';
  const inputCls = 'w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] px-3 py-2 font-mono text-sm';

  if (mode === 'csv-json') {
    const csvToJson = async () => {
      const Papa = (await import('papaparse')).default;
      const parsed = Papa.parse<Record<string, unknown>>(textA.trim(), {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
      });
      setTextB(JSON.stringify(parsed.data, null, 2));
    };
    const jsonToCsv = async () => {
      try {
        const arr = JSON.parse(textB) as Record<string, unknown>[];
        if (!Array.isArray(arr) || arr.length === 0) return;
        const Papa = (await import('papaparse')).default;
        setTextA(Papa.unparse(arr));
      } catch {
        // ignore invalid JSON input
      }
    };
    return (
      <div className="space-y-3 text-xs">
        <div className="flex gap-2">
          <button onClick={() => void csvToJson()} className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-medium">CSV → JSON</button>
          <button onClick={() => void jsonToCsv()} className="px-3.5 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-medium">JSON → CSV</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={12} value={textA} onChange={(e) => setTextA(e.target.value)} placeholder='name,role&#10;"Alice, Jr.",Admin&#10;Bob,Editor' className={boxCls} />
          <textarea rows={12} value={textB} onChange={(e) => setTextB(e.target.value)} placeholder='[{"name":"Alice, Jr.","role":"Admin"}]' className={boxCls} />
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
        <ToolDropzone
          compact
          title="Drop any file to convert to Base64 Data URI"
          subtitle="Reads file locally inside your browser"
          onFiles={(list) => list[0] && onFile(list[0])}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={8} value={textA} onChange={(e) => { setTextA(e.target.value); setTextB(btoa(unescape(encodeURIComponent(e.target.value)))); }} placeholder="Plain text to Base64..." className={boxCls} />
          <textarea rows={8} value={textB} onChange={(e) => setTextB(e.target.value)} placeholder="Base64 / Data URI output..." className={boxCls} />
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
          <input value={regexPattern} onChange={(e) => setRegexPattern(e.target.value)} className="flex-1 rounded-xl border border-[var(--edge)] bg-[var(--surface)] px-3 py-2 font-mono text-sm" />
          <input value={regexFlags} onChange={(e) => setRegexFlags(e.target.value)} className="w-20 rounded-xl border border-[var(--edge)] bg-[var(--surface)] px-3 py-2 font-mono text-sm" />
        </div>
        {regexResult.error && <div className="text-rose-400">{regexResult.error}</div>}
        <textarea rows={6} value={textA} onChange={(e) => setTextA(e.target.value)} placeholder="Contact support@paperdesk.app or admin@example.org for offline tools." className={boxCls} />
        <ToolSectionCard title={`Matches (${regexResult.matches.length})`} muted>
          <div className="flex flex-wrap gap-1.5">
            {regexResult.matches.map((m, i) => (
              <span key={i} className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-400 font-mono">{m}</span>
            ))}
          </div>
        </ToolSectionCard>
      </div>
    );
  }

  if (mode === 'jwt') {
    return (
      <div className="space-y-4 text-xs">
        <textarea rows={3} value={jwtToken} onChange={(e) => setJwtToken(e.target.value)} className={boxCls} />
        {jwtDecoded?.error ? (
          <div className="text-rose-400">{jwtDecoded.error}</div>
        ) : (
          <div className="space-y-3">
            {(jwtDecoded?.iat || jwtDecoded?.expStr) && (
              <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)]">
                {jwtDecoded?.isExpired !== null && (
                  <span
                    className={`px-2 py-0.5 rounded font-bold ${
                      jwtDecoded.isExpired
                        ? 'bg-rose-500/15 text-rose-500'
                        : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {jwtDecoded.isExpired ? 'Expired' : 'Valid'}
                  </span>
                )}
                {jwtDecoded?.iat && (
                  <span className="font-mono text-[11px]">
                    <span className="opacity-65">Issued (iat): </span>
                    {jwtDecoded.iat}
                  </span>
                )}
                {jwtDecoded?.expStr && (
                  <span className="font-mono text-[11px]">
                    <span className="opacity-65">Expires (exp): </span>
                    {jwtDecoded.expStr}
                  </span>
                )}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <pre className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] overflow-auto">{jwtDecoded?.header}</pre>
              <pre className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] overflow-auto">{jwtDecoded?.payload}</pre>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'url') {
    return (
      <div className="space-y-3 text-xs">
        <textarea rows={4} value={textA} onChange={(e) => setTextA(e.target.value)} placeholder="https://example.com/search?q=hello world&tag=local" className={boxCls} />
        <div className="flex gap-2">
          <button onClick={() => setTextB(encodeURIComponent(textA))} className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-medium">Encode</button>
          <button onClick={() => { try { setTextB(decodeURIComponent(textA)); } catch { setTextB('Invalid URI'); } }} className="px-3.5 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-medium">Decode</button>
        </div>
        <textarea readOnly rows={4} value={textB} className={boxCls} />
      </div>
    );
  }

  if (mode === 'timestamp') {
    const n = Number(epochInput);
    const ms = epochInput.length > 11 ? n : n * 1000;
    const d = Number.isFinite(ms) ? new Date(ms) : new Date();
    return (
      <div className="space-y-3 max-w-lg text-xs">
        <input value={epochInput} onChange={(e) => setEpochInput(e.target.value)} className={inputCls} />
        <ToolSectionCard muted className="space-y-1.5 font-mono">
          <div><span className="text-[var(--ink-2)]">ISO-8601:</span> {d.toISOString()}</div>
          <div><span className="text-[var(--ink-2)]">Local:</span> {d.toLocaleString()}</div>
          <div><span className="text-[var(--ink-2)]">UTC:</span> {d.toUTCString()}</div>
        </ToolSectionCard>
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
            <div key={grp} className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--surface)] space-y-2">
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
          chmod {octal} <span className="text-[var(--ink-2)] text-sm">({sym})</span>
        </div>
      </div>
    );
  }

  // Number base
  const num = parseInt(decNum || '0', 10) || 0;
  return (
    <div className="space-y-3 max-w-md text-xs font-mono">
      <label className="block">
        <span className="text-[var(--ink-2)] block mb-1">Decimal</span>
        <input type="number" value={decNum} onChange={(e) => setDecNum(e.target.value)} className={inputCls} />
      </label>
      <ToolSectionCard muted className="space-y-1.5">
        <div><span className="text-[var(--ink-2)]">Binary:</span> {num.toString(2)}</div>
        <div><span className="text-[var(--ink-2)]">Octal:</span> {num.toString(8)}</div>
        <div><span className="text-[var(--ink-2)]">Hex:</span> 0x{num.toString(16).toUpperCase()}</div>
      </ToolSectionCard>
    </div>
  );
}
