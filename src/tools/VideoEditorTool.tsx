import { useEffect, useRef, useState } from 'react';
import {
  Circle,
  Diamond,
  Download,
  Film,
  FlipHorizontal,
  FlipVertical,
  ImagePlus,
  Layers,
  Move,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { CustomSelect } from '../components/CustomSelect';
import { NumericSlider } from '../components/NumericSlider';

type EditorTab = 'clip' | 'filters' | 'chroma' | 'overlays' | 'audio' | 'export';
type AspectMode = 'orig' | '9:16' | '1:1' | '16:9' | '4:5';
type MaskShape = 'none' | 'circle' | 'rounded' | 'split-v';

interface KeyframeNode {
  id: string;
  time: number;
  xPct: number;
  yPct: number;
  zoom: number;
}

interface ClipSegment {
  id: string;
  name: string;
  url: string;
  duration: number;
  trimStart: number;
  trimEnd: number;
  speed: number;
  muted: boolean;
  volume: number;
  xPct: number;
  yPct: number;
  zoom: number;
  keyframes: KeyframeNode[];
}

interface OverlayItem {
  id: string;
  kind: 'text' | 'image';
  text: string;
  imgEl?: HTMLImageElement;
  start: number;
  end: number;
  xPct: number;
  yPct: number;
  sizePct: number;
  color: string;
  pill: boolean;
}

interface AudioTrack {
  id: string;
  name: string;
  url: string;
  volume: number;
  muted: boolean;
  startOffset: number;
}

const FILTER_PRESETS = [
  { name: 'Original', b: 100, c: 100, s: 100, g: 0, sep: 0, vig: 0 },
  { name: 'Vivid', b: 106, c: 118, s: 135, g: 0, sep: 0, vig: 10 },
  { name: 'Warm', b: 104, c: 108, s: 115, g: 0, sep: 28, vig: 15 },
  { name: 'Cinema', b: 96, c: 124, s: 88, g: 0, sep: 12, vig: 38 },
  { name: 'B&W', b: 102, c: 120, s: 0, g: 100, sep: 0, vig: 20 },
  { name: 'Vintage', b: 105, c: 92, s: 80, g: 10, sep: 45, vig: 35 },
];

function interpolateKeyframes(clip: ClipSegment, t: number): { xPct: number; yPct: number; zoom: number } {
  if (clip.keyframes.length === 0) {
    return { xPct: clip.xPct, yPct: clip.yPct, zoom: clip.zoom };
  }
  const sorted = [...clip.keyframes].sort((a, b) => a.time - b.time);
  if (t <= sorted[0].time) return sorted[0];
  if (t >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (t >= a.time && t <= b.time) {
      const p = (t - a.time) / Math.max(0.001, b.time - a.time);
      return {
        xPct: a.xPct + (b.xPct - a.xPct) * p,
        yPct: a.yPct + (b.yPct - a.yPct) * p,
        zoom: a.zoom + (b.zoom - a.zoom) * p,
      };
    }
  }
  return { xPct: clip.xPct, yPct: clip.yPct, zoom: clip.zoom };
}

export default function VideoEditorTool({ initialFile }: { initialFile?: File | null }) {
  const [clips, setClips] = useState<ClipSegment[]>([]);
  const [activeClipIdx, setActiveClipIdx] = useState(0);
  const [clipTime, setClipTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [tab, setTab] = useState<EditorTab>('clip');
  const [timelineZoom, setTimelineZoom] = useState(1);

  // Transform & Mask
  const [aspect, setAspect] = useState<AspectMode>('orig');
  const [rotate, setRotate] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [maskShape, setMaskShape] = useState<MaskShape>('none');
  const [maskScale, setMaskScale] = useState(85);

  // Filters
  const [activePreset, setActivePreset] = useState('Original');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [grayscale, setGrayscale] = useState(0);
  const [sepia, setSepia] = useState(0);
  const [blurPx, setBlurPx] = useState(0);
  const [vignette, setVignette] = useState(0);

  // Universal Chroma Key (Any Color)
  const [chromaOn, setChromaOn] = useState(false);
  const [chromaColor, setChromaColor] = useState('#00d24a');
  const [chromaTolerance, setChromaTolerance] = useState(55);
  const [chromaBgColor, setChromaBgColor] = useState('#18181b');
  const [chromaBgImg, setChromaBgImg] = useState<HTMLImageElement | null>(null);

  // Overlays & Audio Tracks
  const [overlays, setOverlays] = useState<OverlayItem[]>([]);
  const [draftText, setDraftText] = useState('PaperDesk Edit');
  const [audioTracks, setAudioTracks] = useState<AudioTrack[]>([]);
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  // Export Settings
  const [exportRes, setExportRes] = useState<'orig' | '1080' | '720' | '480'>('orig');
  const [exportFps, setExportFps] = useState<24 | 30 | 60>(30);
  const [exportMbps, setExportMbps] = useState<2 | 5 | 8>(5);
  const [exportCodec, setExportCodec] = useState<'vp9' | 'vp8'>('vp9');
  const [exportMp4, setExportMp4] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [makingSample, setMakingSample] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const createdUrlsRef = useRef<Set<string>>(new Set());

  const trackUrl = (blob: Blob) => {
    const u = URL.createObjectURL(blob);
    createdUrlsRef.current.add(u);
    return u;
  };

  const revokeTrackedUrl = (u: string) => {
    URL.revokeObjectURL(u);
    createdUrlsRef.current.delete(u);
  };

  const activeClip = clips[activeClipIdx] ?? null;

  const updateActiveClip = (patch: Partial<ClipSegment>) =>
    setClips((prev) => prev.map((c, i) => (i === activeClipIdx ? { ...c, ...patch } : c)));

  const probeDuration = (url: string): Promise<number> =>
    new Promise((res) => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => res(v.duration || 3);
      v.onerror = () => res(3);
      v.src = url;
    });

  const addVideoFile = async (f: File, replaceIdx?: number) => {
    const url = trackUrl(f);
    const dur = await probeDuration(url);
    const seg: ClipSegment = {
      id: `${Date.now()}-${Math.random()}`,
      name: f.name,
      url,
      duration: dur,
      trimStart: 0,
      trimEnd: Number(dur.toFixed(1)),
      speed: 1,
      muted: false,
      volume: 100,
      xPct: 0,
      yPct: 0,
      zoom: 100,
      keyframes: [],
    };
    if (typeof replaceIdx === 'number') {
      setClips((prev) => {
        const old = prev[replaceIdx];
        if (old && !prev.some((c, i) => i !== replaceIdx && c.url === old.url)) {
          revokeTrackedUrl(old.url);
        }
        return prev.map((c, i) => (i === replaceIdx ? seg : c));
      });
      setActiveClipIdx(replaceIdx);
    } else {
      setClips((prev) => {
        const next = [...prev, seg];
        setActiveClipIdx(next.length - 1);
        return next;
      });
    }
    setClipTime(0);
    setPlaying(false);
    setStatusMsg('');
  };

  useEffect(() => {
    if (initialFile) addVideoFile(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      audioElsRef.current.forEach((a) => a.pause());
      createdUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      createdUrlsRef.current.clear();
    };
  }, []);

  const drawFrame = (sourceVideo?: HTMLVideoElement, clipOverride?: ClipSegment) => {
    const v = sourceVideo ?? videoRef.current;
    const c = canvasRef.current;
    const clip = clipOverride ?? activeClip;
    if (!v || !c || !clip || v.videoWidth === 0) return;

    const swap = rotate === 90 || rotate === 270;
    const srcW = swap ? v.videoHeight : v.videoWidth;
    const srcH = swap ? v.videoWidth : v.videoHeight;

    let cw = srcW;
    let ch = srcH;
    if (aspect !== 'orig') {
      const [aw, ah] = aspect.split(':').map(Number);
      const targetRatio = aw / ah;
      if (cw / ch < targetRatio) cw = Math.round(ch * targetRatio);
      else ch = Math.round(cw / targetRatio);
    }
    if (exportRes !== 'orig') {
      const targetH = Number(exportRes);
      const ratio = cw / ch;
      ch = targetH;
      cw = Math.round(targetH * ratio);
    }

    if (c.width !== cw || c.height !== ch) {
      c.width = cw;
      c.height = ch;
    }

    const ctx = c.getContext('2d');
    if (!ctx) return;

    if (chromaOn && chromaBgImg) {
      ctx.drawImage(chromaBgImg, 0, 0, cw, ch);
    } else {
      ctx.fillStyle = chromaOn ? chromaBgColor : '#09090b';
      ctx.fillRect(0, 0, cw, ch);
    }

    const kf = interpolateKeyframes(clip, v.currentTime);
    const curOffsetX = (kf.xPct / 100) * cw;
    const curOffsetY = (kf.yPct / 100) * ch;
    const baseScale = aspect === 'orig' ? Math.min(cw / srcW, ch / srcH) : Math.max(cw / srcW, ch / srcH);
    const totalScale = baseScale * (kf.zoom / 100);

    let drawSource: CanvasImageSource = v;
    if (chromaOn) {
      const sc = scratchCanvasRef.current ?? document.createElement('canvas');
      scratchCanvasRef.current = sc;
      if (sc.width !== v.videoWidth || sc.height !== v.videoHeight) {
        sc.width = v.videoWidth;
        sc.height = v.videoHeight;
      }
      const sctx = sc.getContext('2d', { willReadFrequently: true })!;
      sctx.drawImage(v, 0, 0, sc.width, sc.height);
      const frame = sctx.getImageData(0, 0, sc.width, sc.height);
      const d = frame.data;
      const kr = parseInt(chromaColor.slice(1, 3), 16);
      const kg = parseInt(chromaColor.slice(3, 5), 16);
      const kb = parseInt(chromaColor.slice(5, 7), 16);
      const thr = chromaTolerance * 2.55;
      for (let i = 0; i < d.length; i += 4) {
        const dist = Math.hypot(d[i] - kr, d[i + 1] - kg, d[i + 2] - kb);
        if (dist < thr) d[i + 3] = 0;
        else if (dist < thr + 28) d[i + 3] = Math.round(((dist - thr) / 28) * 255);
      }
      sctx.putImageData(frame, 0, 0);
      drawSource = sc;
    }

    ctx.save();
    if (maskShape !== 'none') {
      ctx.beginPath();
      const mFrac = maskScale / 100;
      if (maskShape === 'circle') ctx.arc(cw / 2, ch / 2, (Math.min(cw, ch) * mFrac) / 2, 0, Math.PI * 2);
      else if (maskShape === 'rounded') {
        const mw = cw * mFrac;
        const mh = ch * mFrac;
        ctx.roundRect((cw - mw) / 2, (ch - mh) / 2, mw, mh, 36);
      } else if (maskShape === 'split-v') ctx.rect(0, 0, cw * mFrac, ch);
      ctx.clip();
    }

    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) grayscale(${grayscale}%) sepia(${sepia}%) blur(${blurPx}px)`;
    ctx.translate(cw / 2 + curOffsetX, ch / 2 + curOffsetY);
    ctx.rotate((rotate * Math.PI) / 180);
    ctx.scale((flipH ? -1 : 1) * totalScale, (flipV ? -1 : 1) * totalScale);
    ctx.drawImage(drawSource, -v.videoWidth / 2, -v.videoHeight / 2, v.videoWidth, v.videoHeight);
    ctx.restore();

    if (vignette > 0) {
      const grad = ctx.createRadialGradient(cw / 2, ch / 2, cw * 0.25, cw / 2, ch / 2, cw * 0.72);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${vignette / 100})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);
    }

    for (const ov of overlays) {
      if (v.currentTime < ov.start || v.currentTime > ov.end) continue;
      const ox = (ov.xPct / 100) * cw;
      const oy = (ov.yPct / 100) * ch;
      if (ov.kind === 'image' && ov.imgEl) {
        const iw = cw * (ov.sizePct / 400);
        const ih = (ov.imgEl.height / ov.imgEl.width) * iw;
        ctx.drawImage(ov.imgEl, ox - iw / 2, oy - ih / 2, iw, ih);
      } else if (ov.kind === 'text' && ov.text.trim()) {
        const fs = Math.max(18, Math.round(ch * 0.05 * (ov.sizePct / 100)));
        ctx.font = `800 ${fs}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        if (ov.pill) {
          const m = ctx.measureText(ov.text);
          ctx.fillStyle = 'rgba(15,15,20,0.78)';
          ctx.beginPath();
          ctx.roundRect(ox - m.width / 2 - 14, oy - fs + 2, m.width + 28, fs + 14, 10);
          ctx.fill();
        }
        ctx.fillStyle = ov.color;
        ctx.fillText(ov.text, ox, oy);
      }
    }
  };

  useEffect(() => {
    drawFrame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    clips, activeClipIdx, aspect, exportRes, rotate, flipH, flipV, maskShape, maskScale,
    brightness, contrast, saturation, grayscale, sepia, blurPx, vignette, chromaOn,
    chromaColor, chromaTolerance, chromaBgColor, chromaBgImg, overlays, clipTime,
  ]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !activeClip) return;
    v.playbackRate = activeClip.speed;
    v.muted = activeClip.muted;
    v.volume = Math.min(1, activeClip.volume / 100);
  }, [activeClip]);

  const syncAudioTracks = (playState: boolean, timeSec: number) => {
    audioTracks.forEach((tr) => {
      let el = audioElsRef.current.get(tr.id);
      if (!el) {
        el = new Audio(tr.url);
        audioElsRef.current.set(tr.id, el);
      }
      el.volume = tr.muted ? 0 : Math.min(1, tr.volume / 100);
      if (playState) {
        const rel = timeSec - tr.startOffset;
        if (rel >= 0) {
          if (Math.abs(el.currentTime - rel) > 0.35) el.currentTime = rel;
          el.play().catch(() => {});
        } else el.pause();
      } else el.pause();
    });
  };

  useEffect(() => {
    if (!playing || !activeClip) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      syncAudioTracks(false, clipTime);
      return;
    }
    const tick = () => {
      const v = videoRef.current;
      if (v) {
        setClipTime(v.currentTime);
        syncAudioTracks(true, v.currentTime);
        if (v.currentTime >= activeClip.trimEnd) {
          if (!exporting && activeClipIdx < clips.length - 1) {
            setActiveClipIdx((i) => i + 1);
          } else {
            v.currentTime = activeClip.trimStart;
            if (!exporting) {
              v.pause();
              setPlaying(false);
            }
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
  }, [playing, activeClip, activeClipIdx, exporting, audioTracks]);

  const togglePlay = async () => {
    const v = videoRef.current;
    if (!v || !activeClip) return;
    if (playing) {
      v.pause();
      setPlaying(false);
    } else {
      if (v.currentTime < activeClip.trimStart || v.currentTime >= activeClip.trimEnd) {
        v.currentTime = activeClip.trimStart;
      }
      await v.play();
      setPlaying(true);
    }
  };

  const addKeyframeAtPlayhead = () => {
    if (!activeClip) return;
    const t = Number(clipTime.toFixed(2));
    const node: KeyframeNode = {
      id: `${Date.now()}`,
      time: t,
      xPct: activeClip.xPct,
      yPct: activeClip.yPct,
      zoom: activeClip.zoom,
    };
    const filtered = activeClip.keyframes.filter((k) => Math.abs(k.time - t) > 0.08);
    updateActiveClip({ keyframes: [...filtered, node].sort((a, b) => a.time - b.time) });
  };

  const splitAtPlayhead = () => {
    if (!activeClip) return;
    const t = Number(clipTime.toFixed(2));
    if (t <= activeClip.trimStart + 0.15 || t >= activeClip.trimEnd - 0.15) return;
    const left: ClipSegment = { ...activeClip, trimEnd: t };
    const right: ClipSegment = {
      ...activeClip,
      id: `${Date.now()}-split`,
      name: `${activeClip.name} (Pt 2)`,
      trimStart: t,
    };
    setClips((prev) => [...prev.slice(0, activeClipIdx), left, right, ...prev.slice(activeClipIdx + 1)]);
  };

  const deleteActiveClip = () => {
    if (clips.length <= 1) return;
    setClips((prev) => prev.filter((_, i) => i !== activeClipIdx));
    setActiveClipIdx((i) => Math.max(0, i - 1));
  };

  const applyPreset = (p: (typeof FILTER_PRESETS)[number]) => {
    setActivePreset(p.name);
    setBrightness(p.b);
    setContrast(p.c);
    setSaturation(p.s);
    setGrayscale(p.g);
    setSepia(p.sep);
    setVignette(p.vig);
  };

  const createSampleVideo = async () => {
    setMakingSample(true);
    try {
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 360;
      const ctx = c.getContext('2d')!;
      const stream = c.captureStream(30);
      const preferredMime = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find(
        (m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m),
      );
      const rec = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise<void>((r) => (rec.onstop = () => r()));
      rec.start();
      for (let f = 0; f < 75; f++) {
        ctx.fillStyle = '#00d24a';
        ctx.fillRect(0, 0, 640, 360);
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.arc(120 + (f / 75) * 400, 180 + Math.sin(f * 0.2) * 40, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px Inter, sans-serif';
        ctx.fillText('PaperDesk Studio Clip', 175, 85);
        await new Promise((r) => setTimeout(r, 25));
      }
      rec.stop();
      await done;
      const mimeType = rec.mimeType || preferredMime || 'video/webm';
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
      await addVideoFile(new File([new Blob(chunks, { type: mimeType })], `sample-greenscreen.${ext}`, { type: mimeType }));
    } finally {
      setMakingSample(false);
    }
  };

  const exportWebm = async () => {
    const c = canvasRef.current;
    if (!c || clips.length === 0 || !activeClip) return;
    setExporting(true);
    setExportProgress(0);
    setStatusMsg(`Rendering ${clips.length} clip(s) @ ${exportRes === 'orig' ? 'Original' : `${exportRes}p`} ${exportFps}fps...`);

    const previewVid = videoRef.current;
    if (previewVid) previewVid.pause();
    setPlaying(false);

    const exportVid = document.createElement('video');
    exportVid.playsInline = true;
    exportVid.preload = 'auto';

    let audioCtx: AudioContext | null = null;
    const createdNodes: AudioNode[] = [];
    const exportTrackEls: HTMLAudioElement[] = [];

    try {
      const stream = c.captureStream(exportFps);

      // Mix video clip audio and user audio tracks cleanly via Web Audio API
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume().catch(() => {});
        }
        const dest = audioCtx.createMediaStreamDestination();
        try {
          const vidSource = audioCtx.createMediaElementSource(exportVid);
          createdNodes.push(vidSource);
          vidSource.connect(dest);
        } catch {
          // Ignore if browser restricts media element audio graph
        }

        for (const tr of audioTracks) {
          if (tr.muted || tr.volume <= 0) continue;
          try {
            const aEl = new Audio(tr.url);
            aEl.volume = Math.min(1, tr.volume / 100);
            exportTrackEls.push(aEl);
            const aSource = audioCtx.createMediaElementSource(aEl);
            createdNodes.push(aSource);
            aSource.connect(dest);
          } catch {
            // Skip invalid audio track
          }
        }
        dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
      }

      const candidateMimes = [
        `video/webm;codecs=${exportCodec}`,
        'video/webm',
        'video/mp4',
      ];
      const mime = candidateMimes.find(
        (m) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m),
      );
      const recOptions: MediaRecorderOptions = { videoBitsPerSecond: exportMbps * 1_000_000 };
      if (mime) recOptions.mimeType = mime;

      const rec = new MediaRecorder(stream, recOptions);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      const finished = new Promise<void>((r) => {
        rec.onstop = () => r();
      });

      const totalTimelineSec = Math.max(
        0.2,
        clips.reduce((sum, cl) => sum + Math.max(0.2, cl.trimEnd - cl.trimStart) / Math.max(0.25, cl.speed), 0),
      );

      rec.start(200);
      let elapsedTimelineSec = 0;

      for (let i = 0; i < clips.length; i++) {
        const cl = clips[i];
        const start = cl.trimStart;
        const end = Math.max(start + 0.2, cl.trimEnd);
        const span = end - start;
        const speed = Math.max(0.25, cl.speed);

        await new Promise<void>((resolve, reject) => {
          exportVid.onloadedmetadata = () => resolve();
          exportVid.onerror = () => reject(new Error(`Could not load clip ${cl.name} for export.`));
          exportVid.src = cl.url;
        });

        exportVid.playbackRate = speed;
        exportVid.muted = cl.muted;
        exportVid.volume = cl.muted ? 0 : Math.min(1, cl.volume / 100);
        exportVid.currentTime = start;

        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            exportVid.removeEventListener('seeked', onSeeked);
            resolve();
          };
          exportVid.addEventListener('seeked', onSeeked);
        });

        drawFrame(exportVid, cl);
        await exportVid.play();

        await new Promise<void>((resolve) => {
          const monitor = setInterval(() => {
            const clipElapsed = Math.max(0, (exportVid.currentTime - start) / speed);
            const globalNow = elapsedTimelineSec + clipElapsed;
            const maxPct = exportMp4 ? 65 : 98;
            setExportProgress(Math.min(maxPct, Math.round((globalNow / totalTimelineSec) * maxPct)));

            // Sync additional audio tracks to global timeline timestamp
            audioTracks.forEach((tr, ti) => {
              const aEl = exportTrackEls[ti];
              if (!aEl) return;
              const rel = globalNow - tr.startOffset;
              if (rel >= 0 && !tr.muted) {
                if (aEl.paused) {
                  aEl.currentTime = rel;
                  aEl.play().catch(() => {});
                }
              }
            });

            drawFrame(exportVid, cl);
            if (exportVid.currentTime >= end || exportVid.ended) {
              clearInterval(monitor);
              exportVid.pause();
              resolve();
            }
          }, 30);
        });

        elapsedTimelineSec += span / speed;
      }

      exportTrackEls.forEach((a) => a.pause());
      rec.stop();
      await finished;

      const recordedMime = rec.mimeType || mime || 'video/webm';
      let outBlob = new Blob(chunks, { type: recordedMime });
      const baseName = clips[0].name.replace(/\.\w+$/, '');

      if (exportMp4) {
        setStatusMsg('Transcoding timeline to universal MP4 via local FFmpeg...');
        const { buildVideoConvertArgs, runFFmpegJob } = await import('../lib/ffmpegEngine');
        const ext = recordedMime.includes('mp4') ? 'mp4' : 'webm';
        const tempFile = new File([outBlob], `${baseName}.${ext}`, { type: recordedMime });
        outBlob = await runFFmpegJob({
          inputFile: tempFile,
          inputExt: ext,
          outputName: 'output.mp4',
          outputMime: 'video/mp4',
          args: buildVideoConvertArgs({ inputName: '__INPUT__', outputName: 'output.mp4', format: 'mp4' }),
          onProgress: (ratio) => setExportProgress(65 + Math.round(ratio * 34)),
          onStatus: (msg) => setStatusMsg(msg),
        });
        triggerDownload(outBlob, `${baseName}-edited.mp4`);
        setExportProgress(100);
        setStatusMsg(`Exported ${(outBlob.size / 1024 / 1024).toFixed(2)} MB MP4 (${clips.length} clip${clips.length > 1 ? 's' : ''}).`);
      } else {
        const outExt = recordedMime.includes('mp4') ? 'mp4' : 'webm';
        triggerDownload(outBlob, `${baseName}-edited.${outExt}`);
        setExportProgress(100);
        setStatusMsg(`Exported ${(outBlob.size / 1024 / 1024).toFixed(2)} MB ${outExt.toUpperCase()} (${exportMbps} Mbps, ${clips.length} clip${clips.length > 1 ? 's' : ''}).`);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Video export failed.');
    } finally {
      exportTrackEls.forEach((a) => {
        a.pause();
        a.src = '';
      });
      exportVid.pause();
      exportVid.src = '';
      createdNodes.forEach((n) => {
        try {
          n.disconnect();
        } catch {
          // ignore disconnect errors
        }
      });
      if (audioCtx) {
        try {
          await audioCtx.close();
        } catch {
          // ignore close errors
        }
      }
      setExporting(false);
    }
  };

  if (!activeClip) {
    return (
      <div className="dropzone-warm flex flex-col items-center justify-center rounded-2xl p-12 text-center min-h-[380px] space-y-3">
        <Film className="w-10 h-10 text-[var(--brand-accent)]" />
        <div className="text-base font-bold">Drop a Video to Open Pro NLE Studio</div>
        <div className="text-xs opacity-65 max-w-md">
          Drag video directly on canvas, add keyframe diamonds, mute any clip, universal Chroma Key green screen, masks, multiple overlays &amp; audio tracks.
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          <label className="btn-primary px-4 py-2 rounded-xl font-bold cursor-pointer">
            Choose Video
            <input type="file" accept="video/*" className="hidden" onChange={(e) => e.target.files?.[0] && addVideoFile(e.target.files[0])} />
          </label>
          <button type="button" disabled={makingSample} onClick={createSampleVideo} className="btn-paper px-4 py-2 rounded-xl bg-[var(--surface)] font-semibold">
            {makingSample ? 'Generating Sample...' : 'Try Green-Screen Sample'}
          </button>
        </div>
      </div>
    );
  }

  const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  const totalTimelineDur = Math.max(0.5, clips.reduce((s, cl) => s + Math.max(0.2, cl.trimEnd - cl.trimStart), 0));
  const activeStartInTimeline = clips.slice(0, activeClipIdx).reduce((s, cl) => s + Math.max(0.2, cl.trimEnd - cl.trimStart), 0);
  const playheadGlobal = activeStartInTimeline + Math.max(0, clipTime - activeClip.trimStart);
  const playPct = (playheadGlobal / totalTimelineDur) * 100;

  return (
    <div className="space-y-3 text-xs">
      <video
        ref={videoRef}
        src={activeClip.url}
        playsInline
        className="hidden"
        onLoadedMetadata={() => {
          if (videoRef.current) videoRef.current.currentTime = activeClip.trimStart;
          drawFrame();
        }}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && addVideoFile(e.target.files[0], activeClipIdx)}
      />

      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--edge)]">
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] cursor-pointer inline-flex items-center gap-1 font-semibold">
            <Plus className="w-3.5 h-3.5" /> Add Clip
            <input type="file" accept="video/*" className="hidden" onChange={(e) => e.target.files?.[0] && addVideoFile(e.target.files[0])} />
          </label>
          {(['orig', '9:16', '1:1', '16:9', '4:5'] as const).map((ar) => (
            <button key={ar} type="button" onClick={() => setAspect(ar)} className={`px-2.5 py-1.5 rounded-lg border font-mono ${aspect === ar ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] font-bold' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
              {ar === 'orig' ? 'Orig' : ar}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => updateActiveClip({ xPct: 0, yPct: 0, zoom: 100, keyframes: [] })} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1">
            <RotateCcw className="w-3.5 h-3.5" /> Reset Motion
          </button>
          <button type="button" disabled={exporting} onClick={exportWebm} className="btn-primary px-4 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 disabled:opacity-50">
            <Download className="w-3.5 h-3.5" />
            {exporting ? `Exporting ${exportProgress}%...` : 'Export Video'}
          </button>
        </div>
      </div>

      {statusMsg && <div className="text-emerald-600 dark:text-emerald-400 font-semibold">{statusMsg}</div>}

      {/* Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[330px_minmax(0,1fr)] gap-4 items-start">
        <div className="space-y-3 p-3.5 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] lg:max-h-[54vh] lg:overflow-y-auto">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--surface)] border border-[var(--edge)]">
            {([
              ['clip', 'Motion/KF', SlidersHorizontal],
              ['filters', 'Filters', Sparkles],
              ['chroma', 'Chroma', Layers],
              ['overlays', 'Overlay', Type],
              ['audio', 'Audio', Music],
              ['export', 'Export', Download],
            ] as const).map(([id, lbl, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`py-1.5 rounded-lg font-semibold inline-flex items-center justify-center gap-1 text-[11px] transition ${
                  tab === id ? 'bg-[var(--brand-accent)] text-white dark:text-[var(--paper)]' : 'opacity-70 hover:opacity-100'
                }`}
              >
                <Icon className="w-3 h-3" /> {lbl}
              </button>
            ))}
          </div>

          {tab === 'clip' && (
            <div className="space-y-3">
              <div className="p-2.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold opacity-80">
                  <Move className="w-3.5 h-3.5 text-[var(--brand-accent)]" /> Drag video on canvas to move · Scroll to zoom
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[0.5, 1, 1.5, 2].map((sp) => (
                  <button key={sp} type="button" onClick={() => updateActiveClip({ speed: sp })} className={`px-2.5 py-1 rounded-lg border font-mono ${activeClip.speed === sp ? 'border-[var(--brand-accent)] text-[var(--brand-accent)] font-bold' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
                    {sp}x
                  </button>
                ))}
                <button type="button" onClick={() => setRotate((r) => (r + 90) % 360)} className="btn-paper px-2.5 py-1 rounded-lg bg-[var(--surface)] inline-flex items-center gap-1"><RotateCw className="w-3 h-3" /> {rotate}°</button>
                <button type="button" onClick={() => setFlipH((f) => !f)} className={`px-2 py-1 rounded-lg border ${flipH ? 'border-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}><FlipHorizontal className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => setFlipV((f) => !f)} className={`px-2 py-1 rounded-lg border ${flipV ? 'border-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}><FlipVertical className="w-3.5 h-3.5" /></button>
              </div>

              <NumericSlider
                compact
                label="Zoom"
                value={activeClip.zoom}
                min={50}
                max={220}
                step={1}
                unit="%"
                onChange={(v) => updateActiveClip({ zoom: v })}
              />

              {/* Keyframe Diamonds */}
              <div className="pt-2 border-t border-[var(--edge)] space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold opacity-80 inline-flex items-center gap-1"><Diamond className="w-3 h-3 text-amber-400" /> Keyframes ({activeClip.keyframes.length})</span>
                  <button type="button" onClick={addKeyframeAtPlayhead} className="btn-primary px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1">
                    <Diamond className="w-3 h-3" /> Add @ {clipTime.toFixed(1)}s
                  </button>
                </div>
                {activeClip.keyframes.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {activeClip.keyframes.map((k) => (
                      <span key={k.id} className="px-2 py-0.5 rounded-lg border border-amber-400/50 bg-amber-400/10 font-mono text-[10px] inline-flex items-center gap-1">
                        ◆ {k.time.toFixed(1)}s ({k.zoom}%)
                        <button type="button" onClick={() => updateActiveClip({ keyframes: activeClip.keyframes.filter((x) => x.id !== k.id) })} className="text-rose-500 font-bold">×</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Shape Mask */}
              <div className="pt-2 border-t border-[var(--edge)] space-y-2">
                <div className="font-bold opacity-80 inline-flex items-center gap-1"><Circle className="w-3 h-3" /> Shape Mask</div>
                <div className="grid grid-cols-4 gap-1">
                  {(['none', 'circle', 'rounded', 'split-v'] as const).map((m) => (
                    <button key={m} type="button" onClick={() => setMaskShape(m)} className={`py-1 rounded-lg border capitalize ${maskShape === m ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] font-bold' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>{m}</button>
                  ))}
                </div>
                {maskShape !== 'none' && (
                  <NumericSlider
                    compact
                    label="Mask Size"
                    value={maskScale}
                    min={25}
                    max={100}
                    step={1}
                    unit="%"
                    onChange={setMaskScale}
                  />
                )}
              </div>
            </div>
          )}

          {tab === 'filters' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {FILTER_PRESETS.map((p) => (
                  <button key={p.name} type="button" onClick={() => applyPreset(p)} className={`px-2.5 py-1 rounded-lg border font-semibold ${activePreset === p.name ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>{p.name}</button>
                ))}
              </div>
              {(
                [
                  ['Brightness', brightness, setBrightness, 40, 180, '%'],
                  ['Contrast', contrast, setContrast, 40, 180, '%'],
                  ['Saturation', saturation, setSaturation, 0, 200, '%'],
                  ['Vignette', vignette, setVignette, 0, 80, '%'],
                  ['Blur', blurPx, setBlurPx, 0, 16, 'px'],
                ] as const
              ).map(([lbl, val, fn, min, max, unit]) => (
                <NumericSlider
                  key={lbl}
                  compact
                  label={lbl}
                  value={val}
                  min={min}
                  max={max}
                  step={1}
                  unit={unit}
                  onChange={fn}
                />
              ))}
            </div>
          )}

          {tab === 'chroma' && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 font-bold cursor-pointer">
                <input type="checkbox" checked={chromaOn} onChange={(e) => setChromaOn(e.target.checked)} />
                <span>Enable Universal Chroma Key (Any Color)</span>
              </label>
              <div className="flex items-center justify-between gap-2">
                <span>Key Color</span>
                <div className="flex items-center gap-1.5">
                  {['#00d24a', '#00ff00', '#0044ff', '#ffffff', '#000000'].map((c) => (
                    <button key={c} type="button" onClick={() => setChromaColor(c)} className="w-5 h-5 rounded-full border border-[var(--edge)]" style={{ backgroundColor: c }} />
                  ))}
                  <input type="color" value={chromaColor} onChange={(e) => setChromaColor(e.target.value)} className="w-7 h-6 rounded" />
                </div>
              </div>
              <NumericSlider
                compact
                label="Color Tolerance"
                value={chromaTolerance}
                min={10}
                max={120}
                step={1}
                onChange={setChromaTolerance}
              />
              <div className="flex items-center justify-between pt-1 border-t border-[var(--edge)]">
                <span>Backdrop Color</span>
                <input type="color" value={chromaBgColor} onChange={(e) => { setChromaBgImg(null); setChromaBgColor(e.target.value); }} className="w-8 h-7 rounded" />
              </div>
              <label className="btn-paper w-full py-1.5 rounded-xl bg-[var(--surface)] cursor-pointer inline-flex items-center justify-center gap-1.5 font-semibold">
                <ImagePlus className="w-3.5 h-3.5" /> Upload Background Photo
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const img = new Image(); const objUrl = URL.createObjectURL(f); img.onload = () => { URL.revokeObjectURL(objUrl); setChromaBgImg(img); }; img.onerror = () => URL.revokeObjectURL(objUrl); img.src = objUrl; }} />
              </label>
            </div>
          )}

          {tab === 'overlays' && (
            <div className="space-y-2.5">
              <div className="flex gap-1.5">
                <input value={draftText} onChange={(e) => setDraftText(e.target.value)} placeholder="Caption text..." className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)]" />
                <button type="button" onClick={() => setOverlays((p) => [...p, { id: String(Date.now()), kind: 'text', text: draftText || 'Caption', start: Number(clipTime.toFixed(1)), end: activeClip.trimEnd, xPct: 50, yPct: 82, sizePct: 100, color: '#ffffff', pill: true }])} className="btn-primary px-3 py-1.5 rounded-lg font-bold">+ Text</button>
                <label className="btn-paper px-2.5 py-1.5 rounded-lg bg-[var(--surface)] cursor-pointer font-semibold inline-flex items-center">+ Img
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const img = new Image(); const objUrl = URL.createObjectURL(f); img.onload = () => { URL.revokeObjectURL(objUrl); setOverlays((p) => [...p, { id: String(Date.now()), kind: 'image', text: f.name, imgEl: img, start: Number(clipTime.toFixed(1)), end: activeClip.trimEnd, xPct: 50, yPct: 30, sizePct: 100, color: '#ffffff', pill: false }]); }; img.onerror = () => URL.revokeObjectURL(objUrl); img.src = objUrl; }} />
                </label>
              </div>
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {overlays.map((ov) => (
                  <div key={ov.id} className="p-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] space-y-1.5">
                    <div className="flex justify-between items-center font-bold"><span className="truncate">{ov.text}</span><button type="button" onClick={() => setOverlays((p) => p.filter((x) => x.id !== ov.id))} className="text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button></div>
                    <div className="grid grid-cols-3 gap-1">
                      <label><span>X%</span><input type="number" min={5} max={95} value={ov.xPct} onChange={(e) => setOverlays((p) => p.map((x) => (x.id === ov.id ? { ...x, xPct: Number(e.target.value) } : x)))} className="w-full px-1 py-0.5 rounded border border-[var(--edge)] font-mono" /></label>
                      <label><span>Y%</span><input type="number" min={5} max={95} value={ov.yPct} onChange={(e) => setOverlays((p) => p.map((x) => (x.id === ov.id ? { ...x, yPct: Number(e.target.value) } : x)))} className="w-full px-1 py-0.5 rounded border border-[var(--edge)] font-mono" /></label>
                      <label><span>Size</span><input type="number" min={40} max={250} value={ov.sizePct} onChange={(e) => setOverlays((p) => p.map((x) => (x.id === ov.id ? { ...x, sizePct: Number(e.target.value) } : x)))} className="w-full px-1 py-0.5 rounded border border-[var(--edge)] font-mono" /></label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button type="button" onClick={() => updateActiveClip({ muted: !activeClip.muted })} className={`px-3 py-1.5 rounded-xl border font-semibold inline-flex items-center gap-1.5 ${activeClip.muted ? 'border-rose-500 text-rose-500' : 'border-[var(--edge)] bg-[var(--surface)]'}`}>
                  {activeClip.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />} Clip Audio: {activeClip.muted ? 'Muted' : `${activeClip.volume}%`}
                </button>
                <label className="btn-primary px-3 py-1.5 rounded-xl cursor-pointer font-bold inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Add Audio
                  <input type="file" accept="audio/*" multiple className="hidden" onChange={(e) => { if (!e.target.files) return; setAudioTracks((p) => [...p, ...Array.from(e.target.files!).map((f) => ({ id: `${Date.now()}-${Math.random()}`, name: f.name, url: trackUrl(f), volume: 85, muted: false, startOffset: Number(clipTime.toFixed(1)) }))]); }} />
                </label>
              </div>
              <NumericSlider
                compact
                label="Active Clip Volume"
                value={activeClip.volume}
                min={0}
                max={100}
                step={1}
                unit="%"
                onChange={(v) => updateActiveClip({ volume: v })}
              />
              <div className="space-y-2 max-h-36 overflow-y-auto">
                {audioTracks.map((tr) => (
                  <div key={tr.id} className="p-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] space-y-1">
                    <div className="flex justify-between items-center font-semibold"><span className="truncate">{tr.name}</span><div className="flex items-center gap-1"><button type="button" onClick={() => setAudioTracks((p) => p.map((x) => (x.id === tr.id ? { ...x, muted: !x.muted } : x)))} className="px-1.5 py-0.5 rounded border border-[var(--edge)]">{tr.muted ? 'Unmute' : 'Mute'}</button><button type="button" onClick={() => { audioElsRef.current.get(tr.id)?.pause(); revokeTrackedUrl(tr.url); setAudioTracks((p) => p.filter((x) => x.id !== tr.id)); }} className="text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button></div></div>
                    <NumericSlider
                      compact
                      ariaLabel={`${tr.name} Volume`}
                      value={tr.volume}
                      min={0}
                      max={100}
                      step={1}
                      unit="%"
                      onChange={(v) => setAudioTracks((p) => p.map((x) => (x.id === tr.id ? { ...x, volume: v } : x)))}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'export' && (
            <div className="space-y-2.5">
              <div className="block space-y-1">
                <span className="font-semibold block">Resolution</span>
                <CustomSelect
                  size="sm"
                  value={exportRes}
                  onChange={(v) => setExportRes(v as 'orig' | '1080' | '720' | '480')}
                  aria-label="Export Resolution"
                  className="w-full"
                  options={[
                    { value: 'orig', label: 'Original Resolution' },
                    { value: '1080', label: '1080p Full HD' },
                    { value: '720', label: '720p HD' },
                    { value: '480', label: '480p Fast' },
                  ]}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="block space-y-1">
                  <span className="font-semibold block">FPS</span>
                  <CustomSelect
                    size="sm"
                    value={String(exportFps)}
                    onChange={(v) => setExportFps(Number(v) as 24 | 30 | 60)}
                    aria-label="Export FPS"
                    className="w-full"
                    options={[
                      { value: '24', label: '24 fps' },
                      { value: '30', label: '30 fps' },
                      { value: '60', label: '60 fps' },
                    ]}
                  />
                </div>
                <div className="block space-y-1">
                  <span className="font-semibold block">Bitrate</span>
                  <CustomSelect
                    size="sm"
                    value={String(exportMbps)}
                    onChange={(v) => setExportMbps(Number(v) as 2 | 5 | 8)}
                    aria-label="Export Bitrate"
                    className="w-full"
                    options={[
                      { value: '2', label: '2 Mbps' },
                      { value: '5', label: '5 Mbps' },
                      { value: '8', label: '8 Mbps' },
                    ]}
                  />
                </div>
              </div>
              <div className="block space-y-1">
                <span className="font-semibold block">Codec</span>
                <CustomSelect
                  size="sm"
                  value={exportCodec}
                  onChange={(v) => setExportCodec(v as 'vp9' | 'vp8')}
                  aria-label="Export Codec"
                  className="w-full"
                  options={[
                    { value: 'vp9', label: 'WebM VP9' },
                    { value: 'vp8', label: 'WebM VP8' },
                  ]}
                />
              </div>
              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] cursor-pointer">
                <div>
                  <span className="font-semibold block">Export as MP4 (FFmpeg)</span>
                  <span className="text-[11px] opacity-65">Converts WebM timeline to H.264 MP4 locally</span>
                </div>
                <input
                  type="checkbox"
                  checked={exportMp4}
                  onChange={(e) => setExportMp4(e.target.checked)}
                  className="accent-[var(--brand-accent)] w-4 h-4"
                />
              </label>
            </div>
          )}
        </div>

        {/* Center Interactive Video Canvas (Drag to Move + Wheel to Zoom!) */}
        <div
          onWheel={(e) => {
            e.preventDefault();
            const next = Math.max(50, Math.min(220, activeClip.zoom + (e.deltaY < 0 ? 5 : -5)));
            updateActiveClip({ zoom: next });
          }}
          className="rounded-2xl border border-[var(--edge)] bg-[#0c0c0e] flex items-center justify-center min-h-[340px] lg:h-[54vh] p-3 overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              dragRef.current = { startX: e.clientX, startY: e.clientY, origX: activeClip.xPct, origY: activeClip.yPct };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current || !canvasRef.current) return;
              const r = canvasRef.current.getBoundingClientRect();
              const dxPct = ((e.clientX - dragRef.current.startX) / (r.width || 1)) * 100;
              const dyPct = ((e.clientY - dragRef.current.startY) / (r.height || 1)) * 100;
              updateActiveClip({
                xPct: Math.round(dragRef.current.origX + dxPct),
                yPct: Math.round(dragRef.current.origY + dyPct),
              });
            }}
            onPointerUp={() => (dragRef.current = null)}
            onPointerLeave={() => (dragRef.current = null)}
            className="max-w-full max-h-full rounded-lg shadow-2xl cursor-grab active:cursor-grabbing"
          />
        </div>
      </div>

      {/* True Multi-Track NLE Timeline (Ruler + V1 + T1 + A1 + Global Playhead) */}
      <div className="p-3 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={togglePlay} className="btn-primary px-3.5 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5">
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />} {playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" onClick={splitAtPlayhead} className="btn-paper px-2.5 py-1.5 rounded-lg bg-[var(--surface)] font-semibold inline-flex items-center gap-1"><Scissors className="w-3.5 h-3.5" /> Split</button>
            <button type="button" onClick={() => replaceInputRef.current?.click()} className="btn-paper px-2.5 py-1.5 rounded-lg bg-[var(--surface)] font-semibold inline-flex items-center gap-1"><Upload className="w-3.5 h-3.5" /> Replace</button>
            <button type="button" onClick={addKeyframeAtPlayhead} className="btn-paper px-2.5 py-1.5 rounded-lg bg-[var(--surface)] font-semibold inline-flex items-center gap-1"><Diamond className="w-3.5 h-3.5 text-amber-400" /> Keyframe</button>
            <button type="button" disabled={clips.length <= 1} onClick={deleteActiveClip} className="btn-paper px-2.5 py-1.5 rounded-lg bg-[var(--surface)] font-semibold text-rose-500 disabled:opacity-35 inline-flex items-center gap-1"><Trash2 className="w-3.5 h-3.5" /> Delete</button>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px]">
            <NumericSlider
              compact
              label="Timeline Zoom"
              value={timelineZoom}
              min={1}
              max={3}
              step={0.25}
              unit="x"
              onChange={setTimelineZoom}
              className="w-48"
            />
            <span className="font-bold">{fmtTime(playheadGlobal)} / {fmtTime(totalTimelineDur)}</span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--edge-strong)] bg-[#0c0c0e] p-2">
          <div style={{ width: `${timelineZoom * 100}%` }} className="relative space-y-1.5 min-w-full">
            {/* Time Ruler */}
            <div
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const gTime = Math.max(0, Math.min(totalTimelineDur, ((e.clientX - r.left) / r.width) * totalTimelineDur));
                let acc = 0;
                for (let i = 0; i < clips.length; i++) {
                  const len = Math.max(0.2, clips[i].trimEnd - clips[i].trimStart);
                  if (gTime <= acc + len || i === clips.length - 1) {
                    setActiveClipIdx(i);
                    const localT = clips[i].trimStart + (gTime - acc);
                    setClipTime(localT);
                    if (videoRef.current) videoRef.current.currentTime = localT;
                    break;
                  }
                  acc += len;
                }
              }}
              className="flex justify-between text-[9px] font-mono text-white/60 border-b border-white/10 pb-1 cursor-pointer select-none"
            >
              {Array.from({ length: 9 }, (_, i) => (
                <span key={i}>{((i / 8) * totalTimelineDur).toFixed(1)}s</span>
              ))}
            </div>

            {/* V1 Video Track */}
            <div className="flex items-center gap-1 h-12">
              {clips.map((cl, idx) => {
                const len = Math.max(0.2, cl.trimEnd - cl.trimStart);
                const wPct = (len / totalTimelineDur) * 100;
                return (
                  <div
                    key={cl.id}
                    onClick={() => { setPlaying(false); setActiveClipIdx(idx); setClipTime(cl.trimStart); }}
                    style={{ width: `${wPct}%` }}
                    className={`relative h-full rounded-lg border px-2 py-1 flex items-center justify-between gap-1 cursor-pointer overflow-hidden ${
                      idx === activeClipIdx ? 'border-[var(--brand-accent)] bg-indigo-950/70 text-white' : 'border-white/15 bg-white/5 text-white/80'
                    }`}
                  >
                    <span className="truncate font-semibold text-[10px]">{idx + 1}. {cl.name}</span>
                    <button
                      type="button"
                      title={cl.muted ? 'Unmute clip' : 'Mute clip'}
                      onClick={(e) => {
                        e.stopPropagation();
                        setClips((p) => p.map((x, i) => (i === idx ? { ...x, muted: !x.muted } : x)));
                      }}
                      className={`p-1 rounded ${cl.muted ? 'bg-rose-500/30 text-rose-300' : 'bg-white/10 text-white/90'}`}
                    >
                      {cl.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                    </button>
                    {cl.keyframes.map((k) => (
                      <span
                        key={k.id}
                        style={{ left: `${((k.time - cl.trimStart) / len) * 100}%` }}
                        className="absolute bottom-0.5 text-[10px] text-amber-400 pointer-events-none"
                      >
                        ◆
                      </span>
                    ))}
                  </div>
                );
              })}
            </div>

            {/* T1 Overlays Track */}
            {overlays.length > 0 && (
              <div className="relative h-6 rounded bg-white/5 border border-white/10">
                {overlays.map((ov) => (
                  <div
                    key={ov.id}
                    style={{
                      left: `${(ov.start / totalTimelineDur) * 100}%`,
                      width: `${Math.max(4, ((ov.end - ov.start) / totalTimelineDur) * 100)}%`,
                    }}
                    className="absolute inset-y-0.5 rounded bg-amber-400/25 border border-amber-400/60 px-1.5 text-[10px] text-amber-200 truncate flex items-center"
                  >
                    T: {ov.text}
                  </div>
                ))}
              </div>
            )}

            {/* A1 Audio Tracks */}
            {audioTracks.map((tr) => (
              <div key={tr.id} className="relative h-6 rounded bg-emerald-950/50 border border-emerald-700/60 px-2 flex items-center justify-between text-[10px] text-emerald-200">
                <span className="truncate">♪ {tr.name}</span>
                <span>{tr.muted ? 'MUTED' : `${tr.volume}%`}</span>
              </div>
            ))}

            {/* Global Playhead */}
            <div style={{ left: `${playPct}%` }} className="absolute top-0 bottom-0 w-0.5 bg-rose-500 pointer-events-none">
              <div className="w-2.5 h-2.5 -ml-1 rounded-full bg-rose-500" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
