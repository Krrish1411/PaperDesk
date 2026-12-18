import { neutralizeCsvRows } from './csvSafe';
import { runFFmpegJob } from './ffmpegEngine';
import { decodeHeicFileToCanvas, isHeicBytes, isHeicExtension } from './heicDecoder';
import { ensureUnicodePdfFont } from './pdfUnicodeFont';
import { getPdfJs } from './pdfWorker';
import { escapeHtmlText, sanitizeHtml } from './sanitize';

export type ConverterCategory = 'video' | 'audio' | 'image' | 'pdf' | 'document' | 'data';

export interface TargetFormatOption {
  ext: string;
  label: string;
  mime: string;
  group?: string;
  note?: string;
}

export interface ConversionOptions {
  imageQuality: number;
  audioBitrate: '128k' | '192k' | '320k';
  videoCrf: number;
  pdfDpi: 150 | 200 | 300;
  onProgress?: (ratio: number) => void;
  onStatus?: (msg: string) => void;
}

export interface ConversionResult {
  blob: Blob;
  filename: string;
  mime: string;
  note?: string;
}

export const DEFAULT_CONVERSION_OPTIONS: ConversionOptions = {
  imageQuality: 85,
  audioBitrate: '192k',
  videoCrf: 24,
  pdfDpi: 150,
};

const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v', 'ogv']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac', 'opus', 'wma']);
const IMAGE_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'avif',
  'heic',
  'heif',
  'bmp',
  'gif',
  'svg',
  'ico',
]);
const PDF_EXTS = new Set(['pdf']);
const DOCUMENT_EXTS = new Set(['docx', 'md', 'markdown', 'html', 'htm', 'txt']);
const DATA_EXTS = new Set(['xlsx', 'xls', 'csv', 'tsv', 'json', 'yaml', 'yml', 'xml']);

export function getFileExtension(fileOrName: File | string): string {
  const name = typeof fileOrName === 'string' ? fileOrName : fileOrName.name;
  const clean = name.split('?')[0].split('#')[0].trim().toLowerCase();
  const dot = clean.lastIndexOf('.');
  if (dot <= 0 || dot === clean.length - 1) return '';
  return clean.slice(dot + 1);
}

export function normalizeSourceExtension(ext: string): string {
  const lower = ext.toLowerCase().replace(/^\./, '');
  if (lower === 'jpeg') return 'jpg';
  if (lower === 'yml') return 'yaml';
  if (lower === 'htm') return 'html';
  if (lower === 'markdown') return 'md';
  if (lower === 'heif') return 'heic';
  return lower;
}

export function getFileStem(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot > 0 ? filename.slice(0, dot) : filename || 'converted';
}

export function detectFileCategory(file: File | string): ConverterCategory | null {
  const ext = getFileExtension(file);
  if (ext) {
    if (VIDEO_EXTS.has(ext)) return 'video';
    if (AUDIO_EXTS.has(ext)) return 'audio';
    if (IMAGE_EXTS.has(ext)) return 'image';
    if (PDF_EXTS.has(ext)) return 'pdf';
    if (DOCUMENT_EXTS.has(ext)) return 'document';
    if (DATA_EXTS.has(ext)) return 'data';
  }
  if (typeof file !== 'string' && file.type) {
    const mime = file.type.toLowerCase();
    if (mime.startsWith('video/')) return 'video';
    if (mime.startsWith('audio/')) return 'audio';
    if (mime.startsWith('image/')) return 'image';
    if (mime === 'application/pdf') return 'pdf';
    if (mime.includes('wordprocessingml')) return 'document';
    if (mime.includes('spreadsheetml') || mime.includes('ms-excel')) return 'data';
    if (mime === 'application/json' || mime === 'text/csv') return 'data';
    if (mime === 'text/markdown' || mime === 'text/html' || mime === 'text/plain') return 'document';
  }
  return null;
}

const MIME_BY_EXT: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  flac: 'audio/flac',
  mp4: 'video/mp4',
  webm: 'video/webm',
  gif: 'image/gif',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  pdf: 'application/pdf',
  txt: 'text/plain;charset=utf-8',
  md: 'text/markdown;charset=utf-8',
  html: 'text/html;charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv;charset=utf-8',
  tsv: 'text/tab-separated-values;charset=utf-8',
  json: 'application/json;charset=utf-8',
  yaml: 'application/yaml;charset=utf-8',
  xml: 'application/xml;charset=utf-8',
};

export function getMimeForExt(ext: string): string {
  return MIME_BY_EXT[normalizeSourceExtension(ext)] ?? 'application/octet-stream';
}

