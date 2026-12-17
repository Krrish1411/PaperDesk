import { terminateFFmpeg } from './ffmpegEngine';
import { idbClearTray, idbGetAllTrayItems } from './fileTrayStore';
import { HEAVY_ENGINE_CACHE_NAME } from './offlineManager';

export interface StorageTelemetry {
  usageBytes: number;
  quotaBytes: number;
  usagePct: number;
  heavyEngineCacheBytes: number;
  trayItemCount: number;
  trayBytes: number;
}

export interface JsHeapTelemetry {
  usedBytes: number;
  limitBytes: number;
  usedPct: number;
}

export function formatStorageSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export async function getStorageTelemetry(): Promise<StorageTelemetry> {
  let usageBytes = 0;
  let quotaBytes = 0;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      usageBytes = est.usage ?? 0;
      quotaBytes = est.quota ?? 0;
    } catch {
      // ignore storage estimate unavailability
    }
  }

  let heavyEngineCacheBytes = 0;
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(HEAVY_ENGINE_CACHE_NAME);
      const keys = await cache.keys();
      for (const req of keys) {
        const resp = await cache.match(req);
        if (!resp) continue;
        const cl = Number(resp.headers.get('content-length') || '0');
        if (cl > 0) {
          heavyEngineCacheBytes += cl;
        } else {
          const buf = await resp.arrayBuffer();
          heavyEngineCacheBytes += buf.byteLength;
        }
      }
    } catch {
      // ignore cache API errors
    }
  }

  let trayItemCount = 0;
  let trayBytes = 0;
  try {
    const items = await idbGetAllTrayItems();
    trayItemCount = items.length;
    trayBytes = items.reduce((sum, it) => sum + (it.size || 0), 0);
  } catch {
    // ignore IDB unavailability
  }

  const effectiveUsed = Math.max(usageBytes, heavyEngineCacheBytes + trayBytes);
  const usagePct =
    quotaBytes > 0 ? Math.min(100, Math.round((effectiveUsed / quotaBytes) * 1000) / 10) : 0;

  return {
    usageBytes: effectiveUsed,
    quotaBytes,
    usagePct,
    heavyEngineCacheBytes,
    trayItemCount,
    trayBytes,
  };
}

export function getJsHeapTelemetry(): JsHeapTelemetry | null {
  try {
    const perf = typeof performance !== 'undefined' ? (performance as unknown as {
      memory?: { usedJSHeapSize?: number; jsHeapSizeLimit?: number };
    }) : null;
    const mem = perf?.memory;
    if (!mem || typeof mem.usedJSHeapSize !== 'number' || typeof mem.jsHeapSizeLimit !== 'number') {
      return null;
    }
    const usedPct =
      mem.jsHeapSizeLimit > 0
        ? Math.min(100, Math.round((mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 1000) / 10)
        : 0;
    return {
      usedBytes: mem.usedJSHeapSize,
      limitBytes: mem.jsHeapSizeLimit,
      usedPct,
    };
  } catch {
    return null;
  }
}

export async function freeBrowserMemory(options?: { clearTray?: boolean }): Promise<string> {
  terminateFFmpeg();
  if (options?.clearTray) {
    await idbClearTray();
    return 'Unloaded heavy WASM workers and cleared IndexedDB File Tray.';
  }
  return 'Unloaded heavy WASM workers cleanly to free browser RAM.';
}
