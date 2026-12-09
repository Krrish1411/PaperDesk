import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';

export type DocTextMode = 'text-studio' | 'diff' | 'markdown' | 'invoice';

export default function DocTextTools({
  mode,
  subFocus,
}: {
  mode: DocTextMode;
  subFocus?: 'counter' | 'case' | 'lines';
}) {
  const [text, setText] = useState('PaperDesk runs 100% inside your browser.\nZero uploads.\nZero uploads.');
  const [textB, setTextB] = useState('PaperDesk runs 100% inside your browser.\nComplete privacy.');
  const [md, setMd] = useState('# Hello PaperDesk\n\n- **Zero uploads**\n- *Markdown to HTML/PDF*\n\n```js\nconsole.log("100% local");\n```');
  const [mdHtml, setMdHtml] = useState('');
  const [diffChunks, setDiffChunks] = useState<{ value: string; added?: boolean; removed?: boolean }[]>([]);

  // Invoice state
  const [invFrom, setInvFrom] = useState('Acme Studio');
  const [invTo, setInvTo] = useState('Client Corp');
  const [invNum, setInvNum] = useState('INV-2026-01');
  const [invAmount, setInvAmount] = useState('1250.00');
  const [invDesc, setInvDesc] = useState('UI Design & Browser Engineering');

  useEffect(() => {
    if (mode !== 'markdown') return;
    Promise.all([import('marked'), import('dompurify')]).then(([{ marked }, { default: DOMPurify }]) => {
      const raw = marked.parse(md, { async: false }) as string;
      setMdHtml(DOMPurify.sanitize(raw));
    });
  }, [md, mode]);

  useEffect(() => {
    if (mode !== 'diff') return;
    import('diff').then(({ diffLines }) => {
      setDiffChunks(diffLines(text, textB));
    });
  }, [text, textB, mode]);

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const lines = text ? text.split('\n').length : 0;
    return { words, chars: text.length, lines, readMin: Math.max(1, Math.ceil(words / 200)) };
  }, [text]);

  if (mode === 'text-studio') {
    const noSpaces = text.replace(/\s+/g, '').length;
    return (
      <div className="space-y-4 text-xs">
        {subFocus === 'counter' && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {[
              ['Words', String(stats.words)],
              ['Characters', String(stats.chars)],
              ['No Spaces', String(noSpaces)],
              ['Lines', String(stats.lines)],
              ['Read Time', `~${stats.readMin} min`],
            ].map(([k, v]) => (
              <div key={k} className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
                <div className="opacity-65">{k}</div>
                <div className="text-lg font-extrabold tracking-tight">{v}</div>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {(subFocus !== 'lines') && (
            <>
              <button type="button" onClick={() => setText((t) => t.toUpperCase())} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold">UPPERCASE</button>
              <button type="button" onClick={() => setText((t) => t.toLowerCase())} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold">lowercase</button>
              <button type="button" onClick={() => setText((t) => t.replace(/\b\w/g, (c) => c.toUpperCase()))} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold">Title Case</button>
              <button type="button" onClick={() => setText((t) => t.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase()))} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold">Sentence case</button>
            </>
          )}
          {(subFocus !== 'case') && (
            <>
              <button type="button" onClick={() => setText((t) => Array.from(new Set(t.split('\n'))).join('\n'))} className="btn-primary px-3 py-1.5 rounded-xl font-semibold">Dedupe Lines</button>
              <button type="button" onClick={() => setText((t) => t.split('\n').sort().join('\n'))} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold">Sort A→Z</button>
              <button type="button" onClick={() => setText((t) => t.split('\n').sort().reverse().join('\n'))} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold">Sort Z→A</button>
              <button type="button" onClick={() => setText((t) => t.split('\n').filter((l) => l.trim() !== '').join('\n'))} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold">Remove Blank Lines</button>
              <button type="button" onClick={() => setText((t) => t.split('\n').map((l) => l.trim()).join('\n'))} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold">Trim Lines</button>
            </>
          )}
          <button type="button" onClick={() => navigator.clipboard?.writeText(text)} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold ml-auto">Copy Text</button>
        </div>
        <textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] p-3 font-mono text-sm" />
        <div className="flex flex-wrap gap-4 opacity-75">
          <span>Words: <strong className="text-[var(--brand-accent)]">{stats.words}</strong></span>
          <span>Chars: <strong>{stats.chars}</strong></span>
          <span>Lines: <strong>{stats.lines}</strong></span>
          <span>Read time: <strong>~{stats.readMin} min</strong></span>
        </div>
      </div>
    );
  }

  if (mode === 'diff') {
    return (
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
          <textarea rows={6} value={textB} onChange={(e) => setTextB(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        </div>
        <div className="rounded-xl border border-zinc-300 dark:border-zinc-800 p-3 font-mono space-y-1">
          {diffChunks.map((part, i) => (
            <pre
              key={i}
              className={`px-2 py-0.5 rounded whitespace-pre-wrap ${
                part.added
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                  : part.removed
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                    : 'text-zinc-500'
              }`}
            >
              {part.added ? '+ ' : part.removed ? '- ' : '  '}
              {part.value}
            </pre>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'markdown') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <textarea rows={14} value={md} onChange={(e) => setMd(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        <div className="rounded-xl border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 text-sm leading-relaxed space-y-2 [&_h1]:text-2xl [&_h1]:font-bold [&_ul]:list-disc [&_ul]:ml-5 [&_pre]:bg-zinc-900 [&_pre]:text-zinc-100 [&_pre]:p-3 [&_pre]:rounded-lg" dangerouslySetInnerHTML={{ __html: mdHtml }} />
      </div>
    );
  }

  const exportInvoicePdf = async () => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    doc.setFontSize(22);
    doc.text('INVOICE', 20, 28);
    doc.setFontSize(11);
    doc.text(`Invoice #: ${invNum}`, 20, 42);
    doc.text(`From: ${invFrom}`, 20, 52);
    doc.text(`Bill To: ${invTo}`, 20, 62);
    doc.line(20, 72, 190, 72);
    doc.text(`Description: ${invDesc}`, 20, 86);
    doc.setFontSize(14);
    doc.text(`Total Due: $${invAmount}`, 20, 104);
    doc.save(`${invNum}.pdf`);
  };

  return (
    <div className="space-y-3 max-w-md text-xs">
      <input value={invNum} onChange={(e) => setInvNum(e.target.value)} placeholder="Invoice #" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
      <input value={invFrom} onChange={(e) => setInvFrom(e.target.value)} placeholder="From" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
      <input value={invTo} onChange={(e) => setInvTo(e.target.value)} placeholder="Bill To" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
      <input value={invDesc} onChange={(e) => setInvDesc(e.target.value)} placeholder="Line Item Description" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
      <input value={invAmount} onChange={(e) => setInvAmount(e.target.value)} placeholder="Amount ($)" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
      <button onClick={exportInvoicePdf} className="btn-3d inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold">
        <Download className="w-4 h-4" /> Generate Invoice PDF
      </button>
    </div>
  );
}