export function getCompatibleTargets(
  category: ConverterCategory,
  sourceExt: string,
  avifSupported: boolean,
): TargetFormatOption[] {
  const norm = normalizeSourceExtension(sourceExt);
  let all: TargetFormatOption[] = [];

  switch (category) {
    case 'video':
      all = [
        { ext: 'mp3', label: 'MP3 Audio', mime: getMimeForExt('mp3'), group: 'Extract Audio' },
        { ext: 'wav', label: 'WAV Audio (Lossless)', mime: getMimeForExt('wav'), group: 'Extract Audio' },
        { ext: 'm4a', label: 'M4A / AAC Audio', mime: getMimeForExt('m4a'), group: 'Extract Audio' },
        { ext: 'ogg', label: 'OGG Vorbis Audio', mime: getMimeForExt('ogg'), group: 'Extract Audio' },
        { ext: 'flac', label: 'FLAC Lossless Audio', mime: getMimeForExt('flac'), group: 'Extract Audio' },
        { ext: 'mp4', label: 'MP4 (H.264)', mime: getMimeForExt('mp4'), group: 'Video & Animation' },
        { ext: 'webm', label: 'WebM (VP8)', mime: getMimeForExt('webm'), group: 'Video & Animation' },
        { ext: 'gif', label: 'Animated GIF', mime: getMimeForExt('gif'), group: 'Video & Animation' },
        { ext: 'jpg', label: 'Thumbnail JPG', mime: getMimeForExt('jpg'), group: 'Frame Capture' },
        { ext: 'png', label: 'Thumbnail PNG', mime: getMimeForExt('png'), group: 'Frame Capture' },
      ];
      break;
    case 'audio':
      all = [
        { ext: 'mp3', label: 'MP3 Audio', mime: getMimeForExt('mp3'), group: 'Audio' },
        { ext: 'wav', label: 'WAV Audio (Lossless)', mime: getMimeForExt('wav'), group: 'Audio' },
        { ext: 'm4a', label: 'M4A / AAC Audio', mime: getMimeForExt('m4a'), group: 'Audio' },
        { ext: 'ogg', label: 'OGG Vorbis Audio', mime: getMimeForExt('ogg'), group: 'Audio' },
        { ext: 'flac', label: 'FLAC Lossless Audio', mime: getMimeForExt('flac'), group: 'Audio' },
      ];
      break;
    case 'image':
      all = [
        { ext: 'png', label: 'PNG Image', mime: getMimeForExt('png'), group: 'Image' },
        { ext: 'jpg', label: 'JPG / JPEG', mime: getMimeForExt('jpg'), group: 'Image' },
        { ext: 'webp', label: 'WebP Image', mime: getMimeForExt('webp'), group: 'Image' },
        ...(avifSupported
          ? [{ ext: 'avif', label: 'AVIF Image', mime: getMimeForExt('avif'), group: 'Image' }]
          : []),
        { ext: 'bmp', label: 'BMP Bitmap (24-bit)', mime: getMimeForExt('bmp'), group: 'Image' },
        { ext: 'ico', label: 'ICO Favicon 256px', mime: getMimeForExt('ico'), group: 'Icons & Docs' },
        { ext: 'pdf', label: 'PDF Document', mime: getMimeForExt('pdf'), group: 'Icons & Docs' },
      ];
      break;
    case 'pdf':
      all = [
        { ext: 'png', label: 'PNG Pages (ZIP if multi-page)', mime: getMimeForExt('png'), group: 'Render Pages' },
        { ext: 'jpg', label: 'JPG Pages (ZIP if multi-page)', mime: getMimeForExt('jpg'), group: 'Render Pages' },
        { ext: 'webp', label: 'WebP Pages (ZIP if multi-page)', mime: getMimeForExt('webp'), group: 'Render Pages' },
        { ext: 'txt', label: 'Plain Text', mime: getMimeForExt('txt'), group: 'Extract Text' },
        { ext: 'md', label: 'Markdown', mime: getMimeForExt('md'), group: 'Extract Text' },
        { ext: 'html', label: 'HTML', mime: getMimeForExt('html'), group: 'Extract Text' },
      ];
      break;
    case 'document':
      all = [
        { ext: 'pdf', label: 'PDF Document', mime: getMimeForExt('pdf'), group: 'Document' },
        { ext: 'html', label: 'HTML Document', mime: getMimeForExt('html'), group: 'Document' },
        { ext: 'md', label: 'Markdown (.md)', mime: getMimeForExt('md'), group: 'Document' },
        { ext: 'txt', label: 'Plain Text (.txt)', mime: getMimeForExt('txt'), group: 'Document' },
      ];
      break;
    case 'data':
      all = [
        { ext: 'xlsx', label: 'Excel Workbook (.xlsx)', mime: getMimeForExt('xlsx'), group: 'Spreadsheet & Table' },
        { ext: 'csv', label: 'CSV (Safe RFC-4180)', mime: getMimeForExt('csv'), group: 'Spreadsheet & Table' },
        { ext: 'tsv', label: 'TSV (Tab-Separated)', mime: getMimeForExt('tsv'), group: 'Spreadsheet & Table' },
        { ext: 'json', label: 'JSON', mime: getMimeForExt('json'), group: 'Structured Data' },
        { ext: 'yaml', label: 'YAML', mime: getMimeForExt('yaml'), group: 'Structured Data' },
        { ext: 'xml', label: 'XML', mime: getMimeForExt('xml'), group: 'Structured Data' },
      ];
      break;
  }

  return all.filter((opt) => opt.ext !== norm);
}

