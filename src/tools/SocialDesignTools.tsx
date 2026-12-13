import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';

export type SocialDesignMode =
  | 'social-char'
  | 'caption-fmt'
  | 'utm'
  | 'url-clean'
  | 'box-shadow'
  | 'glass'
  | 'svg-wave'
  | 'mesh-grad';

export default function SocialDesignTools({ mode }: { mode: SocialDesignMode }) {
  const [text, setText] = useState(
    'PaperDesk runs 100% locally in your browser.\n\nNo uploads, no ads, instant exports. #privacy #browsertools',
  );
  const [copied, setCopied] = useState(false);

  // UTM & URL cleaner
  const [baseUrl, setBaseUrl] = useState('https://krrish1411.github.io/PaperDesk/?utm_source=twitter&fbclid=12345&ref=share');
  const [utmSource, setUtmSource] = useState('linkedin');
  const [utmMedium, setUtmMedium] = useState('social');
  const [utmCampaign, setUtmCampaign] = useState('launch');

  // CSS Shadow / Glass
  const [shX, setShX] = useState(0);
  const [shY, setShY] = useState(14);
  const [shBlur, setShBlur] = useState(32);
  const [shSpread, setShSpread] = useState(-4);
  const [shAlpha, setShAlpha] = useState(25);
  const [glassBlur, setGlassBlur] = useState(14);
  const [glassAlpha, setGlassAlpha] = useState(22);

  // SVG Wave & Mesh
  const [waveAmp, setWaveAmp] = useState(38);
  const [waveColor, setWaveColor] = useState('#3554f5');
  const [gradA, setGradA] = useState('#ffe766');
  const [gradB, setGradB] = useState('#a9b5ef');
  const [gradC, setGradC] = useState('#aee3c6');
  const [gradAngle, setGradAngle] = useState(135);

  const copyOut = (val: string) => {
    navigator.clipboard?.writeText(val);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  if (mode === 'social-char') {
    const limits = [
      { name: 'X / Twitter', max: 280 },
      { name: 'SMS Segment', max: 160 },
      { name: 'YouTube Title', max: 100 },
      { name: 'Instagram Caption', max: 2200 },
      { name: 'LinkedIn Post', max: 3000 },
    ];
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    return (
      <div className="space-y-4 text-xs">
        <textarea
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] p-3 text-sm"
        />
        <div className="text-[var(--ink-2)] font-mono">
          {text.length} chars · {words} words
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {limits.map((l) => {
            const pct = Math.min(100, Math.round((text.length / l.max) * 100));
            const over = text.length > l.max;
            return (
              <div key={l.name} className="p-3.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-1.5">
                <div className="flex justify-between font-bold">
                  <span>{l.name}</span>
                  <span className={over ? 'text-rose-500' : 'opacity-75'}>
                    {text.length} / {l.max}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full ${over ? 'bg-rose-500' : 'bg-[var(--brand-accent)]'}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (mode === 'caption-fmt') {
    const formatted = text
      .split('\n')
      .map((line) => (line.trim() === '' ? '\u2800' : line.trimEnd()))
      .join('\n');
    return (
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write your Instagram/LinkedIn caption with blank lines..."
            className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] p-3 text-sm"
          />
          <textarea
            readOnly
            rows={8}
            value={formatted}
            className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] p-3 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => copyOut(formatted)}
          className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied Spacer-Safe Caption' : 'Copy Instagram-Safe Caption'}
        </button>
      </div>
    );
  }

  if (mode === 'utm') {
    let built = baseUrl.split('?')[0];
    try {
      const u = new URL(baseUrl);
      if (utmSource) u.searchParams.set('utm_source', utmSource);
      if (utmMedium) u.searchParams.set('utm_medium', utmMedium);
      if (utmCampaign) u.searchParams.set('utm_campaign', utmCampaign);
      built = u.toString();
    } catch {
      built = 'Enter a valid https:// URL';
    }
    return (
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="sm:col-span-2 block space-y-1">
            <span className="font-semibold">Website URL</span>
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 font-mono" />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">utm_source</span>
            <input value={utmSource} onChange={(e) => setUtmSource(e.target.value)} className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 font-mono" />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">utm_medium</span>
            <input value={utmMedium} onChange={(e) => setUtmMedium(e.target.value)} className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 font-mono" />
          </label>
          <label className="sm:col-span-2 block space-y-1">
            <span className="font-semibold">utm_campaign</span>
            <input value={utmCampaign} onChange={(e) => setUtmCampaign(e.target.value)} className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 font-mono" />
          </label>
        </div>
        <div className="p-3.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono break-all">
          {built}
        </div>
        <button type="button" onClick={() => copyOut(built)} className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold">
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied URL' : 'Copy Campaign URL'}
        </button>
      </div>
    );
  }

  if (mode === 'url-clean') {
    const cleaned = useMemo(() => {
      try {
        const u = new URL(baseUrl);
        for (const k of Array.from(u.searchParams.keys())) {
          if (/^(utm_|fbclid|gclid|igshid|mc_cid|mc_eid|ref)$/i.test(k)) {
            u.searchParams.delete(k);
          }
        }
        return u.toString();
      } catch {
        return 'Paste a full https:// link to strip tracking parameters.';
      }
    }, [baseUrl]);

    return (
      <div className="space-y-4 text-xs">
        <input
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="https://example.com/?utm_source=...&fbclid=..."
          className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3.5 py-2.5 font-mono"
        />
        <div className="p-4 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono break-all text-sm">
          {cleaned}
        </div>
        <button type="button" onClick={() => copyOut(cleaned)} className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold">
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied Clean Link' : 'Copy Clean URL'}
        </button>
      </div>
    );
  }

  if (mode === 'box-shadow') {
    const css = `box-shadow: ${shX}px ${shY}px ${shBlur}px ${shSpread}px rgba(0, 0, 0, ${(shAlpha / 100).toFixed(2)});`;
    return (
      <div className="grid grid-cols-1 md:grid-cols-[300px_minmax(0,1fr)] gap-6 items-center text-xs">
        <div className="space-y-3 p-4 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
          {[
            ['Offset X', shX, setShX, -40, 40],
            ['Offset Y', shY, setShY, -40, 60],
            ['Blur', shBlur, setShBlur, 0, 90],
            ['Spread', shSpread, setShSpread, -25, 30],
            ['Opacity %', shAlpha, setShAlpha, 5, 80],
          ].map(([lbl, v, setter, mn, mx]) => (
            <label key={lbl as string} className="block space-y-1">
              <div className="flex justify-between font-semibold">
                <span>{lbl as string}</span>
                <span className="font-mono">{v as number}</span>
              </div>
              <input type="range" min={mn as number} max={mx as number} value={v as number} onChange={(e) => (setter as (n: number) => void)(Number(e.target.value))} className="w-full" />
            </label>
          ))}
          <pre className="p-2.5 rounded-lg bg-[var(--paper)] border border-[var(--edge)] font-mono text-[11px] whitespace-pre-wrap">{css}</pre>
          <button type="button" onClick={() => copyOut(css)} className="btn-primary w-full py-2 rounded-xl font-semibold">
            {copied ? 'Copied CSS!' : 'Copy CSS'}
          </button>
        </div>
        <div className="h-72 rounded-2xl border border-[var(--edge)] bg-[var(--paper)] flex items-center justify-center">
          <div
            style={{ boxShadow: `${shX}px ${shY}px ${shBlur}px ${shSpread}px rgba(0,0,0,${shAlpha / 100})` }}
            className="w-44 h-44 rounded-2xl bg-[var(--surface)] border border-[var(--edge)] flex items-center justify-center font-bold"
          >
            Preview Card
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'glass') {
    const css = `background: rgba(255, 255, 255, ${(glassAlpha / 100).toFixed(2)});\nbackdrop-filter: blur(${glassBlur}px);\nborder: 1px solid rgba(255, 255, 255, 0.28);`;
    return (
      <div className="grid grid-cols-1 md:grid-cols-[300px_minmax(0,1fr)] gap-6 items-center text-xs">
        <div className="space-y-3 p-4 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
          <label className="block space-y-1">
            <div className="flex justify-between font-semibold"><span>Backdrop Blur</span><span>{glassBlur}px</span></div>
            <input type="range" min={0} max={36} value={glassBlur} onChange={(e) => setGlassBlur(Number(e.target.value))} className="w-full" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between font-semibold"><span>Opacity</span><span>{glassAlpha}%</span></div>
            <input type="range" min={5} max={75} value={glassAlpha} onChange={(e) => setGlassAlpha(Number(e.target.value))} className="w-full" />
          </label>
          <pre className="p-2.5 rounded-lg bg-[var(--paper)] border border-[var(--edge)] font-mono text-[11px] whitespace-pre-wrap">{css}</pre>
          <button type="button" onClick={() => copyOut(css)} className="btn-primary w-full py-2 rounded-xl font-semibold">
            {copied ? 'Copied CSS!' : 'Copy Glass CSS'}
          </button>
        </div>
        <div
          style={{ background: `linear-gradient(135deg, ${gradA}, ${gradB}, ${gradC})` }}
          className="h-72 rounded-2xl border border-[var(--edge)] flex items-center justify-center p-6"
        >
          <div
            style={{
              background: `rgba(255,255,255,${glassAlpha / 100})`,
              backdropFilter: `blur(${glassBlur}px)`,
              border: '1px solid rgba(255,255,255,0.35)',
            }}
            className="w-64 p-6 rounded-2xl text-zinc-900 font-bold text-center shadow-lg"
          >
            Glassmorphism Preview
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'svg-wave') {
    const svgCode = `<svg viewBox="0 0 1200 180" xmlns="http://www.w3.org/2000/svg"><path d="M0,90 C300,${90 - waveAmp} 900,${90 + waveAmp} 1200,90 L1200,180 L0,180 Z" fill="${waveColor}"/></svg>`;
    return (
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap gap-4 items-center">
          <label className="flex items-center gap-2 font-semibold">
            <span>Wave Curve ({waveAmp})</span>
            <input type="range" min={10} max={85} value={waveAmp} onChange={(e) => setWaveAmp(Number(e.target.value))} />
          </label>
          <label className="flex items-center gap-2 font-semibold">
            <span>Fill Color</span>
            <input type="color" value={waveColor} onChange={(e) => setWaveColor(e.target.value)} className="w-8 h-6 rounded" />
          </label>
          <button type="button" onClick={() => copyOut(svgCode)} className="btn-paper px-3.5 py-1.5 rounded-xl bg-[var(--surface)] font-semibold">
            {copied ? 'Copied SVG' : 'Copy SVG'}
          </button>
          <button type="button" onClick={() => triggerDownload(new Blob([svgCode], { type: 'image/svg+xml' }), 'wave.svg')} className="btn-primary px-3.5 py-1.5 rounded-xl font-semibold inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> Download .svg
          </button>
        </div>
        <div className="rounded-2xl border border-[var(--edge)] bg-[var(--paper)] overflow-hidden">
          <svg viewBox="0 0 1200 180" xmlns="http://www.w3.org/2000/svg" className="w-full block">
            <path d={`M0,90 C300,${90 - waveAmp} 900,${90 + waveAmp} 1200,90 L1200,180 L0,180 Z`} fill={waveColor} />
          </svg>
        </div>
      </div>
    );
  }

  // mesh-grad
  const gradCss = `background: linear-gradient(${gradAngle}deg, ${gradA}, ${gradB}, ${gradC});`;
  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap gap-3 items-center">
        <input type="color" value={gradA} onChange={(e) => setGradA(e.target.value)} className="w-9 h-7 rounded" />
        <input type="color" value={gradB} onChange={(e) => setGradB(e.target.value)} className="w-9 h-7 rounded" />
        <input type="color" value={gradC} onChange={(e) => setGradC(e.target.value)} className="w-9 h-7 rounded" />
        <label className="flex items-center gap-2 font-semibold">
          <span>Angle ({gradAngle}°)</span>
          <input type="range" min={0} max={360} value={gradAngle} onChange={(e) => setGradAngle(Number(e.target.value))} />
        </label>
        <button type="button" onClick={() => copyOut(gradCss)} className="btn-primary px-3.5 py-1.5 rounded-xl font-semibold">
          {copied ? 'Copied CSS!' : 'Copy Gradient CSS'}
        </button>
      </div>
      <div style={{ background: `linear-gradient(${gradAngle}deg, ${gradA}, ${gradB}, ${gradC})` }} className="h-60 rounded-2xl border border-[var(--edge)]" />
      <pre className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono">{gradCss}</pre>
    </div>
  );
}
