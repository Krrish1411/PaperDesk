/**
 * Manages optional offline downloading of heavy WASM/data engines into Cache Storage.
 * Keeps initial app precache fast while letting users click "Download for offline" with real progress.
 */

import { resolveRootAsset } from './assetUrl';

export const HEAVY_ENGINE_CACHE_NAME = 'paperdesk-heavy-engines-v1';

export interface OfflineEngineGroup {
  id: 'ocr' | 'video' | 'pdf-fonts';
  label: string;
  description: string;
  estimatedMb: number;
  urls: string[];
}

export function getOfflineEngineGroups(baseUrl = './'): OfflineEngineGroup[] {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return [
    {
      id: 'ocr',
      label: 'OCR Engine (Tesseract + Languages)',
      description: 'Worker, LSTM WASM cores, and eng/hin/spa/fra/deu trained data.',
      estimatedMb: 16,
      urls: [
        `${base}tesseract/worker.min.js`,
        `${base}tesseract/tesseract-core-lstm.wasm.js`,
        `${base}tesseract/tesseract-core-simd-lstm.wasm.js`,
        `${base}tesseract/lang/eng.traineddata.gz`,
        `${base}tesseract/lang/hin.traineddata.gz`,
        `${base}tesseract/lang/spa.traineddata.gz`,
        `${base}tesseract/lang/fra.traineddata.gz`,
        `${base}tesseract/lang/deu.traineddata.gz`,
      ],
    },
    {
      id: 'video',
      label: 'Video Engine (ffmpeg.wasm)',
      description: 'Local single-threaded video & audio encoder for compression, trim, and conversion.',
      estimatedMb: 31,
      urls: [`${base}ffmpeg/ffmpeg-core.js`, `${base}ffmpeg/ffmpeg-core.wasm`],
    },
    {
      id: 'pdf-fonts',
      label: 'PDF Crypto & Unicode Fonts (qpdf + NotoSans)',
      description: 'AES-256 PDF lock/unlock WASM and self-hosted ₹ Unicode fonts for offline PDF exports.',
      estimatedMb: 3,
      urls: [
        `${base}qpdf/qpdf.wasm`,
        `${base}fonts/NotoSans-Regular.ttf`,
        `${base}fonts/NotoSans-Bold.ttf`,
      ],
    },
  ];
}

export interface OfflineDownloadProgress {
  completedFiles: number;
  totalFiles: number;
  loadedBytes: number;
  totalBytes: number;
  currentUrl: string;
}

export async function isEngineGroupCached(group: OfflineEngineGroup): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  const cache = await caches.open(HEAVY_ENGINE_CACHE_NAME);
  for (const url of group.urls) {
    const abs = resolveRootAsset(url.replace(/^\.\//, ''));
    const match = await cache.match(abs);
    if (!match) return false;
  }
  return true;
}

export async function downloadEngineGroup(
  group: OfflineEngineGroup,
  onProgress?: (p: OfflineDownloadProgress) => void
): Promise<void> {
  if (typeof caches === 'undefined') {
    throw new Error('Cache Storage is not available in this browser context.');
  }
  const cache = await caches.open(HEAVY_ENGINE_CACHE_NAME);
  let loadedBytes = 0;
  let totalBytes = 0;

  for (let i = 0; i < group.urls.length; i++) {
    const absUrl = resolveRootAsset(group.urls[i].replace(/^\.\//, ''));
    const resp = await fetch(absUrl);
    if (!resp.ok) {
      throw new Error(`Failed to fetch ${group.urls[i]} (HTTP ${resp.status}).`);
    }
    const contentLen = Number(resp.headers.get('content-length') || '0');
    if (contentLen > 0) totalBytes += contentLen;

    const cloneForCache = resp.clone();
    if (resp.body && resp.body.getReader) {
      const reader = resp.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          loadedBytes += value.byteLength;
          onProgress?.({
            completedFiles: i,
            totalFiles: group.urls.length,
            loadedBytes,
            totalBytes: Math.max(totalBytes, loadedBytes),
            currentUrl: group.urls[i],
          });
        }
      }
    } else {
      const buf = await resp.arrayBuffer();
      loadedBytes += buf.byteLength;
    }

    await cache.put(absUrl, cloneForCache);
    onProgress?.({
      completedFiles: i + 1,
      totalFiles: group.urls.length,
      loadedBytes,
      totalBytes: Math.max(totalBytes, loadedBytes),
      currentUrl: group.urls[i],
    });
  }
}

export async function clearHeavyEngineCache(): Promise<void> {
  if (typeof caches === 'undefined') return;
  await caches.delete(HEAVY_ENGINE_CACHE_NAME);
}
