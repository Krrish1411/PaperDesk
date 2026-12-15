import { useEffect, useState } from 'react';
import { Check, Copy, Download, Loader2, Upload } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { CustomSelect } from '../components/CustomSelect';

export type ExtractorFontMode =
  | 'extract-emails'
  | 'extract-urls'
  | 'extract-hashtags'
  | 'gif-frames'
  | 'font-pairing'
  | 'expense-report';

export default function ExtractorFontTools({
  mode,
  initialFile,
}: {
  mode: ExtractorFontMode;
  initialFile?: File | null;
}) {
  const [text, setText] = useState(
    'Reach team@paperdesk.app or support@example.org. Visit https://jellykit.site or https://github.com/tools #localfirst #privacy #browsertools @paperdesk',
  );
  const [frames, setFrames] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [copied, setCopied] = useState(false);

  // Font pairing
  const [headFont, setHeadFont] = useState('Space Grotesk');
  const [bodyFont, setBodyFont] = useState('Inter');
  const [headSize, setHeadSize] = useState(38);

  // Expense report
  const [expTitle, setExpTitle] = useState('Q2 Software & Travel Expenses');
  const [expCurrency, setExpCurrency] = useState<'₹' | '$' | '€' | '£'>('₹');
  const [expLines, setExpLines] = useState('Flight Ticket,8450\nHotel Stay (2 nights),6200\nDomain Renewal,1199');

  const extractFrames = async (f: File) => {
    setBusy(true);
    setFrames([]);
    setMsg('');
    setErrMsg('');
    try {
      if (typeof ImageDecoder === 'undefined') {
        setErrMsg('Your browser does not support ImageDecoder for multi-frame GIF extraction. Try Chrome or Edge.');
        return;
      }
      const decoder = new ImageDecoder({ data: await f.arrayBuffer(), type: 'image/gif' });
      await decoder.tracks.ready;
      const count = Math.min(decoder.tracks.selectedTrack?.frameCount ?? 1, 60);
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      const previews: string[] = [];

      for (let i = 0; i < count; i++) {
        const { image } = await decoder.decode({ frameIndex: i });
        const c = document.createElement('canvas');
        c.width = image.displayWidth;
        c.height = image.displayHeight;
        c.getContext('2d')!.drawImage(image, 0, 0);
        image.close();
        const url = c.toDataURL('image/png');
        if (i < 16) previews.push(url);
        const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));
        zip.file(`frame_${String(i + 1).padStart(3, '0')}.png`, blob);
      }
      setFrames(previews);
      triggerDownload(await zip.generateAsync({ type: 'blob' }), f.name.replace(/\.gif$/i, '') + '_frames.zip');
      setMsg(`Extracted ${count} PNG frame(s) into ZIP!`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to decode GIF file.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (mode === 'gif-frames' && initialFile && /\.gif$/i.test(initialFile.name)) {
      void extractFrames(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialFile]);

  if (mode === 'extract-emails' || mode === 'extract-urls' || mode === 'extract-hashtags') {
    const pattern =
      mode === 'extract-emails'
        ? /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
        : mode === 'extract-urls'
          ? /https?:\/\/[^\s"'<>]+/gi
          : /[#@][A-Za-z0-9_]+/g;
    const matches = Array.from(new Set(text.match(pattern) ?? []));
    const copyMatches = () => {
      navigator.clipboard.writeText(matches.join('\n')).catch(() => {});
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    };
    return (
      <div className="space-y-4 text-xs">
        <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent p-3 font-mono" />
        <div className="flex items-center justify-between">
          <span className="font-bold">Found {matches.length} unique match(es)</span>
          <button
            type="button"
            onClick={copyMatches}
            className="btn-paper inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-[var(--surface)]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy All'}
          </button>
        </div>
        <textarea readOnly rows={6} value={matches.join('\n')} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent p-3 font-mono" />
      </div>
    );
  }

  if (mode === 'gif-frames') {
    return (
      <div className="space-y-4 text-xs">
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl p-6 cursor-pointer hover:border-[var(--brand-accent)] transition">
          <Upload className="w-6 h-6 text-amber-500 mb-1" />
          <span className="font-semibold">Select an animated .gif to split into PNG frames</span>
          <input type="file" accept=".gif,image/gif" className="hidden" onChange={(e) => e.target.files?.[0] && void extractFrames(e.target.files[0])} />
        </label>
        {busy && <div className="flex items-center gap-2 text-indigo-500"><Loader2 className="w-4 h-4 animate-spin" /> Decoding GIF frames...</div>}
        {errMsg && <p className="text-rose-500 font-semibold">{errMsg}</p>}
        {frames.length > 0 && (
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {frames.map((u, i) => <img key={i} src={u} alt={`Frame ${i + 1}`} className="rounded border bg-white" />)}
          </div>
        )}
        {msg && <p className="text-emerald-600 dark:text-emerald-400 font-semibold">{msg}</p>}
      </div>
    );
  }

  if (mode === 'font-pairing') {
    const fonts = ['Inter', 'Space Grotesk', 'Georgia', 'JetBrains Mono', 'Caveat', 'system-ui'];
    return (
      <div className="space-y-5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <span className="font-semibold block">Heading Font</span>
            <CustomSelect
              value={headFont}
              onChange={setHeadFont}
              aria-label="Heading Font"
              className="w-full"
              options={fonts}
            />
          </div>
          <div className="space-y-1">
            <span className="font-semibold block">Body Font</span>
            <CustomSelect
              value={bodyFont}
              onChange={setBodyFont}
              aria-label="Body Font"
              className="w-full"
              options={fonts}
            />
          </div>
          <label>Heading Size ({headSize}px)
            <input type="range" min={24} max={64} value={headSize} onChange={(e) => setHeadSize(Number(e.target.value))} className="mt-3 w-full accent-indigo-500" />
          </label>
        </div>
        <div className="p-8 rounded-2xl border border-zinc-300 dark:border-zinc-700 space-y-3">
          <h2 style={{ fontFamily: headFont, fontSize: headSize, lineHeight: 1.05 }} className="font-bold tracking-tight">
            Editorial Design Meets Private Browser Craft
          </h2>
          <p style={{ fontFamily: bodyFont }} className="text-sm leading-relaxed opacity-80 max-w-2xl">
            Good typography balances hierarchy, warm contrast, and generous spacing. Test heading and body pairings side by side before shipping CSS.
          </p>
        </div>
      </div>
    );
  }

  // Expense Report PDF
  const exportExpense = async () => {
    const { jsPDF } = await import('jspdf');
    const { ensureUnicodePdfFont } = await import('../lib/pdfUnicodeFont');
    const doc = new jsPDF();
    await ensureUnicodePdfFont(doc);
    doc.setFontSize(18);
    doc.text(expTitle, 20, 26);
    doc.setFontSize(11);
    let y = 44;
    let total = 0;
    const fmt = (n: number) =>
      `${expCurrency}${n.toLocaleString(expCurrency === '₹' ? 'en-IN' : 'en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    for (const line of expLines.trim().split('\n')) {
      if (!line.trim()) continue;
      if (y > 270) {
        doc.addPage();
        y = 24;
      }
      const lastComma = line.lastIndexOf(',');
      const item = lastComma >= 0 ? line.slice(0, lastComma).trim() : line.trim();
      const amtStr = lastComma >= 0 ? line.slice(lastComma + 1).trim() : '0';
      const amt = parseFloat(amtStr.replace(/[^0-9.-]/g, '')) || 0;
      total += amt;
      doc.text(item, 20, y);
      doc.text(fmt(amt), 185, y, { align: 'right' });
      y += 9;
    }
    if (y > 268) {
      doc.addPage();
      y = 24;
    }
    doc.line(20, y + 2, 185, y + 2);
    doc.setFontSize(13);
    doc.text(`Total Expenses: ${fmt(total)}`, 20, y + 14);
    const { publishOutput } = await import('../lib/publishOutput');
    publishOutput(doc.output('blob'), 'expense_report.pdf');
  };
  return (
    <div className="space-y-3 max-w-lg text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_130px] gap-2">
        <input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm" />
        <CustomSelect
          value={expCurrency}
          onChange={(v) => setExpCurrency(v as '₹' | '$' | '€' | '£')}
          aria-label="Expense Currency"
          className="w-full"
          options={[
            { value: '₹', label: 'INR (₹)' },
            { value: '$', label: 'USD ($)' },
            { value: '€', label: 'EUR (€)' },
            { value: '£', label: 'GBP (£)' },
          ]}
        />
      </div>
      <textarea rows={6} value={expLines} onChange={(e) => setExpLines(e.target.value)} placeholder="Item,Amount" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent p-3 font-mono" />
      <button type="button" onClick={exportExpense} className="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl font-semibold">
        <Download className="w-4 h-4" /> Generate Expense PDF
      </button>
    </div>
  );
}
