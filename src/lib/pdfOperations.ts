import { runQpdfBytes } from './pdfCryptoGuard';

export interface FlattenPdfResult {
  fieldCount: number;
  bytes: Uint8Array | null;
}

export async function flattenPdfBytes(inputBytes: Uint8Array): Promise<FlattenPdfResult> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.load(inputBytes);
  const form = doc.getForm();
  const fields = form.getFields();
  if (fields.length === 0) {
    return { fieldCount: 0, bytes: null };
  }
  form.flatten();
  const saved = await doc.save();
  return {
    fieldCount: fields.length,
    bytes: new Uint8Array(saved),
  };
}

export interface ImageRecompressInput {
  kind: 'jpeg' | 'rgba';
  bytes?: Uint8Array;
  rgba?: Uint8ClampedArray;
  width: number;
  height: number;
  channels: number;
  quality: number;
}

export interface ImageRecompressOutput {
  jpegBytes: Uint8Array;
  width: number;
  height: number;
}

export type ImageRecompressFn = (input: ImageRecompressInput) => Promise<ImageRecompressOutput | null>;

export interface CompressPdfResult {
  bytes: Uint8Array;
  keptOriginal: boolean;
  originalSize: number;
  compressedSize: number;
  imagesRecompressed: number;
}

async function inflateDeflate(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const ds = new DecompressionStream('deflate');
    const stream = new Blob([new Uint8Array(bytes)]).stream().pipeThrough(ds);
    const ab = await new Response(stream).arrayBuffer();
    return new Uint8Array(ab);
  } catch {
    return null;
  }
}

async function browserRecompressImage(input: ImageRecompressInput): Promise<ImageRecompressOutput | null> {
  if (typeof document === 'undefined') return null;
  const maxDim =
    input.quality <= 50 ? 1200 : input.quality <= 70 ? 1600 : input.quality <= 85 ? 2200 : Infinity;
  const scale = Math.min(1, maxDim / Math.max(input.width, input.height, 1));
  const targetW = Math.max(1, Math.round(input.width * scale));
  const targetH = Math.max(1, Math.round(input.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (input.kind === 'jpeg' && input.bytes) {
    const blob = new Blob([new Uint8Array(input.bytes)], { type: 'image/jpeg' });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Invalid JPEG stream'));
        el.src = url;
      });
      ctx.drawImage(img, 0, 0, targetW, targetH);
    } finally {
      URL.revokeObjectURL(url);
    }
  } else if (input.kind === 'rgba' && input.rgba) {
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = input.width;
    srcCanvas.height = input.height;
    const sctx = srcCanvas.getContext('2d');
    if (!sctx) return null;
    const imgData = new ImageData(new Uint8ClampedArray(input.rgba), input.width, input.height);
    sctx.putImageData(imgData, 0, 0);
    ctx.drawImage(srcCanvas, 0, 0, targetW, targetH);
  } else {
    return null;
  }

  const outBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', Math.max(0.2, Math.min(0.95, input.quality / 100))),
  );
  if (!outBlob) return null;
  return {
    jpegBytes: new Uint8Array(await outBlob.arrayBuffer()),
    width: targetW,
    height: targetH,
  };
}

