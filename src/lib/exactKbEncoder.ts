export interface ExamFormPreset {
  id: string;
  label: string;
  category: 'Photo' | 'Signature' | 'Custom';
  width: number;
  height: number;
  minKB: number;
  maxKB: number;
  note: string;
  signatureEnhance?: boolean;
}

export const EXAM_PRESETS: ExamFormPreset[] = [
  {
    id: 'ssc-photo',
    label: 'SSC Photo (20–50 KB)',
    category: 'Photo',
    width: 413,
    height: 531,
    minKB: 20,
    maxKB: 50,
    note: '3.5 × 4.5 cm @ 300 DPI · JPEG',
  },
  {
    id: 'ssc-sig',
    label: 'SSC Signature (10–20 KB)',
    category: 'Signature',
    width: 472,
    height: 236,
    minKB: 10,
    maxKB: 20,
    note: '4.0 × 2.0 cm · Black/Blue ink on white paper',
    signatureEnhance: true,
  },
  {
    id: 'upsc-photo',
    label: 'UPSC Photo (20–300 KB)',
    category: 'Photo',
    width: 450,
    height: 550,
    minKB: 20,
    maxKB: 300,
    note: 'Min 350×350 px · Max 1000×1000 px',
  },
  {
    id: 'upsc-sig',
    label: 'UPSC Signature (20–300 KB)',
    category: 'Signature',
    width: 500,
    height: 200,
    minKB: 20,
    maxKB: 300,
    note: 'Clear signature on plain white paper',
    signatureEnhance: true,
  },
  {
    id: 'ibps-photo',
    label: 'IBPS / SBI Photo (20–50 KB)',
    category: 'Photo',
    width: 200,
    height: 230,
    minKB: 20,
    maxKB: 50,
    note: '200 × 230 px preferred for banking forms',
  },
  {
    id: 'ibps-sig',
    label: 'IBPS / SBI Signature (10–20 KB)',
    category: 'Signature',
    width: 140,
    height: 60,
    minKB: 10,
    maxKB: 20,
    note: '140 × 60 px · Black ink on white background',
    signatureEnhance: true,
  },
  {
    id: 'neet-photo',
    label: 'NEET / NTA Passport Photo (10–200 KB)',
    category: 'Photo',
    width: 413,
    height: 531,
    minKB: 10,
    maxKB: 200,
    note: '80% face coverage on white background',
  },
  {
    id: 'pan-photo',
    label: 'PAN Card Photo — NSDL / UTI (10–50 KB)',
    category: 'Photo',
    width: 213,
    height: 213,
    minKB: 10,
    maxKB: 50,
    note: '2.5 × 3.5 cm / 213 × 213 px @ 300 DPI',
  },
  {
    id: 'pan-sig',
    label: 'PAN Card Signature (10–50 KB)',
    category: 'Signature',
    width: 400,
    height: 200,
    minKB: 10,
    maxKB: 50,
    note: '2 × 4.5 cm @ 600 DPI scaled cleanly',
    signatureEnhance: true,
  },
  {
    id: 'passport-seva',
    label: 'Passport Seva Photo (20–100 KB)',
    category: 'Photo',
    width: 413,
    height: 531,
    minKB: 20,
    maxKB: 100,
    note: '3.5 × 4.5 cm · Plain white background',
  },
  {
    id: 'custom',
    label: 'Custom Size & Exact KB',
    category: 'Custom',
    width: 400,
    height: 500,
    minKB: 15,
    maxKB: 50,
    note: 'Set your own width, height, and KB target',
  },
];

export interface ExactKbSolveResult {
  bytes: Uint8Array;
  quality: number;
  iterations: number;
  withinRange: boolean;
  padded: boolean;
}

/**
 * Pure binary-search quality solver to hit an exact byte window [minBytes, maxBytes].
 * Unit-testable without DOM/canvas by injecting any async encoder function.
 */
export async function solveExactKb(
  encodeAtQuality: (quality: number) => Promise<Uint8Array>,
  minBytes: number,
  maxBytes: number,
  maxIterations = 12
): Promise<ExactKbSolveResult> {
  const safeMin = Math.max(512, Math.floor(minBytes));
  const safeMax = Math.max(safeMin + 512, Math.floor(maxBytes));

  // Target ~75% of the allowed window so the image looks as sharp as possible while staying safe below max
  const preferredBytes = Math.round(safeMin + (safeMax - safeMin) * 0.72);

  let low = 0.08;
  let high = 0.98;
  let bestBytes: Uint8Array | null = null;
  let bestQuality = 0.85;
  let bestScore = Number.POSITIVE_INFINITY;
  let iterations = 0;

  // Quick check at high quality first
  const highBytes = await encodeAtQuality(high);
  iterations += 1;
  if (highBytes.byteLength <= safeMax && highBytes.byteLength >= safeMin) {
    return {
      bytes: highBytes,
      quality: high,
      iterations,
      withinRange: true,
      padded: false,
    };
  }
  if (highBytes.byteLength < safeMin) {
    return {
      bytes: highBytes,
      quality: high,
      iterations,
      withinRange: false,
      padded: false,
    };
  }

  bestBytes = highBytes;
  bestQuality = high;

  while (iterations < maxIterations && high - low > 0.008) {
    const mid = (low + high) / 2;
    const candidate = await encodeAtQuality(mid);
    iterations += 1;

    const size = candidate.byteLength;
    if (size <= safeMax) {
      // Valid under ceiling — prefer closest to preferredBytes, never below safeMin if possible
      const inRange = size >= safeMin;
      const dist = Math.abs(size - preferredBytes);
      const score = inRange ? dist : dist + 1_000_000;
      if (score < bestScore || (bestBytes && bestBytes.byteLength > safeMax)) {
        bestBytes = candidate;
        bestQuality = mid;
        bestScore = score;
      }
      if (inRange && Math.abs(size - preferredBytes) < Math.max(1024, (safeMax - safeMin) * 0.08)) {
        break;
      }
      low = mid;
    } else {
      high = mid;
    }
  }

  // Final check at lowest quality if we still exceeded safeMax
  if (!bestBytes || bestBytes.byteLength > safeMax) {
    const lowBytes = await encodeAtQuality(low);
    iterations += 1;
    bestBytes = lowBytes;
    bestQuality = low;
  }

  return {
    bytes: bestBytes,
    quality: Math.round(bestQuality * 100) / 100,
    iterations,
    withinRange: bestBytes.byteLength >= safeMin && bestBytes.byteLength <= safeMax,
    padded: false,
  };
}