let cachedAvifSupportPromise: Promise<boolean> | null = null;

export function detectAvifEncodeSupport(): Promise<boolean> {
  if (cachedAvifSupportPromise) return cachedAvifSupportPromise;
  cachedAvifSupportPromise = (async () => {
    if (typeof document === 'undefined') return false;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 2;
      canvas.height = 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 2, 2);
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), 'image/avif', 0.8);
      });
      return Boolean(blob && blob.type === 'image/avif');
    } catch {
      return false;
    }
  })();
  return cachedAvifSupportPromise;
}

async function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  const buf = await file.arrayBuffer();
  return new TextDecoder('utf-8').decode(buf);
}

async function readFileAsBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

export function encodeCanvasToBmp(canvas: HTMLCanvasElement): Blob {
  const width = Math.max(1, canvas.width);
  const height = Math.max(1, canvas.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for BMP encoding.');
  }
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const rowSize = ((width * 3 + 3) & ~3);
  const pixelDataSize = rowSize * height;
  const fileSize = 54 + pixelDataSize;

  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // BITMAPFILEHEADER (14 bytes)
  bytes[0] = 0x42; // 'B'
  bytes[1] = 0x4d; // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(6, 0, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER (40 bytes)
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true); // color planes
  view.setUint16(28, 24, true); // 24-bit BGR
  view.setUint32(30, 0, true); // BI_RGB uncompressed
  view.setUint32(34, pixelDataSize, true);
  view.setInt32(38, 2835, true); // 72 DPI
  view.setInt32(42, 2835, true);
  view.setUint32(46, 0, true);
  view.setUint32(50, 0, true);

  // Bottom-up BGR rows
  for (let y = 0; y < height; y++) {
    const srcY = height - 1 - y;
    const dstRowOffset = 54 + y * rowSize;
    const srcRowOffset = srcY * width * 4;
    for (let x = 0; x < width; x++) {
      const si = srcRowOffset + x * 4;
      const di = dstRowOffset + x * 3;
      bytes[di] = rgba[si + 2];     // B
      bytes[di + 1] = rgba[si + 1]; // G
      bytes[di + 2] = rgba[si];     // R
    }
  }

  return new Blob([buffer], { type: 'image/bmp' });
}

export async function encodeCanvasToIco(canvas: HTMLCanvasElement): Promise<Blob> {
  const icoCanvas = document.createElement('canvas');
  icoCanvas.width = 256;
  icoCanvas.height = 256;
  const ctx = icoCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for ICO encoding.');
  }
  ctx.clearRect(0, 0, 256, 256);

  const scale = Math.min(256 / Math.max(1, canvas.width), 256 / Math.max(1, canvas.height));
  const drawW = Math.max(1, Math.round(canvas.width * scale));
  const drawH = Math.max(1, Math.round(canvas.height * scale));
  const dx = Math.floor((256 - drawW) / 2);
  const dy = Math.floor((256 - drawH) / 2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, dx, dy, drawW, drawH);

  const pngBlob = await new Promise<Blob | null>((resolve) => {
    icoCanvas.toBlob((b) => resolve(b), 'image/png');
  });
  if (!pngBlob) {
    throw new Error('Failed to encode PNG payload for ICO favicon.');
  }

  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
  const totalBytes = 22 + pngBytes.length;
  const out = new ArrayBuffer(totalBytes);
  const view = new DataView(out);
  const outBytes = new Uint8Array(out);

  // ICONDIR (6 bytes)
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type 1 = ICO
  view.setUint16(4, 1, true); // 1 image

  // ICONDIRENTRY (16 bytes)
  outBytes[6] = 0; // 0 = 256px width
  outBytes[7] = 0; // 0 = 256px height
  outBytes[8] = 0; // color palette count
  outBytes[9] = 0; // reserved
  view.setUint16(10, 1, true); // planes
  view.setUint16(12, 32, true); // bits per pixel
  view.setUint32(14, pngBytes.length, true);
  view.setUint32(18, 22, true); // offset immediately after 6 + 16 bytes

  outBytes.set(pngBytes, 22);
  return new Blob([out], { type: 'image/x-icon' });
}

