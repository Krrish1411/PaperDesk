import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Minimize2, ArrowDownAZ, Sparkles, Upload } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';

function sortJsonKeys(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortJsonKeys);
  if (val && typeof val === 'object') {
    return Object.fromEntries(
      Object.keys(val as Record<string, unknown>)
        .sort()
        .map((k) => [k, sortJsonKeys((val as Record<string, unknown>)[k])]),
    );
  }
  return val;
}

function TreeNode({ k, v, depth = 0 }: { k?: string; v: unknown; depth?: number }) {
  const [open, setOpen] = useState(depth < 2);
  const isObj = v !== null && typeof v === 'object';
  if (!isObj) {
    const color =
      typeof v === 'string'
        ? 'text-emerald-600 dark:text-emerald-400'
        : typeof v === 'number'
          ? 'text-amber-600 dark:text-amber-400'
          : typeof v === 'boolean'
            ? 'text-sky-600 dark:text-sky-400'
            : 'text-zinc-400';
    return (
      <div className="font-mono leading-relaxed" style={{ paddingLeft: depth * 14 }}>
        {k !== undefined && <span className="opacity-70">{k}: </span>}
        <span className={color}>{JSON.stringify(v)}</span>
      </div>
    );
  }
  const entries = Array.isArray(v) ? v.map((x, i) => [String(i), x] as const) : Object.entries(v as Record<string, unknown>);
  return (
    <div className="font-mono leading-relaxed" style={{ paddingLeft: depth * 14 }}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="hover:text-[var(--brand-accent)] font-semibold">
        {open ? '▾' : '▸'} {k !== undefined ? `${k}: ` : ''}
        <span className="opacity-60">{Array.isArray(v) ? `[${entries.length}]` : `{${entries.length}}`}</span>
      </button>
      {open && entries.map(([ck, cv]) => <TreeNode key={ck} k={ck} v={cv} depth={depth + 1} />)}
    </div>
  );
}

export default function JsonFormatterTool({
  initialFile,
  initialText,
}: {
  initialFile?: File | null;
  initialText?: string | null;
} = {}) {
  const [input, setInput] = useState('{\n  "name": "PaperDesk",\n  "offline": true,\n  "tools": ["PDF", "Excel", "OCR", "Video"],\n  "stats": { "uploads": 0, "privacy": "100%" }\n}');
  const [indent, setIndent] = useState(2);
  const [tab, setTab] = useState<'formatted' | 'tree'>('formatted');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialText) setInput(initialText);
  }, [initialText]);

  useEffect(() => {
    if (!initialFile) return;
    initialFile.text().then(setInput).catch(() => {});
  }, [initialFile]);

  const parsedState = useMemo(() => {
    try {
      const parsed = JSON.parse(input);
      const formatted = JSON.stringify(parsed, null, indent);
      return { valid: true as const, parsed, formatted, error: '' };
    } catch (e) {
      return {
        valid: false as const,
        parsed: null,
        formatted: '',
        error: e instanceof Error ? e.message : 'Invalid JSON',
      };
    }
  }, [input, indent]);

  const copyOut = async () => {
    await navigator.clipboard.writeText(parsedState.valid ? parsedState.formatted : input);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-[var(--edge)]">
        <label className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] cursor-pointer inline-flex items-center gap-1.5 font-semibold">
          <Upload className="w-3.5 h-3.5" /> Load .json
          <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => e.target.files?.[0]?.text().then(setInput)} />
        </label>
        <button type="button" onClick={() => setIndent(2)} className={`px-3 py-1.5 rounded-xl border font-semibold ${indent === 2 ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
          <Sparkles className="w-3.5 h-3.5 inline mr-1" /> 2 Spaces
        </button>
        <button type="button" onClick={() => setIndent(4)} className={`px-3 py-1.5 rounded-xl border font-semibold ${indent === 4 ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
          4 Spaces
        </button>
        <button type="button" onClick={() => setIndent(0)} className={`px-3 py-1.5 rounded-xl border font-semibold ${indent === 0 ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
          <Minimize2 className="w-3.5 h-3.5 inline mr-1" /> Minify
        </button>
        <button
          type="button"
          disabled={!parsedState.valid}
          onClick={() => parsedState.valid && setInput(JSON.stringify(sortJsonKeys(parsedState.parsed), null, Math.max(2, indent)))}
          className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1 disabled:opacity-40"
        >
          <ArrowDownAZ className="w-3.5 h-3.5" /> Sort Keys
        </button>

        <div className="ml-auto flex items-center gap-1.5">
          {(['formatted', 'tree'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={`px-3 py-1.5 rounded-xl border capitalize font-semibold ${tab === t ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
              {t === 'tree' ? 'Tree View' : 'Formatted'}
            </button>
          ))}
          <button type="button" onClick={copyOut} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Copied' : 'Copy'}
          </button>
          <button type="button" disabled={!parsedState.valid} onClick={() => parsedState.valid && triggerDownload(new Blob([parsedState.formatted], { type: 'application/json' }), 'formatted.json')} className="btn-primary px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 disabled:opacity-40">
            <Download className="w-3.5 h-3.5" /> Save .json
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono">
        <span className={parsedState.valid ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-500 font-bold'}>
          {parsedState.valid ? '✓ Valid JSON' : `✗ ${parsedState.error}`}
        </span>
        <span className="opacity-65">{new Blob([input]).size} B input → {parsedState.valid ? new Blob([parsedState.formatted]).size : 0} B output</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={16}
          placeholder="Paste raw JSON..."
          className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 font-mono outline-none"
        />
        {tab === 'formatted' ? (
          <textarea
            readOnly
            value={parsedState.valid ? parsedState.formatted : ''}
            rows={16}
            placeholder="Formatted output..."
            className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono outline-none"
          />
        ) : (
          <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-4 max-h-[420px] overflow-auto">
            {parsedState.valid ? <TreeNode v={parsedState.parsed} /> : <span className="text-rose-500">Fix JSON syntax to inspect tree.</span>}
          </div>
        )}
      </div>
    </div>
  );
}
