export interface Point2D {
  x: number;
  y: number;
}

export type ScanFilterMode = 'magic' | 'bw' | 'grayscale' | 'original';

/**
 * Solves an 8x8 linear system A * x = b using Gaussian elimination with partial pivoting.
 */
function solveLinear8(A: number[][], b: number[]): number[] {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-12) {
      throw new Error('Degenerate corner polygon — corners must not be collinear.');
    }
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let c = col; c <= n; c++) {
      M[col][c] /= pivot;
    }
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      if (factor === 0) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  return M.map((row) => row[n]);
}

/**
 * Computes a 3x3 projective homography matrix H (flattened length-9 array)
 * mapping 4 points `from` -> `to`.
 *
 * For inverse warping (destination pixel -> source pixel), call:
 * `solveHomography(dstRectCorners, srcQuadCorners)`.
 */
export function solveHomography(
  from: [Point2D, Point2D, Point2D, Point2D],
  to: [Point2D, Point2D, Point2D, Point2D]
): [number, number, number, number, number, number, number, number, number] {
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const x = from[i].x;
    const y = from[i].y;
    const u = to[i].x;
    const v = to[i].y;
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }

  const h = solveLinear8(A, b);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

export function applyHomographyPoint(
  H: readonly number[],
  x: number,
  y: number
): Point2D {
  const w = H[6] * x + H[7] * y + H[8];
  return {
    x: (H[0] * x + H[1] * y + H[2]) / w,
    y: (H[3] * x + H[4] * y + H[5]) / w,
  };
}

/**
 * Computes recommended output pixel dimensions preserving the scanned page aspect ratio.
 */
export function estimateQuadOutputSize(
  corners: [Point2D, Point2D, Point2D, Point2D],
  maxEdge = 1600
): { width: number; height: number } {
  const [tl, tr, br, bl] = corners;
  const dist = (a: Point2D, b: Point2D) => Math.hypot(a.x - b.x, a.y - b.y);
  const topW = dist(tl, tr);
  const botW = dist(bl, br);
  const leftH = dist(tl, bl);
  const rightH = dist(tr, br);

  let width = Math.max(120, Math.round(Math.max(topW, botW)));
  let height = Math.max(120, Math.round(Math.max(leftH, rightH)));

  const largest = Math.max(width, height);
  if (largest > maxEdge) {
    const scale = maxEdge / largest;
    width = Math.max(120, Math.round(width * scale));
    height = Math.max(120, Math.round(height * scale));
  }
  return { width, height };
}

/**
 * Performs inverse-mapped bilinear perspective rectification + optional document scan filter.
 */
export function applyPerspectiveWarp(
  src: { data: Uint8ClampedArray; width: number; height: number },
  corners: [Point2D, Point2D, Point2D, Point2D],
  outWidth: number,
  outHeight: number,
  filter: ScanFilterMode
): Uint8ClampedArray {
  const dstQuad: [Point2D, Point2D, Point2D, Point2D] = [
    { x: 0, y: 0 },
    { x: outWidth - 1, y: 0 },
    { x: outWidth - 1, y: outHeight - 1 },
    { x: 0, y: outHeight - 1 },
  ];
  // Inverse homography: destination pixel -> source pixel
  const H = solveHomography(dstQuad, corners);
  const out = new Uint8ClampedArray(outWidth * outHeight * 4);
  const sData = src.data;
  const sw = src.width;
  const sh = src.height;

  // First pass: warp RGB with bilinear interpolation
  let lumSum = 0;
  const pixelCount = outWidth * outHeight;

  for (let y = 0; y < outHeight; y++) {
    for (let x = 0; x < outWidth; x++) {
      const denom = H[6] * x + H[7] * y + H[8];
      const sx = (H[0] * x + H[1] * y + H[2]) / denom;
      const sy = (H[3] * x + H[4] * y + H[5]) / denom;
      const outIdx = (y * outWidth + x) * 4;

      if (sx < 0 || sy < 0 || sx >= sw - 1 || sy >= sh - 1) {
        const cx = Math.max(0, Math.min(sw - 1, Math.round(sx)));
        const cy = Math.max(0, Math.min(sh - 1, Math.round(sy)));
        const si = (cy * sw + cx) * 4;
        const r = sData[si];
        const g = sData[si + 1];
        const b = sData[si + 2];
        out[outIdx] = r;
        out[outIdx + 1] = g;
        out[outIdx + 2] = b;
        out[outIdx + 3] = 255;
        lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
        continue;
      }

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const dx = sx - x0;
      const dy = sy - y0;
      const w00 = (1 - dx) * (1 - dy);
      const w10 = dx * (1 - dy);
      const w01 = (1 - dx) * dy;
      const w11 = dx * dy;

      const i00 = (y0 * sw + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + sw * 4;
      const i11 = i01 + 4;

      const r = sData[i00] * w00 + sData[i10] * w10 + sData[i01] * w01 + sData[i11] * w11;
      const g =
        sData[i00 + 1] * w00 +
        sData[i10 + 1] * w10 +
        sData[i01 + 1] * w01 +
        sData[i11 + 1] * w11;
      const b =
        sData[i00 + 2] * w00 +
        sData[i10 + 2] * w10 +
        sData[i01 + 2] * w01 +
        sData[i11 + 2] * w11;

      out[outIdx] = r;
      out[outIdx + 1] = g;
      out[outIdx + 2] = b;
      out[outIdx + 3] = 255;
      lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
    }
  }

  if (filter === 'original') return out;

  const avgLum = pixelCount > 0 ? lumSum / pixelCount : 160;
  // Adaptive paper white point & threshold based on average brightness
  const bwThreshold = Math.max(95, Math.min(185, avgLum * 0.84));
  const whitePoint = Math.max(150, Math.min(235, avgLum * 1.08));

  for (let i = 0; i < out.length; i += 4) {
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    if (filter === 'grayscale') {
      const v = Math.min(255, Math.max(0, Math.round((lum - 18) * 1.12)));
      out[i] = v;
      out[i + 1] = v;
      out[i + 2] = v;
    } else if (filter === 'bw') {
      const v = lum >= bwThreshold ? 255 : 18;
      out[i] = v;
      out[i + 1] = v;
      out[i + 2] = v;
    } else if (filter === 'magic') {
      // Whitens paper shadows while preserving colored stamps, seals, and ink
      if (lum >= whitePoint) {
        out[i] = 255;
        out[i + 1] = 255;
        out[i + 2] = 255;
      } else {
        const gain = 255 / whitePoint;
        const boost = (c: number) => {
          const stretched = c * gain;
          // Gentle S-curve contrast to make text crisp
          const contrasted = (stretched - 128) * 1.24 + 128;
          return Math.min(255, Math.max(0, Math.round(contrasted)));
        };
        out[i] = boost(r);
        out[i + 1] = boost(g);
        out[i + 2] = boost(b);
      }
    }
  }

  return out;
}