/**
 * Inserts a valid standard JPEG COM (0xFF 0xFE) comment segment right after SOI (0xFF 0xD8)
 * when a super-clean white signature encodes smaller than a strict portal minimum (e.g. < 10 KB).
 * Keeps the JPEG 100% compliant with browsers, Pillow, ImageMagick, and Indian government portals.
 */
export function padJpegToMinBytes(jpegBytes: Uint8Array, minBytes: number): Uint8Array {
  if (jpegBytes.byteLength >= minBytes) return jpegBytes;
  // Verify JPEG SOI marker (FF D8)
  if (jpegBytes.byteLength < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    return jpegBytes;
  }
  const needed = minBytes - jpegBytes.byteLength;
  // Each COM segment can hold up to 65533 bytes of payload (+ 4 bytes header)
  const segments: Uint8Array[] = [];
  let remaining = needed;
  while (remaining > 0) {
    const payloadLen = Math.min(60000, Math.max(1, remaining - 4));
    const segLen = payloadLen + 2; // length field includes the 2 length bytes itself
    const seg = new Uint8Array(4 + payloadLen);
    seg[0] = 0xff;
    seg[1] = 0xfe; // COM marker
    seg[2] = (segLen >> 8) & 0xff;
    seg[3] = segLen & 0xff;
    seg.fill(0x20, 4); // ASCII spaces
    segments.push(seg);
    remaining -= seg.byteLength;
  }

  const totalPad = segments.reduce((acc, s) => acc + s.byteLength, 0);
  const out = new Uint8Array(jpegBytes.byteLength + totalPad);
  out.set(jpegBytes.subarray(0, 2), 0);
  let offset = 2;
  for (const seg of segments) {
    out.set(seg, offset);
    offset += seg.byteLength;
  }
  out.set(jpegBytes.subarray(2), offset);
  return out;
}

function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('Canvas JPEG export failed'));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      'image/jpeg',
      quality
    );
  });
}

export interface CanvasExactKbOptions {
  minKB: number;
  maxKB: number;
  allowMinPadding?: boolean;
}

export interface CanvasExactKbOutput {
  bytes: Uint8Array;
  width: number;
  height: number;
  quality: number;
  withinRange: boolean;
  downscaled: boolean;
  padded: boolean;
}

export async function encodeCanvasToExactKb(
  sourceCanvas: HTMLCanvasElement,
  opts: CanvasExactKbOptions
): Promise<CanvasExactKbOutput> {
  const minBytes = Math.round(Math.max(2, opts.minKB) * 1024);
  const maxBytes = Math.round(Math.max(opts.minKB + 1, opts.maxKB) * 1024);

  let workingCanvas = sourceCanvas;
  let downscaled = false;
  let result = await solveExactKb((q) => canvasToJpegBytes(workingCanvas, q), minBytes, maxBytes);

  // If even minimum JPEG quality exceeds maxBytes, gently scale down until it fits
  let scale = 0.88;
  while (result.bytes.byteLength > maxBytes && scale >= 0.35) {
    const nextW = Math.max(80, Math.round(sourceCanvas.width * scale));
    const nextH = Math.max(40, Math.round(sourceCanvas.height * scale));
    const c = document.createElement('canvas');
    c.width = nextW;
    c.height = nextH;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, nextW, nextH);
      ctx.drawImage(sourceCanvas, 0, 0, nextW, nextH);
      workingCanvas = c;
      downscaled = true;
      result = await solveExactKb((q) => canvasToJpegBytes(workingCanvas, q), minBytes, maxBytes);
    }
    scale -= 0.12;
  }

  let finalBytes = result.bytes;
  let padded = false;
  if (opts.allowMinPadding !== false && finalBytes.byteLength < minBytes && minBytes <= maxBytes) {
    const targetBytes = Math.min(maxBytes - 256, Math.round(minBytes + 512));
    finalBytes = padJpegToMinBytes(finalBytes, Math.max(minBytes, targetBytes));
    padded = finalBytes.byteLength > result.bytes.byteLength;
  }

  return {
    bytes: finalBytes,
    width: workingCanvas.width,
    height: workingCanvas.height,
    quality: result.quality,
    withinRange: finalBytes.byteLength >= minBytes && finalBytes.byteLength <= maxBytes,
    downscaled,
    padded,
  };
}
