import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  enforceTraySizeLimit,
  idbClearTray,
  idbDeleteTrayItem,
  idbGetAllTrayItems,
  idbPutTrayItem,
  loadTraySettings,
  makeTrayItemFromFile,
  saveTraySettings,
  trayItemToFile,
  type TrayItem,
  type TraySettings,
} from '../lib/fileTrayStore';
import { registerOutputSink } from '../lib/publishOutput';

export interface LatestTrayOutput {
  id: string;
  toolId: string;
  file: File;
}

interface FileTrayContextValue {
  items: TrayItem[];
  settings: TraySettings;
  isOpen: boolean;
  lastAddedId: string | null;
  latestOutput: LatestTrayOutput | null;
  setIsOpen: (open: boolean) => void;
  addFile: (file: File | Blob, name?: string, sourceToolId?: string) => Promise<TrayItem | null>;
  removeItem: (id: string) => Promise<void>;
  clearTray: () => Promise<void>;
  updateSettings: (patch: Partial<TraySettings>) => void;
  toFile: (item: TrayItem) => File;
}

const FileTrayContext = createContext<FileTrayContextValue | null>(null);

export function FileTrayProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<TrayItem[]>([]);
  const [settings, setSettings] = useState<TraySettings>(loadTraySettings);
  const [isOpen, setIsOpen] = useState(false);
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const [latestOutput, setLatestOutput] = useState<LatestTrayOutput | null>(null);

  useEffect(() => {
    if (!settings.keepFiles) return;
    idbGetAllTrayItems().then((loaded) => {
      if (loaded.length > 0) setItems(loaded);
    });
  }, [settings.keepFiles]);

  const addFile = useCallback(
    async (file: File | Blob, name?: string, sourceToolId?: string): Promise<TrayItem | null> => {
      const item = makeTrayItemFromFile(file, name, sourceToolId);
      setItems((prev) => {
        const next = [item, ...prev];
        const { kept, evicted } = enforceTraySizeLimit(next, settings.maxTotalMb);
        if (settings.keepFiles) {
          void idbPutTrayItem(item);
          for (const ev of evicted) void idbDeleteTrayItem(ev.id);
        }
        return kept;
      });
      setLastAddedId(item.id);
      window.setTimeout(() => {
        setLastAddedId((curr) => (curr === item.id ? null : curr));
      }, 650);
      return item;
    },
    [settings.keepFiles, settings.maxTotalMb]
  );

  useEffect(() => {
    return registerOutputSink((blob, filename, sourceToolId) => {
      void addFile(blob, filename, sourceToolId);
      if (sourceToolId) {
        const file =
          blob instanceof File
            ? blob
            : new File([blob], filename, { type: blob.type || 'application/octet-stream' });
        setLatestOutput({
          id: `${sourceToolId}-${filename}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          toolId: sourceToolId,
          file,
        });
      }
    });
  }, [addFile]);

  const removeItem = useCallback(async (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    await idbDeleteTrayItem(id);
  }, []);

  const clearTray = useCallback(async () => {
    setItems([]);
    setLatestOutput(null);
    await idbClearTray();
  }, []);

  const updateSettings = useCallback((patch: Partial<TraySettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveTraySettings(next);
      if (!next.keepFiles) {
        void idbClearTray();
      }
      return next;
    });
  }, []);

  return (
    <FileTrayContext.Provider
      value={{
        items,
        settings,
        isOpen,
        lastAddedId,
        latestOutput,
        setIsOpen,
        addFile,
        removeItem,
        clearTray,
        updateSettings,
        toFile: trayItemToFile,
      }}
    >
      {children}
    </FileTrayContext.Provider>
  );
}

export function useFileTray(): FileTrayContextValue {
  const ctx = useContext(FileTrayContext);
  if (!ctx) {
    return {
      items: [],
      settings: { keepFiles: true, maxTotalMb: 50 },
      isOpen: false,
      lastAddedId: null,
      latestOutput: null,
      setIsOpen: () => {},
      addFile: async () => null,
      removeItem: async () => {},
      clearTray: async () => {},
      updateSettings: () => {},
      toFile: trayItemToFile,
    };
  }
  return ctx;
}
