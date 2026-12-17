/**
 * Lazy-loaded single-threaded ffmpeg.wasm wrapper for GitHub Pages (no COOP/COEP headers required).
 * Core JS/WASM assets are served from `<BASE_URL>ffmpeg/` and copied at build time from
 * `node_modules/@ffmpeg/core/dist/esm/`.
 */

import { resolveRootAsset } from './assetUrl';

export type MaxHeightOption = 'original' | 1080 | 720 | 480;
export type VideoFormatOption = 'mp4' | 'webm';
export type AudioFormatOption = 'mp3' | 'wav' | 'm4a';

export interface SizeSummary {
  inputBytes: number;
  outputBytes: number;
  deltaBytes: number;
  deltaPct: number;
  isSmaller: boolean;
}

export function summarizeSizeChange(inputBytes: number, outputBytes: number): SizeSummary {
  const deltaBytes = outputBytes - inputBytes;
  const deltaPct = inputBytes > 0 ? Math.round((deltaBytes / inputBytes) * 100) : 0;
  return {
    inputBytes,
    outputBytes,
    deltaBytes,
    deltaPct,
    isSmaller: outputBytes < inputBytes,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildVideoCompressArgs(opts: {
  inputName: string;
  outputName: string;
  crf: number;
  maxHeight: MaxHeightOption;
}): string[] {
  const args = ['-i', opts.inputName];
  if (opts.maxHeight !== 'original') {
    args.push('-vf', `scale=-2:'min(${opts.maxHeight},ih)'`);
  }
  args.push(
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    String(opts.crf),
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    opts.outputName
  );
  return args;
}

export function buildVideoTrimArgs(opts: {
  inputName: string;
  outputName: string;
  startSec: number;
  endSec: number;
}): string[] {
  const start = Math.max(0, opts.startSec);
  const end = Math.max(start + 0.1, opts.endSec);
  return ['-ss', String(start), '-to', String(end), '-i', opts.inputName, '-c', 'copy', opts.outputName];
}

export function buildVideoConvertArgs(opts: {
  inputName: string;
  outputName: string;
  format: VideoFormatOption;
}): string[] {
  if (opts.format === 'webm') {
    return [
      '-i',
      opts.inputName,
      '-c:v',
      'libvpx',
      '-b:v',
      '1500k',
      '-c:a',
      'libvorbis',
      opts.outputName,
    ];
  }
  return [
    '-i',
    opts.inputName,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    opts.outputName,
  ];
}

export function buildVideoMuteArgs(opts: { inputName: string; outputName: string }): string[] {
  return ['-i', opts.inputName, '-c:v', 'copy', '-an', opts.outputName];
}

export function buildExtractAudioArgs(opts: {
  inputName: string;
  outputName: string;
  format: AudioFormatOption;
}): string[] {
  if (opts.format === 'wav') {
    return ['-i', opts.inputName, '-vn', '-c:a', 'pcm_s16le', opts.outputName];
  }
  if (opts.format === 'm4a') {
    return ['-i', opts.inputName, '-vn', '-c:a', 'aac', '-b:a', '192k', opts.outputName];
  }
  return ['-i', opts.inputName, '-vn', '-c:a', 'libmp3lame', '-b:a', '192k', opts.outputName];
}

type FFmpegInstance = import('@ffmpeg/ffmpeg').FFmpeg;

let ffmpegInstance: FFmpegInstance | null = null;
let loadPromise: Promise<FFmpegInstance> | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
const IDLE_TERMINATE_MS = 180_000;

function resolveFfmpegAssetUrl(filename: string): string {
  return resolveRootAsset(`ffmpeg/${filename}`);
}

export async function getFFmpeg(): Promise<FFmpegInstance> {
  if (ffmpegInstance) {
    return ffmpegInstance;
  }

  if (!loadPromise) {
    loadPromise = (async () => {
      const { FFmpeg } = await import('@ffmpeg/ffmpeg');
      const instance = new FFmpeg();
      await instance.load({
        coreURL: resolveFfmpegAssetUrl('ffmpeg-core.js'),
        wasmURL: resolveFfmpegAssetUrl('ffmpeg-core.wasm'),
      });
      ffmpegInstance = instance;
      return instance;
    })().catch((err) => {
      loadPromise = null;
      throw err;
    });
  }

  return loadPromise;
}

export function terminateFFmpeg(): void {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  if (ffmpegInstance) {
    try {
      ffmpegInstance.terminate();
    } catch {
      // ignore termination errors
    }
    ffmpegInstance = null;
  }
  loadPromise = null;
}

export async function runFFmpegJob(opts: {
  inputFile: File;
  inputExt?: string;
  outputName: string;
  outputMime: string;
  args: string[];
  onProgress?: (ratio: number) => void;
  onStatus?: (msg: string) => void;
}): Promise<Blob> {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  opts.onStatus?.('Loading local ffmpeg.wasm engine...');
  const ffmpeg = await getFFmpeg();

  const ext = opts.inputExt || opts.inputFile.name.split('.').pop()?.toLowerCase() || 'mp4';
  const inputName = `input.${ext}`;
  const inputBytes = new Uint8Array(await opts.inputFile.arrayBuffer());

  const handleProgress = ({ progress }: { progress: number }) => {
    opts.onProgress?.(Math.max(0, Math.min(1, progress || 0)));
  };
  ffmpeg.on('progress', handleProgress);

  opts.onStatus?.('Processing locally in your browser...');
  try {
    await ffmpeg.writeFile(inputName, inputBytes);
    const resolvedArgs = opts.args.map((a) => (a === '__INPUT__' ? inputName : a));
    const exitCode = await ffmpeg.exec(resolvedArgs);
    if (exitCode !== 0) {
      throw new Error(`ffmpeg exited with code ${exitCode}. Try a different format or codec.`);
    }
    const data = await ffmpeg.readFile(opts.outputName);
    if (!(data instanceof Uint8Array)) {
      throw new Error('Unexpected ffmpeg output format.');
    }
    return new Blob([new Uint8Array(data)], { type: opts.outputMime });
  } finally {
    ffmpeg.off('progress', handleProgress);
    try {
      await ffmpeg.deleteFile(inputName);
    } catch {
      // ignore cleanup error
    }
    try {
      await ffmpeg.deleteFile(opts.outputName);
    } catch {
      // ignore cleanup error
    }
    idleTimer = setTimeout(() => terminateFFmpeg(), IDLE_TERMINATE_MS);
  }
}
