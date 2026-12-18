import { useEffect, useRef, useState } from 'react';
import { Download, Monitor, Upload } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { NumericSlider } from '../components/NumericSlider';

type FrameStyle = 'none' | 'macos-dark' | 'macos-light' | 'browser';

const BG_PRESETS = [
  { label: 'Cobalt', c1: '#3554f5', c2: '#6d28d9' },
  { label: 'Amber', c1: '#f59e0b', c2: '#ea580c' },
  { label: 'Emerald', c1: '#10b981', c2: '#0f766e' },
  { label: 'Rose', c1: '#f43f5e', c2: '#be185d' },
  { label: 'Slate', c1: '#334155', c2: '#0f172a' },
  { label: 'Paper', c1: '#f6dc84', c2: '#f4c79a' },
];

export default function ScreenshotStudioTool({
  mode = 'screenshot',
  initialFile,
}: {
  mode?: 'screenshot' | 'social';
  initialFile?: File | null;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [frame, setFrame] = useState<FrameStyle>(mode === 'screenshot' ? 'macos-dark' : 'none');
  const [aspect, setAspect] = useState<'auto' | '1:1' | '16:9' | '9:16' | '4:5'>(mode === 'social' ? '1:1' : 'auto');
  const [bgIdx, setBgIdx] = useState(0);
  const [padding, setPadding] = useState(64);
  const [radius, setRadius] = useState(16);
  const [shadow, setShadow] = useState(32);
  const [headline, setHeadline] = useState('');
  const [headlineColor, setHeadlineColor] = useState('#ffffff');
  const [showSafeZone, setShowSafeZone] = useState(mode === 'social');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadFile = (f: File) => {
    setFile(f);
    const img = new Image();
    const u = URL.createObjectURL(f);
    img.onload = () => { URL.revokeObjectURL(u); setImgEl(img); };
    img.onerror = () => URL.revokeObjectURL(u);
    img.src = u;
  };

  useEffect(() => {
    if (initialFile) loadFile(initialFile);
  }, [initialFile]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !imgEl) return;
    const raf = requestAnimationFrame(() => {
      const barH = frame === 'none' ? 0 : frame === 'browser' ? 40 : 32;
      const headH = headline.trim() ? 64 : 0;

      let cw = imgEl.width + padding * 2;
      let ch = imgEl.height + barH + padding * 2 + headH;

      if (aspect !== 'auto') {
        const [aw, ah] = aspect.split(':').map(Number);
        const targetRatio = aw / ah;
        if (cw / ch < targetRatio) {
          cw = Math.round(ch * targetRatio);
        } else {
          ch = Math.round(cw / targetRatio);
        }
      }

      c.width = cw;
      c.height = ch;
      const ctx = c.getContext('2d')!;

      // Background gradient
      const preset = BG_PRESETS[bgIdx];
      const grad = ctx.createLinearGradient(0, 0, cw, ch);
      grad.addColorStop(0, preset.c1);
      grad.addColorStop(1, preset.c2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);

      if (headline.trim()) {
        ctx.font = `800 ${Math.max(24, Math.round(cw * 0.032))}px Inter, sans-serif`;
        ctx.fillStyle = headlineColor;
        ctx.textAlign = 'center';
        ctx.fillText(headline, cw / 2, padding * 0.75 + 24);
      }

      const availW = cw - padding * 2;
      const availH = ch - padding * 2 - headH;
      const scale = Math.min(1, availW / imgEl.width, availH / (imgEl.height + barH));
      const drawW = Math.round(imgEl.width * scale);
      const drawH = Math.round(imgEl.height * scale);
      const boxH = drawH + barH;
      const x = Math.round((cw - drawW) / 2);
      const y = Math.round(headH + (ch - headH - boxH) / 2);

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.42)';
      ctx.shadowBlur = shadow;
      ctx.shadowOffsetY = Math.round(shadow * 0.45);
      ctx.beginPath();
      ctx.roundRect(x, y, drawW, boxH, radius);
      ctx.fillStyle = frame === 'macos-light' || frame === 'browser' ? '#f4f4f5' : '#18181b';
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, drawW, boxH, radius);
      ctx.clip();

      if (barH > 0) {
        ctx.fillStyle = frame === 'macos-light' || frame === 'browser' ? '#e4e4e7' : '#27272a';
        ctx.fillRect(x, y, drawW, barH);
        ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((col, i) => {
          ctx.beginPath();
          ctx.arc(x + 18 + i * 18, y + barH / 2, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = col;
          ctx.fill();
        });
        if (frame === 'browser') {
          ctx.fillStyle = 'rgba(0,0,0,0.08)';
          ctx.beginPath();
          ctx.roundRect(x + 84, y + 8, Math.max(100, drawW - 168), 24, 6);
          ctx.fill();
        }
      }

      ctx.drawImage(imgEl, x, y + barH, drawW, drawH);
      ctx.restore();

      if (showSafeZone) {
        ctx.save();
        ctx.strokeStyle = 'rgba(110, 231, 183, 0.85)';
        ctx.lineWidth = Math.max(2, Math.round(cw * 0.003));
        ctx.setLineDash([10, 8]);
        const mx = Math.round(cw * 0.08);
        const my = aspect === '9:16' ? Math.round(ch * 0.13) : Math.round(ch * 0.08);
        ctx.strokeRect(mx, my, cw - mx * 2, ch - my * 2);
        ctx.restore();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [imgEl, frame, aspect, bgIdx, padding, radius, shadow, headline, headlineColor, showSafeZone]);

  const exportImg = (mime: 'image/png' | 'image/webp') => {
    const ext = mime === 'image/png' ? 'png' : 'webp';
    const doSave = () => {
      canvasRef.current?.toBlob(
        (b) => {
          if (b) triggerDownload(b, `${file?.name.replace(/\.\w+$/, '') || 'studio'}-mockup.${ext}`);
        },
        mime,
        0.94,
      );
    };
    if (showSafeZone) {
      setShowSafeZone(false);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          doSave();
          setShowSafeZone(true);
        });
      });
    } else {
      doSave();
    }
  };

  if (!imgEl) {
    const loadSample = () => {
      const c = document.createElement('canvas');
      c.width = 960;
      c.height = 540;
      const g = c.getContext('2d')!;
      g.fillStyle = '#18181b';
      g.fillRect(0, 0, 960, 540);
      g.fillStyle = '#3554f5';
      g.fillRect(48, 48, 864, 96);
      g.fillStyle = '#ffffff';
      g.font = 'bold 34px Inter, sans-serif';
      g.fillText('PaperDesk Offline Studio', 76, 108);
      g.fillStyle = '#a1a1aa';
      g.font = '22px monospace';
      g.fillText('100% Client-Side · Zero Server Uploads · Instant Export', 76, 220);
      c.toBlob((b) => b && loadFile(new File([b], 'sample-screen.png', { type: 'image/png' })), 'image/png');
    };
    return (
      <div className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-12 text-center min-h-[360px] space-y-3">
        <Monitor className="w-10 h-10 text-[var(--brand-accent)]" />
        <div className="text-base font-bold">
          {mode === 'social' ? 'Drop a photo to open Social Image Studio' : 'Drop a screenshot to open Screenshot Studio'}
        </div>
        <div className="text-xs opacity-65">Add macOS/browser frames, backgrounds, aspect ratios, shadows &amp; headlines.</div>
        <div className="flex flex-wrap gap-2 pt-2">
          <label className="btn-primary px-4 py-2 rounded-xl font-bold cursor-pointer">
            Choose Image
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && loadFile(e.target.files[0])} />
          </label>
          <button type="button" onClick={loadSample} className="btn-paper px-4 py-2 rounded-xl bg-[var(--surface)] font-semibold">
            Try Sample Image
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[330px_minmax(0,1fr)] gap-4 items-start text-xs">
      <div className="space-y-3 p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold truncate">{file?.name}</span>
          <label className="btn-paper px-2.5 py-1 rounded-lg bg-[var(--surface)] cursor-pointer shrink-0 inline-flex items-center gap-1 font-semibold">
            <Upload className="w-3 h-3" /> Change
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && loadFile(e.target.files[0])} />
          </label>
        </div>

        <div className="space-y-1.5">
          <span className="font-semibold opacity-75 block">Window Frame</span>
          <div className="grid grid-cols-2 gap-1.5">
            {([['none', 'No Frame'], ['macos-dark', 'macOS Dark'], ['macos-light', 'macOS Light'], ['browser', 'Browser']] as const).map(([id, lbl]) => (
              <button key={id} type="button" onClick={() => setFrame(id)} className={`py-1.5 rounded-lg border font-semibold ${frame === id ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="font-semibold opacity-75 block">Canvas Aspect</span>
          <div className="grid grid-cols-5 gap-1">
            {(['auto', '1:1', '16:9', '9:16', '4:5'] as const).map((ar) => (
              <button key={ar} type="button" onClick={() => setAspect(ar)} className={`py-1 rounded-lg border font-mono text-[11px] ${aspect === ar ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] font-bold' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
                {ar}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="font-semibold opacity-75 block">Backdrop</span>
          <div className="grid grid-cols-6 gap-1.5">
            {BG_PRESETS.map((b, i) => (
              <button
                key={b.label}
                type="button"
                title={b.label}
                onClick={() => setBgIdx(i)}
                className={`h-7 rounded-lg border-2 ${bgIdx === i ? 'border-white ring-2 ring-[var(--brand-accent)]' : 'border-transparent'}`}
                style={{ background: `linear-gradient(135deg, ${b.c1}, ${b.c2})` }}
              />
            ))}
          </div>
        </div>

        {(
          [
            ['Padding', padding, setPadding, 0, 140],
            ['Corner Radius', radius, setRadius, 0, 36],
            ['Shadow Blur', shadow, setShadow, 0, 72],
          ] as const
        ).map(([lbl, val, fn, min, max]) => (
          <NumericSlider
            key={lbl}
            compact
            label={lbl}
            value={val}
            min={min}
            max={max}
            step={1}
            unit="px"
            onChange={fn}
          />
        ))}

        <div className="flex gap-2 items-center pt-1">
          <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Optional headline..." className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)]" />
          <input type="color" value={headlineColor} onChange={(e) => setHeadlineColor(e.target.value)} className="w-8 h-7 rounded border border-[var(--edge)]" />
        </div>

        <label className="flex items-center gap-2 font-semibold cursor-pointer pt-0.5">
          <input type="checkbox" checked={showSafeZone} onChange={(e) => setShowSafeZone(e.target.checked)} />
          <span>Show Safe Area Guides</span>
        </label>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button type="button" onClick={() => exportImg('image/png')} className="btn-primary py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> PNG
          </button>
          <button type="button" onClick={() => exportImg('image/webp')} className="btn-paper py-2.5 rounded-xl bg-[var(--surface)] font-bold inline-flex items-center justify-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> WebP
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--edge)] bg-zinc-950 p-4 flex items-center justify-center min-h-[460px] lg:h-[calc(100vh-14rem)] overflow-auto">
        <canvas ref={canvasRef} className="max-w-full max-h-full rounded-lg shadow-2xl" />
      </div>
    </div>
  );
}
