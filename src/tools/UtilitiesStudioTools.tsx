import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Flag,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { CustomSelect } from '../components/CustomSelect';
import { NumericSlider } from '../components/NumericSlider';
import { useDebouncedValue } from '../hooks/useDebouncedValue';

export type UtilStudioMode =
  | 'pomodoro'
  | 'stopwatch'
  | 'countdown'
  | 'spin-wheel'
  | 'wifi-qr'
  | 'vcard-qr'
  | 'signature-extract'
  | 'text-redactor';

function beepChime() {
  try {
    const ctx = new AudioContext();
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.14);
      o.stop(ctx.currentTime + i * 0.14 + 0.36);
    });
  } catch {
    // ignore audio block
  }
}

export default function UtilitiesStudioTools({
  mode,
  initialFile,
}: {
  mode: UtilStudioMode;
  initialFile?: File | null;
}) {
  // Pomodoro
  const [pomoPhase, setPomoPhase] = useState<'focus' | 'short' | 'long'>('focus');
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRun, setPomoRun] = useState(false);
  const [pomoSessions, setPomoSessions] = useState(0);

  // Stopwatch
  const [swMs, setSwMs] = useState(0);
  const [swRun, setSwRun] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);
  const swStartRef = useRef(0);

  // Countdown
  const [cdMin, setCdMin] = useState(5);
  const [cdSecLeft, setCdSecLeft] = useState(300);
  const [cdRun, setCdRun] = useState(false);

  // Spin wheel
  const [wheelText, setWheelText] = useState('Pizza\nTacos\nSushi\nBurgers\nPasta\nSalad');
  const [wheelAngle, setWheelAngle] = useState(0);
  const [wheelWinner, setWheelWinner] = useState('');
  const wheelCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Wi-Fi QR & vCard QR
  const [ssid, setSsid] = useState('PaperDesk_5G');
  const [wifiPass, setWifiPass] = useState('');
  const [wifiEnc, setWifiEnc] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [vcName, setVcName] = useState('Krish Patel');
  const [vcPhone, setVcPhone] = useState('+1-555-0199');
  const [vcEmail, setVcEmail] = useState('hello@example.com');
  const [vcOrg, setVcOrg] = useState('PaperDesk Studio');
  const [qrUrl, setQrUrl] = useState('');

  // Signature Extractor
  const [sigThresh, setSigThresh] = useState(175);
  const [sigUrl, setSigUrl] = useState('');
  const [sigFile, setSigFile] = useState<File | null>(null);
  const [sigImgSeq, setSigImgSeq] = useState(0);
  const [sigDownloading, setSigDownloading] = useState(false);
  const sigImgRef = useRef<HTMLImageElement | null>(null);
  const sigUrlRef = useRef('');
  const sigPreviewSeqRef = useRef(0);
  const debouncedSigThresh = useDebouncedValue(sigThresh, 180);

  // Text Redactor
  const [redIn, setRedIn] = useState('Contact john.doe@example.com or +1-555-234-5678 from 192.168.1.42 regarding card 4532-1234-5678-9010.');
  const [maskEmails, setMaskEmails] = useState(true);
  const [maskPhones, setMaskPhones] = useState(true);
  const [maskIps, setMaskIps] = useState(true);
  const [maskCards, setMaskCards] = useState(true);
  const [copied, setCopied] = useState(false);

  // Pomodoro tick
  useEffect(() => {
    if (mode !== 'pomodoro' || !pomoRun) return;
    const id = setInterval(() => {
      setPomoSec((s) => {
        if (s <= 1) {
          setPomoRun(false);
          beepChime();
          if (pomoPhase === 'focus') setPomoSessions((n) => n + 1);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [mode, pomoRun, pomoPhase]);

  // Stopwatch tick
  useEffect(() => {
    if (mode !== 'stopwatch' || !swRun) return;
    swStartRef.current = performance.now() - swMs;
    const id = setInterval(() => setSwMs(Math.floor(performance.now() - swStartRef.current)), 30);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, swRun]);

  // Countdown tick
  useEffect(() => {
    if (mode !== 'countdown' || !cdRun) return;
    const id = setInterval(() => {
      setCdSecLeft((s) => {
        if (s <= 1) {
          setCdRun(false);
          beepChime();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [mode, cdRun]);

  // Spin Wheel draw (3D beveled rim, radial depth, pegs, center hub & dynamic pointer bounce)
  const wheelItems = wheelText.split('\n').map((s) => s.trim()).filter(Boolean);
  useEffect(() => {
    if (mode !== 'spin-wheel') return;
    const c = wheelCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const cx = c.width / 2;
    const cy = c.height / 2;
    const r = cx - 22;
    ctx.clearRect(0, 0, c.width, c.height);

    // 3D drop shadow under wheel
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy + 8, r + 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();
    ctx.restore();

    // 3D outer bezel rim
    const rimGrad = ctx.createLinearGradient(0, 0, c.width, c.height);
    rimGrad.addColorStop(0, '#3f3f46');
    rimGrad.addColorStop(0.5, '#18181b');
    rimGrad.addColorStop(1, '#52525b');
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
    ctx.fillStyle = rimGrad;
    ctx.fill();

    const list = wheelItems.length ? wheelItems : ['Add items'];
    const slice = (Math.PI * 2) / list.length;
    const colors = ['#f6dc84', '#a9b5ef', '#f3b1a8', '#aee3c6', '#d2c9f0', '#f4c79a'];
    list.forEach((lbl, i) => {
      const a0 = wheelAngle + i * slice;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a0 + slice);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(24,24,27,0.75)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a0 + slice / 2);
      ctx.fillStyle = '#18181b';
      ctx.font = 'bold 13px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(lbl.slice(0, 16), r - 18, 5);
      ctx.restore();
    });

    // Subtle 3D radial shading over wheel
    const shade = ctx.createRadialGradient(cx - 24, cy - 28, r * 0.1, cx, cy, r);
    shade.addColorStop(0, 'rgba(255,255,255,0.22)');
    shade.addColorStop(0.65, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = shade;
    ctx.fill();

    // Rim pegs
    list.forEach((_, i) => {
      const a = wheelAngle + i * slice;
      const px = cx + Math.cos(a) * (r + 3);
      const py = cy + Math.sin(a) * (r + 3);
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fde047';
      ctx.fill();
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // 3D Center Hub Cap
    const hubGrad = ctx.createRadialGradient(cx - 5, cy - 6, 3, cx, cy, 22);
    hubGrad.addColorStop(0, '#fafafa');
    hubGrad.addColorStop(1, '#3f3f46');
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fillStyle = hubGrad;
    ctx.fill();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Dynamic bouncing top pointer
    const norm = ((-Math.PI / 2 - wheelAngle) % slice + slice) % slice;
    const pegProx = Math.min(norm, slice - norm) / slice;
    const tilt = pegProx < 0.15 ? (0.15 - pegProx) * 1.4 : 0;
    ctx.save();
    ctx.translate(cx, 6);
    ctx.rotate(-tilt);
    ctx.beginPath();
    ctx.moveTo(-12, -2);
    ctx.lineTo(12, -2);
    ctx.lineTo(0, 24);
    ctx.closePath();
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }, [mode, wheelAngle, wheelText]); // eslint-disable-line react-hooks/exhaustive-deps

  // QR generator for Wi-Fi and vCard
  useEffect(() => {
    if (mode !== 'wifi-qr' && mode !== 'vcard-qr') return;
    const payload =
      mode === 'wifi-qr'
        ? `WIFI:T:${wifiEnc};S:${ssid};P:${wifiEnc === 'nopass' ? '' : wifiPass};;`
        : `BEGIN:VCARD\nVERSION:3.0\nFN:${vcName}\nORG:${vcOrg}\nTEL:${vcPhone}\nEMAIL:${vcEmail}\nEND:VCARD`;
    import('qrcode').then((QRCode) => {
      QRCode.toDataURL(payload, { width: 300, margin: 2 }).then(setQrUrl).catch(() => {});
    });
  }, [mode, ssid, wifiPass, wifiEnc, vcName, vcPhone, vcEmail, vcOrg]);

  // Signature extractor
  const renderThresholdCanvas = (img: HTMLImageElement, thresh: number, maxDim?: number): HTMLCanvasElement => {
    const scale = maxDim ? Math.min(1, maxDim / Math.max(img.width, img.height)) : 1;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * scale));
    c.height = Math.max(1, Math.round(img.height * scale));
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const data = ctx.getImageData(0, 0, c.width, c.height);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (lum >= thresh) {
        d[i + 3] = 0;
      } else {
        d[i] = 18;
        d[i + 1] = 18;
        d[i + 2] = 24;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(data, 0, 0);
    return c;
  };

  const loadSignatureFile = (file: File) => {
    setSigFile(file);
    const srcUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(srcUrl);
      sigImgRef.current = img;
      setSigImgSeq((n) => n + 1);
    };
    img.onerror = () => URL.revokeObjectURL(srcUrl);
    img.src = srcUrl;
  };

  useEffect(() => {
    return () => {
      if (sigUrlRef.current) URL.revokeObjectURL(sigUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (mode !== 'signature-extract' || !sigImgRef.current || sigImgSeq === 0) return;
    const seq = ++sigPreviewSeqRef.current;
    const previewCanvas = renderThresholdCanvas(sigImgRef.current, debouncedSigThresh, 800);
    previewCanvas.toBlob((b) => {
      if (!b || seq !== sigPreviewSeqRef.current) return;
      const nextUrl = URL.createObjectURL(b);
      if (sigUrlRef.current) URL.revokeObjectURL(sigUrlRef.current);
      sigUrlRef.current = nextUrl;
      setSigUrl(nextUrl);
    }, 'image/png');
  }, [mode, sigImgSeq, debouncedSigThresh]);

  useEffect(() => {
    if (mode === 'signature-extract' && initialFile && initialFile.type.startsWith('image/')) {
      loadSignatureFile(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialFile]);

  if (mode === 'pomodoro') {
    const mm = String(Math.floor(pomoSec / 60)).padStart(2, '0');
    const ss = String(pomoSec % 60).padStart(2, '0');
    const switchPhase = (ph: 'focus' | 'short' | 'long', mins: number) => {
      setPomoRun(false);
      setPomoPhase(ph);
      setPomoSec(mins * 60);
    };
    return (
      <div className="max-w-md space-y-4 text-xs">
        <div className="flex gap-2">
          {([['focus', 'Focus 25m', 25], ['short', 'Short Break 5m', 5], ['long', 'Long Break 15m', 15]] as const).map(([ph, lbl, m]) => (
            <button
              key={ph}
              type="button"
              onClick={() => switchPhase(ph, m)}
              className={`flex-1 py-2 rounded-xl border font-semibold ${
                pomoPhase === ph ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <div className="p-8 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] text-center">
          <div className="text-6xl font-black font-mono tracking-tight">{mm}:{ss}</div>
          <div className="opacity-65 mt-2">Completed Focus Sessions: <strong>{pomoSessions}</strong></div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setPomoRun((r) => !r)} className="btn-primary flex-1 py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-1.5">
            {pomoRun ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {pomoRun ? 'Pause' : 'Start Timer'}
          </button>
          <button type="button" onClick={() => switchPhase(pomoPhase, pomoPhase === 'focus' ? 25 : pomoPhase === 'short' ? 5 : 15)} className="btn-paper px-4 py-2.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1.5">
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'stopwatch') {
    const fmtSw = (ms: number) => {
      const m = Math.floor(ms / 60000);
      const s = Math.floor((ms % 60000) / 1000);
      const cs = Math.floor((ms % 1000) / 10);
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
    };
    return (
      <div className="max-w-md space-y-4 text-xs">
        <div className="p-8 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] text-center">
          <div className="text-5xl font-black font-mono">{fmtSw(swMs)}</div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setSwRun((r) => !r)} className="btn-primary flex-1 py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-1.5">
            {swRun ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {swRun ? 'Stop' : 'Start'}
          </button>
          <button type="button" disabled={!swRun} onClick={() => setLaps((l) => [swMs, ...l])} className="btn-paper px-4 py-2.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">
            <Flag className="w-4 h-4" /> Lap
          </button>
          <button type="button" onClick={() => { setSwRun(false); setSwMs(0); setLaps([]); }} className="btn-paper px-4 py-2.5 rounded-xl bg-[var(--surface)] font-semibold">
            Reset
          </button>
        </div>
        {laps.length > 0 && (
          <div className="max-h-48 overflow-y-auto space-y-1">
            {laps.map((l, i) => (
              <div key={i} className="flex justify-between px-3 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)] font-mono">
                <span>Lap {laps.length - i}</span>
                <span className="font-bold">{fmtSw(l)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'countdown') {
    const mm = String(Math.floor(cdSecLeft / 60)).padStart(2, '0');
    const ss = String(cdSecLeft % 60).padStart(2, '0');
    return (
      <div className="max-w-md space-y-4 text-xs">
        <div className="p-8 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] text-center">
          <div className="text-6xl font-black font-mono">{mm}:{ss}</div>
        </div>
        <div className="flex gap-2 items-center">
          <label className="flex-1 flex items-center gap-2 p-2.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)]">
            <span className="opacity-70 font-semibold">Minutes</span>
            <input type="number" min={1} max={180} value={cdMin} onChange={(e) => { const m = Math.max(1, Number(e.target.value)); setCdMin(m); setCdRun(false); setCdSecLeft(m * 60); }} className="w-full font-mono font-bold bg-transparent" />
          </label>
          <button type="button" onClick={() => setCdRun((r) => !r)} className="btn-primary px-5 py-2.5 rounded-xl font-bold">
            {cdRun ? 'Pause' : 'Start'}
          </button>
          <button type="button" onClick={() => { setCdRun(false); setCdSecLeft(cdMin * 60); }} className="btn-paper px-4 py-2.5 rounded-xl bg-[var(--surface)] font-semibold">
            Reset
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'spin-wheel') {
    const spin = () => {
      if (wheelItems.length === 0) return;
      const extra = Math.PI * (6 + Math.random() * 6);
      const target = wheelAngle + extra;
      const start = wheelAngle;
      const t0 = performance.now();
      const dur = 2200;
      const anim = (now: number) => {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        const cur = start + (target - start) * eased;
        setWheelAngle(cur);
        if (p < 1) {
          requestAnimationFrame(anim);
        } else {
          const slice = (Math.PI * 2) / wheelItems.length;
          // Top pointer is at -PI/2
          const norm = ((-Math.PI / 2 - cur) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          const idx = Math.floor(norm / slice) % wheelItems.length;
          setWheelWinner(wheelItems[idx]);
        }
      };
      requestAnimationFrame(anim);
    };
    return (
      <div className="grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-5 items-start text-xs">
        <div className="space-y-3">
          <span className="font-bold block">Choices (one per line)</span>
          <textarea rows={8} value={wheelText} onChange={(e) => setWheelText(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 font-medium" />
          <button type="button" onClick={spin} className="btn-primary w-full py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-1.5">
            <Sparkles className="w-4 h-4" /> Spin the Wheel
          </button>
          {wheelWinner && (
            <div className="p-3 rounded-xl border border-[var(--brand-accent)] bg-[var(--brand-accent)]/10 text-center">
              <div className="text-[10px] uppercase opacity-70">Winner</div>
              <div className="text-lg font-extrabold text-[var(--brand-accent)]">{wheelWinner}</div>
            </div>
          )}
        </div>
        <div className="flex justify-center">
          <canvas ref={wheelCanvasRef} width={340} height={340} className="max-w-full" />
        </div>
      </div>
    );
  }

  if (mode === 'wifi-qr' || mode === 'vcard-qr') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start text-xs max-w-2xl">
        <div className="space-y-3 p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          {mode === 'wifi-qr' ? (
            <>
              <label className="block space-y-1"><span className="font-semibold">Network Name (SSID)</span><input value={ssid} onChange={(e) => setSsid(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]" /></label>
              <div className="block space-y-1">
                <span className="font-semibold block">Security</span>
                <CustomSelect
                  value={wifiEnc}
                  onChange={(v) => setWifiEnc(v as 'WPA' | 'WEP' | 'nopass')}
                  aria-label="Wi-Fi Security"
                  className="w-full"
                  options={[
                    { value: 'WPA', label: 'WPA / WPA2 / WPA3' },
                    { value: 'WEP', label: 'WEP' },
                    { value: 'nopass', label: 'Open (No Password)' },
                  ]}
                />
              </div>
              {wifiEnc !== 'nopass' && (
                <label className="block space-y-1"><span className="font-semibold">Password</span><input value={wifiPass} onChange={(e) => setWifiPass(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-mono" /></label>
              )}
            </>
          ) : (
            <>
              <label className="block space-y-1"><span className="font-semibold">Full Name</span><input value={vcName} onChange={(e) => setVcName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]" /></label>
              <label className="block space-y-1"><span className="font-semibold">Organization</span><input value={vcOrg} onChange={(e) => setVcOrg(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]" /></label>
              <label className="block space-y-1"><span className="font-semibold">Phone</span><input value={vcPhone} onChange={(e) => setVcPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]" /></label>
              <label className="block space-y-1"><span className="font-semibold">Email</span><input value={vcEmail} onChange={(e) => setVcEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)]" /></label>
            </>
          )}
        </div>
        <div className="flex flex-col items-center gap-3 p-6 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          {qrUrl && <img src={qrUrl} alt="QR Code" className="w-56 h-56 rounded-xl bg-white p-2 border border-[var(--edge)]" />}
          {qrUrl && (
            <button
              type="button"
              onClick={async () => {
                const res = await fetch(qrUrl);
                triggerDownload(await res.blob(), `${mode}.png`);
              }}
              className="btn-primary px-4 py-2 rounded-xl font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> Download PNG
            </button>
          )}
        </div>
      </div>
    );
  }

  if (mode === 'signature-extract') {
    return (
      <div className="space-y-4 text-xs max-w-2xl">
        <label className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-6 cursor-pointer">
          <Upload className="w-6 h-6 text-[var(--brand-accent)] mb-1.5" />
          <span className="text-sm font-semibold">{sigFile ? sigFile.name : 'Upload a photo of your signature on paper'}</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              loadSignatureFile(f);
            }}
          />
        </label>
        <NumericSlider
          label="Paper Removal Threshold"
          value={sigThresh}
          min={80}
          max={240}
          step={1}
          onChange={setSigThresh}
        />
        {sigUrl && (
          <div className="space-y-3">
            <div className="p-6 rounded-2xl border border-[var(--edge)] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:12px_12px] bg-white flex justify-center">
              <img src={sigUrl} alt="Extracted Signature" className="max-h-48" />
            </div>
            <button
              type="button"
              disabled={sigDownloading}
              onClick={() => {
                const img = sigImgRef.current;
                if (!img) return;
                setSigDownloading(true);
                const fullCanvas = renderThresholdCanvas(img, sigThresh);
                fullCanvas.toBlob((b) => {
                  setSigDownloading(false);
                  if (b) triggerDownload(b, 'signature-transparent.png');
                }, 'image/png');
              }}
              className="btn-primary px-4 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-4 h-4" /> {sigDownloading ? 'Rendering...' : 'Download Transparent PNG'}
            </button>
          </div>
        )}
      </div>
    );
  }

  // text-redactor
  let redacted = redIn;
  if (maskEmails) redacted = redacted.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED EMAIL]');
  if (maskPhones) redacted = redacted.replace(/(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, '[REDACTED PHONE]');
  if (maskIps) redacted = redacted.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[REDACTED IP]');
  if (maskCards) redacted = redacted.replace(/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED CARD]');

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap gap-4 p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
        {[
          ['Emails', maskEmails, setMaskEmails],
          ['Phone Numbers', maskPhones, setMaskPhones],
          ['IPv4 Addresses', maskIps, setMaskIps],
          ['Card Numbers', maskCards, setMaskCards],
        ].map(([lbl, val, fn]) => (
          <label key={String(lbl)} className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input type="checkbox" checked={Boolean(val)} onChange={(e) => (fn as (b: boolean) => void)(e.target.checked)} />
            <span>{String(lbl)}</span>
          </label>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <textarea rows={7} value={redIn} onChange={(e) => setRedIn(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 font-mono" />
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="font-bold inline-flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5 text-emerald-500" /> Redacted Output</span>
            <button type="button" onClick={() => { navigator.clipboard.writeText(redacted); setCopied(true); setTimeout(() => setCopied(false), 1200); }} className="btn-paper px-2.5 py-1 rounded-lg bg-[var(--surface)] inline-flex items-center gap-1 font-semibold">
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <textarea rows={7} readOnly value={redacted} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
        </div>
      </div>
    </div>
  );
}
