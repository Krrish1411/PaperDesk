import { useRef, useState } from 'react';
import { Download, Mic, Monitor, Square, Video } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';

export type MediaMode =
  | 'video-trim'
  | 'video-compress'
  | 'video-convert'
  | 'video-gif'
  | 'extract-audio'
  | 'video-mute'
  | 'audio-trim'
  | 'audio-convert'
  | 'audio-merge'
  | 'screen-rec'
  | 'voice-rec'
  | 'subtitles';

function encodeWav(audioBuf: AudioBuffer): Blob {
  const numCh = audioBuf.numberOfChannels;
  const len = audioBuf.length * numCh * 2;
  const buf = new ArrayBuffer(44 + len);
  const view = new DataView(buf);
  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + len, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numCh, true);
  view.setUint32(24, audioBuf.sampleRate, true);
  view.setUint32(28, audioBuf.sampleRate * numCh * 2, true);
  view.setUint16(32, numCh * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, len, true);

  let offset = 44;
  for (let i = 0; i < audioBuf.length; i++) {
    for (let ch = 0; ch < numCh; ch++) {
      const sample = Math.max(-1, Math.min(1, audioBuf.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([buf], { type: 'audio/wav' });
}

export default function MediaStudioTools({ mode }: { mode: MediaMode }) {
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState('');
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Audio / Video file tools
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(10);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // Subtitles
  const [srtText, setSrtText] = useState('1\n00:00:01,000 --> 00:00:04,000\nWelcome to PaperDesk!\n\n2\n00:00:05,000 --> 00:00:08,500\nZero server uploads.');
  const [shiftMs, setShiftMs] = useState(1500);

  const startCapture = async (screen: boolean) => {
    const stream = screen
      ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
      : await navigator.mediaDevices.getUserMedia({ audio: true });
    chunksRef.current = [];
    const rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: screen ? 'video/webm' : 'audio/webm' });
      setRecordedBlob(blob);
      setRecordedUrl(URL.createObjectURL(blob));
      stream.getTracks().forEach((t) => t.stop());
      setRecording(false);
    };
    recorderRef.current = rec;
    rec.start();
    setRecording(true);
  };

  const stopCapture = () => {
    recorderRef.current?.stop();
  };

  const processAudioWav = async () => {
    if (!mediaFile && mediaFiles.length === 0) return;
    setBusy(true);
    setMsg('');
    try {
      const ctx = new AudioContext();
      if (mode === 'audio-merge' && mediaFiles.length > 1) {
        const decoded = await Promise.all(mediaFiles.map(async (f) => ctx.decodeAudioData(await f.arrayBuffer())));
        const sr = decoded[0].sampleRate;
        const ch = decoded[0].numberOfChannels;
        const totalLen = decoded.reduce((a, b) => a + b.length, 0);
        const out = ctx.createBuffer(ch, totalLen, sr);
        let offset = 0;
        for (const buf of decoded) {
          for (let c = 0; c < ch; c++) {
            out.getChannelData(c).set(buf.getChannelData(Math.min(c, buf.numberOfChannels - 1)), offset);
          }
          offset += buf.length;
        }
        triggerDownload(encodeWav(out), 'merged_audio.wav');
        setMsg('Merged audio tracks to WAV!');
      } else if (mediaFile) {
        const buf = await ctx.decodeAudioData(await mediaFile.arrayBuffer());
        if (mode === 'audio-trim') {
          const sIdx = Math.max(0, Math.floor(trimStart * buf.sampleRate));
          const eIdx = Math.min(buf.length, Math.floor(trimEnd * buf.sampleRate));
          const sliceLen = Math.max(1, eIdx - sIdx);
          const out = ctx.createBuffer(buf.numberOfChannels, sliceLen, buf.sampleRate);
          for (let c = 0; c < buf.numberOfChannels; c++) {
            out.getChannelData(c).set(buf.getChannelData(c).subarray(sIdx, eIdx));
          }
          triggerDownload(encodeWav(out), 'trimmed_audio.wav');
          setMsg('Exported trimmed WAV!');
        } else {
          triggerDownload(encodeWav(buf), mediaFile.name.replace(/\.\w+$/, '.wav'));
          setMsg('Extracted / converted to lossless WAV!');
        }
      }
      await ctx.close();
    } catch {
      setMsg('Browser could not decode this media codec directly.');
    } finally {
      setBusy(false);
    }
  };

  const processVideoBrowser = async () => {
    if (!mediaFile) return;
    setBusy(true);
    setMsg('Recording browser canvas/video stream locally...');
    try {
      const video = document.createElement('video');
      video.src = URL.createObjectURL(mediaFile);
      video.muted = mode === 'video-mute' || mode === 'video-gif';
      await new Promise<void>((res) => {
        video.onloadedmetadata = () => res();
      });

      const canvas = document.createElement('canvas');
      const scale = mode === 'video-compress' ? 0.65 : mode === 'video-gif' ? 0.5 : 1;
      canvas.width = Math.max(2, Math.floor(video.videoWidth * scale));
      canvas.height = Math.max(2, Math.floor(video.videoHeight * scale));
      const ctx = canvas.getContext('2d')!;

      if (mode === 'video-gif') {
        const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
        const gif = GIFEncoder();
        const fps = 8;
        const duration = Math.min(video.duration || 5, 8);
        const totalFrames = Math.max(2, Math.floor(duration * fps));
        for (let f = 0; f < totalFrames; f++) {
          video.currentTime = (f / totalFrames) * duration;
          await new Promise<void>((res) => {
            video.onseeked = () => res();
          });
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const palette = quantize(data, 128);
          const index = applyPalette(data, palette);
          gif.writeFrame(index, canvas.width, canvas.height, { palette, delay: Math.round(1000 / fps) });
        }
        gif.finish();
        const gifBlob = new Blob([new Uint8Array(gif.bytes())], { type: 'image/gif' });
        triggerDownload(gifBlob, mediaFile.name.replace(/\.\w+$/, '.gif'));
        setMsg(`Encoded ${totalFrames}-frame animated GIF!`);
        return;
      }

      const stream = canvas.captureStream(24);
      const rec = new MediaRecorder(stream, {
        mimeType: 'video/webm',
        videoBitsPerSecond: mode === 'video-compress' ? 750_000 : 2_200_000,
      });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);

      const startSec = mode === 'video-trim' ? trimStart : 0;
      const endSec = mode === 'video-trim' ? Math.min(video.duration, trimEnd) : video.duration;
      video.currentTime = startSec;

      await new Promise<void>((res) => {
        video.onseeked = () => res();
      });

      rec.start();
      video.play();

      const pump = () => {
        if (video.paused || video.ended || video.currentTime >= endSec) {
          video.pause();
          rec.stop();
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        requestAnimationFrame(pump);
      };
      requestAnimationFrame(pump);

      await new Promise<void>((res) => {
        rec.onstop = () => res();
      });
      const out = new Blob(chunks, { type: 'video/webm' });
      triggerDownload(out, mediaFile.name.replace(/\.\w+$/, `_${mode}.webm`));
      setMsg('Processed & downloaded WebM video!');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'screen-rec' || mode === 'voice-rec') {
    const isScreen = mode === 'screen-rec';
    return (
      <div className="space-y-4 text-xs">
        <div className="flex gap-3">
          {!recording ? (
            <button onClick={() => startCapture(isScreen)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold">
              {isScreen ? <Monitor className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {isScreen ? 'Start Screen Capture' : 'Start Mic Recording'}
            </button>
          ) : (
            <button onClick={stopCapture} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 text-white font-semibold">
              <Square className="w-4 h-4 text-rose-400" /> Stop Recording
            </button>
          )}
        </div>
        {recordedUrl && (
          <div className="space-y-3">
            {isScreen ? <video controls src={recordedUrl} className="max-h-72 rounded-xl border" /> : <audio controls src={recordedUrl} />}
            <button onClick={() => recordedBlob && triggerDownload(recordedBlob, isScreen ? 'screen.webm' : 'voice.webm')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium">
              <Download className="w-4 h-4" /> Download Recording
            </button>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'subtitles') {
    const toVtt = () => setSrtText((s) => 'WEBVTT\n\n' + s.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2'));
    const shiftAll = () => {
      const fmt = (ms: number) => {
        const clamped = Math.max(0, ms);
        const h = String(Math.floor(clamped / 3600000)).padStart(2, '0');
        const m = String(Math.floor((clamped % 3600000) / 60000)).padStart(2, '0');
        const s = String(Math.floor((clamped % 60000) / 1000)).padStart(2, '0');
        const rem = String(clamped % 1000).padStart(3, '0');
        return `${h}:${m}:${s},${rem}`;
      };
      setSrtText((txt) =>
        txt.replace(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/g, (_, hh, mm, ss, ms) => {
          const total = ((+hh * 60 + +mm) * 60 + +ss) * 1000 + +ms + shiftMs;
          return fmt(total);
        }),
      );
    };
    return (
      <div className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <input type="number" value={shiftMs} onChange={(e) => setShiftMs(Number(e.target.value))} className="w-28 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5" />
          <button onClick={shiftAll} className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-medium">Shift Timestamps (ms)</button>
          <button onClick={toVtt} className="px-3.5 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700">SRT → VTT</button>
        </div>
        <textarea rows={9} value={srtText} onChange={(e) => setSrtText(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
      </div>
    );
  }

  const isAudioMode = mode === 'extract-audio' || mode === 'audio-trim' || mode === 'audio-convert' || mode === 'audio-merge';

  return (
    <div className="space-y-4 text-xs">
      <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl p-6 cursor-pointer">
        <Video className="w-6 h-6 text-purple-400 mb-1.5" />
        <span className="text-sm font-medium">
          {mode === 'audio-merge'
            ? mediaFiles.length ? `${mediaFiles.length} audio files selected` : 'Select multiple audio files to merge'
            : mediaFile ? mediaFile.name : 'Select local video or audio file'}
        </span>
        <input
          type="file"
          accept={isAudioMode ? 'audio/*,video/*' : 'video/*'}
          multiple={mode === 'audio-merge'}
          className="hidden"
          onChange={(e) => {
            if (mode === 'audio-merge' && e.target.files) setMediaFiles(Array.from(e.target.files));
            else if (e.target.files?.[0]) setMediaFile(e.target.files[0]);
          }}
        />
      </label>

      {(mode === 'video-trim' || mode === 'audio-trim') && (
        <div className="flex items-center gap-3">
          <label>Start (s): <input type="number" value={trimStart} onChange={(e) => setTrimStart(Number(e.target.value))} className="w-20 rounded border px-2 py-1" /></label>
          <label>End (s): <input type="number" value={trimEnd} onChange={(e) => setTrimEnd(Number(e.target.value))} className="w-20 rounded border px-2 py-1" /></label>
        </div>
      )}

      <button
        disabled={busy || (mode === 'audio-merge' ? mediaFiles.length < 2 : !mediaFile)}
        onClick={isAudioMode ? processAudioWav : processVideoBrowser}
        className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40"
      >
        {busy ? 'Processing...' : isAudioMode ? 'Process & Export WAV' : 'Process & Export Video (WebM)'}
      </button>

      {msg && <p className="text-emerald-500 font-medium">{msg}</p>}
    </div>
  );
}
