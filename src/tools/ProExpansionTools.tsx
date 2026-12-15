import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, ShieldCheck } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { sanitizeMathHtml } from '../lib/sanitize';
import { CustomSelect } from '../components/CustomSelect';

export type ProToolMode =
  | 'latex'
  | 'sql-fmt'
  | 'curl-conv'
  | 'http-status'
  | 'stats'
  | 'ascii'
  | 'totp'
  | 'keypair'
  | 'pii-redact'
  | 'hex-view'
  | 'magic-bytes'
  | 'roi-margin'
  | 'quote-po'
  | 'color-blind'
  | 'social-resize'
  | 'thread-split'
  | 'morse-nato'
  | 'slugify';

const HTTP_CODES: [number, string, string][] = [
  [200, 'OK', 'Standard success response.'],
  [201, 'Created', 'Resource created successfully.'],
  [204, 'No Content', 'Success with empty body.'],
  [301, 'Moved Permanently', 'Permanent URL redirect.'],
  [304, 'Not Modified', 'Cached version is still valid.'],
  [400, 'Bad Request', 'Malformed syntax or invalid parameters.'],
  [401, 'Unauthorized', 'Missing or invalid authentication token.'],
  [403, 'Forbidden', 'Authenticated but lacks permission.'],
  [404, 'Not Found', 'Requested resource does not exist.'],
  [409, 'Conflict', 'State conflict (e.g. duplicate key).'],
  [429, 'Too Many Requests', 'Rate limit exceeded.'],
  [500, 'Internal Server Error', 'Unhandled server exception.'],
  [502, 'Bad Gateway', 'Invalid upstream response.'],
  [503, 'Service Unavailable', 'Server overloaded or in maintenance.'],
];

const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
  K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
  U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---',
  3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
};

const NATO: Record<string, string> = {
  A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel',
  I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa',
  Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray',
  Y: 'Yankee', Z: 'Zulu',
};

