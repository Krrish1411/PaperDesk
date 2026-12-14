import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Copy, Download } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { sanitizeHtml } from '../lib/sanitize';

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
  const [ignoreSpace, setIgnoreSpace] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);

  // Invoice state
  const [invFrom, setInvFrom] = useState('Acme Studio');
  const [invTo, setInvTo] = useState('Client Corp');
  const [invNum, setInvNum] = useState('INV-2026-01');
  const [invAmount, setInvAmount] = useState('1250.00');
  const [invDesc, setInvDesc] = useState('UI Design & Browser Engineering');

  useEffect(() => {
    if (mode !== 'markdown') return;
    import('marked').then(({ marked }) => {
      const raw = marked.parse(md, { async: false }) as string;
      setMdHtml(sanitizeHtml(raw));
    });
  }, [md, mode]);

  useEffect(() => {
    if (mode !== 'diff') return;
    import('diff').then(({ diffLines }) => {
      const a = ignoreCase ? text.toLowerCase() : text;
      const b = ignoreCase ? textB.toLowerCase() : textB;
      setDiffChunks(diffLines(a, b, { ignoreWhitespace: ignoreSpace }));
    });
  }, [text, textB, mode, ignoreSpace, ignoreCase]);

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
    const addedCount = diffChunks.filter((c) => c.added).length;
    const removedCount = diffChunks.filter((c) => c.removed).length;
    return (
      <div className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 pb-2 border-b border-[var(--edge)]">
          <button
            type="button"
            onClick={() => {
              setText(textB);
              setTextB(text);
            }}
            className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1.5"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Swap A ↔ B
          </button>
          <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
            <input type="checkbox" checked={ignoreSpace} onChange={(e) => setIgnoreSpace(e.target.checked)} />
            <span>Ignore whitespace</span>
          </label>
          <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
            <input type="checkbox" checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} />
            <span>Ignore case</span>
          </label>
          <div className="ml-auto flex gap-2 font-mono font-bold">
            <span className="text-emerald-600 dark:text-emerald-400">+{addedCount} added</span>
            <span className="text-rose-500">-{removedCount} removed</span>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Original text A..." className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 font-mono" />
          <textarea rows={7} value={textB} onChange={(e) => setTextB(e.target.value)} placeholder="Modified text B..." className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 font-mono" />
        </div>
        <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono space-y-1 max-h-80 overflow-auto">
          {diffChunks.map((part, i) => (
            <pre
              key={i}
              className={`px-2 py-0.5 rounded whitespace-pre-wrap ${
                part.added
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : part.removed
                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    : 'opacity-65'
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
    const mdWords = md.trim() ? md.trim().split(/\s+/).length : 0;
    const insertSnippet = (snippet: string) => setMd((m) => `${m}${m.endsWith('\n') ? '' : '\n'}${snippet}`);
    return (
      <div className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-[var(--edge)]">
          {[
            ['H1', '# Heading 1\n'],
            ['H2', '## Heading 2\n'],
            ['Bold', '**bold text**'],
            ['Italic', '*italic text*'],
            ['Code', '```ts\nconst x = 1;\n```\n'],
            ['Checklist', '- [ ] Task 1\n- [x] Task 2\n'],
            ['Table', '| Col A | Col B |\n| --- | --- |\n| 1 | 2 |\n'],
            ['Link', '[PaperDesk](https://paperdesk.app)'],
          ].map(([lbl, snip]) => (
            <button key={lbl} type="button" onClick={() => insertSnippet(snip)} className="btn-paper px-2.5 py-1 rounded-lg bg-[var(--surface)] font-semibold">
              {lbl}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <span className="font-mono opacity-65 hidden sm:inline">{mdWords} words</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(mdHtml);
                setCopiedHtml(true);
                setTimeout(() => setCopiedHtml(false), 1200);
              }}
              className="btn-paper px-2.5 py-1 rounded-lg bg-[var(--surface)] font-semibold inline-flex items-center gap-1"
            >
              {copiedHtml ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />} Copy HTML
            </button>
            <button type="button" onClick={() => triggerDownload(new Blob([md], { type: 'text/markdown' }), 'document.md')} className="btn-paper px-2.5 py-1 rounded-lg bg-[var(--surface)] font-semibold inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" /> .md
            </button>
            <button type="button" onClick={() => triggerDownload(new Blob([`<!doctype html><html><body style="font-family:system-ui;max-width:720px;margin:40px auto;line-height:1.6">${mdHtml}</body></html>`], { type: 'text/html' }), 'document.html')} className="btn-primary px-3 py-1 rounded-lg font-bold inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" /> .html
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <textarea rows={16} value={md} onChange={(e) => setMd(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 font-mono" />
          <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-5 text-sm leading-relaxed space-y-2 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_ul]:list-disc [&_ul]:ml-5 [&_pre]:bg-zinc-900 [&_pre]:text-zinc-100 [&_pre]:p-3 [&_pre]:rounded-lg [&_table]:w-full [&_th]:border [&_th]:p-1.5 [&_td]:border [&_td]:p-1.5" dangerouslySetInnerHTML={{ __html: mdHtml }} />
        </div>
      </div>
    );
  }

  const exportInvoicePdf = async () => {
    const { jsPDF } = await import('jspdf');
    const { ensureUnicodePdfFont } = await import('../lib/pdfUnicodeFont');
    const doc = new jsPDF();
    await ensureUnicodePdfFont(doc);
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
    const { publishOutput } = await import('../lib/publishOutput');
    publishOutput(doc.output('blob'), `${invNum}.pdf`);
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
