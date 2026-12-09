import { useCallback, useState } from 'react';

export interface RecentFileEntry {
  id: string;
  name: string;
  size: number;
  type: string;
  toolId: string;
  openedAt: number;
}

const STORAGE_KEY = 'paperdesk_recent_files_v1';
const LEGACY_KEY = 'localbox_recent_files_v1';

// In-memory session cache for quick re-open without storing large files in localStorage
const sessionFileCache = new Map<string, File>();

function loadRecentFiles(): RecentFileEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
    return raw ? (JSON.parse(raw) as RecentFileEntry[]) : [];
  } catch {
    return [];
  }
}

export function useRecentFiles() {
  const [recentFiles, setRecentFiles] = useState<RecentFileEntry[]>(loadRecentFiles);

  const addRecentFile = useCallback(
    (file: File, toolId: string, enabled = true, keepCopy = true) => {
      if (!enabled) return;
      const id = `${file.name}_${file.size}`;
      if (keepCopy) sessionFileCache.set(id, file);

      setRecentFiles((prev) => {
        const entry: RecentFileEntry = {
          id,
          name: file.name,
          size: file.size,
          type: file.type || 'application/octet-stream',
          toolId,
          openedAt: Date.now(),
        };
        const next = [entry, ...prev.filter((item) => item.id !== id)].slice(0, 8);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [],
  );

  const getCachedFile = useCallback((id: string) => sessionFileCache.get(id) ?? null, []);

  const clearRecentFiles = useCallback(() => {
    sessionFileCache.clear();
    setRecentFiles([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return { recentFiles, addRecentFile, getCachedFile, clearRecentFiles };
}
