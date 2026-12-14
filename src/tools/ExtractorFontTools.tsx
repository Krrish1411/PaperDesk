import { useState } from 'react';
import { Download, Loader2, Upload } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';

export type ExtractorFontMode =
  | 'extract-emails'
  | 'extract-urls'
  | 'extract-hashtags'
  | 'gif-frames'
  | 'font-pairing'
  | 'expense-report';

export default function ExtractorFontTools({ mode }: { mode: ExtractorFontMode }) {
  const [text, setText] = useState(
    'Reach team@paperdesk.app or support@example.org. Visit https://jellykit.site or https://github.com/tools #localfirst #privacy #browsertools @paperdesk',
  );
  const [frames, setFrames] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // Font pairing
  const [headFont, setHeadFont] = useState('Space Grotesk');
  const [bodyFont, setBodyFont] = useState('Inter');
  const [headSize, setHeadSize] = useState(38);

  // Expense report
  const [expTitle, setExpTitle] = useState('Q2 Software & Travel Expenses');
  const [expLines, setExpLines] = useState('Flight Ticket,420\nHotel Stay (2 nights),310\nDomain Renewal,18');

  if (mode === 'extract-emails' || mode === 'extract-urls' || mode === 'extract-hashtags') {
    const pattern =
      mode === 'extract-emails'
        ? /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
        : mode === 'extract-urls'
          ? /https?:\/\/[^\s"'<>]+/gi
          : /[#@][A-Za-z0-9_]+/g;
    const matches = Array.from(new Set(text.match(pattern) ?? []));
    return (
      <div className="space-y-4 text-xs">
        <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent p-3 font-mono" />
        <div className="flex items-center justify-between">
          <span className="font-bold">Found {matches.length} unique match(es)</span>
          <button
            onClick={() => navigator.clipboard.writeText(matches.join('\n'))}
            className="btn-paper px-3 py-1.5 rounded-lg font-semibold"
          >
            Copy All
          </button>
        </div>
        <textarea readOnly rows={6} value={matches.join('\n')} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent p-3 font-mono" />
      </div>
    );
  }

  if (mode === 'gif-frames') {
    const extractFrames = async (f: File) => {
      setBusy(true);
      setFrames([]);
      setMsg('');
      try {
        if (typeof ImageDecoder === 'undefined') {
          setMsg('ImageDecoder API is required in this browser to decode multi-frame GIFs.');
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
      } finally {
        setBusy(false);
      }
    };
    return (
      <div className="space-y-4 text-xs">
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl p-6 cursor-pointer">
          <Upload className="w-6 h-6 text-amber-500 mb-1" />
          <span className="font-semibold">Select an animated .gif to split into PNG frames</span>
          <input type="file" accept=".gif,image/gif" className="hidden" onChange={(e) => e.target.files?.[0] && extractFrames(e.target.files[0])} />
        </label>
        {busy && <div className="flex items-center gap-2 text-indigo-500"><Loader2 className="w-4 h-4 animate-spin" /> Decoding GIF frames...</div>}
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
          <label>Heading Font
            <select value={headFont} onChange={(e) => setHeadFont(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2">
              {fonts.map((f) => <option key={f}>{f}</option>)}
            </select>
          </label>
          <label>Body Font
            <select value={bodyFont} onChange={(e) => setBodyFont(e.target.value)} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2">
              {fonts.map((f) => <option key={f}>{f}</option>)}
            </select>
          </label>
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
    doc.setFontSize(18); doc.text(expTitle, 20, 26);
    doc.setFontSize(11);
    let y = 44;
    let total = 0;
    for (const line of expLines.trim().split('\n')) {
      const [item, amtStr] = line.split(',');
      const amt = parseFloat(amtStr || '0') || 0;
      total += amt;
      doc.text(item || '', 20, y);
      doc.text(`$${amt.toFixed(2)}`, 160, y);
      y += 10;
    }
    doc.line(20, y + 2, 185, y + 2);
    doc.setFontSize(13);
    doc.text(`Total Expenses: $${total.toFixed(2)}`, 20, y + 14);
    const { publishOutput } = await import('../lib/publishOutput');
    publishOutput(doc.output('blob'), 'expense_report.pdf');
  };
  return (
    <div className="space-y-3 max-w-lg text-xs">
      <input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm" />
      <textarea rows={6} value={expLines} onChange={(e) => setExpLines(e.target.value)} placeholder="Item,Amount" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent p-3 font-mono" />
      <button onClick={exportExpense} className="btn-paper inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold"><Download className="w-4 h-4" /> Generate Expense PDF</button>
    </div>
  );
}
