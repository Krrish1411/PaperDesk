import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { registerOutputSink } from '../lib/publishOutput';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  toasts: ToastItem[];
  showToast: (title: string, options?: { description?: string; tone?: ToastTone; durationMs?: number }) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

// Global imperative bridge so standalone tool modules can trigger toasts without prop drilling
type ToastDispatcher = (title: string, options?: { description?: string; tone?: ToastTone; durationMs?: number }) => void;
let globalDispatcher: ToastDispatcher | null = null;

export function notifyToast(
  title: string,
  options?: { description?: string; tone?: ToastTone; durationMs?: number },
): void {
  globalDispatcher?.(title, options);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, options?: { description?: string; tone?: ToastTone; durationMs?: number }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const tone = options?.tone ?? 'success';
      const durationMs = options?.durationMs ?? 3200;
      setToasts((prev) => [...prev.slice(-3), { id, title, description: options?.description, tone }]);
      if (durationMs > 0) {
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, durationMs);
      }
    },
    [],
  );

  useEffect(() => {
    globalDispatcher = showToast;
    return () => {
      if (globalDispatcher === showToast) globalDispatcher = null;
    };
  }, [showToast]);

  // Automatically toast whenever any tool publishes a downloaded file
  useEffect(() => {
    return registerOutputSink((blob, filename) => {
      const kb = blob.size >= 1024 * 1024
        ? `${(blob.size / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.max(0.1, blob.size / 1024).toFixed(1)} KB`;
      showToast(`Saved ${filename}`, {
        description: `${kb} · Added to File Tray`,
        tone: 'success',
        durationMs: 3200,
      });
    });
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ toasts, showToast, dismissToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      toasts: [],
      showToast: () => {},
      dismissToast: () => {},
    };
  }
  return ctx;
}