async function decodeImageFileToCanvas(file: File, fillWhite: boolean): Promise<HTMLCanvasElement> {
  const head = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  let decodedCanvas: HTMLCanvasElement;

  if (isHeicExtension(file.name) || isHeicBytes(head)) {
    decodedCanvas = await decodeHeicFileToCanvas(file);
  } else {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error(`Unable to decode image "${file.name}" in this browser.`));
        el.src = url;
      });
      const c = document.createElement('canvas');
      c.width = Math.max(1, img.naturalWidth || img.width);
      c.height = Math.max(1, img.naturalHeight || img.height);
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('Could not acquire 2D context for image conversion.');
      if (fillWhite) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
      }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  if (!fillWhite) return decodedCanvas;
  const c = document.createElement('canvas');
  c.width = decodedCanvas.width;
  c.height = decodedCanvas.height;
  const ctx = c.getContext('2d');
  if (!ctx) return decodedCanvas;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(decodedCanvas, 0, 0);
  return c;
}

async function canvasToEncodedBlob(
  canvas: HTMLCanvasElement,
  targetExt: string,
  quality: number,
): Promise<Blob> {
  if (targetExt === 'bmp') {
    return encodeCanvasToBmp(canvas);
  }
  if (targetExt === 'ico') {
    return encodeCanvasToIco(canvas);
  }
  const mime = getMimeForExt(targetExt);
  const q = Math.min(1, Math.max(0.15, quality / 100));
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), mime, targetExt === 'png' ? undefined : q);
  });
  if (!blob) {
    throw new Error(`Browser failed to encode canvas as ${targetExt.toUpperCase()}.`);
  }
  return blob;
}

async function convertVideoOrAudio(
  file: File,
  category: 'video' | 'audio',
  targetExt: string,
  options: ConversionOptions,
): Promise<ConversionResult> {
  const stem = getFileStem(file.name);
  const outName = `${stem}.${targetExt}`;
  const outputName = `out.${targetExt}`;
  const outputMime = getMimeForExt(targetExt);

  const audioArgsFor = (withNoVideo: boolean): string[] => {
    const base = withNoVideo ? ['-i', '__INPUT__', '-vn'] : ['-i', '__INPUT__'];
    switch (targetExt) {
      case 'mp3':
        return [...base, '-c:a', 'libmp3lame', '-b:a', options.audioBitrate, outputName];
      case 'wav':
        return [...base, '-c:a', 'pcm_s16le', outputName];
      case 'm4a':
        return [...base, '-c:a', 'aac', '-b:a', options.audioBitrate, outputName];
      case 'ogg':
        return [...base, '-c:a', 'libvorbis', '-q:a', '5', outputName];
      case 'flac':
        return [...base, '-c:a', 'flac', outputName];
      default:
        throw new Error(`Unsupported audio target: ${targetExt}`);
    }
  };

  if (category === 'audio') {
    const blob = await runFFmpegJob({
      inputFile: file,
      outputName,
      outputMime,
      args: audioArgsFor(false),
      onProgress: options.onProgress,
      onStatus: options.onStatus,
    });
    return { blob, filename: outName, mime: outputMime };
  }

  if (targetExt === 'mp3' || targetExt === 'wav' || targetExt === 'm4a' || targetExt === 'ogg' || targetExt === 'flac') {
    const blob = await runFFmpegJob({
      inputFile: file,
      outputName,
      outputMime,
      args: audioArgsFor(true),
      onProgress: options.onProgress,
      onStatus: options.onStatus,
    });
    return { blob, filename: outName, mime: outputMime };
  }

  if (targetExt === 'mp4') {
    const blob = await runFFmpegJob({
      inputFile: file,
      outputName,
      outputMime,
      args: [
        '-i',
        '__INPUT__',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        String(options.videoCrf),
        '-c:a',
        'aac',
        '-b:a',
        options.audioBitrate,
        '-movflags',
        '+faststart',
        outputName,
      ],
      onProgress: options.onProgress,
      onStatus: options.onStatus,
    });
    return { blob, filename: outName, mime: outputMime };
  }

  if (targetExt === 'webm') {
    const blob = await runFFmpegJob({
      inputFile: file,
      outputName,
      outputMime,
      args: [
        '-i',
        '__INPUT__',
        '-c:v',
        'libvpx',
        '-crf',
        String(Math.min(35, options.videoCrf + 4)),
        '-b:v',
        '1M',
        '-c:a',
        'libvorbis',
        outputName,
      ],
      onProgress: options.onProgress,
      onStatus: options.onStatus,
    });
    return { blob, filename: outName, mime: outputMime };
  }

  if (targetExt === 'gif') {
    const blob = await runFFmpegJob({
      inputFile: file,
      outputName,
      outputMime,
      args: ['-i', '__INPUT__', '-vf', 'fps=10,scale=480:-1:flags=lanczos', '-loop', '0', outputName],
      onProgress: options.onProgress,
      onStatus: options.onStatus,
    });
    return { blob, filename: outName, mime: outputMime };
  }

  if (targetExt === 'jpg' || targetExt === 'png') {
    try {
      const blob = await runFFmpegJob({
        inputFile: file,
        outputName,
        outputMime,
        args: ['-ss', '00:00:01', '-i', '__INPUT__', '-vframes', '1', outputName],
        onProgress: options.onProgress,
        onStatus: options.onStatus,
      });
      if (blob.size > 0) {
        return { blob, filename: outName, mime: outputMime };
      }
    } catch {
      // Video might be shorter than 1 second; retry at 00:00:00
    }
    const blob = await runFFmpegJob({
      inputFile: file,
      outputName,
      outputMime,
      args: ['-ss', '00:00:00', '-i', '__INPUT__', '-vframes', '1', outputName],
      onProgress: options.onProgress,
      onStatus: options.onStatus,
    });
    return { blob, filename: outName, mime: outputMime };
  }

  throw new Error(`Unsupported video target format: ${targetExt}`);
}

