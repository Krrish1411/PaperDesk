import { useMemo, useState } from 'react';

export type DevExtMode =
  | 'code-minify'
  | 'cron'
  | 'color-contrast'
  | 'css-playground'
  | 'html-entities'
  | 'cidr'
  | 'browser-info'
  | 'svg-to-jsx';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance([r, g, b]: [number, number, number]) {
  const a = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}

export default function DevExtendedTools({ mode }: { mode: DevExtMode }) {
  const [code, setCode] = useState('<div class="card">  <h1>Hello</h1>  <p>PaperDesk</p> </div>');
  const [codeOut, setCodeOut] = useState('');
  const [cron, setCron] = useState('*/15 9-18 * * 1-5');
  const [fgHex, setFgHex] = useState('#ffffff');
  const [bgHex, setBgHex] = useState('#4f46e5');
  const [gradA, setGradA] = useState('#6366f1');
  const [gradB, setGradB] = useState('#06b6d4');
  const [gradAngle, setGradAngle] = useState(135);
  const [shadowBlur, setShadowBlur] = useState(24);
  const [cidr, setCidr] = useState('192.168.1.42/24');
  const [svgInput, setSvgInput] = useState('<svg width="24" height="24" stroke-width="2" class="icon"><path d="M5 12h14"/></svg>');

  const cronSummary = useMemo(() => {
    const parts = cron.trim().split(/\s+/);
    if (parts.length !== 5) return 'Enter a standard 5-field cron expression (min hour dom month dow)';
    const [m, h, dom, mon, dow] = parts;
    return `Runs at minute [${m}], hour [${h}], day-of-month [${dom}], month [${mon}], day-of-week [${dow}].`;
  }, [cron]);

  if (mode === 'code-minify') {
    const minify = () => setCodeOut(code.replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim());
    const beautify = () => setCodeOut(code.replace(/></g, '>\n<').replace(/\{/g, ' {\n  ').replace(/;/g, ';\n  ').replace(/\}/g, '\n}\n'));
    return (
      <div className="space-y-3 text-xs">
        <div className="flex gap-2">
          <button onClick={beautify} className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-medium">Beautify</button>
          <button onClick={minify} className="px-3.5 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 font-medium">Minify</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={10} value={code} onChange={(e) => setCode(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
          <textarea readOnly rows={10} value={codeOut} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        </div>
      </div>
    );
  }

  if (mode === 'cron') {
    return (
      <div className="space-y-4 max-w-lg text-xs">
        <input value={cron} onChange={(e) => setCron(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2.5 font-mono text-base" />
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2">
          <div className="font-semibold text-indigo-400">{cronSummary}</div>
          <div className="flex flex-wrap gap-1.5 pt-2">
            {['*/5 * * * *', '0 9 * * 1-5', '0 0 1 * *', '30 23 * * 0'].map((p) => (
              <button key={p} onClick={() => setCron(p)} className="px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 font-mono">{p}</button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'color-contrast') {
    const l1 = luminance(hexToRgb(fgHex));
    const l2 = luminance(hexToRgb(bgHex));
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-2xl text-xs">
        <div className="space-y-3">
          <label className="flex items-center gap-3"><input type="color" value={fgHex} onChange={(e) => setFgHex(e.target.value)} /> <span>Foreground: <code>{fgHex}</code></span></label>
          <label className="flex items-center gap-3"><input type="color" value={bgHex} onChange={(e) => setBgHex(e.target.value)} /> <span>Background: <code>{bgHex}</code></span></label>
          <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-1">
            <div>WCAG Contrast Ratio: <strong className="text-base">{ratio.toFixed(2)}:1</strong></div>
            <div>AA Normal Text: <strong className={ratio >= 4.5 ? 'text-emerald-500' : 'text-rose-500'}>{ratio >= 4.5 ? 'PASS' : 'FAIL'}</strong></div>
            <div>AAA Normal Text: <strong className={ratio >= 7 ? 'text-emerald-500' : 'text-rose-500'}>{ratio >= 7 ? 'PASS' : 'FAIL'}</strong></div>
          </div>
        </div>
        <div className="rounded-2xl p-6 flex items-center justify-center font-bold text-lg" style={{ color: fgHex, backgroundColor: bgHex }}>
          Preview Contrast Sample
        </div>
      </div>
    );
  }

  if (mode === 'css-playground') {
    const cssText = `background: linear-gradient(${gradAngle}deg, ${gradA}, ${gradB});\nbox-shadow: 0 12px ${shadowBlur}px -4px rgba(0,0,0,0.35);`;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="space-y-3">
          <div className="flex gap-4">
            <label className="flex items-center gap-2"><input type="color" value={gradA} onChange={(e) => setGradA(e.target.value)} /> Stop A</label>
            <label className="flex items-center gap-2"><input type="color" value={gradB} onChange={(e) => setGradB(e.target.value)} /> Stop B</label>
          </div>
          <label className="block">Angle ({gradAngle}°)<input type="range" min={0} max={360} value={gradAngle} onChange={(e) => setGradAngle(Number(e.target.value))} className="w-full accent-indigo-500" /></label>
          <label className="block">Shadow Blur ({shadowBlur}px)<input type="range" min={0} max={60} value={shadowBlur} onChange={(e) => setShadowBlur(Number(e.target.value))} className="w-full accent-indigo-500" /></label>
          <pre className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 font-mono overflow-auto">{cssText}</pre>
        </div>
        <div className="flex items-center justify-center p-8 rounded-2xl border border-zinc-200 dark:border-zinc-800">
          <div className="w-48 h-32 rounded-2xl" style={{ background: `linear-gradient(${gradAngle}deg, ${gradA}, ${gradB})`, boxShadow: `0 12px ${shadowBlur}px -4px rgba(0,0,0,0.35)` }} />
        </div>
      </div>
    );
  }

  if (mode === 'html-entities') {
    const encode = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
    const decode = (s: string) => { const d = document.createElement('textarea'); d.innerHTML = s; return d.value; };
    return (
      <div className="space-y-3 text-xs">
        <textarea rows={5} value={code} onChange={(e) => setCode(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        <div className="flex gap-2">
          <button onClick={() => setCodeOut(encode(code))} className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white">Encode Entities</button>
          <button onClick={() => setCodeOut(decode(code))} className="px-3.5 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700">Decode Entities</button>
        </div>
        <textarea readOnly rows={5} value={codeOut} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
      </div>
    );
  }

  if (mode === 'cidr') {
    const [ipStr, prefixStr] = cidr.split('/');
    const prefix = Math.min(32, Math.max(0, parseInt(prefixStr || '24', 10)));
    const octets = (ipStr || '0.0.0.0').split('.').map((n) => parseInt(n, 10) & 255);
    const ipInt = ((octets[0] ?? 0) << 24) | ((octets[1] ?? 0) << 16) | ((octets[2] ?? 0) << 8) | (octets[3] ?? 0);
    const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
    const net = (ipInt & mask) >>> 0;
    const bcast = (net | (~mask >>> 0)) >>> 0;
    const fmt = (v: number) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].join('.');
    const hosts = prefix >= 31 ? Math.pow(2, 32 - prefix) : Math.max(0, Math.pow(2, 32 - prefix) - 2);
    return (
      <div className="space-y-4 max-w-lg text-xs">
        <input value={cidr} onChange={(e) => setCidr(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm" />
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-1.5 font-mono">
          <div>Network: <strong>{fmt(net)}</strong></div>
          <div>Broadcast: <strong>{fmt(bcast)}</strong></div>
          <div>Netmask: <strong>{fmt(mask)}</strong></div>
          <div>Usable Hosts: <strong className="text-indigo-400">{hosts.toLocaleString()}</strong></div>
        </div>
      </div>
    );
  }

  if (mode === 'browser-info') {
    const hasWebGpu = 'gpu' in navigator;
    const rows: [string, string][] = [
      ['Viewport', `${window.innerWidth || 0} × ${window.innerHeight || 0}`],
      ['Device Pixel Ratio', `${window.devicePixelRatio || 1}x`],
      ['CPU Threads', `${navigator.hardwareConcurrency || 'N/A'}`],
      ['WebAssembly', typeof WebAssembly === 'object' ? 'Supported' : 'No'],
      ['WebGPU', hasWebGpu ? 'Supported' : 'Not available'],
      ['Language', navigator.language],
    ];
    const reportJson = JSON.stringify(
      Object.fromEntries([...rows, ['UserAgent', navigator.userAgent]]),
      null,
      2,
    );
    return (
      <div className="space-y-4 text-xs font-mono">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(reportJson)}
            className="btn-paper px-3.5 py-1.5 rounded-xl bg-[var(--surface)] font-sans font-semibold"
          >
            Copy Report JSON
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {rows.map(([k, v]) => (
            <div key={k} className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <div className="text-zinc-500">{k}</div>
              <div className="font-semibold text-sm mt-0.5">{v}</div>
            </div>
          ))}
          <div className="sm:col-span-2 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 break-all">
            <div className="text-zinc-500 mb-1">User Agent</div>
            {navigator.userAgent}
          </div>
        </div>
      </div>
    );
  }

  // SVG to JSX
  const jsx = svgInput
    .replace(/\bclass=/g, 'className=')
    .replace(/([a-z]+)-([a-z]+)=/g, (_, a, b) => `${a}${b[0].toUpperCase()}${b.slice(1)}=`);
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
      <textarea rows={10} value={svgInput} onChange={(e) => setSvgInput(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
      <textarea readOnly rows={10} value={`export function Icon() {\n  return (\n    ${jsx}\n  );\n}`} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
    </div>
  );
}
