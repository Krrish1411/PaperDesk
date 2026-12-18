import { useEffect, useRef, useState } from 'react';
import { Download, Mic, Monitor, Square, Video, X } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import {
  buildExtractAudioArgs,
  buildVideoCompressArgs,
  buildVideoConvertArgs,
  buildVideoMuteArgs,
  buildVideoTrimArgs,
  formatBytes,
  runFFmpegJob,
  summarizeSizeChange,
  terminateFFmpeg,
  type AudioFormatOption,
  type MaxHeightOption,
  type VideoFormatOption,
} from '../lib/ffmpegEngine';
import { CustomSelect } from '../components/CustomSelect';
import { NumericSlider } from '../components/NumericSlider';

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

interface ProcessedResult {
  blob: Blob;
  url: string;
  filename: string;
  kind: 'video' | 'audio' | 'image';
  width?: number;
  height?: number;
}

export default function MediaStudioTools({ mode, initialFile }: { mode: MediaMode; initialFile?: File | null }) {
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
  const [crf, setCrf] = useState(28);
  const [maxHeight, setMaxHeight] = useState<MaxHeightOption>('original');
  const [videoFormat, setVideoFormat] = useState<VideoFormatOption>('mp4');
  const [audioFormat, setAudioFormat] = useState<AudioFormatOption>('mp3');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [inputDims, setInputDims] = useState<{ width: number; height: number } | null>(null);
  const [result, setResult] = useState<ProcessedResult | null>(null);
  const cancelledRef = useRef(false);

  // Subtitles
  const [srtText, setSrtText] = useState('1\n00:00:01,000 --> 00:00:04,000\nWelcome to PaperDesk!\n\n2\n00:00:05,000 --> 00:00:08,500\nZero server uploads.');
  const [shiftMs, setShiftMs] = useState(1500);

  useEffect(() => {
    return () => {
      if (result?.url) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  const probeVideoDimensions = (blobOrFile: Blob): Promise<{ width: number; height: number } | null> =>
    new Promise((resolve) => {
      const url = URL.createObjectURL(blobOrFile);
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => {
        const dims = v.videoWidth && v.videoHeight ? { width: v.videoWidth, height: v.videoHeight } : null;
        URL.revokeObjectURL(url);
        resolve(dims);
      };
      v.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      v.src = url;
    });

  const startCapture = async (screen: boolean) => {
    setErrorMsg('');
    try {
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
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not access recording device.');
    }
  };

  const stopCapture = () => {
    recorderRef.current?.stop();
  };

  useEffect(() => {
    return () => {
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const cancelJob = () => {
    cancelledRef.current = true;
    terminateFFmpeg();
    setBusy(false);
    setProgress(0);
    setMsg('');
    setErrorMsg('Cancelled.');
  };

  useEffect(() => {
    if (initialFile) {
      if (mode === 'audio-merge') setMediaFiles((prev) => (prev.length === 0 ? [initialFile] : prev));
      else void handleFileSelect(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile, mode]);

  const handleFileSelect = async (file: File) => {
    setMediaFile(file);
    setResult(null);
    setMsg('');
    setErrorMsg('');
    setInputDims(null);
    if (file.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|avi)$/i.test(file.name)) {
      const dims = await probeVideoDimensions(file);
      if (dims) setInputDims(dims);
    }
  };

  const processAudioWav = async () => {
    if (!mediaFile && mediaFiles.length === 0) return;
    setBusy(true);
    setMsg('');
    setErrorMsg('');
    setResult(null);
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
        const wav = encodeWav(out);
        setResult({ blob: wav, url: URL.createObjectURL(wav), filename: 'merged_audio.wav', kind: 'audio' });
        setMsg('Merged audio tracks to WAV. Preview and download below.');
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
          const wav = encodeWav(out);
          setResult({ blob: wav, url: URL.createObjectURL(wav), filename: 'trimmed_audio.wav', kind: 'audio' });
          setMsg('Trimmed audio ready (WAV).');
        } else {
          const wav = encodeWav(buf);
          setResult({
            blob: wav,
            url: URL.createObjectURL(wav),
            filename: mediaFile.name.replace(/\.[^.]+$/, '.wav'),
            kind: 'audio',
          });
          setMsg('Converted audio ready (lossless WAV).');
        }
      }
      await ctx.close();
    } catch {
      setErrorMsg('Browser could not decode this audio codec directly. Try a WAV, MP3, or M4A file.');
    } finally {
      setBusy(false);
    }
  };

  const processExtractAudioFFmpeg = async () => {
    if (!mediaFile) return;
    cancelledRef.current = false;
    setBusy(true);
    setProgress(0);
    setMsg('');
    setErrorMsg('');
    setResult(null);
    try {
      const outputName = `extracted.${audioFormat}`;
      const mimeMap: Record<AudioFormatOption, string> = {
        mp3: 'audio/mpeg',
        wav: 'audio/wav',
        m4a: 'audio/mp4',
      };
      const blob = await runFFmpegJob({
        inputFile: mediaFile,
        outputName,
        outputMime: mimeMap[audioFormat],
        args: buildExtractAudioArgs({ inputName: '__INPUT__', outputName, format: audioFormat }),
        onProgress: (r) => setProgress(Math.round(r * 100)),
        onStatus: (s) => setMsg(s),
      });
      if (cancelledRef.current) return;
      setResult({
        blob,
        url: URL.createObjectURL(blob),
        filename: mediaFile.name.replace(/\.[^.]+$/, `.${audioFormat}`),
        kind: 'audio',
      });
      setMsg(`Extracted ${audioFormat.toUpperCase()} audio (${formatBytes(blob.size)}).`);
    } catch (err) {
      if (!cancelledRef.current) {
        setErrorMsg(err instanceof Error ? err.message : 'Audio extraction failed.');
      }
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  const processVideo = async () => {
    if (!mediaFile) return;
    cancelledRef.current = false;
    setBusy(true);
    setProgress(0);
    setMsg('');
    setErrorMsg('');
    setResult(null);

    try {
      if (mode === 'video-gif') {
        setMsg('Encoding animated GIF locally...');
        const video = document.createElement('video');
        const srcUrl = URL.createObjectURL(mediaFile);
        video.src = srcUrl;
        video.muted = true;
        await new Promise<void>((res, rej) => {
          video.onloadedmetadata = () => res();
          video.onerror = () => rej(new Error('Could not read video metadata.'));
        });

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(2, Math.floor(video.videoWidth * 0.5));
        canvas.height = Math.max(2, Math.floor(video.videoHeight * 0.5));
        const ctx = canvas.getContext('2d')!;
        const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
        const gif = GIFEncoder();
        const fps = 8;
        const duration = Math.min(video.duration || 5, 8);
        const totalFrames = Math.max(2, Math.floor(duration * fps));
        for (let f = 0; f < totalFrames; f++) {
          if (cancelledRef.current) {
            URL.revokeObjectURL(srcUrl);
            return;
          }
          video.currentTime = (f / totalFrames) * duration;
          await new Promise<void>((res) => {
            video.onseeked = () => res();
          });
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const palette = quantize(data, 128);
          const index = applyPalette(data, palette);
          gif.writeFrame(index, canvas.width, canvas.height, { palette, delay: Math.round(1000 / fps) });
          setProgress(Math.round(((f + 1) / totalFrames) * 100));
        }
        URL.revokeObjectURL(srcUrl);
        gif.finish();
        const gifBlob = new Blob([new Uint8Array(gif.bytes())], { type: 'image/gif' });
        setResult({
          blob: gifBlob,
          url: URL.createObjectURL(gifBlob),
          filename: mediaFile.name.replace(/\.[^.]+$/, '.gif'),
          kind: 'image',
          width: canvas.width,
          height: canvas.height,
        });
        setMsg(`Encoded ${totalFrames}-frame GIF (${canvas.width}×${canvas.height}).`);
        return;
      }

      const ext = mode === 'video-convert' ? videoFormat : 'mp4';
      const outMime = ext === 'webm' ? 'video/webm' : 'video/mp4';
      const outputName = `output.${ext}`;
      const args =
        mode === 'video-compress'
          ? buildVideoCompressArgs({ inputName: '__INPUT__', outputName, crf, maxHeight })
          : mode === 'video-trim'
          ? buildVideoTrimArgs({ inputName: '__INPUT__', outputName, startSec: trimStart, endSec: trimEnd })
          : mode === 'video-mute'
          ? buildVideoMuteArgs({ inputName: '__INPUT__', outputName })
          : buildVideoConvertArgs({ inputName: '__INPUT__', outputName, format: videoFormat });

      const outBlob = await runFFmpegJob({
        inputFile: mediaFile,
        outputName,
        outputMime: outMime,
        args,
        onProgress: (r) => setProgress(Math.round(r * 100)),
        onStatus: (s) => setMsg(s),
      });
      if (cancelledRef.current) return;

      const dims = await probeVideoDimensions(outBlob);
      setResult({
        blob: outBlob,
        url: URL.createObjectURL(outBlob),
        filename: mediaFile.name.replace(/\.[^.]+$/, `_${mode}.${ext}`),
        kind: 'video',
        width: dims?.width,
        height: dims?.height,
      });
      setMsg('Ready — review resolution and file size below before downloading.');
    } catch (err) {
      if (!cancelledRef.current) {
        setErrorMsg(err instanceof Error ? err.message : 'Video processing failed.');
      }
    } finally {
      setBusy(false);
      setProgress(0);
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
            <button onClick={stopCapture} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--ink)] text-[var(--paper)] font-semibold">
              <Square className="w-4 h-4 text-rose-400" /> Stop Recording
            </button>
          )}
        </div>
        {errorMsg && <p className="text-rose-500 font-medium">{errorMsg}</p>}
        {recordedUrl && (
          <div className="space-y-3">
            {isScreen ? <video controls src={recordedUrl} className="max-h-72 rounded-xl border border-[var(--edge)]" /> : <audio controls src={recordedUrl} />}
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
          <input type="number" value={shiftMs} onChange={(e) => setShiftMs(Number(e.target.value))} className="w-28 rounded-xl border border-[var(--edge)] bg-[var(--surface)] px-3 py-1.5" />
          <button onClick={shiftAll} className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-medium">Shift Timestamps (ms)</button>
          <button onClick={toVtt} className="px-3.5 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)]">SRT → VTT</button>
        </div>
        <textarea rows={9} value={srtText} onChange={(e) => setSrtText(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
      </div>
    );
  }

  const isExtractAudio = mode === 'extract-audio';
  const isAudioConvert = mode === 'audio-convert';
  const isWavAudioMode = mode === 'audio-trim' || mode === 'audio-merge' || (isAudioConvert && audioFormat === 'wav');
  const sizeSummary = mediaFile && result ? summarizeSizeChange(mediaFile.size, result.blob.size) : null;

  const handleAction = () => {
    if (isExtractAudio || (isAudioConvert && audioFormat !== 'wav')) return processExtractAudioFFmpeg();
    if (isWavAudioMode) return processAudioWav();
    return processVideo();
  };

  return (
    <div className="space-y-4 text-xs">
      <label className="flex flex-col items-center justify-center border-2 border-dashed border-[var(--edge-strong)] rounded-2xl p-6 cursor-pointer hover:border-indigo-500 transition bg-[var(--paper-2)]">
        <Video className="w-6 h-6 text-purple-400 mb-1.5" />
        <span className="text-sm font-medium">
          {mode === 'audio-merge'
            ? mediaFiles.length ? `${mediaFiles.length} audio files selected` : 'Select multiple audio files to merge'
            : mediaFile
            ? `${mediaFile.name} (${formatBytes(mediaFile.size)}${inputDims ? ` · ${inputDims.width}×${inputDims.height}` : ''})`
            : 'Select local video or audio file'}
        </span>
        <input
          type="file"
          accept={(isWavAudioMode || isAudioConvert) ? 'audio/*,video/*' : 'video/*'}
          multiple={mode === 'audio-merge'}
          className="hidden"
          onChange={(e) => {
            if (mode === 'audio-merge' && e.target.files) setMediaFiles(Array.from(e.target.files));
            else if (e.target.files?.[0]) handleFileSelect(e.target.files[0]);
          }}
        />
      </label>

      {mode === 'video-compress' && (
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span>Resolution:</span>
            <CustomSelect
              size="sm"
              value={String(maxHeight)}
              onChange={(v) => setMaxHeight(v === 'original' ? 'original' : (Number(v) as MaxHeightOption))}
              aria-label="Video Resolution"
              options={[
                { value: 'original', label: `Keep Original${inputDims ? ` (${inputDims.width}×${inputDims.height})` : ''}` },
                { value: '1080', label: 'Max 1080p' },
                { value: '720', label: 'Max 720p' },
                { value: '480', label: 'Max 480p' },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <NumericSlider
              compact
              label="Quality (CRF)"
              value={crf}
              min={18}
              max={38}
              step={1}
              onChange={setCrf}
              className="w-56"
            />
            <span className="text-[var(--ink-3)]">{crf <= 23 ? 'High' : crf <= 30 ? 'Balanced' : 'Smaller'}</span>
          </div>
          <span className="text-[var(--ink-3)]">Audio track is preserved (AAC 128k).</span>
        </div>
      )}

      {mode === 'video-convert' && (
        <div className="flex items-center gap-2">
          <span>Output format:</span>
          <CustomSelect
            size="sm"
            value={videoFormat}
            onChange={(v) => setVideoFormat(v as VideoFormatOption)}
            aria-label="Output format"
            options={[
              { value: 'mp4', label: 'MP4 (H.264 + AAC)' },
              { value: 'webm', label: 'WebM (VP8 + Vorbis)' },
            ]}
          />
        </div>
      )}

      {(mode === 'extract-audio' || mode === 'audio-convert') && (
        <div className="flex items-center gap-2">
          <span>Audio format:</span>
          <CustomSelect
            size="sm"
            value={audioFormat}
            onChange={(v) => setAudioFormat(v as AudioFormatOption)}
            aria-label="Audio format"
            options={[
              { value: 'mp3', label: 'MP3 (192k)' },
              { value: 'm4a', label: 'M4A / AAC (192k)' },
              { value: 'wav', label: 'WAV (lossless)' },
            ]}
          />
        </div>
      )}

      {(mode === 'video-trim' || mode === 'audio-trim') && (
        <div className="flex items-center gap-3">
          <label>Start (s): <input type="number" min={0} value={trimStart} onChange={(e) => setTrimStart(Number(e.target.value))} className="w-20 rounded border border-[var(--edge)] bg-[var(--surface)] px-2 py-1" /></label>
          <label>End (s): <input type="number" min={0} value={trimEnd} onChange={(e) => setTrimEnd(Number(e.target.value))} className="w-20 rounded border border-[var(--edge)] bg-[var(--surface)] px-2 py-1" /></label>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          disabled={busy || (mode === 'audio-merge' ? mediaFiles.length < 2 : !mediaFile)}
          onClick={handleAction}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium disabled:opacity-40"
        >
          {busy
            ? `Processing${progress > 0 ? ` (${progress}%)` : '...'}`
            : isExtractAudio
            ? `Extract ${audioFormat.toUpperCase()} Audio`
            : isAudioConvert
            ? `Convert to ${audioFormat.toUpperCase()}`
            : isWavAudioMode
            ? 'Process & Preview WAV'
            : mode === 'video-compress'
            ? 'Compress Video'
            : mode === 'video-mute'
            ? 'Mute Video (Lossless)'
            : mode === 'video-trim'
            ? 'Trim Video (Lossless)'
            : mode === 'video-gif'
            ? 'Convert to GIF'
            : `Convert to ${videoFormat.toUpperCase()}`}
        </button>

        {busy && !isWavAudioMode && (
          <button onClick={cancelJob} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-medium">
            <X className="w-3.5 h-3.5" /> Cancel
          </button>
        )}
      </div>

      {busy && progress > 0 && (
        <div className="w-full max-w-md h-2 rounded-full bg-[var(--edge)] overflow-hidden">
          <div className="h-full bg-indigo-600 transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}

      {msg && <p className="text-emerald-600 dark:text-emerald-400 font-medium">{msg}</p>}
      {errorMsg && <p className="text-rose-500 font-medium">{errorMsg}</p>}

      {result && (
        <div className="space-y-3 rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[var(--ink-2)]">
            {sizeSummary && (
              <span>
                Size: <strong>{formatBytes(sizeSummary.inputBytes)}</strong> → <strong>{formatBytes(sizeSummary.outputBytes)}</strong>{' '}
                ({sizeSummary.deltaPct > 0 ? `+${sizeSummary.deltaPct}%` : `${sizeSummary.deltaPct}%`})
              </span>
            )}
            {result.width && result.height && (
              <span>
                Resolution: <strong>{result.width}×{result.height}</strong>
                {inputDims ? ` (was ${inputDims.width}×${inputDims.height})` : ''}
              </span>
            )}
          </div>

          {mode === 'video-compress' && sizeSummary && !sizeSummary.isSmaller && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-700 dark:text-amber-300">
              Output is <strong>not smaller</strong> than the original file. Try raising CRF (e.g. 32) or selecting a lower resolution — or keep your original file.
            </div>
          )}

          {result.kind === 'video' && <video controls src={result.url} className="max-h-72 rounded-xl border border-[var(--edge)]" />}
          {result.kind === 'audio' && <audio controls src={result.url} className="w-full max-w-md" />}
          {result.kind === 'image' && <img src={result.url} alt="Processed" className="max-h-72 rounded-xl border border-[var(--edge)]" />}

          <button
            onClick={() => triggerDownload(result.blob, result.filename)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium"
          >
            <Download className="w-4 h-4" /> Download {result.filename}
          </button>
        </div>
      )}
    </div>
  );
}
