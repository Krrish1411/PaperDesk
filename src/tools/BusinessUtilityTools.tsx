import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Play, ShieldAlert, Square } from 'lucide-react';

export type BusinessUtilMode =
  | 'hourly-rate'
  | 'markup-margin'
  | 'meeting-cost'
  | 'download-time'
  | 'electricity'
  | 'speed'
  | 'pressure'
  | 'secret-scan'
  | 'csp-gen'
  | 'folder-tree'
  | 'metronome'
  | 'tone-gen';

export default function BusinessUtilityTools({ mode }: { mode: BusinessUtilMode }) {
  // Finance / Utility inputs
  const [targetIncome, setTargetIncome] = useState(75000);
  const [billableHrs, setBillableHrs] = useState(28);
  const [weeksOff, setWeeksOff] = useState(4);
  const [taxPct, setTaxPct] = useState(25);

  const [cost, setCost] = useState(40);
  const [sell, setSell] = useState(65);

  const [attendees, setAttendees] = useState(6);
  const [avgRate, setAvgRate] = useState(55);
  const [mins, setMins] = useState(45);

  const [sizeMb, setSizeMb] = useState(2500);
  const [mbps, setMbps] = useState(100);

  const [watts, setWatts] = useState(450);
  const [hrsDay, setHrsDay] = useState(6);
  const [rateKwh, setRateKwh] = useState(0.14);

  const [numVal, setNumVal] = useState(100);

  // Secret scanner / CSP / Folder tree
  const [codeText, setCodeText] = useState(
    'src/\n  components/\n    Header.tsx\n    Sidebar.tsx\n  tools/\n    PhotoEditor.tsx\npackage.json',
  );
  const [scanText, setScanText] = useState(
    'STRIPE_KEY=sk_live_51N9xAbCdEfGhIjKlMnOpQr\nGITHUB_TOKEN=ghp_1234567890abcdefghijklmnopqrstuvwx\nPORT=3000',
  );
  const [copied, setCopied] = useState(false);

  // Interactive CSP Builder
  const [cspPreset, setCspPreset] = useState<'strict' | 'static-fonts' | 'wasm-pwa'>('strict');
  const [cspDirectives, setCspDirectives] = useState<Record<string, { self: boolean; unsafeInline: boolean; wasm: boolean; data: boolean; blob: boolean; none: boolean; custom: string }>>({
    'default-src': { self: true, unsafeInline: false, wasm: false, data: false, blob: false, none: false, custom: '' },
    'script-src': { self: true, unsafeInline: false, wasm: false, data: false, blob: false, none: false, custom: '' },
    'style-src': { self: true, unsafeInline: true, wasm: false, data: false, blob: false, none: false, custom: '' },
    'img-src': { self: true, unsafeInline: false, wasm: false, data: true, blob: true, none: false, custom: '' },
    'font-src': { self: true, unsafeInline: false, wasm: false, data: true, blob: false, none: false, custom: '' },
    'connect-src': { self: true, unsafeInline: false, wasm: false, data: false, blob: true, none: false, custom: '' },
    'object-src': { self: false, unsafeInline: false, wasm: false, data: false, blob: false, none: true, custom: '' },
    'frame-ancestors': { self: false, unsafeInline: false, wasm: false, data: false, blob: false, none: true, custom: '' },
  });

  // Metronome / Tone
  const [bpm, setBpm] = useState(110);
  const [freq, setFreq] = useState(440);
  const [playing, setPlaying] = useState(false);
  const [taps, setTaps] = useState<number[]>([]);
  const audioRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);

  useEffect(() => {
    return () => {
      oscRef.current?.stop();
      audioRef.current?.close().catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    if (!playing || mode !== 'metronome') return;
    const ms = Math.max(200, Math.round(60000 / bpm));
    const ctx = audioRef.current ?? new AudioContext();
    audioRef.current = ctx;
    const id = setInterval(() => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.15, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.06);
    }, ms);
    return () => clearInterval(id);
  }, [playing, bpm, mode]);

  const copyText = (s: string) => {
    navigator.clipboard?.writeText(s);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  if (mode === 'hourly-rate') {
    const grossNeeded = targetIncome / Math.max(0.1, 1 - taxPct / 100);
    const workingWeeks = Math.max(1, 52 - weeksOff);
    const hourly = grossNeeded / (workingWeeks * Math.max(1, billableHrs));
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="space-y-3">
          <label className="block"><span className="opacity-70">Target Annual Net Income</span><input type="number" value={targetIncome} onChange={(e) => setTargetIncome(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
          <label className="block"><span className="opacity-70">Billable Hours / Week</span><input type="number" value={billableHrs} onChange={(e) => setBillableHrs(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
          <label className="block"><span className="opacity-70">Weeks Off / Year</span><input type="number" value={weeksOff} onChange={(e) => setWeeksOff(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
          <label className="block"><span className="opacity-70">Tax &amp; Overhead Buffer (%)</span><input type="number" value={taxPct} onChange={(e) => setTaxPct(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
        </div>
        <div className="p-5 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-3">
          <div><div className="opacity-70">Recommended Hourly Rate</div><div className="text-3xl font-extrabold">${hourly.toFixed(2)}/hr</div></div>
          <div className="flex justify-between pt-2 border-t border-[var(--edge)]"><span className="opacity-70">Day Rate (8h)</span><strong>${(hourly * 8).toFixed(0)}</strong></div>
          <div className="flex justify-between"><span className="opacity-70">Annual Gross Target</span><strong>${Math.round(grossNeeded).toLocaleString()}</strong></div>
        </div>
      </div>
    );
  }

  if (mode === 'markup-margin') {
    const profit = sell - cost;
    const margin = sell > 0 ? (profit / sell) * 100 : 0;
    const markup = cost > 0 ? (profit / cost) * 100 : 0;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="space-y-3">
          <label className="block"><span className="opacity-70">Unit Cost</span><input type="number" value={cost} onChange={(e) => setCost(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
          <label className="block"><span className="opacity-70">Selling Price</span><input type="number" value={sell} onChange={(e) => setSell(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
        </div>
        <div className="p-5 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-2.5">
          <div className="flex justify-between"><span>Profit / Unit</span><strong>{profit.toFixed(2)}</strong></div>
          <div className="flex justify-between"><span>Gross Margin</span><strong className="text-emerald-500">{margin.toFixed(2)}%</strong></div>
          <div className="flex justify-between"><span>Markup</span><strong className="text-[var(--brand-accent)]">{markup.toFixed(2)}%</strong></div>
        </div>
      </div>
    );
  }

  if (mode === 'meeting-cost') {
    const total = attendees * avgRate * (mins / 60);
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="space-y-3">
          <label className="block"><span className="opacity-70">Attendees</span><input type="number" value={attendees} onChange={(e) => setAttendees(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
          <label className="block"><span className="opacity-70">Avg Hourly Cost ($)</span><input type="number" value={avgRate} onChange={(e) => setAvgRate(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
          <label className="block"><span className="opacity-70">Duration (Minutes)</span><input type="number" value={mins} onChange={(e) => setMins(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
        </div>
        <div className="p-6 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] flex flex-col justify-center">
          <div className="opacity-70">Estimated Meeting Cost</div>
          <div className="text-4xl font-extrabold mt-1">${total.toFixed(2)}</div>
          <div className="text-[11px] opacity-65 mt-2">${((attendees * avgRate) / 60).toFixed(2)} per minute</div>
        </div>
      </div>
    );
  }

  if (mode === 'download-time') {
    const secs = mbps > 0 ? (sizeMb * 8) / mbps : 0;
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = Math.round(secs % 60);
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="space-y-3">
          <label className="block"><span className="opacity-70">File Size (MB)</span><input type="number" value={sizeMb} onChange={(e) => setSizeMb(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
          <label className="block"><span className="opacity-70">Connection Speed (Mbps)</span><input type="number" value={mbps} onChange={(e) => setMbps(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
        </div>
        <div className="p-6 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] flex flex-col justify-center">
          <div className="opacity-70">Estimated Transfer Time</div>
          <div className="text-3xl font-extrabold mt-1 font-mono">{h}h {m}m {s}s</div>
          <div className="text-[11px] opacity-65 mt-2">{(mbps / 8).toFixed(2)} MB/s throughput</div>
        </div>
      </div>
    );
  }

  if (mode === 'electricity') {
    const kwhDay = (watts / 1000) * hrsDay;
    const monthly = kwhDay * 30 * rateKwh;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="space-y-3">
          <label className="block"><span className="opacity-70">Appliance Power (Watts)</span><input type="number" value={watts} onChange={(e) => setWatts(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
          <label className="block"><span className="opacity-70">Hours Used / Day</span><input type="number" value={hrsDay} onChange={(e) => setHrsDay(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
          <label className="block"><span className="opacity-70">Rate per kWh</span><input type="number" step="0.01" value={rateKwh} onChange={(e) => setRateKwh(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 text-sm" /></label>
        </div>
        <div className="p-5 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-2.5">
          <div className="flex justify-between"><span>Daily Energy</span><strong>{kwhDay.toFixed(2)} kWh</strong></div>
          <div className="flex justify-between"><span>Monthly Cost (30d)</span><strong className="text-xl">${monthly.toFixed(2)}</strong></div>
          <div className="flex justify-between"><span>Yearly Cost</span><strong>${(monthly * 12).toFixed(2)}</strong></div>
        </div>
      </div>
    );
  }

  if (mode === 'speed' || mode === 'pressure') {
    const rows =
      mode === 'speed'
        ? [
            ['km/h', numVal],
            ['mph', numVal * 0.621371],
            ['m/s', numVal / 3.6],
            ['knots', numVal * 0.539957],
          ]
        : [
            ['PSI', numVal],
            ['Bar', numVal * 0.0689476],
            ['kPa', numVal * 6.89476],
            ['atm', numVal * 0.068046],
          ];
    return (
      <div className="space-y-4 max-w-lg text-xs">
        <label className="block">
          <span className="font-semibold">Base Value ({mode === 'speed' ? 'km/h' : 'PSI'})</span>
          <input type="number" value={numVal} onChange={(e) => setNumVal(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3.5 py-2.5 text-sm font-mono" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          {rows.map(([unit, val]) => (
            <div key={unit as string} className="p-3.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
              <div className="opacity-65">{unit as string}</div>
              <div className="text-lg font-extrabold font-mono">{Number((val as number).toFixed(4))}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'secret-scan') {
    const patterns: [string, RegExp][] = [
      ['AWS Access Key', /AKIA[0-9A-Z]{16}/g],
      ['GitHub Token', /gh[pousr]_[A-Za-z0-9_]{20,}/g],
      ['Stripe Live/Test Key', /sk_(live|test)_[A-Za-z0-9]{16,}/g],
      ['Private Key Block', /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/g],
      ['JWT Token', /eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}/g],
    ];
    const findings = patterns.flatMap(([label, re]) =>
      Array.from(scanText.matchAll(re)).map((m) => ({ label, sample: m[0] })),
    );
    return (
      <div className="space-y-4 text-xs">
        <textarea rows={6} value={scanText} onChange={(e) => setScanText(e.target.value)} className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] p-3 font-mono" />
        {findings.length === 0 ? (
          <div className="p-3.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold">
            No common API keys or private key headers found.
          </div>
        ) : (
          <div className="space-y-2">
            {findings.map((f, i) => (
              <div key={i} className="p-3 rounded-xl border border-rose-500/35 bg-rose-500/10 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-bold text-rose-500">
                  <ShieldAlert className="w-4 h-4" /> {f.label}
                </span>
                <span className="font-mono truncate max-w-xs">{f.sample.slice(0, 20)}...</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'csp-gen') {
    const applyCspPreset = (preset: 'strict' | 'static-fonts' | 'wasm-pwa') => {
      setCspPreset(preset);
      if (preset === 'strict') {
        setCspDirectives({
          'default-src': { self: true, unsafeInline: false, wasm: false, data: false, blob: false, none: false, custom: '' },
          'script-src': { self: true, unsafeInline: false, wasm: false, data: false, blob: false, none: false, custom: '' },
          'style-src': { self: true, unsafeInline: true, wasm: false, data: false, blob: false, none: false, custom: '' },
          'img-src': { self: true, unsafeInline: false, wasm: false, data: true, blob: false, none: false, custom: '' },
          'font-src': { self: true, unsafeInline: false, wasm: false, data: true, blob: false, none: false, custom: '' },
          'connect-src': { self: true, unsafeInline: false, wasm: false, data: false, blob: false, none: false, custom: '' },
          'object-src': { self: false, unsafeInline: false, wasm: false, data: false, blob: false, none: true, custom: '' },
          'frame-ancestors': { self: false, unsafeInline: false, wasm: false, data: false, blob: false, none: true, custom: '' },
        });
      } else if (preset === 'static-fonts') {
        setCspDirectives({
          'default-src': { self: true, unsafeInline: false, wasm: false, data: false, blob: false, none: false, custom: '' },
          'script-src': { self: true, unsafeInline: false, wasm: false, data: false, blob: false, none: false, custom: '' },
          'style-src': { self: true, unsafeInline: true, wasm: false, data: false, blob: false, none: false, custom: 'https://fonts.googleapis.com' },
          'img-src': { self: true, unsafeInline: false, wasm: false, data: true, blob: true, none: false, custom: '' },
          'font-src': { self: true, unsafeInline: false, wasm: false, data: true, blob: false, none: false, custom: 'https://fonts.gstatic.com' },
          'connect-src': { self: true, unsafeInline: false, wasm: false, data: false, blob: false, none: false, custom: '' },
          'object-src': { self: false, unsafeInline: false, wasm: false, data: false, blob: false, none: true, custom: '' },
          'frame-ancestors': { self: true, unsafeInline: false, wasm: false, data: false, blob: false, none: false, custom: '' },
        });
      } else {
        setCspDirectives({
          'default-src': { self: true, unsafeInline: false, wasm: false, data: false, blob: false, none: false, custom: '' },
          'script-src': { self: true, unsafeInline: false, wasm: true, data: false, blob: true, none: false, custom: '' },
          'style-src': { self: true, unsafeInline: true, wasm: false, data: false, blob: false, none: false, custom: '' },
          'img-src': { self: true, unsafeInline: false, wasm: false, data: true, blob: true, none: false, custom: '' },
          'font-src': { self: true, unsafeInline: false, wasm: false, data: true, blob: false, none: false, custom: '' },
          'connect-src': { self: true, unsafeInline: false, wasm: false, data: true, blob: true, none: false, custom: '' },
          'object-src': { self: false, unsafeInline: false, wasm: false, data: false, blob: false, none: true, custom: '' },
          'frame-ancestors': { self: false, unsafeInline: false, wasm: false, data: false, blob: false, none: true, custom: '' },
        });
      }
    };

    const policy = Object.entries(cspDirectives)
      .map(([dir, cfg]) => {
        if (cfg.none) return `${dir} 'none'`;
        const tokens: string[] = [];
        if (cfg.self) tokens.push("'self'");
        if (cfg.unsafeInline) tokens.push("'unsafe-inline'");
        if (cfg.wasm) tokens.push("'wasm-unsafe-eval'");
        if (cfg.data) tokens.push('data:');
        if (cfg.blob) tokens.push('blob:');
        if (cfg.custom.trim()) tokens.push(cfg.custom.trim());
        return tokens.length ? `${dir} ${tokens.join(' ')}` : `${dir} 'none'`;
      })
      .join('; ') + ';';

    const metaSnippet = `<meta http-equiv="Content-Security-Policy" content="${policy}" />`;

    return (
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold opacity-75">Presets:</span>
          {(
            [
              ['strict', 'Strict SPA'],
              ['static-fonts', 'Static + Fonts'],
              ['wasm-pwa', 'WASM + Offline PWA'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => applyCspPreset(id)}
              className={`px-3 py-1.5 rounded-lg border font-semibold transition ${
                cspPreset === id
                  ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]'
                  : 'border-[var(--edge)] bg-[var(--surface)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {Object.entries(cspDirectives).map(([dir, cfg]) => (
            <div key={dir} className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--surface)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-sm">{dir}</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.none}
                    onChange={(e) =>
                      setCspDirectives((p) => ({ ...p, [dir]: { ...p[dir], none: e.target.checked } }))
                    }
                    className="accent-[var(--brand-accent)]"
                  />
                  <span>&apos;none&apos;</span>
                </label>
              </div>
              {!cfg.none && (
                <>
                  <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                    {(
                      [
                        ['self', "'self'"],
                        ['unsafeInline', "'unsafe-inline'"],
                        ['wasm', "'wasm-unsafe-eval'"],
                        ['data', 'data:'],
                        ['blob', 'blob:'],
                      ] as const
                    ).map(([flag, lbl]) => (
                      <label key={flag} className="inline-flex items-center gap-1 cursor-pointer font-mono text-[11px]">
                        <input
                          type="checkbox"
                          checked={cfg[flag]}
                          onChange={(e) =>
                            setCspDirectives((p) => ({ ...p, [dir]: { ...p[dir], [flag]: e.target.checked } }))
                          }
                          className="accent-[var(--brand-accent)]"
                        />
                        <span>{lbl}</span>
                      </label>
                    ))}
                  </div>
                  <input
                    value={cfg.custom}
                    onChange={(e) =>
                      setCspDirectives((p) => ({ ...p, [dir]: { ...p[dir], custom: e.target.value } }))
                    }
                    placeholder="Custom origins (e.g. https://api.example.com)"
                    className="w-full rounded-lg border border-[var(--edge)] bg-[var(--paper)] px-2.5 py-1.5 font-mono text-[11px]"
                  />
                </>
              )}
            </div>
          ))}
        </div>

        <pre className="p-4 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono whitespace-pre-wrap break-all">{`Content-Security-Policy: ${policy}`}</pre>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => copyText(`Content-Security-Policy: ${policy}`)} className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold">
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy HTTP Header'}
          </button>
          <button type="button" onClick={() => copyText(metaSnippet)} className="btn-paper inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--surface)] font-semibold">
            <Copy className="w-3.5 h-3.5" /> Copy &lt;meta&gt; Tag
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'folder-tree') {
    const lines = codeText.split('\n').filter((l) => l.trim().length > 0);
    const tree = lines
      .map((l, idx) => {
        const indent = l.search(/\S/);
        const depth = Math.floor(indent / 2);
        const prefix = depth === 0 ? '' : `${'│   '.repeat(Math.max(0, depth - 1))}${idx === lines.length - 1 ? '└── ' : '├── '}`;
        return `${prefix}${l.trim()}`;
      })
      .join('\n');
    return (
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={9} value={codeText} onChange={(e) => setCodeText(e.target.value)} className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] p-3 font-mono" />
          <pre className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono overflow-auto">{tree}</pre>
        </div>
        <button type="button" onClick={() => copyText(tree)} className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold">
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied Tree' : 'Copy ASCII Tree'}
        </button>
      </div>
    );
  }

  if (mode === 'metronome') {
    const handleTap = () => {
      const now = Date.now();
      const recent = [...taps.filter((t) => now - t < 2500), now];
      setTaps(recent);
      if (recent.length >= 2) {
        const diffs = recent.slice(1).map((t, i) => t - recent[i]);
        const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
        setBpm(Math.min(220, Math.max(40, Math.round(60000 / avg))));
      }
    };
    return (
      <div className="space-y-4 max-w-md text-xs">
        <div className="p-6 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] text-center space-y-2">
          <div className="text-5xl font-extrabold font-mono">{bpm}</div>
          <div className="opacity-65">BPM</div>
        </div>
        <input type="range" min={40} max={220} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="w-full" />
        <div className="flex gap-2.5">
          <button type="button" onClick={() => setPlaying((p) => !p)} className="btn-primary flex-1 py-2.5 rounded-xl font-semibold inline-flex items-center justify-center gap-1.5">
            {playing ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Stop Click' : 'Start Metronome'}
          </button>
          <button type="button" onClick={handleTap} className="btn-paper px-5 py-2.5 rounded-xl bg-[var(--surface)] font-semibold">
            Tap Tempo
          </button>
        </div>
      </div>
    );
  }

  // tone-gen
  const toggleTone = () => {
    if (playing) {
      oscRef.current?.stop();
      oscRef.current = null;
      setPlaying(false);
    } else {
      const ctx = audioRef.current ?? new AudioContext();
      audioRef.current = ctx;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      g.gain.value = 0.12;
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      oscRef.current = o;
      setPlaying(true);
    }
  };

  return (
    <div className="space-y-4 max-w-md text-xs">
      <div className="p-6 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] text-center">
        <div className="text-4xl font-extrabold font-mono">{freq} Hz</div>
        <div className="opacity-65 mt-1">Pure Sine Calibration Tone</div>
      </div>
      <input
        type="range"
        min={20}
        max={8000}
        value={freq}
        onChange={(e) => {
          const f = Number(e.target.value);
          setFreq(f);
          if (oscRef.current) oscRef.current.frequency.value = f;
        }}
        className="w-full"
      />
      <button type="button" onClick={toggleTone} className="btn-primary w-full py-2.5 rounded-xl font-semibold inline-flex items-center justify-center gap-1.5">
        {playing ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        {playing ? 'Stop Tone' : 'Play Test Tone'}
      </button>
    </div>
  );
}
