import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';

export default function QrGeneratorTool() {
  const [text, setText] = useState('https://github.com');
  const [fg, setFg] = useState('#111827');
  const [bg, setBg] = useState('#ffffff');
  const [pngUrl, setPngUrl] = useState('');
  const [svgStr, setSvgStr] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const QRCode = await import('qrcode');
      const val = text || ' ';
      const dataUrl = await QRCode.toDataURL(val, { width: 320, margin: 2, color: { dark: fg, light: bg } });
      const svg = await QRCode.toString(val, { type: 'svg', margin: 2, color: { dark: fg, light: bg } });
      if (active) {
        setPngUrl(dataUrl);
        setSvgStr(svg);
      }
    })();
    return () => {
      active = false;
    };
  }, [text, fg, bg]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
      <div className="space-y-4 text-xs">
        <label className="block">
          <span className="text-zinc-500 block mb-1">URL, Text, or Wi-Fi String</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-2.5 text-sm outline-none focus:border-indigo-500"
          />
        </label>

        <div className="flex gap-4">
          <label className="flex items-center gap-2">
            <span className="text-zinc-500">Foreground</span>
            <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="h-8 w-10 rounded cursor-pointer" />
          </label>
          <label className="flex items-center gap-2">
            <span className="text-zinc-500">Background</span>
            <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="h-8 w-10 rounded cursor-pointer" />
          </label>
        </div>

        <div className="flex gap-2">
          <a
            href={pngUrl}
            download="qrcode.png"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" /> PNG
          </a>
          <button
            onClick={() => triggerDownload(new Blob([svgStr], { type: 'image/svg+xml' }), 'qrcode.svg')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" /> SVG
          </button>
        </div>
      </div>

      <div className="flex justify-center p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/40">
        {pngUrl && <img src={pngUrl} alt="QR Code" className="w-56 h-56 rounded-xl shadow-sm" />}
      </div>
    </div>
  );
}
