import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Film,
  FlipHorizontal,
  FlipVertical,
  Pause,
  Play,
  RotateCw,
  RotateCcw,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';

interface VideoEditorProps {
  initialFile?: File | null;
}

export default function VideoEditorTool({ initialFile }: VideoEditorProps) {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);

  // Edit controls
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rotate, setRotate] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [grayscale, setGrayscale] = useState(0);
  const [sepia, setSepia] = useState(0);

  const [overlayText, setOverlayText] = useState('');
  const [overlayPos, setOverlayPos] = useState<'top' | 'center' | 'bottom'>('bottom');
  const [overlayColor, setOverlayColor] = useState('#ffffff');

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const loadFile = (f: File) => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(f);
    setFile(f);
    setVideoUrl(url);
    setPlaying(false);
    setStatusMsg('');
  };

  useEffect(() => {
    if (initialFile) loadFile(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [videoUrl]);

  const drawFrame = () => {
    const v = videoRef.current;
    const c = canvasRef.current;
    if (!v || !c || v.videoWidth === 0) return;

    const swap = rotate === 90 || rotate === 270;
    const targetW = swap ? v.videoHeight : v.videoWidth;
    const targetH = swap ? v.videoWidth : v.videoHeight;
    if (c.width !== targetW || c.height !== targetH) {
      c.width = targetW;
      c.height = targetH;
    }

    const ctx = c.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) grayscale(${grayscale}%) sepia(${sepia}%)`;
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((rotate * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(v, -v.videoWidth / 2, -v.videoHeight / 2, v.videoWidth, v.videoHeight);
    ctx.restore();

    if (overlayText.trim()) {
      const fontSize = Math.max(20, Math.round(c.height * 0.055));
      ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.14));
      ctx.strokeStyle = 'rgba(0,0,0,0.72)';
      ctx.fillStyle = overlayColor;
      const y =
        overlayPos === 'top'
          ? fontSize + 24
          : overlayPos === 'center'
            ? c.height / 2 + fontSize / 3
            : c.height - 28;
      ctx.strokeText(overlayText, c.width / 2, y);
      ctx.fillText(overlayText, c.width / 2, y);
    }
  };

  // Keep canvas synced when paused or sliders change
  useEffect(() => {
    drawFrame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rotate, flipH, flipV, brightness, contrast, saturation, grayscale, sepia, overlayText, overlayPos, overlayColor, currentTime]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = speed;
    v.muted = muted;
  }, [speed, muted]);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    const tick = () => {
      const v = videoRef.current;
      if (v) {
        setCurrentTime(v.currentTime);
        if (trimEnd > trimStart && v.currentTime >= trimEnd) {
          v.currentTime = trimStart;
          if (!exporting) {
            v.pause();
            setPlaying(false);
          }
        }
        drawFrame();
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, trimStart, trimEnd, exporting, rotate, flipH, flipV, brightness, contrast, saturation, grayscale, sepia, overlayText, overlayPos, overlayColor]);

  const togglePlay = async () => {
    const v = videoRef.current;
    if (!v) return;
    if (playing) {
      v.pause();
      setPlaying(false);
    } else {
      if (v.currentTime < trimStart || (trimEnd > trimStart && v.currentTime >= trimEnd)) {
        v.currentTime = trimStart;
      }
      await v.play();
      setPlaying(true);
    }
  };

  const resetFilters = () => {
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setGrayscale(0);
    setSepia(0);
    setRotate(0);
    setFlipH(false);
    setFlipV(false);
    setSpeed(1);
  };

  const exportWebm = async () => {
    const v = videoRef.current;
    const c = canvasRef.current;
    if (!v || !c || !file) return;
    setExporting(true);
    setExportProgress(0);
    setStatusMsg('Rendering edited video in real time...');

    const start = Math.max(0, trimStart);
    const end = trimEnd > start ? trimEnd : duration;
    const span = Math.max(0.2, end - start);

    v.pause();
    v.currentTime = start;
    v.playbackRate = speed;
    v.muted = true; // avoid speaker echo during capture

    await new Promise<void>((res) => {
      const onSeeked = () => {
        v.removeEventListener('seeked', onSeeked);
        res();
      };
      v.addEventListener('seeked', onSeeked);
    });

    const stream = c.captureStream(30);
    if (!muted && 'captureStream' in v) {
      try {
        const vStream = (v as HTMLVideoElement & { captureStream(): MediaStream }).captureStream();
        vStream.getAudioTracks().forEach((t) => stream.addTrack(t));
      } catch {
        // Fallback to video-only if audio track capture is restricted
      }
    }

    const chunks: Blob[] = [];
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3_500_000 });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);

    const finished = new Promise<void>((resolve) => {
      rec.onstop = () => resolve();
    });

    rec.start(200);
    await v.play();
    setPlaying(true);

    const monitor = setInterval(() => {
      const pct = Math.min(99, Math.round(((v.currentTime - start) / span) * 100));
      setExportProgress(Math.max(0, pct));
      drawFrame();
      if (v.currentTime >= end || v.ended) {
        clearInterval(monitor);
        v.pause();
        setPlaying(false);
        rec.stop();
      }
    }, 40);

    await finished;
    v.muted = muted;
    const out = new Blob(chunks, { type: 'video/webm' });
    triggerDownload(out, file.name.replace(/\.\w+$/, '') + '-edited.webm');
    setExportProgress(100);
    setExporting(false);
    setStatusMsg(`Exported ${(out.size / 1024 / 1024).toFixed(2)} MB WebM locally.`);
  };

  if (!file) {
    return (
      <label className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-12 cursor-pointer text-center min-h-[360px]">
        <Film className="w-10 h-10 text-[var(--brand-accent)] mb-3" />
        <div className="text-base font-bold">Drop a video to open Lightweight Video Editor</div>
        <div className="text-xs opacity-65 mt-1">Trim, speed, rotate, color-grade, add text overlay, and export WebM — 100% in your browser.</div>
        <input type="file" accept="video/*" className="hidden" onChange={(e) => e.target.files?.[0] && loadFile(e.target.files[0])} />
      </label>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-4 items-start text-xs">
      {/* Hidden source video element */}
      <video
        ref={videoRef}
        src={videoUrl}
        playsInline
        className="hidden"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration || 0;
          setDuration(d);
          setTrimStart(0);
          setTrimEnd(Number(d.toFixed(1)));
          drawFrame();
        }}
      />

      {/* Left Compact Controls */}
      <div className="space-y-3 p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] lg:max-h-[calc(100vh-14rem)] lg:overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold truncate">{file.name}</span>
          <label className="btn-paper px-2.5 py-1 rounded-lg bg-[var(--surface)] cursor-pointer shrink-0 inline-flex items-center gap-1 font-semibold">
            <Upload className="w-3 h-3" /> Change
            <input type="file" accept="video/*" className="hidden" onChange={(e) => e.target.files?.[0] && loadFile(e.target.files[0])} />
          </label>
        </div>

        {/* Trim & Speed */}
        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className="opacity-70 font-semibold">Trim Start (s)</span>
            <input
              type="number"
              min={0}
              max={Math.max(0, trimEnd - 0.2)}
              step={0.1}
              value={trimStart}
              onChange={(e) => setTrimStart(Math.max(0, Number(e.target.value)))}
              className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-mono"
            />
          </label>
          <label className="block space-y-1">
            <span className="opacity-70 font-semibold">Trim End (s)</span>
            <input
              type="number"
              min={trimStart + 0.2}
              max={duration || 9999}
              step={0.1}
              value={trimEnd}
              onChange={(e) => setTrimEnd(Math.min(duration || 9999, Number(e.target.value)))}
              className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-mono"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5 items-center">
          <span className="opacity-70 font-semibold mr-1">Speed:</span>
          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpeed(sp)}
              className={`px-2 py-1 rounded-lg border font-mono ${
                speed === sp ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] font-bold' : 'border-[var(--edge)] bg-[var(--surface)]'
              }`}
            >
              {sp}x
            </button>
          ))}
        </div>

        {/* Transform & Audio */}
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setRotate((r) => (r + 90) % 360)} className="btn-paper px-2.5 py-1.5 rounded-lg bg-[var(--surface)] inline-flex items-center gap-1">
            <RotateCw className="w-3.5 h-3.5" /> {rotate}°
          </button>
          <button type="button" onClick={() => setFlipH((f) => !f)} className={`px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1 ${flipH ? 'border-[var(--brand-accent)] text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
            <FlipHorizontal className="w-3.5 h-3.5" /> Flip H
          </button>
          <button type="button" onClick={() => setFlipV((f) => !f)} className={`px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1 ${flipV ? 'border-[var(--brand-accent)] text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
            <FlipVertical className="w-3.5 h-3.5" /> Flip V
          </button>
          <button type="button" onClick={() => setMuted((m) => !m)} className={`px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1 ${muted ? 'border-rose-500 text-rose-500' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />} {muted ? 'Muted' : 'Audio On'}
          </button>
        </div>

        {/* Color Grading */}
        <div className="space-y-2 pt-1 border-t border-[var(--edge)]">
          <div className="flex justify-between items-center">
            <span className="font-bold opacity-80">Color & Filters</span>
            <button type="button" onClick={resetFilters} className="text-[11px] opacity-70 hover:opacity-100 inline-flex items-center gap-1">
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
          {[
            ['Brightness', brightness, setBrightness, 40, 180],
            ['Contrast', contrast, setContrast, 40, 180],
            ['Saturation', saturation, setSaturation, 0, 200],
            ['Grayscale', grayscale, setGrayscale, 0, 100],
            ['Sepia', sepia, setSepia, 0, 100],
          ].map(([label, val, setter, min, max]) => (
            <label key={String(label)} className="block space-y-0.5">
              <div className="flex justify-between">
                <span>{String(label)}</span>
                <span className="font-mono">{Number(val)}%</span>
              </div>
              <input
                type="range"
                min={Number(min)}
                max={Number(max)}
                value={Number(val)}
                onChange={(e) => (setter as (n: number) => void)(Number(e.target.value))}
                className="w-full"
              />
            </label>
          ))}
        </div>

        {/* Text Overlay */}
        <div className="space-y-2 pt-1 border-t border-[var(--edge)]">
          <span className="font-bold opacity-80 block">Text / Watermark Overlay</span>
          <input
            type="text"
            placeholder="Optional overlay caption..."
            value={overlayText}
            onChange={(e) => setOverlayText(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)]"
          />
          <div className="flex items-center justify-between gap-2">
            <select
              value={overlayPos}
              onChange={(e) => setOverlayPos(e.target.value as 'top' | 'center' | 'bottom')}
              className="px-2 py-1 rounded-lg border border-[var(--edge)] bg-[var(--surface)]"
            >
              <option value="top">Top</option>
              <option value="center">Center</option>
              <option value="bottom">Bottom</option>
            </select>
            <input type="color" value={overlayColor} onChange={(e) => setOverlayColor(e.target.value)} className="w-8 h-7 rounded border border-[var(--edge)] cursor-pointer" />
          </div>
        </div>

        <button
          type="button"
          disabled={exporting}
          onClick={exportWebm}
          className="btn-primary w-full py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          {exporting ? `Exporting ${exportProgress}%...` : 'Export Video (WebM)'}
        </button>
        {statusMsg && <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">{statusMsg}</div>}
      </div>

      {/* Right Full-Height Preview Stage */}
      <div className="space-y-3">
        <div className="rounded-2xl border border-[var(--edge)] bg-zinc-950 flex items-center justify-center min-h-[440px] lg:h-[calc(100vh-17rem)] p-3 overflow-hidden">
          <canvas ref={canvasRef} className="max-w-full max-h-full rounded-lg shadow-lg" />
        </div>
        <div className="flex items-center gap-3 p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
          <button type="button" onClick={togglePlay} className="btn-primary px-4 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 shrink-0">
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.05}
            value={currentTime}
            onChange={(e) => {
              const t = Number(e.target.value);
              setCurrentTime(t);
              if (videoRef.current) videoRef.current.currentTime = t;
            }}
            className="flex-1"
          />
          <span className="font-mono text-[11px] shrink-0">
            {currentTime.toFixed(1)}s / {duration.toFixed(1)}s
          </span>
        </div>
      </div>
    </div>
  );
}
