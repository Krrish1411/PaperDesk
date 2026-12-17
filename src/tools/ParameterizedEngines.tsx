import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, RefreshCw } from 'lucide-react';
import { EngineConfig, ToolDefinition } from '../types/tool';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { runFormula, runGenerator, runTextPreset } from './parameterizedHelpers';
import { CustomSelect } from '../components/CustomSelect';
import { ToolDropzone, ToolSectionCard } from '../components/ToolWorkspace';

export type AmountWordsMode = 'indian-inr' | 'international';

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function chunkUnder1000(x: number): string {
  if (x === 0) return '';
  if (x < 20) return ONES[x];
  if (x < 100) return `${TENS[Math.floor(x / 10)]}${x % 10 ? ' ' + ONES[x % 10] : ''}`;
  return `${ONES[Math.floor(x / 100)]} Hundred${x % 100 ? ' ' + chunkUnder1000(x % 100) : ''}`;
}

function indianIntToWords(n: number): string {
  if (n === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  if (crore > 0) parts.push(`${indianIntToWords(crore)} Crore`);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  if (lakh > 0) parts.push(`${chunkUnder1000(lakh)} Lakh`);
  const thousand = Math.floor((n % 100_000) / 1_000);
  if (thousand > 0) parts.push(`${chunkUnder1000(thousand)} Thousand`);
  const rest = n % 1_000;
  if (rest > 0) parts.push(chunkUnder1000(rest));
  return parts.join(' ').trim();
}

function internationalIntToWords(n: number): string {
  if (n === 0) return 'Zero';
  const scales = ['', 'Thousand', 'Million', 'Billion', 'Trillion'];
  let rem = n;
  let i = 0;
  const parts: string[] = [];
  while (rem > 0 && i < scales.length) {
    const c = rem % 1000;
    if (c) parts.unshift(`${chunkUnder1000(c)}${scales[i] ? ' ' + scales[i] : ''}`);
    rem = Math.floor(rem / 1000);
    i++;
  }
  return parts.join(' ').trim();
}

export function numberToWords(num: number, mode: AmountWordsMode = 'indian-inr'): string {
  if (!Number.isFinite(num)) return 'Zero';
  const sign = num < 0 ? 'Minus ' : '';
  const abs = Math.abs(num);

  if (mode === 'international') {
    const whole = Math.floor(abs);
    const cents = Math.round((abs - whole) * 100);
    const adjWhole = cents === 100 ? whole + 1 : whole;
    const adjCents = cents === 100 ? 0 : cents;
    const base = internationalIntToWords(adjWhole);
    if (adjCents > 0) {
      return `${sign}${base} Point ${internationalIntToWords(adjCents)}`;
    }
    return `${sign}${base}`;
  }

  let whole = Math.floor(abs);
  let paise = Math.round((abs - whole) * 100);
  if (paise === 100) {
    whole += 1;
    paise = 0;
  }

  const rupeeUnit = whole === 1 ? 'Rupee' : 'Rupees';
  const wholeWords = `${indianIntToWords(whole)} ${rupeeUnit}`;
  if (paise > 0) {
    const paiseUnit = paise === 1 ? 'Paisa' : 'Paise';
    return `${sign}${wholeWords} and ${indianIntToWords(paise)} ${paiseUnit} Only`;
  }
  return `${sign}${wholeWords} Only`;
}

function ImagePresetView({ cfg }: { cfg: Extract<EngineConfig, { kind: 'image-preset' }> }) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  const updatePreviewUrl = (blob: Blob) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const next = URL.createObjectURL(blob);
    previewUrlRef.current = next;
    setPreviewUrl(next);
  };

  const handleFile = (f: File) => {
    setFile(f);
    const img = new Image();
    const srcUrl = URL.createObjectURL(f);
    img.onerror = () => URL.revokeObjectURL(srcUrl);
    img.onload = () => {
      URL.revokeObjectURL(srcUrl);
      const c = document.createElement('canvas');
      const swap = cfg.rotateDeg === 90 || cfg.rotateDeg === 270;
      c.width = swap ? img.height : img.width;
      c.height = swap ? img.width : img.height;
      const ctx = c.getContext('2d')!;
      ctx.save();
      if (cfg.circleMask) {
        const sz = Math.min(c.width, c.height);
        c.width = sz;
        c.height = sz;
        ctx.beginPath();
        ctx.arc(sz / 2, sz / 2, sz / 2, 0, Math.PI * 2);
        ctx.clip();
      }
      if (cfg.filter) ctx.filter = cfg.filter;
      if (cfg.flip === 'horizontal') {
        ctx.translate(c.width, 0);
        ctx.scale(-1, 1);
      } else if (cfg.flip === 'vertical') {
        ctx.translate(0, c.height);
        ctx.scale(1, -1);
      }
      if (cfg.rotateDeg) {
        ctx.translate(c.width / 2, c.height / 2);
        ctx.rotate((cfg.rotateDeg * Math.PI) / 180);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
      } else {
        ctx.drawImage(img, 0, 0);
      }
      ctx.restore();
      c.toBlob(
        (b) => {
          if (!b) return;
          setOutBlob(b);
          updatePreviewUrl(b);
        },
        cfg.toMime,
        (cfg.quality ?? 90) / 100,
      );
    };
    img.src = srcUrl;
  };

  const ext = cfg.toMime.split('/')[1];

  return (
    <div className="space-y-4 text-xs">
      <ToolDropzone
        accept="image/*"
        title={file ? file.name : `Drop image to convert/process (.${ext})`}
        onFiles={(files) => files[0] && handleFile(files[0])}
      />
      {previewUrl && outBlob && (
        <ToolSectionCard className="space-y-3">
          <img src={previewUrl} alt="Result" className="max-h-72 rounded-xl border border-[var(--edge)]" />
          <button
            onClick={() => triggerDownload(outBlob, (file?.name.replace(/\.\w+$/, '') || 'output') + `.${ext}`)}
            className="btn-3d inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold"
          >
            <Download className="w-4 h-4" /> Download .{ext.toUpperCase()} ({(outBlob.size / 1024).toFixed(1)} KB)
          </button>
        </ToolSectionCard>
      )}
    </div>
  );
}

