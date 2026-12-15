import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  FlipHorizontal,
  Play,
  Square,
  Upload,
} from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { sanitizeSvg } from '../lib/sanitize';
import { CustomSelect } from '../components/CustomSelect';

export type DesignStudioMode =
  | 'svg-viewer-opt'
  | 'type-scale-gen'
  | 'neumorphism-gen'
  | 'favicon-gen'
  | 'noise-gen'
  | 'audio-inspector'
  | 'webcam-photo';

export default function DesignStudioTools({
  mode,
  initialFile,
}: {
  mode: DesignStudioMode;
  initialFile?: File | null;
}) {
  // SVG Viewer & Optimizer
  const [svgSrc, setSvgSrc] = useState(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">\n  <!-- Sample Badge -->\n  <rect x="10" y="10" width="100" height="100" rx="24" fill="#3554f5" />\n  <circle cx="60" cy="60" r="26" fill="#ffd84d" />\n</svg>',
  );
  const [pngScale, setPngScale] = useState(2);

  // Type scale
  const [basePx, setBasePx] = useState(16);
  const [ratio, setRatio] = useState(1.25);

  // Neumorphism / Neo-Brutalism
  const [neuStyle, setNeuStyle] = useState<'neumorph' | 'brutal'>('neumorph');
  const [neuBg, setNeuBg] = useState('#e8ecf2');
  const [neuDist, setNeuDist] = useState(12);
  const [neuRadius, setNeuRadius] = useState(24);

  // Favicon
  const [favText, setFavText] = useState('P');
  const [favBg, setFavBg] = useState('#3554f5');
  const [favFg, setFavFg] = useState('#ffffff');
  const [favRadius, setFavRadius] = useState(28);
  const favCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Noise Generator (White / Pink / Brown) — live switching!
  const [noiseColor, setNoiseColor] = useState<'white' | 'pink' | 'brown'>('brown');
  const [noiseVol, setNoiseVol] = useState(0.2);
  const [noisePlay, setNoisePlay] = useState(false);
  const noiseCtxRef = useRef<AudioContext | null>(null);
  const noiseGainRef = useRef<GainNode | null>(null);
  const noiseTypeRef = useRef<'white' | 'pink' | 'brown'>('brown');

  // Audio Inspector
  const [audioInfo, setAudioInfo] = useState<{ name: string; size: number; duration: number; rate: number; channels: number; kbps: number } | null>(null);
  const [audioError, setAudioError] = useState('');
  const waveRef = useRef<HTMLCanvasElement | null>(null);

  // Webcam
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const [camActive, setCamActive] = useState(false);
  const [camMirror, setCamMirror] = useState(true);
  const [camSnap, setCamSnap] = useState('');
  const [camError, setCamError] = useState('');

  const [copied, setCopied] = useState(false);

  const copyText = (txt: string) => {
    navigator.clipboard.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  // Cleanup audio/camera on unmount
  useEffect(() => {
    return () => {
      noiseCtxRef.current?.close().catch(() => {});
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Live update noise color & volume
  useEffect(() => {
    noiseTypeRef.current = noiseColor;
    if (noiseGainRef.current && noiseCtxRef.current && noisePlay) {
      noiseGainRef.current.gain.setTargetAtTime(noiseVol, noiseCtxRef.current.currentTime, 0.03);
    }
  }, [noiseColor, noiseVol, noisePlay]);

  // Draw Favicon
  useEffect(() => {
    if (mode !== 'favicon-gen') return;
    const c = favCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = favBg;
    ctx.beginPath();
    ctx.roundRect(0, 0, 256, 256, favRadius * 2);
    ctx.fill();
    ctx.fillStyle = favFg;
    ctx.font = 'bold 148px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((favText || 'P').slice(0, 2), 128, 136);
  }, [mode, favText, favBg, favFg, favRadius]);

  const inspectAudio = async (f: File) => {
    setAudioError('');
    try {
      const ctx = new AudioContext();
      const buf = await ctx.decodeAudioData(await f.arrayBuffer());
      await ctx.close();
      setAudioInfo({
        name: f.name,
        size: f.size,
        duration: buf.duration,
        rate: buf.sampleRate,
        channels: buf.numberOfChannels,
        kbps: Math.round((f.size * 8) / Math.max(0.1, buf.duration) / 1000),
      });
      const c = waveRef.current;
      if (!c) return;
      const g = c.getContext('2d')!;
      g.clearRect(0, 0, c.width, c.height);
      const data = buf.getChannelData(0);
      const step = Math.ceil(data.length / c.width);
      g.fillStyle = '#3554f5';
      for (let x = 0; x < c.width; x++) {
        let min = 1, max = -1;
        for (let j = 0; j < step; j++) {
          const val = data[x * step + j] ?? 0;
          if (val < min) min = val;
          if (val > max) max = val;
        }
        const y = ((1 + min) * c.height) / 2;
        const h = Math.max(1, ((max - min) * c.height) / 2);
        g.fillRect(x, y, 1, h);
      }
    } catch {
      setAudioError('Could not decode audio stream from this file. Try MP3, WAV, OGG, M4A, or WebM.');
    }
  };

  useEffect(() => {
    if (!initialFile) return;
    if (mode === 'svg-viewer-opt' && /\.svg$/i.test(initialFile.name)) {
      initialFile.text().then(setSvgSrc).catch(() => {});
    } else if (mode === 'audio-inspector' && /\.(mp3|wav|m4a|ogg|flac|aac|mp4|webm)$/i.test(initialFile.name)) {
      void inspectAudio(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialFile]);

  if (mode === 'svg-viewer-opt') {
    const safeSvg = sanitizeSvg(svgSrc);
    const optimized = safeSvg
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/>\s+</g, '><')
      .replace(/\s{2,}/g, ' ')
      .trim();
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(safeSvg)}`;

    const exportPng = () => {
      const img = new Image();
      img.onload = () => {
        const w = (img.naturalWidth || 256) * pngScale;
        const h = (img.naturalHeight || 256) * pngScale;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d')!.drawImage(img, 0, 0, w, h);
        c.toBlob((b) => b && triggerDownload(b, `export-${pngScale}x.png`), 'image/png');
      };
      img.src = svgDataUrl;
    };

    const pctSaved = svgSrc.length ? Math.max(0, Math.round(((svgSrc.length - optimized.length) / svgSrc.length) * 100)) : 0;

    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] cursor-pointer inline-flex items-center gap-1.5 font-semibold">
              <Upload className="w-3.5 h-3.5" /> Load .svg
              <input type="file" accept=".svg,image/svg+xml" className="hidden" onChange={(e) => e.target.files?.[0]?.text().then(setSvgSrc)} />
            </label>
            <span className="font-mono opacity-70">{svgSrc.length} B → {optimized.length} B ({pctSaved}% smaller)</span>
          </div>
          <textarea rows={12} value={svgSrc} onChange={(e) => setSvgSrc(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 font-mono" />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => copyText(optimized)} className="btn-paper px-3 py-2 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1.5">
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />} Copy Optimized SVG
            </button>
            <CustomSelect
              value={String(pngScale)}
              onChange={(v) => setPngScale(Number(v))}
              aria-label="PNG Export Scale"
              className="font-mono min-w-[104px]"
              options={[
                { value: '1', label: '1x PNG' },
                { value: '2', label: '2x PNG' },
                { value: '4', label: '4x PNG' },
              ]}
            />
            <button type="button" onClick={exportPng} className="btn-primary px-4 py-2 rounded-xl font-bold inline-flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> Export PNG
            </button>
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--edge)] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px] bg-white p-8 flex items-center justify-center min-h-[320px]">
          <img src={svgDataUrl} alt="Sanitized SVG preview" className="max-w-full max-h-72 object-contain" />
        </div>
      </div>
    );
  }

  if (mode === 'type-scale-gen') {
    const steps = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl'];
    const sizes = steps.map((name, i) => ({
      name,
      px: Number((basePx * Math.pow(ratio, i - 2)).toFixed(1)),
    }));
    const css = `:root {\n${sizes.map((s) => `  --text-${s.name}: ${(s.px / 16).toFixed(3)}rem; /* ${s.px}px */`).join('\n')}\n}`;
    return (
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap gap-4 p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          <label className="space-y-1">
            <span className="font-semibold block">Base Size ({basePx}px)</span>
            <input type="range" min={12} max={24} value={basePx} onChange={(e) => setBasePx(Number(e.target.value))} className="w-44" />
          </label>
          <div className="space-y-1">
            <span className="font-semibold block">Scale Ratio</span>
            <CustomSelect
              size="sm"
              value={String(ratio)}
              onChange={(v) => setRatio(Number(v))}
              aria-label="Scale Ratio"
              className="min-w-[190px]"
              options={[
                { value: '1.125', label: '1.125 · Major Second' },
                { value: '1.2', label: '1.200 · Minor Third' },
                { value: '1.25', label: '1.250 · Major Third' },
                { value: '1.333', label: '1.333 · Perfect Fourth' },
                { value: '1.5', label: '1.500 · Perfect Fifth' },
                { value: '1.618', label: '1.618 · Golden Ratio' },
              ]}
            />
          </div>
        </div>
        <div className="space-y-2 p-5 rounded-2xl border border-[var(--edge)] bg-[var(--surface)]">
          {[...sizes].reverse().map((s) => (
            <div key={s.name} className="flex items-baseline gap-4 border-b border-[var(--edge)] pb-1.5">
              <span className="w-20 font-mono opacity-60 shrink-0">--text-{s.name} ({s.px}px)</span>
              <span className="font-bold truncate" style={{ fontSize: `${Math.min(64, s.px)}px`, lineHeight: 1.15 }}>
                PaperDesk Typography
              </span>
            </div>
          ))}
        </div>
        <div className="relative">
          <pre className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono overflow-x-auto">{css}</pre>
          <button type="button" onClick={() => copyText(css)} className="btn-paper absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-[var(--surface)] font-semibold">
            {copied ? 'Copied!' : 'Copy CSS'}
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'neumorphism-gen') {
    const css =
      neuStyle === 'neumorph'
        ? `background: ${neuBg};\nborder-radius: ${neuRadius}px;\nbox-shadow: ${neuDist}px ${neuDist}px ${neuDist * 2}px rgba(0,0,0,0.16), -${neuDist}px -${neuDist}px ${neuDist * 2}px rgba(255,255,255,0.75);`
        : `background: ${neuBg};\nborder: 3px solid #18181b;\nborder-radius: ${neuRadius}px;\nbox-shadow: ${neuDist}px ${neuDist}px 0px #18181b;`;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center text-xs">
        <div className="space-y-3 p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          <div className="flex gap-2">
            {([['neumorph', 'Neumorphism'], ['brutal', 'Neo-Brutalism']] as const).map(([id, lbl]) => (
              <button key={id} type="button" onClick={() => setNeuStyle(id)} className={`flex-1 py-2 rounded-xl border font-bold ${neuStyle === id ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
                {lbl}
              </button>
            ))}
          </div>
          <label className="flex items-center justify-between"><span className="font-semibold">Surface Color</span><input type="color" value={neuBg} onChange={(e) => setNeuBg(e.target.value)} /></label>
          <label className="block"><span>Offset / Depth ({neuDist}px)</span><input type="range" min={4} max={28} value={neuDist} onChange={(e) => setNeuDist(Number(e.target.value))} className="w-full" /></label>
          <label className="block"><span>Border Radius ({neuRadius}px)</span><input type="range" min={0} max={48} value={neuRadius} onChange={(e) => setNeuRadius(Number(e.target.value))} className="w-full" /></label>
          <pre className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-mono whitespace-pre-wrap">{css}</pre>
          <button type="button" onClick={() => copyText(css)} className="btn-primary px-4 py-2 rounded-xl font-bold">{copied ? 'Copied!' : 'Copy CSS'}</button>
        </div>
        <div className="p-12 rounded-2xl flex items-center justify-center min-h-[280px]" style={{ background: neuStyle === 'neumorph' ? neuBg : '#fafafa' }}>
          <div
            className="w-44 h-44 flex items-center justify-center font-bold text-zinc-900"
            style={
              neuStyle === 'neumorph'
                ? { background: neuBg, borderRadius: neuRadius, boxShadow: `${neuDist}px ${neuDist}px ${neuDist * 2}px rgba(0,0,0,0.16), -${neuDist}px -${neuDist}px ${neuDist * 2}px rgba(255,255,255,0.75)` }
                : { background: neuBg, border: '3px solid #18181b', borderRadius: neuRadius, boxShadow: `${neuDist}px ${neuDist}px 0px #18181b` }
            }
          >
            Preview Card
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'favicon-gen') {
    const dlFav = () => {
      favCanvasRef.current?.toBlob((b) => b && triggerDownload(b, 'favicon-256.png'), 'image/png');
    };
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center text-xs max-w-2xl">
        <div className="space-y-3 p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          <label className="block space-y-1"><span className="font-semibold">Letter or Emoji</span><input value={favText} maxLength={2} onChange={(e) => setFavText(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-lg font-bold" /></label>
          <div className="flex justify-between items-center"><span className="font-semibold">Background</span><input type="color" value={favBg} onChange={(e) => setFavBg(e.target.value)} /></div>
          <div className="flex justify-between items-center"><span className="font-semibold">Text Color</span><input type="color" value={favFg} onChange={(e) => setFavFg(e.target.value)} /></div>
          <label className="block"><span>Corner Radius ({favRadius}%)</span><input type="range" min={0} max={64} value={favRadius} onChange={(e) => setFavRadius(Number(e.target.value))} className="w-full" /></label>
          <button type="button" onClick={dlFav} className="btn-primary w-full py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-1.5">
            <Download className="w-4 h-4" /> Download 256×256 Favicon PNG
          </button>
        </div>
        <div className="flex flex-col items-center gap-3 p-8 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          <canvas ref={favCanvasRef} width={256} height={256} className="w-36 h-36 shadow-lg" />
          <span className="opacity-65">Browser Tab Preview</span>
        </div>
      </div>
    );
  }

  if (mode === 'noise-gen') {
    const toggleNoise = async () => {
      if (noisePlay) {
        await noiseCtxRef.current?.close();
        noiseCtxRef.current = null;
        noiseGainRef.current = null;
        setNoisePlay(false);
        return;
      }
      const ctx = new AudioContext();
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      let b0 = 0, b1 = 0, b2 = 0, lastOut = 0;
      proc.onaudioprocess = (e) => {
        const out = e.outputBuffer.getChannelData(0);
        const kind = noiseTypeRef.current;
        for (let i = 0; i < out.length; i++) {
          const w = Math.random() * 2 - 1;
          if (kind === 'white') {
            out[i] = w * 0.4;
          } else if (kind === 'pink') {
            b0 = 0.99765 * b0 + w * 0.099046;
            b1 = 0.963 * b1 + w * 0.2965164;
            b2 = 0.57 * b2 + w * 1.0526913;
            out[i] = (b0 + b1 + b2 + w * 0.1848) * 0.15;
          } else {
            lastOut = (lastOut + 0.02 * w) / 1.02;
            out[i] = lastOut * 2.5;
          }
        }
      };
      const gain = ctx.createGain();
      gain.gain.value = noiseVol;
      proc.connect(gain).connect(ctx.destination);
      noiseCtxRef.current = ctx;
      noiseGainRef.current = gain;
      setNoisePlay(true);
    };
    return (
      <div className="max-w-md space-y-4 text-xs">
        <div className="grid grid-cols-3 gap-2">
          {(['white', 'pink', 'brown'] as const).map((c) => (
            <button key={c} type="button" onClick={() => setNoiseColor(c)} className={`py-2.5 rounded-xl border capitalize font-bold ${noiseColor === c ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
              {c} Noise
            </button>
          ))}
        </div>
        <label className="block space-y-1 p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          <div className="flex justify-between font-semibold"><span>Volume</span><span className="font-mono">{Math.round(noiseVol * 100)}%</span></div>
          <input type="range" min={0.02} max={0.6} step={0.01} value={noiseVol} onChange={(e) => setNoiseVol(Number(e.target.value))} className="w-full" />
        </label>
        <button type="button" onClick={toggleNoise} className="btn-primary w-full py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-1.5">
          {noisePlay ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {noisePlay ? 'Stop Ambient Noise' : 'Play Ambient Noise'}
        </button>
      </div>
    );
  }

  if (mode === 'audio-inspector') {
    return (
      <div className="space-y-4 text-xs">
        <label className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-6 cursor-pointer">
          <Upload className="w-6 h-6 text-[var(--brand-accent)] mb-1.5" />
          <span className="font-semibold">
            {audioInfo ? audioInfo.name : 'Drop MP3, WAV, OGG, M4A, or FLAC to inspect metadata & waveform'}
          </span>
          <input type="file" accept="audio/*,video/*" className="hidden" onChange={(e) => e.target.files?.[0] && void inspectAudio(e.target.files[0])} />
        </label>
        {audioError && <div className="text-rose-500 font-semibold">{audioError}</div>}
        {audioInfo && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['Duration', `${audioInfo.duration.toFixed(2)}s`],
              ['Sample Rate', `${audioInfo.rate} Hz`],
              ['Channels', audioInfo.channels === 2 ? 'Stereo (2ch)' : `${audioInfo.channels}ch`],
              ['Est. Bitrate', `${audioInfo.kbps} kbps`],
            ].map(([k, v]) => (
              <div key={k} className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
                <div className="opacity-60 text-[10px] uppercase">{k}</div>
                <div className="text-base font-extrabold font-mono">{v}</div>
              </div>
            ))}
          </div>
        )}
        <canvas ref={waveRef} width={760} height={140} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)]" />
      </div>
    );
  }

  // webcam-photo
  const startCam = async () => {
    setCamError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      camStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamActive(true);
    } catch {
      setCamError('Camera permission denied or no webcam found.');
    }
  };
  const snapCam = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext('2d')!;
    if (camMirror) {
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, 0, 0);
    setCamSnap(c.toDataURL('image/png'));
  };

  return (
    <div className="space-y-4 text-xs max-w-2xl">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={startCam} className="btn-primary px-4 py-2 rounded-xl font-bold inline-flex items-center gap-1.5">
          <Camera className="w-4 h-4" /> {camActive ? 'Camera Active' : 'Start Webcam'}
        </button>
        <button type="button" disabled={!camActive} onClick={snapCam} className="btn-paper px-4 py-2 rounded-xl bg-[var(--surface)] font-bold disabled:opacity-40">
          Capture Photo
        </button>
        <button type="button" onClick={() => setCamMirror((m) => !m)} className="btn-paper px-3 py-2 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1.5">
          <FlipHorizontal className="w-3.5 h-3.5" /> {camMirror ? 'Mirrored' : 'Normal'}
        </button>
      </div>
      {camError && <div className="text-rose-500 font-semibold">{camError}</div>}
      <video ref={videoRef} playsInline muted className={`w-full rounded-2xl border border-[var(--edge)] bg-zinc-950 ${camMirror ? '-scale-x-100' : ''}`} />
      {camSnap && (
        <div className="space-y-2">
          <img src={camSnap} alt="Captured" className="max-h-72 rounded-xl border border-[var(--edge)]" />
          <button
            type="button"
            onClick={async () => {
              const res = await fetch(camSnap);
              triggerDownload(await res.blob(), 'webcam-photo.png');
            }}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold"
          >
            <Download className="w-4 h-4" /> Download PNG
          </button>
        </div>
      )}
    </div>
  );
}
