/**
 * Lazy-loaded HEIC/HEIF decoder powered by libheif-js (WASM bundled locally, zero CDN).
 */

const HEIF_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'heim',
  'heis',
  'hevm',
  'hevs',
  'mif1',
  'msf1',
]);

export interface DecodedHeicImage {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

export function isHeicExtension(filename: string): boolean {
  return /\.(heic|heif)$/i.test(filename);
}

/**
 * Inspects ISO BMFF `ftyp` header bytes to detect HEIC/HEIF containers.
 */
export function isHeicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  const ftyp = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  if (ftyp !== 'ftyp') return false;
  const majorBrand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
  if (HEIF_BRANDS.has(majorBrand)) return true;
  // Check compatible brands within the ftyp box
  const boxSize = Math.min(
    bytes.length,
    ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0
  );
  for (let offset = 16; offset + 4 <= boxSize && offset + 4 <= 64; offset += 4) {
    const brand = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    ).toLowerCase();
    if (HEIF_BRANDS.has(brand)) return true;
  }
  return false;
}

type LibHeifInstance = {
  HeifDecoder: new () => {
    decode: (data: Uint8Array) => Array<{
      get_width: () => number;
      get_height: () => number;
      display: (
        imageData: { data: Uint8ClampedArray; width: number; height: number },
        cb: (result: { data: Uint8ClampedArray; width: number; height: number } | null) => void
      ) => void;
    }>;
  };
};

let libheifPromise: Promise<LibHeifInstance> | null = null;

async function getLibHeif(): Promise<LibHeifInstance> {
  if (!libheifPromise) {
    libheifPromise = import('libheif-js/wasm-bundle').then((mod) => {
      const resolved = (mod as unknown as { default?: unknown }).default ?? mod;
      if (typeof resolved === 'function') {
        return (resolved as () => LibHeifInstance)();
      }
      return resolved as LibHeifInstance;
    });
  }
  return libheifPromise;
}

/**
 * Decodes the primary image from HEIC/HEIF bytes into RGBA pixel data.
 */
export async function decodeHeicBytes(bytes: Uint8Array): Promise<DecodedHeicImage> {
  if (!bytes || bytes.length < 12) {
    throw new Error('Invalid HEIC file: data is too short.');
  }

  const libheif = await getLibHeif();
  const decoder = new libheif.HeifDecoder();
  const images = decoder.decode(bytes);
  if (!images || images.length === 0) {
    throw new Error('Could not decode HEIC image: no decodable image found.');
  }

  const primary = images[0];
  const width = primary.get_width();
  const height = primary.get_height();
  if (!width || !height) {
    throw new Error('Could not decode HEIC image: invalid dimensions.');
  }

  const buffer = new Uint8ClampedArray(width * height * 4);
  const displayData = await new Promise<{ data: Uint8ClampedArray; width: number; height: number }>(
    (resolve, reject) => {
      primary.display({ data: buffer, width, height }, (result) => {
        if (!result) {
          reject(new Error('HEIC decode failed while rendering pixels.'));
        } else {
          resolve(result);
        }
      });
    }
  );

  return {
    width,
    height,
    rgba: new Uint8ClampedArray(displayData.data),
  };
}

/**
 * Decodes a HEIC/HEIF File object into an HTMLCanvasElement ready for export.
 */
export async function decodeHeicFileToCanvas(file: File): Promise<HTMLCanvasElement> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { width, height, rgba } = await decodeHeicBytes(bytes);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');
  const imageData = ctx.createImageData(width, height);
  imageData.data.set(rgba);
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}
