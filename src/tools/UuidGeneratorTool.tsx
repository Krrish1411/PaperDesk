import { useMemo, useState } from 'react';
import { Check, Copy, Download, RefreshCw } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';

function makeUuidV7(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const now = BigInt(Date.now());
  bytes[0] = Number((now >> 40n) & 0xffn);
  bytes[1] = Number((now >> 32n) & 0xffn);
  bytes[2] = Number((now >> 24n) & 0xffn);
  bytes[3] = Number((now >> 16n) & 0xffn);
  bytes[4] = Number((now >> 8n) & 0xffn);
  bytes[5] = Number(now & 0xffn);
  bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant RFC 4122
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export default function UuidGeneratorTool() {
  const [version, setVersion] = useState<'v4' | 'v7'>('v4');
  const [count, setCount] = useState(5);
  const [uppercase, setUppercase] = useState(false);
  const [noHyphens, setNoHyphens] = useState(false);
  const [tick, setTick] = useState(0);
  const [copied, setCopied] = useState(false);

  const uuids = useMemo(() => {
    void tick;
    return Array.from({ length: count }, () => {
      let id = version === 'v7' ? makeUuidV7() : crypto.randomUUID();
      if (noHyphens) id = id.replace(/-/g, '');
      if (uppercase) id = id.toUpperCase();
      return id;
    });
  }, [version, count, uppercase, noHyphens, tick]);

  const allText = uuids.join('\n');

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setVersion('v4')}
            className={`px-3.5 py-2 rounded-xl font-semibold ${version === 'v4' ? 'btn-primary' : 'btn-paper bg-[var(--surface)]'}`}
          >
            UUID v4 (Random)
          </button>
          <button
            type="button"
            onClick={() => setVersion('v7')}
            className={`px-3.5 py-2 rounded-xl font-semibold ${version === 'v7' ? 'btn-primary' : 'btn-paper bg-[var(--surface)]'}`}
          >
            UUID v7 (Sortable Timestamp)
          </button>
        </div>

        <button
          type="button"
          onClick={() => setTick((n) => n + 1)}
          className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Regenerate
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
        <label className="space-y-1">
          <div className="flex justify-between font-semibold">
            <span>Count</span>
            <span className="font-mono">{count}</span>
          </div>
          <input type="range" min={1} max={50} value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-full accent-[var(--brand-accent)]" />
        </label>
        <label className="flex items-center gap-2 cursor-pointer font-medium">
          <input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} className="accent-[var(--brand-accent)]" />
          Uppercase letters
        </label>
        <label className="flex items-center gap-2 cursor-pointer font-medium">
          <input type="checkbox" checked={noHyphens} onChange={(e) => setNoHyphens(e.target.checked)} className="accent-[var(--brand-accent)]" />
          Remove hyphens
        </label>
      </div>

      <textarea
        readOnly
        rows={Math.min(12, Math.max(4, count))}
        value={allText}
        className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] p-3.5 font-mono text-sm"
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(allText);
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }}
          className="btn-paper inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--surface)] font-semibold"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied All' : 'Copy All'}
        </button>
        <button
          type="button"
          onClick={() => triggerDownload(new Blob([allText], { type: 'text/plain' }), `uuids_${version}.txt`)}
          className="btn-paper inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--surface)] font-semibold"
        >
          <Download className="w-3.5 h-3.5" /> Download .txt
        </button>
      </div>
    </div>
  );
}