export async function compressPdfBytes(
  inputBytes: Uint8Array,
  options: { quality?: number; recompressImage?: ImageRecompressFn } = {},
): Promise<CompressPdfResult> {
  const quality = Math.max(20, Math.min(95, options.quality ?? 65));
  const recompressFn = options.recompressImage ?? browserRecompressImage;
  const originalSize = inputBytes.length;

  const { PDFBool, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFArray } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.load(inputBytes, { updateMetadata: false });
  let imagesRecompressed = 0;

  for (const [ref, obj] of pdfDoc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const subtype = obj.dict.lookup(PDFName.of('Subtype'));
    if (subtype !== PDFName.of('Image')) continue;

    if (obj.dict.lookup(PDFName.of('ImageMask')) === PDFBool.True) continue;
    if (obj.dict.has(PDFName.of('SMask')) || obj.dict.has(PDFName.of('Mask'))) continue;

    const wObj = obj.dict.lookup(PDFName.of('Width'));
    const hObj = obj.dict.lookup(PDFName.of('Height'));
    const bpcObj = obj.dict.lookup(PDFName.of('BitsPerComponent'));
    const width = wObj instanceof PDFNumber ? wObj.asNumber() : 0;
    const height = hObj instanceof PDFNumber ? hObj.asNumber() : 0;
    const bpc = bpcObj instanceof PDFNumber ? bpcObj.asNumber() : 8;
    if (width <= 0 || height <= 0 || width * height < 2048 || bpc !== 8) continue;

    let filter = obj.dict.lookup(PDFName.of('Filter'));
    if (filter instanceof PDFArray && filter.size() === 1) {
      filter = filter.lookup(0);
    }

    const cs = obj.dict.lookup(PDFName.of('ColorSpace'));
    const channels = cs === PDFName.of('DeviceRGB') ? 3 : cs === PDFName.of('DeviceGray') ? 1 : 0;
    if (channels === 0) continue;

    let recompressed: ImageRecompressOutput | null = null;
    if (filter === PDFName.of('DCTDecode')) {
      recompressed = await recompressFn({
        kind: 'jpeg',
        bytes: obj.contents,
        width,
        height,
        channels,
        quality,
      });
    } else if ((!filter || filter === PDFName.of('FlateDecode')) && !obj.dict.has(PDFName.of('DecodeParms'))) {
      const pixelBytes = filter === PDFName.of('FlateDecode') ? await inflateDeflate(obj.contents) : obj.contents;
      if (pixelBytes && pixelBytes.length === width * height * channels) {
        const rgba = new Uint8ClampedArray(width * height * 4);
        if (channels === 3) {
          for (let s = 0, d = 0; s < pixelBytes.length; s += 3, d += 4) {
            rgba[d] = pixelBytes[s];
            rgba[d + 1] = pixelBytes[s + 1];
            rgba[d + 2] = pixelBytes[s + 2];
            rgba[d + 3] = 255;
          }
        } else {
          for (let s = 0, d = 0; s < pixelBytes.length; s++, d += 4) {
            const v = pixelBytes[s];
            rgba[d] = v;
            rgba[d + 1] = v;
            rgba[d + 2] = v;
            rgba[d + 3] = 255;
          }
        }
        recompressed = await recompressFn({
          kind: 'rgba',
          rgba,
          width,
          height,
          channels,
          quality,
        });
      }
    }

    if (recompressed && recompressed.jpegBytes.length < obj.contents.length) {
      const newDict = pdfDoc.context.obj({
        Type: 'XObject',
        Subtype: 'Image',
        Width: recompressed.width,
        Height: recompressed.height,
        ColorSpace: 'DeviceRGB',
        BitsPerComponent: 8,
        Filter: 'DCTDecode',
        Length: recompressed.jpegBytes.length,
      });
      pdfDoc.context.assign(ref, PDFRawStream.of(newDict, recompressed.jpegBytes));
      imagesRecompressed++;
    }
  }

  let bestBytes = inputBytes;
  if (imagesRecompressed > 0) {
    const saved = new Uint8Array(await pdfDoc.save({ useObjectStreams: true }));
    if (saved.length < bestBytes.length) {
      bestBytes = saved;
    }
  }

  try {
    const qpdfOut = await runQpdfBytes(
      bestBytes,
      (inPath, outPath) => [
        '--compress-streams=y',
        '--recompress-flate',
        '--object-streams=generate',
        inPath,
        outPath,
      ],
      'PDF stream compression failed.',
    );
    if (qpdfOut.length < bestBytes.length) {
      bestBytes = qpdfOut;
    }
  } catch {
    // Fallback to pdf-lib object stream compression if qpdf fails on unusual PDF
    try {
      const fallback = new Uint8Array(await pdfDoc.save({ useObjectStreams: true }));
      if (fallback.length < bestBytes.length) {
        bestBytes = fallback;
      }
    } catch {
      // keep bestBytes
    }
  }

  if (bestBytes.length >= originalSize) {
    return {
      bytes: inputBytes,
      keptOriginal: true,
      originalSize,
      compressedSize: originalSize,
      imagesRecompressed: 0,
    };
  }

  return {
    bytes: bestBytes,
    keptOriginal: false,
    originalSize,
    compressedSize: bestBytes.length,
    imagesRecompressed,
  };
}
