import { useEffect, useState } from 'react';
import { CheckCircle2, HardDrive, ShieldCheck, Trash2, Wifi } from 'lucide-react';
import { getAssembleClass, getAssembleStyle } from '../utils/motion';

export function PrivacyPage() {
  const [wiped, setWiped] = useState(false);
  const [storageText, setStorageText] = useState('Checking...');
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const onNet = () => setOnline(navigator.onLine);
    window.addEventListener('online', onNet);
    window.addEventListener('offline', onNet);
    if (navigator.storage?.estimate) {
      navigator.storage.estimate().then((est) => {
        const kb = ((est.usage ?? 0) / 1024).toFixed(1);
        setStorageText(`${kb} KB used in this browser profile (Not synced)`);
      });
    } else {
      setStorageText('Stored locally in this browser profile only');
    }
    return () => {
      window.removeEventListener('online', onNet);
      window.removeEventListener('offline', onNet);
    };
  }, []);

  const capabilities = [
    ['WebAssembly', typeof WebAssembly === 'object'],
    ['Web Crypto (AES-256 / SHA)', Boolean(window.crypto?.subtle)],
    ['HTML5 Canvas', Boolean(document.createElement('canvas').getContext('2d'))],
    ['Web Audio API', Boolean(window.AudioContext)],
    ['ImageDecoder (GIF Frames)', 'ImageDecoder' in window],
    ['Speech Synthesis', 'speechSynthesis' in window],
  ] as const;

  return (
    <div className="space-y-8 animate-fade-up max-w-4xl">
      <div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-[var(--cat-mint)] text-zinc-900">
          <ShieldCheck className="w-3.5 h-3.5" /> Privacy Center
        </span>
        <h1 className="mt-3 text-4xl sm:text-5xl font-extrabold tracking-[-0.045em] leading-[0.95]">
          Your files stay on your device
        </h1>
        <p className="mt-4 text-sm sm:text-base opacity-75 max-w-2xl leading-relaxed">
          Your files are processed inside this browser tab. Nothing is uploaded for processing. No account is required.
        </p>
      </div>

      <div className="space-y-4">
        <section
          style={getAssembleStyle('priv-1', 40, 180)}
          className={`${getAssembleClass('priv-1')} card-paper p-6 space-y-2.5`}
        >
          <h2 className="text-sm font-bold uppercase tracking-tight">What happens to your files</h2>
          <p className="text-xs opacity-80 leading-relaxed">
            When you open a file, the browser gives this page read access to that file in memory as an ArrayBuffer or Canvas bitmap. Results are generated as local Blobs and saved through your browser&apos;s download dialog. There are zero upload API routes.
          </p>
        </section>

        <section
          style={getAssembleStyle('priv-2', 90, 200)}
          className={`${getAssembleClass('priv-2')} card-paper p-6 space-y-2.5`}
        >
          <h2 className="text-sm font-bold uppercase tracking-tight">What the network is used for</h2>
          <p className="text-xs opacity-80 leading-relaxed">
            Network requests only fetch this static app&apos;s own JS/CSS bundles from GitHub Pages. PDF.js workers and KaTeX math fonts are bundled locally. Tesseract OCR downloads language traineddata on demand only when you run an OCR tool. Zero analytics scripts or ad pixels exist in PaperDesk.
          </p>
        </section>

        <section
          style={getAssembleStyle('priv-3', 140, 220)}
          className={`${getAssembleClass('priv-3')} card-paper p-6 space-y-3`}
        >
          <h2 className="text-sm font-bold uppercase tracking-tight">What is stored on this device</h2>
          <ul className="text-xs opacity-80 space-y-1.5 list-disc ml-5">
            <li>Theme preference &amp; UI customization settings (<code>localStorage</code>)</li>
            <li>Pinned tools and tool usage counts for Quick Launch</li>
            <li>Recent file names/sizes (can be disabled in Settings)</li>
            <li>Optional Offline Scratchpad notes</li>
          </ul>
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--edge)] text-xs">
            <span className="inline-flex items-center gap-1.5 opacity-70">
              <HardDrive className="w-3.5 h-3.5" /> {storageText}
            </span>
            <button
              onClick={() => {
                localStorage.clear();
                setWiped(true);
              }}
              className="btn-paper inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--cat-coral)] text-zinc-900 font-bold"
            >
              <Trash2 className="w-3.5 h-3.5" /> Wipe All Site Data
            </button>
          </div>
          {wiped && <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">All PaperDesk browser storage cleared.</p>}
        </section>

        <section className="card-paper p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-tight">Browser Capabilities &amp; Offline Status</h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <Wifi className="w-3.5 h-3.5" /> {online ? 'Online' : 'Offline Mode'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
            {capabilities.map(([name, ok]) => (
              <div key={name} className="px-3 py-2 rounded-xl border border-[var(--edge)] flex items-center justify-between">
                <span>{name}</span>
                <span className={`font-semibold inline-flex items-center gap-1 ${ok ? 'text-emerald-600 dark:text-emerald-400' : 'opacity-50'}`}>
                  {ok && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {ok ? 'Ready' : 'N/A'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="card-paper p-6 space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-tight">Honest Limitations</h2>
          <p className="text-xs opacity-75 leading-relaxed">
            Browsers cap memory per tab (typically 1–2 GB), so multi-hundred-MB videos or 500-page PDFs may slow down. Client-side PDF compression rasterizes pages via Canvas and may differ from desktop Adobe compression.
          </p>
        </section>
      </div>
    </div>
  );
}