function UnitPresetView({ cfg }: { cfg: Extract<EngineConfig, { kind: 'unit-preset' }> }) {
  const [val, setVal] = useState(1);

  const convert = (x: number) => {
    if (cfg.special === 'c-to-f') return (x * 9) / 5 + 32;
    if (cfg.special === 'f-to-c') return ((x - 32) * 5) / 9;
    if (cfg.special === 'k-to-c') return x - 273.15;
    return x * cfg.factor;
  };

  return (
    <div className="max-w-lg space-y-4 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block p-4 rounded-xl border border-[var(--edge)] bg-[var(--surface)]">
          <span className="text-[var(--ink-2)] block mb-1 font-semibold">{cfg.fromLabel}</span>
          <input
            type="number"
            value={val}
            onChange={(e) => setVal(Number(e.target.value))}
            className="w-full text-xl font-mono font-bold bg-transparent outline-none"
          />
        </label>
        <ToolSectionCard muted>
          <span className="text-[var(--ink-2)] block mb-1 font-semibold">{cfg.toLabel}</span>
          <div className="text-xl font-mono font-bold text-[var(--brand-accent)]">
            {Number(convert(val).toFixed(6))}
          </div>
        </ToolSectionCard>
      </div>
    </div>
  );
}

function TextTransformView({ cfg }: { cfg: Extract<EngineConfig, { kind: 'text-transform' }> }) {
  const [input, setInput] = useState(
    cfg.transform === 'amount-words'
      ? '12540'
      : cfg.transform === 'csv-to-sql'
        ? 'id,name,role\n1,Alice,Admin\n2,Bob,Editor'
        : 'PaperDesk Offline Browser Toolkit 2026',
  );
  const [copied, setCopied] = useState(false);

  const [amountMode, setAmountMode] = useState<AmountWordsMode>('indian-inr');

  const output = useMemo(() => {
    const words = input.trim().split(/[\s_-]+/).filter(Boolean);
    switch (cfg.transform) {
      case 'camel':
        return words.map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join('');
      case 'snake':
        return words.map((w) => w.toLowerCase()).join('_');
      case 'kebab':
        return words.map((w) => w.toLowerCase()).join('-');
      case 'constant':
        return words.map((w) => w.toUpperCase()).join('_');
      case 'title':
        return input.replace(/\b\w+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
      case 'rot13':
        return input.replace(/[a-zA-Z]/g, (c) => {
          const base = c <= 'Z' ? 65 : 97;
          return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
        });
      case 'strip-html':
        return input.replace(/<[^>]+>/g, '');
      case 'reverse-words':
        return input.split(/\s+/).reverse().join(' ');
      case 'word-freq': {
        const counts = new Map<string, number>();
        input.toLowerCase().match(/\b[a-z0-9]+\b/g)?.forEach((w) => counts.set(w, (counts.get(w) ?? 0) + 1));
        return Array.from(counts.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([w, c]) => `${w}: ${c}`)
          .join('\n');
      }
      case 'bold-unicode':
        return input.replace(/[A-Za-z0-9]/g, (ch) => {
          const c = ch.charCodeAt(0);
          if (c >= 65 && c <= 90) return String.fromCodePoint(0x1d5d4 + (c - 65));
          if (c >= 97 && c <= 122) return String.fromCodePoint(0x1d5ee + (c - 97));
          return String.fromCodePoint(0x1d7ec + (c - 48));
        });
      case 'amount-words':
        return numberToWords(Number(input) || 0, amountMode);
      case 'csv-to-sql': {
        const rows = input.trim().split('\n').map((l) => l.split(',').map((c) => c.trim()));
        if (rows.length < 2) return '-- Paste CSV with header + rows';
        const cols = rows[0].join(', ');
        return rows
          .slice(1)
          .map((r) => `INSERT INTO data (${cols}) VALUES (${r.map((v) => `'${v.replace(/'/g, "''")}'`).join(', ')});`)
          .join('\n');
      }
    }
  }, [input, cfg.transform, amountMode]);

  return (
    <div className="space-y-3 text-xs">
      {cfg.transform === 'amount-words' && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAmountMode('indian-inr')}
            className={`px-3 py-1.5 rounded-lg border font-medium ${amountMode === 'indian-inr' ? 'btn-primary border-transparent' : 'border-[var(--edge)] bg-[var(--surface)]'}`}
          >
            Indian (Lakh / Crore + Paise)
          </button>
          <button
            type="button"
            onClick={() => setAmountMode('international')}
            className={`px-3 py-1.5 rounded-lg border font-medium ${amountMode === 'international' ? 'btn-primary border-transparent' : 'border-[var(--edge)] bg-[var(--surface)]'}`}
          >
            International (Million / Billion)
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <textarea rows={8} value={input} onChange={(e) => setInput(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 font-mono" />
        <textarea readOnly rows={8} value={output} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
      </div>
      <button
        onClick={async () => {
          await navigator.clipboard.writeText(output);
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        }}
        className="btn-paper inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--surface)] font-bold"
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? 'Copied' : 'Copy Output'}
      </button>
    </div>
  );
}

function CalcPresetView({ cfg }: { cfg: Extract<EngineConfig, { kind: 'calc-preset' }> }) {
  const [a, setA] = useState(10000);
  const [b, setB] = useState(25000);
  const [c, setC] = useState(5);

  const labels: Record<typeof cfg.preset, [string, string, string]> = {
    cagr: ['Initial Value ($)', 'Final Value ($)', 'Years'],
    breakeven: ['Fixed Costs ($)', 'Selling Price / Unit ($)', 'Variable Cost / Unit ($)'],
    'cpc-cpm': ['Total Ad Spend ($)', 'Total Clicks', 'Total Impressions'],
    commission: ['Sale Amount ($)', 'Commission Rate (%)', 'Flat Bonus ($)'],
    conversion: ['Conversions', 'Total Visitors', 'Avg Order Value ($)'],
    discount: ['Original Price ($)', 'Discount (%)', 'Tax Rate (%)'],
  };

  const results = useMemo(() => {
    if (cfg.preset === 'cagr') {
      const rate = a > 0 && c > 0 ? (Math.pow(b / a, 1 / c) - 1) * 100 : 0;
      return [['CAGR', `${rate.toFixed(2)}%`], ['Total Growth', `${(((b - a) / Math.max(1, a)) * 100).toFixed(1)}%`]];
    }
    if (cfg.preset === 'breakeven') {
      const margin = b - c;
      const units = margin > 0 ? Math.ceil(a / margin) : 0;
      return [['Break-Even Units', units.toLocaleString()], ['Break-Even Revenue', `$${(units * b).toLocaleString()}`]];
    }
    if (cfg.preset === 'cpc-cpm') {
      const cpc = b > 0 ? a / b : 0;
      const cpm = c > 0 ? (a / c) * 1000 : 0;
      const ctr = c > 0 ? (b / c) * 100 : 0;
      return [['CPC', `$${cpc.toFixed(2)}`], ['CPM', `$${cpm.toFixed(2)}`], ['CTR', `${ctr.toFixed(2)}%`]];
    }
    if (cfg.preset === 'commission') {
      const comm = a * (b / 100) + c;
      return [['Total Payout', `$${comm.toFixed(2)}`], ['Effective Rate', `${((comm / Math.max(1, a)) * 100).toFixed(2)}%`]];
    }
    if (cfg.preset === 'conversion') {
      const cr = b > 0 ? (a / b) * 100 : 0;
      return [['Conversion Rate', `${cr.toFixed(2)}%`], ['Total Revenue', `$${(a * c).toLocaleString()}`]];
    }
    const afterDisc = a * (1 - b / 100);
    const finalPrice = afterDisc * (1 + c / 100);
    return [['You Save', `$${(a - afterDisc).toFixed(2)}`], ['Final Price (with Tax)', `$${finalPrice.toFixed(2)}`]];
  }, [a, b, c, cfg.preset]);

  const [la, lb, lc] = labels[cfg.preset];
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-2xl text-xs">
      <div className="space-y-3">
        <label className="block"><span className="text-[var(--ink-2)]">{la}</span><input type="number" value={a} onChange={(e) => setA(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] px-3 py-2 text-sm" /></label>
        <label className="block"><span className="text-[var(--ink-2)]">{lb}</span><input type="number" value={b} onChange={(e) => setB(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] px-3 py-2 text-sm" /></label>
        <label className="block"><span className="text-[var(--ink-2)]">{lc}</span><input type="number" value={c} onChange={(e) => setC(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] px-3 py-2 text-sm" /></label>
      </div>
      <ToolSectionCard muted className="p-5 space-y-3">
        {results.map(([k, v]) => (
          <div key={k} className="flex justify-between items-center text-sm">
            <span className="text-[var(--ink-2)]">{k}</span>
            <strong className="text-lg font-mono text-[var(--brand-accent)]">{v}</strong>
          </div>
        ))}
      </ToolSectionCard>
    </div>
  );
}

function CssGenView({ cfg }: { cfg: Extract<EngineConfig, { kind: 'css-gen' }> }) {
  const [p1, setP1] = useState(42);
  const [p2, setP2] = useState(58);
  const [p3, setP3] = useState(65);
  const [p4, setP4] = useState(35);

  if (cfg.preset === 'blob') {
    const br = `${p1}% ${100 - p1}% ${p2}% ${100 - p2}% / ${p3}% ${p4}% ${100 - p4}% ${100 - p3}%`;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center text-xs">
        <div className="space-y-3">
          {(
            [
              [p1, setP1, 'Top'],
              [p2, setP2, 'Bottom'],
              [p3, setP3, 'Left'],
              [p4, setP4, 'Right'],
            ] as const
          ).map(([v, fn, l]) => (
            <label key={l} className="block">{l} ({v}%)<input type="range" min={10} max={90} value={v} onChange={(e) => fn(Number(e.target.value))} className="w-full" /></label>
          ))}
          <pre className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono">border-radius: {br};</pre>
        </div>
        <div className="flex justify-center p-8">
          <div className="w-44 h-44 bg-amber-300 border-2 border-[var(--ink)]" style={{ borderRadius: br }} />
        </div>
      </div>
    );
  }

  if (cfg.preset === 'clamp') {
    const minPx = Math.max(12, p1);
    const maxPx = Math.max(minPx + 4, p2);
    const css = `font-size: clamp(${minPx}px, ${(minPx / 16).toFixed(2)}rem + 1.5vw, ${maxPx}px);`;
    return (
      <div className="space-y-4 max-w-lg text-xs">
        <label className="block">Min px ({minPx}px)<input type="range" min={12} max={48} value={p1} onChange={(e) => setP1(Number(e.target.value))} className="w-full" /></label>
        <label className="block">Max px ({maxPx}px)<input type="range" min={20} max={96} value={p2} onChange={(e) => setP2(Number(e.target.value))} className="w-full" /></label>
        <pre className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono">{css}</pre>
      </div>
    );
  }

  const pat = `background-image: radial-gradient(#18181b ${Math.max(1, Math.round(p1 / 20))}px, transparent 1px);\nbackground-size: ${Math.max(8, p2 / 2)}px ${Math.max(8, p2 / 2)}px;`;
  return (
    <div className="space-y-3 max-w-lg text-xs">
      <label className="block">Dot Size<input type="range" min={20} max={80} value={p1} onChange={(e) => setP1(Number(e.target.value))} className="w-full" /></label>
      <label className="block">Grid Spacing<input type="range" min={16} max={80} value={p2} onChange={(e) => setP2(Number(e.target.value))} className="w-full" /></label>
      <div className="h-32 rounded-xl border border-[var(--edge)] bg-white" style={{ backgroundImage: `radial-gradient(#18181b ${Math.max(1, Math.round(p1 / 20))}px, transparent 1px)`, backgroundSize: `${Math.max(8, p2 / 2)}px ${Math.max(8, p2 / 2)}px` }} />
      <pre className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono">{pat}</pre>
    </div>
  );
}

function CodeToImageView() {
  const [code, setCode] = useState('const tools = await PaperDesk.run({\n  privacy: "100% browser",\n  uploads: 0,\n});');
  const [bg, setBg] = useState('#fef08a');
  const exportPng = () => {
    const lines = code.split('\n');
    const c = document.createElement('canvas');
    c.width = 760;
    c.height = Math.max(220, lines.length * 26 + 130);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(42, 42, c.width - 84, c.height - 84);
    ctx.fillStyle = '#e4e4e7';
    ctx.font = '15px monospace';
    lines.forEach((l, i) => ctx.fillText(l, 70, 96 + i * 26));
    c.toBlob((b) => b && triggerDownload(b, 'snippet.png'), 'image/png');
  };
  return (
    <div className="space-y-3 text-xs max-w-2xl">
      <textarea rows={6} value={code} onChange={(e) => setCode(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-zinc-950 text-zinc-100 p-4 font-mono" />
      <div className="flex items-center gap-3">
        <label className="inline-flex items-center gap-2"><input type="color" value={bg} onChange={(e) => setBg(e.target.value)} /> Frame Color</label>
        <button onClick={exportPng} className="btn-primary px-4 py-2 rounded-xl font-bold">Export PNG</button>
      </div>
    </div>
  );
}

function BatchRenamerView() {
  const [files, setFiles] = useState<File[]>([]);
  const [prefix, setPrefix] = useState('paperdesk_');
  const packRenamed = async () => {
    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      zip.file(`${prefix}${String(i + 1).padStart(2, '0')}_${f.name}`, await f.arrayBuffer());
    }
    triggerDownload(await zip.generateAsync({ type: 'blob' }), 'renamed_files.zip');
  };
  return (
    <ToolSectionCard className="max-w-lg text-xs">
      <ToolDropzone
        multiple
        compact
        title={files.length > 0 ? `${files.length} file(s) queued` : 'Drop multiple files to rename & zip'}
        onFiles={(list) => setFiles(list)}
      />
      <input value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="Prefix" className="w-full rounded-xl border border-[var(--edge)] px-3 py-2 bg-[var(--surface)]" />
      <button disabled={files.length === 0} onClick={packRenamed} className="btn-3d px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold disabled:opacity-40">
        Rename {files.length} File(s) &amp; Download ZIP
      </button>
    </ToolSectionCard>
  );
}

function ConventionalCommitView() {
  const [type, setType] = useState('feat');
  const [scope, setScope] = useState('office');
  const [msg, setMsg] = useState('add virtualized Excel AutoFilter dropdown');
  const full = `${type}${scope ? `(${scope})` : ''}: ${msg}`;
  return (
    <ToolSectionCard className="max-w-lg text-xs">
      <div className="grid grid-cols-2 gap-2">
        <CustomSelect
          value={type}
          onChange={setType}
          aria-label="Commit type"
          className="w-full"
          options={['feat', 'fix', 'docs', 'refactor', 'perf', 'test', 'chore']}
        />
        <input value={scope} onChange={(e) => setScope(e.target.value)} placeholder="scope" className="rounded-xl border border-[var(--edge)] px-3 py-2 bg-[var(--surface)]" />
      </div>
      <input value={msg} onChange={(e) => setMsg(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] px-3 py-2 bg-[var(--surface)]" />
      <div className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono font-bold select-all">{full}</div>
    </ToolSectionCard>
  );
}

export function shouldExportPngPreset(platform: string): boolean {
  return /favicon|apple\s*touch|pwa|server[\s-]*icon/i.test(platform);
}

function SocialResizePresetView({ cfg }: { cfg: Extract<EngineConfig, { kind: 'social-resize-preset' }> }) {
  const isPngPreset = shouldExportPngPreset(cfg.platform);
  const mime = isPngPreset ? 'image/png' : 'image/jpeg';
  const ext = isPngPreset ? 'png' : 'jpg';
  const formatLabel = isPngPreset ? 'PNG' : 'JPEG';
  const [file, setFile] = useState<File | null>(null);
  const [fit, setFit] = useState<'cover' | 'contain'>('cover');
  const [bg, setBg] = useState('#18181b');
  const [previewUrl, setPreviewUrl] = useState('');
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  const updatePreviewUrl = (blob: Blob) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const next = URL.createObjectURL(blob);
    previewUrlRef.current = next;
    setPreviewUrl(next);
  };

  const render = (f: File, fitMode: 'cover' | 'contain', bgColor: string) => {
    const img = new Image();
    const srcUrl = URL.createObjectURL(f);
    img.onerror = () => URL.revokeObjectURL(srcUrl);
    img.onload = () => {
      URL.revokeObjectURL(srcUrl);
      const c = document.createElement('canvas');
      c.width = cfg.width;
      c.height = cfg.height;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, c.width, c.height);
      const scale =
        fitMode === 'cover'
          ? Math.max(c.width / img.width, c.height / img.height)
          : Math.min(c.width / img.width, c.height / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
      c.toBlob((b) => {
        if (!b) return;
        setOutBlob(b);
        updatePreviewUrl(b);
      }, mime, isPngPreset ? undefined : 0.92);
    };
    img.src = srcUrl;
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
        <span className="font-bold">{cfg.platform}</span>
        <span className="font-mono px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--edge)]">{cfg.width} × {cfg.height} px</span>
        <CustomSelect
          size="sm"
          value={fit}
          onChange={(v) => {
            const next = v as 'cover' | 'contain';
            setFit(next);
            if (file) render(file, next, bg);
          }}
          aria-label="Fit mode"
          options={[
            { value: 'cover', label: 'Fill & Crop (Cover)' },
            { value: 'contain', label: 'Fit Inside (Contain)' },
          ]}
        />
        {fit === 'contain' && (
          <input
            type="color"
            value={bg}
            onChange={(e) => {
              setBg(e.target.value);
              if (file) render(file, fit, e.target.value);
            }}
            className="w-7 h-7 rounded border border-[var(--edge)] cursor-pointer"
          />
        )}
      </div>

      <ToolDropzone
        accept="image/*"
        title={file ? file.name : `Drop photo to fit ${cfg.platform} (${cfg.width}×${cfg.height})`}
        onFiles={(files) => {
          const f = files[0];
          if (!f) return;
          setFile(f);
          render(f, fit, bg);
        }}
      />

      {previewUrl && outBlob && (
        <div className="space-y-3">
          <img src={previewUrl} alt={cfg.platform} className="max-h-96 rounded-xl border border-[var(--edge)] shadow" />
          <button
            type="button"
            onClick={() => triggerDownload(outBlob, `${cfg.platform.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${cfg.width}x${cfg.height}.${ext}`)}
            className="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl font-bold"
          >
            <Download className="w-4 h-4" /> Download {cfg.width}×{cfg.height} {formatLabel} ({(outBlob.size / 1024).toFixed(1)} KB)
          </button>
        </div>
      )}
    </div>
  );
}

function CalcFormulaView({ cfg }: { cfg: Extract<EngineConfig, { kind: 'calc-formula' }> }) {
  const [vals, setVals] = useState<Record<string, number>>(() =>
    Object.fromEntries(cfg.inputs.map((inp) => [inp.key, inp.defaultVal])),
  );
  const hasCurrencyUnit =
    (cfg.resultUnit && cfg.resultUnit.includes('₹')) ||
    cfg.inputs.some((inp) => inp.unit && inp.unit.includes('₹'));
  const [currency, setCurrency] = useState<'₹' | '$' | '€' | '£'>('₹');
  const formatUnit = (u?: string) => (u ? u.replace(/₹/g, currency) : '');

  const res = runFormula(cfg.formula, vals);
  const prec = cfg.precision ?? 2;

  return (
    <div className="max-w-lg space-y-4 text-xs">
      {hasCurrencyUnit && (
        <div className="flex items-center gap-2">
          <span className="font-semibold opacity-70">Currency:</span>
          <CustomSelect
            size="sm"
            aria-label="Currency"
            value={currency}
            onChange={(v) => setCurrency(v as '₹' | '$' | '€' | '£')}
            className="font-semibold"
            options={[
              { value: '₹', label: 'INR (₹)' },
              { value: '$', label: 'USD ($)' },
              { value: '€', label: 'EUR (€)' },
              { value: '£', label: 'GBP (£)' },
            ]}
          />
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {cfg.inputs.map((inp) => (
          <label key={inp.key} className="block p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-1">
            <span className="opacity-70 font-semibold block">
              {inp.label} {inp.unit ? `(${formatUnit(inp.unit)})` : ''}
            </span>
            <input
              type="number"
              step={inp.step ?? 1}
              value={vals[inp.key] ?? inp.defaultVal}
              onChange={(e) => setVals((prev) => ({ ...prev, [inp.key]: Number(e.target.value) }))}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)] font-mono font-bold"
            />
          </label>
        ))}
      </div>
      <div className="p-5 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
        <div className="opacity-65 uppercase text-[10px] font-bold">{cfg.resultLabel}</div>
        <div className="text-3xl font-extrabold font-mono mt-1 text-[var(--brand-accent)]">
          {Number.isFinite(res) ? res.toFixed(prec) : '—'} {formatUnit(cfg.resultUnit)}
        </div>
      </div>
    </div>
  );
}

function TextPresetView({ cfg }: { cfg: Extract<EngineConfig, { kind: 'text-preset' }> }) {
  const [input, setInput] = useState('PaperDesk runs 100% locally in your browser!');
  const [copied, setCopied] = useState(false);
  const output = useMemo(() => runTextPreset(cfg.preset, input), [cfg.preset, input]);

  const copy = async () => {
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
      <div className="space-y-2">
        <span className="font-bold opacity-75">Input</span>
        <textarea
          rows={7}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 font-mono"
        />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-bold opacity-75">Output</span>
          <button type="button" onClick={copy} className="btn-paper px-2.5 py-1 rounded-lg bg-[var(--surface)] inline-flex items-center gap-1 font-semibold">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <textarea rows={7} readOnly value={output} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
      </div>
    </div>
  );
}

function DicePips({ n }: { n: number }) {
  const layouts: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = new Set(layouts[n] ?? [4]);
  return (
    <div className="grid grid-cols-3 gap-1.5 w-12 h-12 p-1.5">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={`rounded-full ${active.has(i) ? 'bg-zinc-900' : 'bg-transparent'}`}
        />
      ))}
    </div>
  );
}