export async function combineImagesToSinglePdf(
  files: File[],
  quality = 85,
): Promise<ConversionResult> {
  if (files.length === 0) {
    throw new Error('Select at least one image to combine into PDF.');
  }
  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();
  const jpgQuality = Math.min(1, Math.max(0.15, quality / 100));

  for (const imgFile of files) {
    const canvas = await decodeImageFileToCanvas(imgFile, true);
    const jpegBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', jpgQuality);
    });
    if (!jpegBlob) {
      throw new Error(`Could not encode "${imgFile.name}" for PDF.`);
    }
    const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
    const embedded = await pdfDoc.embedJpg(jpegBytes);
    const maxDim = 842;
    const scale = Math.min(1, maxDim / Math.max(canvas.width, canvas.height));
    const pageW = Math.max(72, Math.round(canvas.width * scale));
    const pageH = Math.max(72, Math.round(canvas.height * scale));
    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(embedded, { x: 0, y: 0, width: pageW, height: pageH });
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
  const filename = files.length === 1 ? `${getFileStem(files[0].name)}.pdf` : 'combined-images.pdf';
  return {
    blob,
    filename,
    mime: 'application/pdf',
    note: `${files.length} image${files.length === 1 ? '' : 's'} merged into 1 PDF`,
  };
}

async function convertImageFile(
  file: File,
  targetExt: string,
  options: ConversionOptions,
): Promise<ConversionResult> {
  options.onProgress?.(0.2);
  if (targetExt === 'pdf') {
    const res = await combineImagesToSinglePdf([file], options.imageQuality);
    options.onProgress?.(1);
    return res;
  }

  const fillWhite = targetExt === 'jpg' || targetExt === 'bmp';
  const canvas = await decodeImageFileToCanvas(file, fillWhite);
  options.onProgress?.(0.65);
  const blob = await canvasToEncodedBlob(canvas, targetExt, options.imageQuality);
  options.onProgress?.(1);
  return {
    blob,
    filename: `${getFileStem(file.name)}.${targetExt}`,
    mime: getMimeForExt(targetExt),
  };
}