function base32ToBytes(str: string): Uint8Array {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = str.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let val = 0;
  const out: number[] = [];
  for (const c of clean) {
    val = (val << 5) | alpha.indexOf(c);
    bits += 5;
    if (bits >= 8) {
      out.push((val >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export default function ProExpansionTools({ mode }: { mode: ProToolMode }) {
  // KaTeX
  const [tex, setTex] = useState('\\int_{0}^{\\infty} e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}');
  const [texHtml, setTexHtml] = useState('');

  // SQL
  const [sqlIn, setSqlIn] = useState('select u.id, u.email, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = 1 group by u.id order by orders desc');
  const [sqlOut, setSqlOut] = useState('');

  // cURL
  const [curlIn, setCurlIn] = useState('curl -X POST https://api.example.com/v1/items -H "Authorization: Bearer token" -H "Content-Type: application/json" -d \'{"name":"PaperDesk"}\'');

  // Stats & HTTP filter
  const [numsText, setNumsText] = useState('12, 18, 22, 22, 29, 34, 41, 55');
  const [httpQuery, setHttpQuery] = useState('');

  // TOTP
  const [totpSecret, setTotpSecret] = useState('JBSWY3DPEHPK3PXP');
  const [totpCode, setTotpCode] = useState('------');
  const [totpRemain, setTotpRemain] = useState(30);

  // Keypair
  const [pemPub, setPemPub] = useState('');
  const [pemPriv, setPemPriv] = useState('');

  // PII Redact & Text
  const [textIn, setTextIn] = useState('Contact Jane at jane.doe@company.com or +1-555-234-8899 from 192.168.1.44');
  const [threadText, setThreadText] = useState('PaperDesk runs 100% inside your browser without uploading files. '.repeat(8));

  // Hex & Magic bytes
  const [hexDump, setHexDump] = useState('');
  const [magicSig, setMagicSig] = useState('');

  // Business ROI / Quote
  const [cost, setCost] = useState(400);
  const [rev, setRev] = useState(1250);
  const [adSpend, setAdSpend] = useState(250);
  const [docTitle, setDocTitle] = useState('PROFORMA QUOTE');
  const [docClient, setDocClient] = useState('Horizon Labs');
  const [docTotal, setDocTotal] = useState('2400.00');

  // Design / Social
  const [cbHex, setCbHex] = useState('#ef4444');
  const [socialPreset, setSocialPreset] = useState<'og' | 'ig-story' | 'x-header' | 'yt-thumb'>('og');
  const [socialTitle, setSocialTitle] = useState('PaperDesk — 100% Browser Toolkit');
  const [socialBg, setSocialBg] = useState('#fef08a');

  useEffect(() => {
    if (mode !== 'latex') return;
    import('katex').then(({ default: katex }) => {
      import('katex/dist/katex.min.css');
      try {
        setTexHtml(sanitizeMathHtml(katex.renderToString(tex, { displayMode: true, throwOnError: false })));
      } catch {
        setTexHtml('Invalid LaTeX');
      }
    });
  }, [tex, mode]);

  useEffect(() => {
    if (mode !== 'totp') return;
    const tick = async () => {
      const epoch = Math.floor(Date.now() / 1000);
      setTotpRemain(30 - (epoch % 30));
      const counter = Math.floor(epoch / 30);
      const buf = new ArrayBuffer(8);
      new DataView(buf).setUint32(4, counter, false);
      const keyBytes = base32ToBytes(totpSecret);
      if (keyBytes.length === 0) return setTotpCode('------');
      const key = await crypto.subtle.importKey('raw', new Uint8Array(keyBytes), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
      const hmac = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
      const off = hmac[hmac.length - 1] & 0x0f;
      const bin = ((hmac[off] & 0x7f) << 24) | (hmac[off + 1] << 16) | (hmac[off + 2] << 8) | hmac[off + 3];
      setTotpCode(String(bin % 1000000).padStart(6, '0'));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [mode, totpSecret]);

  const statsOut = useMemo(() => {
    const nums = numsText.split(/[\s,;]+/).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
    if (!nums.length) return null;
    const sum = nums.reduce((a, b) => a + b, 0);
    const mean = sum / nums.length;
    const mid = Math.floor(nums.length / 2);
    const median = nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
    const variance = nums.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / nums.length;
    return { count: nums.length, sum, mean, median, min: nums[0], max: nums[nums.length - 1], std: Math.sqrt(variance) };
  }, [numsText]);

  if (mode === 'latex') {
    return (
      <div className="space-y-4 text-xs">
        <textarea rows={4} value={tex} onChange={(e) => setTex(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono text-sm" />
        <div className="p-8 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white text-zinc-900 overflow-x-auto" dangerouslySetInnerHTML={{ __html: texHtml }} />
      </div>
    );
  }

  if (mode === 'sql-fmt') {
    const runFmt = async () => {
      const { format } = await import('sql-formatter');
      setSqlOut(format(sqlIn, { language: 'postgresql', keywordCase: 'upper' }));
    };
    return (
      <div className="space-y-3 text-xs">
        <button onClick={runFmt} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium">Format SQL</button>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={8} value={sqlIn} onChange={(e) => setSqlIn(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
          <textarea readOnly rows={8} value={sqlOut} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        </div>
      </div>
    );
  }

  if (mode === 'curl-conv') {
    const url = (curlIn.match(/https?:\/\/[^\s'"]+/) ?? ['https://api.example.com'])[0];
    const method = (curlIn.match(/-X\s+(\w+)/i) ?? ['', 'GET'])[1].toUpperCase();
    const headers = Array.from(curlIn.matchAll(/-H\s+['"]([^'"]+)['"]/g)).map((m) => m[1].split(/:\s*(.+)/));
    const body = (curlIn.match(/-d\s+'([^']+)'/) ?? [])[1];
    const fetchCode = `const res = await fetch(${JSON.stringify(url)}, {\n  method: ${JSON.stringify(method)},\n  headers: ${JSON.stringify(Object.fromEntries(headers.map(([k, v]) => [k, v])), null, 2)}${body ? `,\n  body: JSON.stringify(${body})` : ''}\n});\nconst data = await res.json();`;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <textarea rows={9} value={curlIn} onChange={(e) => setCurlIn(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        <textarea readOnly rows={9} value={fetchCode} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
      </div>
    );
  }

  if (mode === 'http-status') {
    const q = httpQuery.trim().toLowerCase();
    const filtered = HTTP_CODES.filter(
      ([code, name, desc]) =>
        !q || `${code} ${name} ${desc}`.toLowerCase().includes(q),
    );
    return (
      <div className="space-y-3 text-xs">
        <input
          value={httpQuery}
          onChange={(e) => setHttpQuery(e.target.value)}
          placeholder="Filter status codes (e.g. 404, auth, gateway)..."
          className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {filtered.map(([code, name, desc]) => (
            <button
              key={code}
              type="button"
              onClick={() => navigator.clipboard?.writeText(`${code} ${name}`)}
              title="Click to copy status code"
              className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-start gap-3 text-left hover:border-indigo-500 transition"
            >
              <span className={`px-2 py-0.5 rounded font-mono font-bold ${code < 300 ? 'bg-emerald-500/15 text-emerald-500' : code < 400 ? 'bg-sky-500/15 text-sky-500' : code < 500 ? 'bg-amber-500/15 text-amber-500' : 'bg-rose-500/15 text-rose-500'}`}>{code}</span>
              <div><div className="font-semibold">{name}</div><div className="text-zinc-500">{desc}</div></div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'stats') {
    return (
      <div className="space-y-4 text-xs">
        <textarea rows={3} value={numsText} onChange={(e) => setNumsText(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        {statsOut && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
            {Object.entries(statsOut).map(([k, v]) => (
              <div key={k} className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800">
                <div className="text-zinc-500 uppercase text-[10px]">{k}</div>
                <div className="text-base font-bold">{Number(v.toFixed(4))}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'ascii') {
    const q = httpQuery.trim().toLowerCase();
    const chars = Array.from({ length: 95 }, (_, idx) => idx + 32).filter((code) => {
      if (!q) return true;
      const ch = String.fromCharCode(code).toLowerCase();
      return ch.includes(q) || String(code).includes(q) || `0x${code.toString(16).toLowerCase()}`.includes(q);
    });
    return (
      <div className="space-y-3 font-mono text-xs">
        <input
          value={httpQuery}
          onChange={(e) => setHttpQuery(e.target.value)}
          placeholder="Search character, decimal (65), or hex (0x41)..."
          className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 font-sans"
        />
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 max-h-96 overflow-y-auto">
          {chars.map((code) => {
            const ch = String.fromCharCode(code);
            return (
              <button
                key={code}
                type="button"
                onClick={() => navigator.clipboard?.writeText(ch)}
                title={`Copy "${ch}" (ASCII ${code})`}
                className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-center hover:border-indigo-500 transition"
              >
                <div className="text-base font-bold">{ch === ' ' ? 'SP' : ch}</div>
                <div className="text-[10px] text-zinc-500">{code} · 0x{code.toString(16).toUpperCase()}</div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (mode === 'totp') {
    return (
      <div className="space-y-4 max-w-md text-xs">
        <input value={totpSecret} onChange={(e) => setTotpSecret(e.target.value)} placeholder="Base32 Secret Key" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm" />
        <div className="p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="text-4xl font-mono font-extrabold tracking-widest">{totpCode}</div>
          <div className="text-zinc-500 font-mono">{totpRemain}s</div>
        </div>
      </div>
    );
  }

  if (mode === 'keypair') {
    const genRsa = async () => {
      const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
      const spki = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('spki', kp.publicKey))));
      const pkcs8 = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('pkcs8', kp.privateKey))));
      setPemPub(`-----BEGIN PUBLIC KEY-----\n${spki.match(/.{1,64}/g)?.join('\n')}\n-----END PUBLIC KEY-----`);
      setPemPriv(`-----BEGIN PRIVATE KEY-----\n${pkcs8.match(/.{1,64}/g)?.join('\n')}\n-----END PRIVATE KEY-----`);
    };
    return (
      <div className="space-y-3 text-xs">
        <button onClick={genRsa} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium"><RefreshCw className="w-3.5 h-3.5" /> Generate RSA-2048 Keypair</button>
        {pemPub && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <textarea readOnly rows={8} value={pemPub} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono text-[11px]" />
            <textarea readOnly rows={8} value={pemPriv} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono text-[11px]" />
          </div>
        )}
      </div>
    );
  }

  if (mode === 'pii-redact') {
    const redacted = textIn
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL]')
      .replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, '[IP]')
      .replace(/(\+?\d[\d\s-]{7,}\d)/g, '[PHONE]')
      .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[SSN]');
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <textarea rows={7} value={textIn} onChange={(e) => setTextIn(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        <textarea readOnly rows={7} value={redacted} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
      </div>
    );
  }

  if (mode === 'hex-view' || mode === 'magic-bytes') {
    const inspect = async (f: File) => {
      const bytes = new Uint8Array((await f.slice(0, 512).arrayBuffer()));
      const hex = Array.from(bytes.slice(0, 16)).map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
      let detected = 'Unknown binary';
      if (hex.startsWith('25 50 44 46')) detected = 'PDF Document (%PDF)';
      else if (hex.startsWith('89 50 4E 47')) detected = 'PNG Image';
      else if (hex.startsWith('FF D8 FF')) detected = 'JPEG Image';
      else if (hex.startsWith('50 4B 03 04')) detected = 'ZIP / DOCX / XLSX Container';
      else if (hex.startsWith('00 61 73 6D')) detected = 'WebAssembly Binary (.wasm)';
      setMagicSig(`${detected} (Header: ${hex.slice(0, 23)})`);

      const lines: string[] = [];
      for (let i = 0; i < bytes.length; i += 16) {
        const slice = Array.from(bytes.slice(i, i + 16));
        const h = slice.map((b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(47, ' ');
        const asc = slice.map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.')).join('');
        lines.push(`${i.toString(16).padStart(4, '0')}  ${h}  |${asc}|`);
      }
      setHexDump(lines.join('\n'));
    };
    return (
      <div className="space-y-3 text-xs">
        <input type="file" onChange={(e) => e.target.files?.[0] && inspect(e.target.files[0])} />
        {magicSig && <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 font-semibold inline-flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-500" /> {magicSig}</div>}
        {hexDump && <pre className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 font-mono text-[11px] overflow-auto max-h-72">{hexDump}</pre>}
      </div>
    );
  }

  if (mode === 'roi-margin') {
    const profit = rev - cost;
    const margin = rev > 0 ? (profit / rev) * 100 : 0;
    const roi = cost > 0 ? (profit / cost) * 100 : 0;
    const roas = adSpend > 0 ? rev / adSpend : 0;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-2xl text-xs">
        <div className="space-y-3">
          <label className="block">Cost ($)<input type="number" value={cost} onChange={(e) => setCost(Number(e.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm bg-white dark:bg-zinc-950" /></label>
          <label className="block">Revenue ($)<input type="number" value={rev} onChange={(e) => setRev(Number(e.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm bg-white dark:bg-zinc-950" /></label>
          <label className="block">Ad Spend ($)<input type="number" value={adSpend} onChange={(e) => setAdSpend(Number(e.target.value))} className="mt-1 w-full rounded-xl border px-3 py-2 text-sm bg-white dark:bg-zinc-950" /></label>
        </div>
        <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-2 text-sm">
          <div>Gross Profit: <strong>${profit.toFixed(2)}</strong></div>
          <div>Gross Margin: <strong className="text-emerald-500">{margin.toFixed(1)}%</strong></div>
          <div>ROI: <strong className="text-indigo-400">{roi.toFixed(1)}%</strong></div>
          <div>ROAS: <strong>{roas.toFixed(2)}x</strong></div>
        </div>
      </div>
    );
  }

  if (mode === 'quote-po') {
    const savePdf = async () => {
      const { jsPDF } = await import('jspdf');
      const { ensureUnicodePdfFont } = await import('../lib/pdfUnicodeFont');
      const doc = new jsPDF();
      await ensureUnicodePdfFont(doc);
      doc.setFontSize(20); doc.text(docTitle, 20, 28);
      doc.setFontSize(12); doc.text(`Client / Vendor: ${docClient}`, 20, 44);
      doc.text(`Total Amount: $${docTotal}`, 20, 56);
      const { publishOutput } = await import('../lib/publishOutput');
      publishOutput(doc.output('blob'), `${docTitle.toLowerCase().replace(/\s+/g, '_')}.pdf`);
    };
    return (
      <div className="space-y-3 max-w-md text-xs">
        <CustomSelect
          value={docTitle}
          onChange={setDocTitle}
          aria-label="Document Type"
          className="w-full"
          options={['PROFORMA QUOTE', 'PURCHASE ORDER', 'PAYMENT RECEIPT']}
        />
        <input value={docClient} onChange={(e) => setDocClient(e.target.value)} className="w-full rounded-xl border px-3 py-2 bg-white dark:bg-zinc-950" />
        <input value={docTotal} onChange={(e) => setDocTotal(e.target.value)} className="w-full rounded-xl border px-3 py-2 bg-white dark:bg-zinc-950" />
        <button onClick={savePdf} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium"><Download className="w-4 h-4" /> Export PDF</button>
      </div>
    );
  }

  if (mode === 'color-blind') {
    return (
      <div className="space-y-4 text-xs">
        <label className="inline-flex items-center gap-2"><input type="color" value={cbHex} onChange={(e) => setCbHex(e.target.value)} /> Base Color: <code>{cbHex}</code></label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            ['Normal', 'none'],
            ['Protanopia', 'sepia(0.45) saturate(0.7)'],
            ['Deuteranopia', 'hue-rotate(-25deg) saturate(0.75)'],
            ['Achromatopsia', 'grayscale(1)'],
          ].map(([name, filter]) => (
            <div key={name} className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2">
              <div className="h-16 rounded-lg border" style={{ backgroundColor: cbHex, filter }} />
              <div className="font-semibold">{name}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'social-resize') {
    const dims = { og: [1200, 630], 'ig-story': [1080, 1920], 'x-header': [1500, 500], 'yt-thumb': [1280, 720] }[socialPreset];
    const downloadBanner = () => {
      const c = document.createElement('canvas');
      c.width = dims[0]; c.height = dims[1];
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = socialBg;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 16;
      ctx.strokeRect(24, 24, c.width - 48, c.height - 48);
      ctx.fillStyle = '#18181b';
      ctx.font = `bold ${Math.round(c.width / 18)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(socialTitle, c.width / 2, c.height / 2);
      c.toBlob((b) => b && triggerDownload(b, `${socialPreset}_${dims[0]}x${dims[1]}.png`), 'image/png');
    };
    return (
      <div className="space-y-3 max-w-lg text-xs">
        <CustomSelect
          value={socialPreset}
          onChange={(v) => setSocialPreset(v as typeof socialPreset)}
          aria-label="Social Banner Preset"
          className="w-full"
          options={[
            { value: 'og', label: 'OpenGraph Card (1200×630)' },
            { value: 'yt-thumb', label: 'YouTube Thumbnail (1280×720)' },
            { value: 'x-header', label: 'X / Twitter Header (1500×500)' },
            { value: 'ig-story', label: 'Instagram Story (1080×1920)' },
          ]}
        />
        <input value={socialTitle} onChange={(e) => setSocialTitle(e.target.value)} className="w-full rounded-xl border px-3 py-2 bg-white dark:bg-zinc-950" />
        <label className="inline-flex items-center gap-2"><input type="color" value={socialBg} onChange={(e) => setSocialBg(e.target.value)} /> Canvas Fill</label>
        <button onClick={downloadBanner} className="block px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium">Render &amp; Download PNG ({dims[0]}×{dims[1]})</button>
      </div>
    );
  }

  if (mode === 'thread-split') {
    const words = threadText.trim().split(/\s+/);
    const posts: string[] = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).length > 260) { posts.push(cur.trim()); cur = w; }
      else cur += ' ' + w;
    }
    if (cur.trim()) posts.push(cur.trim());
    return (
      <div className="space-y-3 text-xs">
        <textarea rows={5} value={threadText} onChange={(e) => setThreadText(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3" />
        <div className="space-y-2">
          {posts.map((p, i) => (
            <div key={i} className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <span className="font-mono text-indigo-400 mr-2">{i + 1}/{posts.length}</span>{p}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'morse-nato') {
    const up = textIn.toUpperCase().split('');
    const morse = up.map((c) => (c === ' ' ? '/' : MORSE[c] ?? '')).filter(Boolean).join(' ');
    const nato = up.map((c) => NATO[c] ?? c).join(' ');
    return (
      <div className="space-y-3 text-xs">
        <input value={textIn} onChange={(e) => setTextIn(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
        <div className="p-3 rounded-xl border font-mono"><strong>Morse:</strong> {morse}</div>
        <div className="p-3 rounded-xl border font-mono"><strong>NATO:</strong> {nato}</div>
      </div>
    );
  }

  // Slugify
  const slug = textIn.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return (
    <div className="space-y-3 max-w-lg text-xs">
      <input value={textIn} onChange={(e) => setTextIn(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
      <div className="p-3 rounded-xl border font-mono"><strong>URL Slug:</strong> {slug}</div>
      <div className="p-3 rounded-xl border font-mono"><strong>Reversed:</strong> {textIn.split('').reverse().join('')}</div>
    </div>
  );
}
