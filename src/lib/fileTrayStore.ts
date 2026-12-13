import type { ToolDataKind } from '../types/tool';
import { detectFileDataKind } from './toolContracts';

export interface TrayItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: ToolDataKind;
  sourceToolId?: string;
  createdAt: number;
  blob: Blob;
}

export interface TraySettings {
  keepFiles: boolean;
  maxTotalMb: number;
}

const DB_NAME = 'paperdesk-file-tray-v1';
const STORE_NAME = 'items';
const SETTINGS_KEY = 'paperdesk_tray_settings_v1';

export const DEFAULT_TRAY_SETTINGS: TraySettings = {
  keepFiles: true,
  maxTotalMb: 50,
};

export function loadTraySettings(): TraySettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_TRAY_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<TraySettings>;
    return {
      keepFiles: typeof parsed.keepFiles === 'boolean' ? parsed.keepFiles : true,
      maxTotalMb:
        typeof parsed.maxTotalMb === 'number' && parsed.maxTotalMb >= 5 && parsed.maxTotalMb <= 500
          ? parsed.maxTotalMb
          : 50,
    };
  } catch {
    return DEFAULT_TRAY_SETTINGS;
  }
}

export function saveTraySettings(settings: TraySettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

function openTrayDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open tray DB'));
  });
}

export async function idbGetAllTrayItems(): Promise<TrayItem[]> {
  try {
    const db = await openTrayDb();
    return await new Promise<TrayItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as TrayItem[]) || [];
        items.sort((a, b) => b.createdAt - a.createdAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function idbPutTrayItem(item: TrayItem): Promise<void> {
  try {
    const db = await openTrayDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // gracefully fall back to in-memory only
  }
}

export async function idbDeleteTrayItem(id: string): Promise<void> {
  try {
    const db = await openTrayDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function idbClearTray(): Promise<void> {
  try {
    const db = await openTrayDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function makeTrayItemFromFile(file: File | Blob, name?: string, sourceToolId?: string): TrayItem {
  const filename = name || (file instanceof File ? file.name : 'output.bin');
  const mimeType = file.type || 'application/octet-stream';
  return {
    id: `tray-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: filename,
    mimeType,
    size: file.size,
    kind: detectFileDataKind({ name: filename, type: mimeType }),
    sourceToolId,
    createdAt: Date.now(),
    blob: file,
  };
}

export function trayItemToFile(item: TrayItem): File {
  return new File([item.blob], item.name, {
    type: item.mimeType,
    lastModified: item.createdAt,
  });
}

/**
 * Enforces the configured total byte limit by evicting oldest items first.
 */
export function enforceTraySizeLimit(items: TrayItem[], maxTotalMb: number): {
  kept: TrayItem[];
  evicted: TrayItem[];
} {
  const maxBytes = maxTotalMb * 1024 * 1024;
  const sorted = [...items].sort((a, b) => b.createdAt - a.createdAt);
  const kept: TrayItem[] = [];
  const evicted: TrayItem[] = [];
  let total = 0;

  for (const item of sorted) {
    if (total + item.size <= maxBytes || kept.length === 0) {
      kept.push(item);
      total += item.size;
    } else {
      evicted.push(item);
    }
  }
  return { kept, evicted };
}