async function convertPdfFile(
  file: File,
  targetExt: string,
  options: ConversionOptions,
): Promise<ConversionResult> {
  const stem = getFileStem(file.name);
  const pdfjs = await getPdfJs();
  const bytes = await readFileAsBytes(file);
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  const numPages = doc.numPages;

  if (targetExt === 'png' || targetExt === 'jpg' || targetExt === 'webp') {
    const scale = options.pdfDpi / 72;
    const mime = getMimeForExt(targetExt);
    const quality = Math.min(1, Math.max(0.15, options.imageQuality / 100));

    if (numPages === 1) {
      const page = await doc.getPage(1);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not acquire 2D canvas context for PDF render.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), mime, targetExt === 'png' ? undefined : quality);
      });
      if (!blob) throw new Error('Failed to encode PDF page image.');
      options.onProgress?.(1);
      return { blob, filename: `${stem}.${targetExt}`, mime };
    }

    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    const padLen = String(numPages).length;

    for (let i = 1; i <= numPages; i++) {
      options.onStatus?.(`Rendering page ${i} of ${numPages}...`);
      const page = await doc.getPage(i);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not acquire 2D canvas context for PDF render.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      const pageBlob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), mime, targetExt === 'png' ? undefined : quality);
      });
      if (pageBlob) {
        zip.file(`${stem}-page-${String(i).padStart(padLen, '0')}.${targetExt}`, pageBlob);
      }
      options.onProgress?.(i / numPages);
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    return {
      blob: zipBlob,
      filename: `${stem}-pages.zip`,
      mime: 'application/zip',
      note: `${numPages} PDF pages bundled as ZIP`,
    };
  }

  // Extract Text -> TXT / MD / HTML
  const pagesText: string[] = [];
  for (let i = 1; i <= numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? String(item.str) : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    pagesText.push(text);
    options.onProgress?.(i / numPages);
  }

  if (targetExt === 'txt') {
    const body = pagesText
      .map((txt, idx) => `--- Page ${idx + 1} ---\n${txt}`)
      .join('\n\n');
    return {
      blob: new Blob([body], { type: getMimeForExt('txt') }),
      filename: `${stem}.txt`,
      mime: getMimeForExt('txt'),
    };
  }

  if (targetExt === 'md') {
    const body = pagesText
      .map((txt, idx) => `## Page ${idx + 1}\n\n${txt}`)
      .join('\n\n');
    return {
      blob: new Blob([body], { type: getMimeForExt('md') }),
      filename: `${stem}.md`,
      mime: getMimeForExt('md'),
    };
  }

  if (targetExt === 'html') {
    const sections = pagesText
      .map(
        (txt, idx) =>
          `<section data-page="${idx + 1}"><h2>Page ${idx + 1}</h2><p>${escapeHtmlText(txt)}</p></section>`,
      )
      .join('\n');
    const safeSections = sanitizeHtml(sections);
    const htmlDoc = wrapStandaloneHtml(stem, safeSections);
    return {
      blob: new Blob([htmlDoc], { type: getMimeForExt('html') }),
      filename: `${stem}.html`,
      mime: getMimeForExt('html'),
    };
  }

  throw new Error(`Unsupported PDF target format: ${targetExt}`);
}

