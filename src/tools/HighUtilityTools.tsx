import { useEffect, useRef, useState } from 'react';
import { Download, Play, Square, Volume2 } from 'lucide-react';
import { CustomSelect } from '../components/CustomSelect';
import { neutralizeCsvRows } from '../lib/csvSafe';

export type HighUtilMode =
  | 'binaural'
  | 'dup-finder'
  | 'contact-sheet'
  | 'waveform'
  | 'csv-missing'
  | 'base32'
  | 'graphql'
  | 'json-schema'
  | 'css-btn'
  | 'credit-note'
  | 'md-pdf'
  | 'csv-delim';

function encodeBase32(str: string): string {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes = new TextEncoder().encode(str);
  let bits = 0;
  let val = 0;
  let out = '';
  for (const b of bytes) {
    val = (val << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += alpha[(val >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += alpha[(val << (5 - bits)) & 31];
  return out;
}

function decodeBase32(str: string): string {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = str.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let val = 0;
  const bytes: number[] = [];
  for (const c of clean) {
    val = (val << 5) | alpha.indexOf(c);
    bits += 5;
    if (bits >= 8) {
      bytes.push((val >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

export default function HighUtilityTools({ mode }: { mode: HighUtilMode }) {
  // Binaural
  const [baseHz, setBaseHz] = useState(220);
  const [beatHz, setBeatHz] = useState(10);
  const [binauralVol, setBinauralVol] = useState(0.18);
  const [binauralWave, setBinauralWave] = useState<'sine' | 'triangle'>('sine');
  const [playingAudio, setPlayingAudio] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscLRef = useRef<OscillatorNode | null>(null);
  const oscRRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  // Live-update binaural frequencies, volume & waveform without restarting audio
  useEffect(() => {
    const ctx = audioCtxRef.current;
    if (!ctx || !playingAudio) return;
    const now = ctx.currentTime;
    if (oscLRef.current) {
      oscLRef.current.frequency.setTargetAtTime(baseHz, now, 0.02);
      oscLRef.current.type = binauralWave;
    }
    if (oscRRef.current) {
      oscRRef.current.frequency.setTargetAtTime(baseHz + beatHz, now, 0.02);
      oscRRef.current.type = binauralWave;
    }
    if (gainRef.current) {
      gainRef.current.gain.setTargetAtTime(binauralVol, now, 0.02);
    }
  }, [baseHz, beatHz, binauralVol, binauralWave, playingAudio]);

  // Clean up AudioContext on unmount / tool switch
  useEffect(() => {
    return () => {
      audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
      oscLRef.current = null;
      oscRRef.current = null;
      gainRef.current = null;
    };
  }, []);

  // Duplicate finder
  const [dups, setDups] = useState<{ hash: string; files: File[] }[]>([]);

  // Contact sheet
  const [sheetUrl, setSheetUrl] = useState('');

  // Waveform
  const waveCanvasRef = useRef<HTMLCanvasElement>(null);
  const [audioMeta, setAudioMeta] = useState('');

  // CSV quality / delimiter
  const [csvIn, setCsvIn] = useState('name,age,email\nAlice,29,alice@example.com\nBob,,bob@example.com\nCara,34,');
  const [delimOut, setDelimOut] = useState('\t');

  // Base32 / GraphQL / Schema / MD
  const [textA, setTextA] = useState('PaperDesk Offline');
  const [textB, setTextB] = useState('');
  const [gqlIn, setGqlIn] = useState('query GetUser($id: ID!) { user(id: $id) { id name email posts { title } } }');
  const [schemaIn, setSchemaIn] = useState('{"type":"object","required":["name","age"],"properties":{"name":{"type":"string"},"age":{"type":"number"}}}');
  const [jsonTest, setJsonTest] = useState('{"name":"PaperDesk","age":2}');
  const [schemaMsg, setSchemaMsg] = useState('');

  // CSS Button
  const [btnLabel, setBtnLabel] = useState('Launch Studio');
  const [btnBg, setBtnBg] = useState('#fde047');

  // Credit Note
  const [cnNum, setCnNum] = useState('CN-2026-09');
  const [cnClient, setCnClient] = useState('Acme Corp');
  const [cnAmt, setCnAmt] = useState('320.00');

  if (mode === 'binaural') {
    const toggle = async () => {
      if (playingAudio) {
        await audioCtxRef.current?.close();
        audioCtxRef.current = null;
        oscLRef.current = null;
        oscRRef.current = null;
        gainRef.current = null;
        setPlayingAudio(false);
        return;
      }
      const ctx = new AudioContext();
      const oscL = ctx.createOscillator();
      const oscR = ctx.createOscillator();
      const panL = ctx.createStereoPanner();
      const panR = ctx.createStereoPanner();
      const gain = ctx.createGain();
      gain.gain.value = binauralVol;
      oscL.type = binauralWave;
      oscR.type = binauralWave;
      oscL.frequency.value = baseHz;
      oscR.frequency.value = baseHz + beatHz;
      panL.pan.value = -1;
      panR.pan.value = 1;
      oscL.connect(panL).connect(gain);
      oscR.connect(panR).connect(gain);
      gain.connect(ctx.destination);
      oscL.start();
      oscR.start();
      audioCtxRef.current = ctx;
      oscLRef.current = oscL;
      oscRRef.current = oscR;
      gainRef.current = gain;
      setPlayingAudio(true);
    };
    return (
      <div className="space-y-4 max-w-xl text-xs">
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
            <div className="text-[10px] uppercase opacity-60">Left Ear</div>
            <div className="text-lg font-extrabold font-mono">{baseHz} Hz</div>
          </div>
          <div className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
            <div className="text-[10px] uppercase opacity-60">Binaural Beat</div>
            <div className="text-lg font-extrabold font-mono text-[var(--brand-accent)]">{beatHz} Hz</div>
          </div>
          <div className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
            <div className="text-[10px] uppercase opacity-60">Right Ear</div>
            <div className="text-lg font-extrabold font-mono">{baseHz + beatHz} Hz</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            ['Delta Sleep (2Hz)', 2],
            ['Theta Deep (6Hz)', 6],
            ['Alpha Calm (10Hz)', 10],
            ['Beta Focus (18Hz)', 18],
            ['Gamma Peak (40Hz)', 40],
          ].map(([lbl, hz]) => (
            <button
              key={String(lbl)}
              type="button"
              onClick={() => setBeatHz(Number(hz))}
              className={`px-3 py-1.5 rounded-xl border font-semibold transition ${
                beatHz === Number(hz)
                  ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]'
                  : 'border-[var(--edge)] bg-[var(--surface)]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="space-y-3 p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          <label className="block space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Carrier Frequency</span>
              <span className="font-mono">{baseHz} Hz</span>
            </div>
            <input type="range" min={80} max={500} value={baseHz} onChange={(e) => setBaseHz(Number(e.target.value))} className="w-full" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Binaural Offset (L/R Delta)</span>
              <span className="font-mono">{beatHz} Hz</span>
            </div>
            <input type="range" min={1} max={45} value={beatHz} onChange={(e) => setBeatHz(Number(e.target.value))} className="w-full" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Output Volume</span>
              <span className="font-mono">{Math.round(binauralVol * 100)}%</span>
            </div>
            <input type="range" min={0.02} max={0.5} step={0.01} value={binauralVol} onChange={(e) => setBinauralVol(Number(e.target.value))} className="w-full" />
          </label>
          <div className="flex items-center gap-2 pt-1">
            <span className="opacity-70 font-semibold">Waveform:</span>
            {(['sine', 'triangle'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setBinauralWave(w)}
                className={`px-3 py-1 rounded-lg border capitalize font-semibold ${
                  binauralWave === w ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        <button type="button" onClick={toggle} className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold">
          {playingAudio ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {playingAudio ? 'Stop Stereo Binaural Beat' : 'Play Stereo Binaural Beat'}
        </button>
      </div>
    );
  }

  if (mode === 'dup-finder') {
    const scanFiles = async (files: FileList | null) => {
      if (!files) return;
      const map = new Map<string, File[]>();
      for (const f of Array.from(files)) {
        const dig = await crypto.subtle.digest('SHA-256', await f.arrayBuffer());
        const hex = Array.from(new Uint8Array(dig)).map((b) => b.toString(16).padStart(2, '0')).join('');
        map.set(hex, [...(map.get(hex) ?? []), f]);
      }
      setDups(Array.from(map.entries()).map(([hash, list]) => ({ hash, files: list })).filter((g) => g.files.length > 1));
    };
    return (
      <div className="space-y-4 text-xs">
        <input type="file" multiple onChange={(e) => scanFiles(e.target.files)} />
        {dups.length === 0 ? (
          <div className="text-[var(--ink-3)]">Select 2+ files to scan for identical SHA-256 byte duplicates.</div>
        ) : (
          dups.map((g) => (
            <div key={g.hash} className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/5 space-y-1">
              <div className="font-mono text-[11px] text-rose-500">Duplicate SHA-256: {g.hash.slice(0, 18)}...</div>
              {g.files.map((f, i) => <div key={i}>• {f.name} ({(f.size / 1024).toFixed(1)} KB)</div>)}
            </div>
          ))
        )}
      </div>
    );
  }

  if (mode === 'contact-sheet') {
    const buildSheet = async (files: FileList | null) => {
      if (!files?.length) return;
      const list = Array.from(files);
      const cols = Math.min(4, list.length);
      const rows = Math.ceil(list.length / cols);
      const cw = 260;
      const ch = 200;
      const c = document.createElement('canvas');
      c.width = cols * cw;
      c.height = rows * ch;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#f8f6f0';
      ctx.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < list.length; i++) {
        const img = await new Promise<HTMLImageElement>((res, rej) => {
          const im = new Image();
          const u = URL.createObjectURL(list[i]);
          im.onload = () => { URL.revokeObjectURL(u); res(im); };
          im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('Failed to load image')); };
          im.src = u;
        });
        const x = (i % cols) * cw + 12;
        const y = Math.floor(i / cols) * ch + 12;
        ctx.drawImage(img, x, y, cw - 24, ch - 44);
        ctx.fillStyle = '#18181b';
        ctx.font = '12px monospace';
        ctx.fillText(list[i].name.slice(0, 28), x, y + ch - 20);
      }
      setSheetUrl(c.toDataURL('image/png'));
    };
    return (
      <div className="space-y-4 text-xs">
        <input type="file" accept="image/*" multiple onChange={(e) => buildSheet(e.target.files)} />
        {sheetUrl && (
          <div className="space-y-3">
            <img src={sheetUrl} alt="Contact Sheet" className="max-h-96 rounded-xl border" />
            <a href={sheetUrl} download="contact_sheet.png" className="btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold">
              <Download className="w-4 h-4" /> Download Contact Sheet PNG
            </a>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'waveform') {
    const inspectAudio = async (f: File) => {
      const ctx = new AudioContext();
      const buf = await ctx.decodeAudioData(await f.arrayBuffer());
      setAudioMeta(`${buf.duration.toFixed(2)}s · ${buf.sampleRate} Hz · ${buf.numberOfChannels} ch`);
      const c = waveCanvasRef.current;
      if (c) {
        const g = c.getContext('2d')!;
        g.clearRect(0, 0, c.width, c.height);
        const data = buf.getChannelData(0);
        const step = Math.max(1, Math.floor(data.length / c.width));
        g.fillStyle = '#4f46e5';
        for (let x = 0; x < c.width; x++) {
          let max = 0;
          for (let j = 0; j < step; j++) {
            const v = Math.abs(data[x * step + j] || 0);
            if (v > max) max = v;
          }
          const h = max * (c.height - 8);
          g.fillRect(x, (c.height - h) / 2, 1, Math.max(2, h));
        }
      }
      await ctx.close();
    };
    return (
      <div className="space-y-4 text-xs">
        <input type="file" accept="audio/*" onChange={(e) => e.target.files?.[0] && inspectAudio(e.target.files[0])} />
        {audioMeta && <div className="font-mono font-bold text-indigo-500 flex items-center gap-1.5"><Volume2 className="w-4 h-4" /> {audioMeta}</div>}
        <canvas ref={waveCanvasRef} width={680} height={150} className="w-full h-36 rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)]" />
      </div>
    );
  }

  if (mode === 'csv-missing') {
    const rows = csvIn.trim().split('\n').map((l) => l.split(',').map((c) => c.trim()));
    const headers = rows[0] ?? [];
    const dataRows = rows.slice(1);
    const stats = headers.map((h, ci) => {
      const missing = dataRows.filter((r) => !(r[ci] ?? '').trim()).length;
      return { col: h, total: dataRows.length, missing, completeness: dataRows.length ? Math.round(((dataRows.length - missing) / dataRows.length) * 100) : 100 };
    });
    return (
      <div className="space-y-4 text-xs">
        <textarea rows={6} value={csvIn} onChange={(e) => setCsvIn(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {stats.map((s) => (
            <div key={s.col} className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--surface)]">
              <div className="font-bold">{s.col}</div>
              <div className="text-[var(--ink-3)] mt-1">Missing: <strong className={s.missing ? 'text-rose-500' : 'text-emerald-500'}>{s.missing}</strong> / {s.total} ({s.completeness}% full)</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'csv-delim') {
    const convertDelim = async () => {
      const Papa = (await import('papaparse')).default;
      const parsed = Papa.parse<string[]>(csvIn.trim());
      setTextB(Papa.unparse(neutralizeCsvRows(parsed.data), { delimiter: delimOut }));
    };
    return (
      <div className="space-y-3 text-xs">
        <div className="flex items-center gap-2">
          <CustomSelect
            size="sm"
            value={delimOut}
            onChange={setDelimOut}
            aria-label="Output Delimiter"
            className="min-w-[155px]"
            options={[
              { value: '\t', label: 'Tab (TSV)' },
              { value: ';', label: 'Semicolon (;)' },
              { value: '|', label: 'Pipe (|)' },
              { value: ',', label: 'Comma (,)' },
            ]}
          />
          <button onClick={convertDelim} className="btn-3d px-4 py-1.5 rounded-xl bg-indigo-600 text-white font-bold">Convert Delimiter</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={8} value={csvIn} onChange={(e) => setCsvIn(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] p-3 font-mono bg-[var(--paper-2)]" />
          <textarea readOnly rows={8} value={textB} className="w-full rounded-xl border border-[var(--edge)] p-3 font-mono bg-[var(--paper-2)]" />
        </div>
      </div>
    );
  }

  if (mode === 'base32') {
    return (
      <div className="space-y-3 text-xs">
        <div className="flex gap-2">
          <button onClick={() => setTextB(encodeBase32(textA))} className="btn-3d px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-bold">Encode Base32</button>
          <button onClick={() => setTextB(decodeBase32(textA))} className="btn-3d px-3.5 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--edge)] font-bold">Decode Base32</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={6} value={textA} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] p-3 font-mono bg-[var(--paper-2)]" />
          <textarea readOnly rows={6} value={textB} className="w-full rounded-xl border border-[var(--edge)] p-3 font-mono bg-[var(--paper-2)]" />
        </div>
      </div>
    );
  }

  if (mode === 'graphql') {
    const fmt = gqlIn.replace(/\{/g, ' {\n  ').replace(/\}/g, '\n}\n').replace(/\s{3,}/g, '  ');
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <textarea rows={9} value={gqlIn} onChange={(e) => setGqlIn(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] p-3 font-mono bg-[var(--paper-2)]" />
        <textarea readOnly rows={9} value={fmt} className="w-full rounded-xl border border-[var(--edge)] p-3 font-mono bg-[var(--paper-2)]" />
      </div>
    );
  }

  if (mode === 'json-schema') {
    const validate = () => {
      try {
        const schema = JSON.parse(schemaIn) as { required?: string[]; properties?: Record<string, { type?: string }> };
        const data = JSON.parse(jsonTest) as Record<string, unknown>;
        const errs: string[] = [];
        for (const req of schema.required ?? []) {
          if (!(req in data)) errs.push(`Missing required field: "${req}"`);
        }
        for (const [k, def] of Object.entries(schema.properties ?? {})) {
          if (k in data && def.type && typeof data[k] !== def.type) {
            errs.push(`Field "${k}" expected ${def.type}, got ${typeof data[k]}`);
          }
        }
        setSchemaMsg(errs.length ? errs.join(' | ') : '✓ Valid JSON matching schema!');
      } catch (e) {
        setSchemaMsg(e instanceof Error ? e.message : 'Invalid JSON');
      }
    };
    return (
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={7} value={schemaIn} onChange={(e) => setSchemaIn(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] p-3 font-mono bg-[var(--paper-2)]" />
          <textarea rows={7} value={jsonTest} onChange={(e) => setJsonTest(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] p-3 font-mono bg-[var(--paper-2)]" />
        </div>
        <button onClick={validate} className="btn-3d px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold">Validate Against Schema</button>
        {schemaMsg && <div className="font-semibold text-sm">{schemaMsg}</div>}
      </div>
    );
  }

  if (mode === 'css-btn') {
    const css = `.btn-tactile {\n  background: ${btnBg};\n  color: #18181b;\n  border: 2px solid #18181b;\n  border-radius: 12px;\n  padding: 10px 20px;\n  font-weight: 700;\n  box-shadow: 3px 3px 0 #18181b;\n}`;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs items-center">
        <div className="space-y-3">
          <input value={btnLabel} onChange={(e) => setBtnLabel(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] px-3 py-2 bg-[var(--surface)]" />
          <label className="inline-flex items-center gap-2"><input type="color" value={btnBg} onChange={(e) => setBtnBg(e.target.value)} /> Button Color</label>
          <pre className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono overflow-auto">{css}</pre>
        </div>
        <div className="flex justify-center p-8 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          <button className="btn-3d px-6 py-3 rounded-xl font-bold text-[#18181b]" style={{ backgroundColor: btnBg }}>{btnLabel}</button>
        </div>
      </div>
    );
  }

  if (mode === 'credit-note') {
    const exportCn = async () => {
      const { jsPDF } = await import('jspdf');
      const { ensureUnicodePdfFont } = await import('../lib/pdfUnicodeFont');
      const doc = new jsPDF();
      await ensureUnicodePdfFont(doc);
      doc.setFontSize(22); doc.text('CREDIT NOTE', 20, 28);
      doc.setFontSize(12);
      doc.text(`Credit Note #: ${cnNum}`, 20, 44);
      doc.text(`Customer: ${cnClient}`, 20, 54);
      doc.text(`Refund / Credit Amount: $${cnAmt}`, 20, 68);
      const { publishOutput } = await import('../lib/publishOutput');
      publishOutput(doc.output('blob'), `${cnNum}.pdf`);
    };
    return (
      <div className="space-y-3 max-w-md text-xs">
        <input value={cnNum} onChange={(e) => setCnNum(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] px-3 py-2 bg-[var(--surface)]" />
        <input value={cnClient} onChange={(e) => setCnClient(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] px-3 py-2 bg-[var(--surface)]" />
        <input value={cnAmt} onChange={(e) => setCnAmt(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] px-3 py-2 bg-[var(--surface)]" />
        <button onClick={exportCn} className="btn-3d inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold"><Download className="w-4 h-4" /> Export Credit Note PDF</button>
      </div>
    );
  }

  // Markdown -> PDF
  const exportMdPdf = async () => {
    const { jsPDF } = await import('jspdf');
    const { ensureUnicodePdfFont } = await import('../lib/pdfUnicodeFont');
    const doc = new jsPDF();
    await ensureUnicodePdfFont(doc);
    const cleanLines = textA.replace(/[#*`]/g, '').split('\n');
    doc.setFontSize(12);
    doc.text(cleanLines, 20, 24);
    const { publishOutput } = await import('../lib/publishOutput');
    publishOutput(doc.output('blob'), 'markdown_export.pdf');
  };
  return (
    <div className="space-y-3 text-xs">
      <textarea rows={9} value={textA} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] p-3 font-mono bg-[var(--paper-2)]" />
      <button onClick={exportMdPdf} className="btn-3d inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold"><Download className="w-4 h-4" /> Export Markdown to PDF</button>
    </div>
  );
}
