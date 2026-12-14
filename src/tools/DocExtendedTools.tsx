import { useEffect, useRef, useState } from 'react';
import { Download, Mic, Square, Volume2 } from 'lucide-react';

export type DocExtMode =
  | 'regex-replace'
  | 'lorem'
  | 'richtext-md'
  | 'stt'
  | 'tts'
  | 'resume'
  | 'scratchpad'
  | 'typing';

export default function DocExtendedTools({ mode }: { mode: DocExtMode }) {
  const [text, setText] = useState('Order #1024 shipped to Alice.\nOrder #1025 shipped to Bob.');
  const [findRe, setFindRe] = useState('#(\\d+)');
  const [replaceStr, setReplaceStr] = useState('ID-$1');
  const [loremCount, setLoremCount] = useState(3);
  const [richHtml, setRichHtml] = useState('<h2>Project Notes</h2><p>Converted <b>cleanly</b> into Markdown.</p>');
  const [mdOut, setMdOut] = useState('## Project Notes\n\nConverted **cleanly** into Markdown.');
  const [listening, setListening] = useState(false);
  const [ttsRate, setTtsRate] = useState(1);

  // Resume state
  const [cvName, setCvName] = useState('Alex Morgan');
  const [cvRole, setCvRole] = useState('Staff Frontend Engineer');
  const [cvSummary, setCvSummary] = useState('Built zero-upload browser office suites, WebAssembly PDF pipelines, and 60fps virtualized UIs.');

  // Scratchpad
  const [pad, setPad] = useState(() => localStorage.getItem('paperdesk_scratchpad') ?? '');

  // Typing test
  const samplePrompt = 'PaperDesk runs documents, spreadsheets, and OCR inside your browser without uploading a single byte.';
  const [typed, setTyped] = useState('');
  const startTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (mode === 'scratchpad') {
      localStorage.setItem('paperdesk_scratchpad', pad);
    }
  }, [pad, mode]);

  if (mode === 'regex-replace') {
    let out = text;
    try {
      out = text.replace(new RegExp(findRe, 'g'), replaceStr);
    } catch {
      // ignore invalid partial regex
    }
    return (
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-3">
          <input value={findRe} onChange={(e) => setFindRe(e.target.value)} placeholder="Regex pattern" className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono" />
          <input value={replaceStr} onChange={(e) => setReplaceStr(e.target.value)} placeholder="Replacement ($1)" className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
          <textarea readOnly rows={8} value={out} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        </div>
      </div>
    );
  }

  if (mode === 'lorem') {
    const para = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.';
    const generated = Array.from({ length: loremCount }, () => para).join('\n\n');
    return (
      <div className="space-y-3 text-xs">
        <label className="flex items-center gap-3"><span>Paragraphs ({loremCount})</span><input type="range" min={1} max={10} value={loremCount} onChange={(e) => setLoremCount(Number(e.target.value))} className="accent-indigo-500" /></label>
        <textarea readOnly rows={9} value={generated} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 text-sm" />
      </div>
    );
  }

  if (mode === 'richtext-md') {
    const convert = async (html: string) => {
      setRichHtml(html);
      const TurndownService = (await import('turndown')).default;
      const td = new TurndownService({ headingStyle: 'atx' });
      setMdOut(td.turndown(html));
    };
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <textarea rows={9} value={richHtml} onChange={(e) => convert(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        <textarea readOnly rows={9} value={mdOut} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
      </div>
    );
  }

  if (mode === 'stt') {
    const toggleListen = () => {
      // @ts-expect-error webkitSpeechRecognition browser global
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return setText('SpeechRecognition API is not supported in this browser.');
      const rec = new SR();
      rec.continuous = false;
      rec.lang = 'en-US';
      rec.onresult = (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
        const line = ev.results[0]?.[0]?.transcript ?? '';
        setText((prev) => `${prev}\n${line}`.trim());
        setListening(false);
      };
      rec.onerror = () => setListening(false);
      setListening(true);
      rec.start();
    };
    return (
      <div className="space-y-3 text-xs">
        <button onClick={toggleListen} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium">
          {listening ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {listening ? 'Listening...' : 'Start Dictation'}
        </button>
        <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 text-sm" />
      </div>
    );
  }

  if (mode === 'tts') {
    const speak = () => {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = ttsRate;
      window.speechSynthesis.speak(u);
    };
    return (
      <div className="space-y-3 text-xs">
        <div className="flex items-center gap-3">
          <button onClick={speak} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium"><Volume2 className="w-4 h-4" /> Read Aloud</button>
          <button onClick={() => window.speechSynthesis.cancel()} className="px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700">Stop</button>
          <span>Speed ({ttsRate}x)</span>
          <input type="range" min={0.6} max={2} step={0.1} value={ttsRate} onChange={(e) => setTtsRate(Number(e.target.value))} className="accent-indigo-500" />
        </div>
        <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 text-sm" />
      </div>
    );
  }

  if (mode === 'resume') {
    const exportCv = async () => {
      const { jsPDF } = await import('jspdf');
      const { ensureUnicodePdfFont } = await import('../lib/pdfUnicodeFont');
      const doc = new jsPDF();
      await ensureUnicodePdfFont(doc);
      doc.setFontSize(22); doc.text(cvName, 20, 28);
      doc.setFontSize(13); doc.setTextColor(79, 70, 229); doc.text(cvRole, 20, 38);
      doc.setFontSize(11); doc.setTextColor(40); doc.text(doc.splitTextToSize(cvSummary, 170), 20, 54);
      const { publishOutput } = await import('../lib/publishOutput');
      publishOutput(doc.output('blob'), 'resume.pdf');
    };
    return (
      <div className="space-y-3 max-w-lg text-xs">
        <input value={cvName} onChange={(e) => setCvName(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
        <input value={cvRole} onChange={(e) => setCvRole(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
        <textarea rows={5} value={cvSummary} onChange={(e) => setCvSummary(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-3 text-sm" />
        <button onClick={exportCv} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium"><Download className="w-4 h-4" /> Export ATS PDF</button>
      </div>
    );
  }

  if (mode === 'scratchpad') {
    return (
      <div className="space-y-2 text-xs">
        <div className="text-zinc-500">Auto-saved locally in browser storage</div>
        <textarea rows={14} value={pad} onChange={(e) => setPad(e.target.value)} placeholder="Write private offline notes..." className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 text-sm leading-relaxed" />
      </div>
    );
  }

  // Typing speed test
  const elapsedMin = startTimeRef.current ? Math.max(0.02, (Date.now() - startTimeRef.current) / 60000) : 1;
  const wpm = Math.round((typed.length / 5) / elapsedMin);
  return (
    <div className="space-y-4 max-w-2xl text-sm">
      <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 font-mono leading-relaxed text-zinc-500">
        {samplePrompt}
      </div>
      <textarea
        rows={4}
        value={typed}
        onChange={(e) => {
          if (!startTimeRef.current) startTimeRef.current = Date.now();
          setTyped(e.target.value);
        }}
        placeholder="Start typing the prompt above..."
        className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-3 font-mono"
      />
      <div className="flex items-center justify-between text-xs">
        <span>Speed: <strong className="text-indigo-400 text-base">{typed.length ? wpm : 0} WPM</strong></span>
        <button onClick={() => { setTyped(''); startTimeRef.current = null; }} className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700">Reset</button>
      </div>
    </div>
  );
}