function wrapStandaloneHtml(title: string, sanitizedBodyHtml: string): string {
  const safeTitle = escapeHtmlText(title);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 780px; margin: 2.5rem auto; padding: 0 1.25rem; line-height: 1.65; color: #1c1917; background: #fff; }
    h1, h2, h3 { line-height: 1.25; margin-top: 1.5em; }
    pre, code { font-family: ui-monospace, monospace; background: #f5f5f4; border-radius: 4px; padding: 0.15rem 0.35rem; }
    pre { padding: 0.85rem; overflow-x: auto; }
    table { border-collapse: collapse; width: 100%; margin: 1rem 0; }
    th, td { border: 1px solid #d6d3d1; padding: 0.45rem 0.65rem; text-align: left; }
  </style>
</head>
<body>
${sanitizedBodyHtml}
</body>
</html>`;
}

function htmlToPlainText(html: string): string {
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const blocks = doc.body.querySelectorAll('p, div, li, h1, h2, h3, h4, h5, h6, tr, blockquote, pre');
    if (blocks.length > 0) {
      return Array.from(blocks)
        .map((el) => (el.textContent ?? '').trim())
        .filter(Boolean)
        .join('\n\n');
    }
    return (doc.body.textContent ?? '').trim();
  }
  return html
    .replace(/<\/(p|div|li|h[1-6]|tr|blockquote|pre|section)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function convertDocumentFile(
  file: File,
  sourceExt: string,
  targetExt: string,
  options: ConversionOptions,
): Promise<ConversionResult> {
  const stem = getFileStem(file.name);
  let normalizedHtml = '';

  options.onProgress?.(0.25);

  if (sourceExt === 'docx') {
    const mammoth = await import('mammoth');
    const arrayBuffer = await file.arrayBuffer();
    const res = await mammoth.convertToHtml({ arrayBuffer });
    normalizedHtml = sanitizeHtml(res.value);
  } else if (sourceExt === 'md') {
    const rawMd = await readFileAsText(file);
    const { marked } = await import('marked');
    const parsed = await marked.parse(rawMd, { async: true });
    normalizedHtml = sanitizeHtml(parsed);
  } else if (sourceExt === 'html') {
    const rawHtml = await readFileAsText(file);
    if (typeof DOMParser !== 'undefined') {
      const parsed = new DOMParser().parseFromString(rawHtml, 'text/html');
      normalizedHtml = sanitizeHtml(parsed.body?.innerHTML ?? rawHtml);
    } else {
      const bodyMatch = rawHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
      normalizedHtml = sanitizeHtml(bodyMatch ? bodyMatch[1] : rawHtml);
    }
  } else {
    const rawText = await readFileAsText(file);
    const paragraphs = rawText
      .split(/\r?\n\r?\n/)
      .map((para) => `<p>${escapeHtmlText(para).replace(/\r?\n/g, '<br />')}</p>`)
      .join('\n');
    normalizedHtml = sanitizeHtml(paragraphs || '<p></p>');
  }

  options.onProgress?.(0.7);

  if (targetExt === 'html') {
    const docHtml = wrapStandaloneHtml(stem, normalizedHtml);
    options.onProgress?.(1);
    return {
      blob: new Blob([docHtml], { type: getMimeForExt('html') }),
      filename: `${stem}.html`,
      mime: getMimeForExt('html'),
    };
  }

  if (targetExt === 'md') {
    const TurndownModule = await import('turndown');
    const TurndownService = TurndownModule.default;
    const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });
    const md = td.turndown(normalizedHtml);
    options.onProgress?.(1);
    return {
      blob: new Blob([md], { type: getMimeForExt('md') }),
      filename: `${stem}.md`,
      mime: getMimeForExt('md'),
    };
  }

  if (targetExt === 'txt') {
    const plain = htmlToPlainText(normalizedHtml);
    options.onProgress?.(1);
    return {
      blob: new Blob([plain], { type: getMimeForExt('txt') }),
      filename: `${stem}.txt`,
      mime: getMimeForExt('txt'),
    };
  }

  if (targetExt === 'pdf') {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    await ensureUnicodePdfFont(doc);
    doc.setFontSize(11);
    const plain = htmlToPlainText(normalizedHtml) || '(Empty document)';
    const margin = 48;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const maxWidth = pageWidth - margin * 2;
    const lineHeight = 16;
    let y = margin;

    for (const para of plain.split(/\n/)) {
      const lines = doc.splitTextToSize(para || ' ', maxWidth) as string[];
      for (const line of lines) {
        if (y + lineHeight > pageHeight - margin) {
          doc.addPage();
          y = margin;
        }
        doc.text(line, margin, y);
        y += lineHeight;
      }
      y += 4;
    }

    const pdfBlob = doc.output('blob');
    options.onProgress?.(1);
    return {
      blob: pdfBlob,
      filename: `${stem}.pdf`,
      mime: getMimeForExt('pdf'),
    };
  }

  throw new Error(`Unsupported document target format: ${targetExt}`);
}

function normalizeRowsFromUnknown(data: unknown): Record<string, unknown>[] {
  const flattenRow = (item: unknown): Record<string, unknown> => {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
        out[k] = v !== null && typeof v === 'object' ? JSON.stringify(v) : v;
      }
      return out;
    }
    return { value: item ?? '' };
  };

  if (Array.isArray(data)) {
    return data.map(flattenRow);
  }
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    // Unwrap common XML root wrappers like { root: { item: [...] } }
    if (obj.root && typeof obj.root === 'object' && !Array.isArray(obj.root)) {
      const rootObj = obj.root as Record<string, unknown>;
      if (Array.isArray(rootObj.item)) return rootObj.item.map(flattenRow);
      if (rootObj.item && typeof rootObj.item === 'object') return [flattenRow(rootObj.item)];
    }
    const keys = Object.keys(obj);
    if (keys.length === 1) {
      const inner = obj[keys[0]];
      if (Array.isArray(inner)) return inner.map(flattenRow);
      if (inner && typeof inner === 'object') {
        const innerKeys = Object.keys(inner as Record<string, unknown>);
        if (innerKeys.length === 1 && Array.isArray((inner as Record<string, unknown>)[innerKeys[0]])) {
          return ((inner as Record<string, unknown>)[innerKeys[0]] as unknown[]).map(flattenRow);
        }
      }
    }
    return [flattenRow(obj)];
  }
  if (data === null || data === undefined) return [];
  return [{ value: data }];
}

async function convertDataFile(
  file: File,
  sourceExt: string,
  targetExt: string,
  options: ConversionOptions,
): Promise<ConversionResult> {
  const stem = getFileStem(file.name);
  let rows: Record<string, unknown>[] = [];
  let rawObj: unknown = undefined;

  options.onProgress?.(0.25);

  if (sourceExt === 'xlsx' || sourceExt === 'xls') {
    const XLSX = await import('xlsx');
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('Spreadsheet contains no readable worksheets.');
    }
    const sheet = wb.Sheets[firstSheetName];
    rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    rawObj = rows;
  } else if (sourceExt === 'csv' || sourceExt === 'tsv') {
    const Papa = (await import('papaparse')).default;
    const text = await readFileAsText(file);
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: true,
      delimiter: sourceExt === 'tsv' ? '\t' : '',
    });
    rows = parsed.data ?? [];
    rawObj = rows;
  } else if (sourceExt === 'json') {
    const text = await readFileAsText(file);
    rawObj = JSON.parse(text);
    rows = normalizeRowsFromUnknown(rawObj);
  } else if (sourceExt === 'yaml') {
    const yaml = await import('js-yaml');
    const text = await readFileAsText(file);
    rawObj = yaml.load(text);
    rows = normalizeRowsFromUnknown(rawObj);
  } else if (sourceExt === 'xml') {
    const { XMLParser } = await import('fast-xml-parser');
    const text = await readFileAsText(file);
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
    rawObj = parser.parse(text);
    rows = normalizeRowsFromUnknown(rawObj);
  } else {
    throw new Error(`Unsupported source data format: ${sourceExt}`);
  }

  options.onProgress?.(0.7);

  if (targetExt === 'csv' || targetExt === 'tsv') {
    const Papa = (await import('papaparse')).default;
    const headerSet = new Set<string>();
    for (const r of rows) {
      for (const key of Object.keys(r)) headerSet.add(key);
    }
    const headers = Array.from(headerSet);
    const matrix = rows.map((r) =>
      headers.map((h) => {
        const val = r[h];
        if (val === null || val === undefined) return '';
        return typeof val === 'object' ? JSON.stringify(val) : String(val);
      }),
    );
    const safeHeaders = neutralizeCsvRows([headers])[0] ?? headers;
    const safeMatrix = neutralizeCsvRows(matrix);
    const textOut = Papa.unparse(
      { fields: safeHeaders, data: safeMatrix },
      { delimiter: targetExt === 'tsv' ? '\t' : ',' },
    );
    options.onProgress?.(1);
    return {
      blob: new Blob([textOut], { type: getMimeForExt(targetExt) }),
      filename: `${stem}.${targetExt}`,
      mime: getMimeForExt(targetExt),
    };
  }

  if (targetExt === 'xlsx') {
    const XLSX = await import('xlsx');
    const sheetRows = rows.length > 0 ? rows : [{}];
    const ws = XLSX.utils.json_to_sheet(sheetRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    const arr = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    options.onProgress?.(1);
    return {
      blob: new Blob([arr], { type: getMimeForExt('xlsx') }),
      filename: `${stem}.xlsx`,
      mime: getMimeForExt('xlsx'),
    };
  }

  if (targetExt === 'json') {
    const payload = rawObj !== undefined ? rawObj : rows;
    const textOut = JSON.stringify(payload, null, 2);
    options.onProgress?.(1);
    return {
      blob: new Blob([textOut], { type: getMimeForExt('json') }),
      filename: `${stem}.json`,
      mime: getMimeForExt('json'),
    };
  }

  if (targetExt === 'yaml') {
    const yaml = await import('js-yaml');
    const payload = rawObj !== undefined ? rawObj : rows;
    const textOut = yaml.dump(payload, { noRefs: true });
    options.onProgress?.(1);
    return {
      blob: new Blob([textOut], { type: getMimeForExt('yaml') }),
      filename: `${stem}.yaml`,
      mime: getMimeForExt('yaml'),
    };
  }

  if (targetExt === 'xml') {
    const { XMLBuilder } = await import('fast-xml-parser');
    const builder = new XMLBuilder({ format: true, ignoreAttributes: false });
    const xmlOut = builder.build({ root: { item: rows } });
    options.onProgress?.(1);
    return {
      blob: new Blob([xmlOut], { type: getMimeForExt('xml') }),
      filename: `${stem}.xml`,
      mime: getMimeForExt('xml'),
    };
  }

  throw new Error(`Unsupported target data format: ${targetExt}`);
}

export async function convertFileUniversal(
  file: File,
  targetExt: string,
  options: ConversionOptions = DEFAULT_CONVERSION_OPTIONS,
): Promise<ConversionResult> {
  const category = detectFileCategory(file);
  if (!category) {
    throw new Error(`Unsupported file format for "${file.name}".`);
  }
  const sourceExt = normalizeSourceExtension(getFileExtension(file) || '');
  const normTarget = normalizeSourceExtension(targetExt);

  if (!normTarget || normTarget === sourceExt) {
    throw new Error(`Please choose a target format different from "${sourceExt.toUpperCase()}".`);
  }

  switch (category) {
    case 'video':
    case 'audio':
      return convertVideoOrAudio(file, category, normTarget, options);
    case 'image':
      return convertImageFile(file, normTarget, options);
    case 'pdf':
      return convertPdfFile(file, normTarget, options);
    case 'document':
      return convertDocumentFile(file, sourceExt, normTarget, options);
    case 'data':
      return convertDataFile(file, sourceExt, normTarget, options);
  }
}