function Interactive3DDice({ gen }: { gen: 'dice-d6' | 'dice-d20' | 'dice-d100' }) {
  const max = gen === 'dice-d6' ? 6 : gen === 'dice-d20' ? 20 : 100;
  const [result, setResult] = useState(() => Math.floor(Math.random() * max) + 1);
  const [rot, setRot] = useState({ x: 18, y: -24, z: 0 });
  const [rolling, setRolling] = useState(false);
  const [history, setHistory] = useState<number[]>([]);

  const faceTargets: Record<number, { x: number; y: number }> = {
    1: { x: 0, y: 0 },
    2: { x: 0, y: -90 },
    3: { x: -90, y: 0 },
    4: { x: 90, y: 0 },
    5: { x: 0, y: 90 },
    6: { x: 0, y: 180 },
  };

  const roll = () => {
    const next = Math.floor(Math.random() * max) + 1;
    const face = gen === 'dice-d6' ? next : ((next - 1) % 6) + 1;
    const tgt = faceTargets[face];
    setRolling(true);
    setRot((prev) => ({
      x: prev.x - (prev.x % 360) + 720 + tgt.x,
      y: prev.y - (prev.y % 360) + 720 + tgt.y,
      z: 0,
    }));
    setTimeout(() => {
      setResult(next);
      setHistory((h) => [next, ...h.slice(0, 9)]);
      setRolling(false);
    }, 760);
  };

  const faceStyle = (transform: string): CSSProperties => ({
    position: 'absolute',
    inset: 0,
    backfaceVisibility: 'hidden',
    transform,
  });

  return (
    <div className="max-w-md space-y-5 text-xs">
      <div className="p-8 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] flex flex-col items-center gap-5">
        <div style={{ perspective: '700px' }} className="py-2">
          <div
            onClick={roll}
            style={{
              width: '92px',
              height: '92px',
              transformStyle: 'preserve-3d',
              transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg) rotateZ(${rot.z}deg)`,
              transition: 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="relative cursor-pointer select-none"
          >
            {[
              { n: 1, t: 'translateZ(46px)' },
              { n: 2, t: 'rotateY(90deg) translateZ(46px)' },
              { n: 3, t: 'rotateX(90deg) translateZ(46px)' },
              { n: 4, t: 'rotateX(-90deg) translateZ(46px)' },
              { n: 5, t: 'rotateY(-90deg) translateZ(46px)' },
              { n: 6, t: 'rotateY(180deg) translateZ(46px)' },
            ].map((f) => (
              <div
                key={f.n}
                style={faceStyle(f.t)}
                className="rounded-2xl border-2 border-zinc-900 bg-gradient-to-br from-amber-50 to-amber-200 text-zinc-950 shadow-inner flex items-center justify-center font-black text-2xl font-mono"
              >
                {gen === 'dice-d6' ? <DicePips n={f.n} /> : <span>{rolling ? '?' : result}</span>}
              </div>
            ))}
          </div>
        </div>

        <div className="text-center">
          <div className="text-[10px] uppercase opacity-60 font-bold">{gen.replace('dice-', '').toUpperCase()} Result</div>
          <div className="text-3xl font-black font-mono text-[var(--brand-accent)]">
            {rolling ? '...' : result}
          </div>
        </div>

        <button type="button" disabled={rolling} onClick={roll} className="btn-primary px-6 py-2.5 rounded-xl font-bold inline-flex items-center gap-2 disabled:opacity-60">
          <RefreshCw className={`w-4 h-4 ${rolling ? 'animate-spin' : ''}`} />
          {rolling ? 'Rolling...' : `Roll ${gen.replace('dice-', '').toUpperCase()}`}
        </button>
      </div>

      {history.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="opacity-65 font-semibold mr-1">Recent Rolls:</span>
          {history.map((v, i) => (
            <span key={i} className="px-2.5 py-1 rounded-lg border border-[var(--edge)] bg-[var(--surface)] font-mono font-bold">
              {v}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Interactive3DCoin() {
  const [side, setSide] = useState<'Heads' | 'Tails'>('Heads');
  const [deg, setDeg] = useState(0);
  const [flipping, setFlipping] = useState(false);

  const flip = () => {
    const next: 'Heads' | 'Tails' = Math.random() < 0.5 ? 'Heads' : 'Tails';
    setFlipping(true);
    setDeg((d) => d - (d % 360) + 1440 + (next === 'Tails' ? 180 : 0));
    setTimeout(() => {
      setSide(next);
      setFlipping(false);
    }, 780);
  };

  return (
    <div className="max-w-md space-y-4 text-xs">
      <div className="p-8 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] flex flex-col items-center gap-5">
        <div style={{ perspective: '700px' }}>
          <div
            onClick={flip}
            style={{
              width: '96px',
              height: '96px',
              transformStyle: 'preserve-3d',
              transform: `rotateY(${deg}deg)`,
              transition: 'transform 780ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="relative cursor-pointer"
          >
            <div style={{ backfaceVisibility: 'hidden' }} className="absolute inset-0 rounded-full border-4 border-amber-700 bg-amber-300 text-zinc-950 font-black text-base flex items-center justify-center shadow-lg">
              HEADS
            </div>
            <div style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }} className="absolute inset-0 rounded-full border-4 border-zinc-600 bg-zinc-200 text-zinc-950 font-black text-base flex items-center justify-center shadow-lg">
              TAILS
            </div>
          </div>
        </div>
        <div className="text-2xl font-black text-[var(--brand-accent)]">{flipping ? 'Flipping...' : side}</div>
        <button type="button" disabled={flipping} onClick={flip} className="btn-primary px-6 py-2.5 rounded-xl font-bold">
          Flip Coin
        </button>
      </div>
    </div>
  );
}

function GeneratorPresetView({ cfg }: { cfg: Extract<EngineConfig, { kind: 'generator-preset' }> }) {
  const [items, setItems] = useState<string[]>(() => Array.from({ length: 5 }, () => runGenerator(cfg.gen)));
  const [copied, setCopied] = useState(false);

  if (cfg.gen === 'dice-d6' || cfg.gen === 'dice-d20' || cfg.gen === 'dice-d100') {
    return <Interactive3DDice gen={cfg.gen} />;
  }
  if (cfg.gen === 'coin-flip') {
    return <Interactive3DCoin />;
  }

  const regen = () => setItems(Array.from({ length: 5 }, () => runGenerator(cfg.gen)));
  const copyAll = async () => {
    await navigator.clipboard.writeText(items.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="max-w-lg space-y-4 text-xs">
      <div className="flex gap-2">
        <button type="button" onClick={regen} className="btn-primary px-4 py-2 rounded-xl font-bold inline-flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" /> Generate New
        </button>
        <button type="button" onClick={copyAll} className="btn-paper px-4 py-2 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1.5">
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied!' : 'Copy All'}
        </button>
      </div>
      <div className="space-y-2">
        {items.map((it, idx) => (
          <div key={idx} className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono font-semibold whitespace-pre-wrap select-all">
            {it}
          </div>
        ))}
      </div>
    </div>
  );
}

import { getMergedPresets, type FamilyHubId } from './registry';

export default function ParameterizedEngines({
  config,
  familyId,
  initialPresetId,
  familyName,
}: {
  config?: EngineConfig;
  familyId?: FamilyHubId;
  initialPresetId?: string;
  familyName?: string;
}) {
  if (familyId) {
    return (
      <PresetFamilyHubView
        presets={getMergedPresets(familyId)}
        initialPresetId={initialPresetId}
        familyName={familyName ?? familyId}
      />
    );
  }
  if (!config) return null;
  switch (config.kind) {
    case 'image-preset':
      return <ImagePresetView cfg={config} />;
    case 'unit-preset':
      return <UnitPresetView cfg={config} />;
    case 'text-transform':
      return <TextTransformView cfg={config} />;
    case 'calc-preset':
      return <CalcPresetView cfg={config} />;
    case 'css-gen':
      return <CssGenView cfg={config} />;
    case 'code-image':
      return <CodeToImageView />;
    case 'batch-rename':
      return <BatchRenamerView />;
    case 'conventional-commit':
      return <ConventionalCommitView />;
    case 'social-resize-preset':
      return <SocialResizePresetView cfg={config} />;
    case 'calc-formula':
      return <CalcFormulaView cfg={config} />;
    case 'text-preset':
      return <TextPresetView cfg={config} />;
    case 'generator-preset':
      return <GeneratorPresetView cfg={config} />;
  }
}

export function PresetFamilyHubView({
  presets,
  initialPresetId,
  familyName,
}: {
  presets: ToolDefinition[];
  initialPresetId?: string;
  familyName: string;
}) {
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (initialPresetId && presets.some((p) => p.id === initialPresetId)) return initialPresetId;
    return presets[0]?.id ?? '';
  });

  useEffect(() => {
    if (initialPresetId && presets.some((p) => p.id === initialPresetId)) {
      setSelectedId(initialPresetId);
    }
  }, [initialPresetId, presets]);

  const current = presets.find((p) => p.id === selectedId) ?? presets[0];
  if (!current || !current.engine) {
    return <div className="text-xs opacity-65">No presets available for {familyName}.</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] text-xs">
        <label className="font-bold opacity-75 shrink-0">{familyName} Preset:</label>
        <CustomSelect
          aria-label={`${familyName} preset`}
          value={current.id}
          onChange={setSelectedId}
          searchPlaceholder={`Filter ${familyName} presets…`}
          className="flex-1 min-w-[220px] max-w-md font-semibold"
          options={presets.map((p) => ({
            value: p.id,
            label: p.name,
            description: p.description,
          }))}
        />
        <span className="text-[11px] opacity-65">{presets.length} presets</span>
      </div>
      <ParameterizedEngines key={current.id} config={current.engine} />
    </div>
  );
}
