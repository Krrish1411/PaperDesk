import { useCallback, useMemo, useState } from 'react';

interface UsageEntry {
  count: number;
  lastUsed: number;
}

interface UsageState {
  pinned: string[];
  usage: Record<string, UsageEntry>;
}

const STORAGE_KEY = 'paperdesk_tool_usage_v1';
const LEGACY_KEY = 'localbox_tool_usage_v1';

const DEFAULT_PINNED = ['office-studio', 'pdf-to-excel', 'excel-to-pdf', 'pdf-merge'];

function loadState(): UsageState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
    if (!raw) return { pinned: DEFAULT_PINNED, usage: {} };
    const parsed = JSON.parse(raw) as Partial<UsageState>;
    return {
      pinned: Array.isArray(parsed.pinned) ? parsed.pinned : DEFAULT_PINNED,
      usage: parsed.usage && typeof parsed.usage === 'object' ? parsed.usage : {},
    };
  } catch {
    return { pinned: DEFAULT_PINNED, usage: {} };
  }
}

export function useToolUsage() {
  const [state, setState] = useState<UsageState>(loadState);

  const persist = (next: UsageState) => {
    setState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const recordUse = useCallback((toolId: string) => {
    setState((prev) => {
      const existing = prev.usage[toolId] ?? { count: 0, lastUsed: 0 };
      const next: UsageState = {
        ...prev,
        usage: {
          ...prev.usage,
          [toolId]: {
            count: existing.count + 1,
            lastUsed: Date.now(),
          },
        },
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const togglePin = useCallback((toolId: string) => {
    setState((prev) => {
      const exists = prev.pinned.includes(toolId);
      const pinned = exists
        ? prev.pinned.filter((id) => id !== toolId)
        : [toolId, ...prev.pinned];
      const next = { ...prev, pinned };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    persist({ pinned: DEFAULT_PINNED, usage: {} });
  }, []);

  /** Top tools sorted by pinned status, then recency & frequency */
  const topToolIds = useMemo(() => {
    const usedIds = Object.entries(state.usage)
      .sort((a, b) => {
        // Combine frequency and recency
        const scoreA = a[1].count * 10 + a[1].lastUsed / 1e12;
        const scoreB = b[1].count * 10 + b[1].lastUsed / 1e12;
        return scoreB - scoreA;
      })
      .map(([id]) => id);

    const combined = [...state.pinned];
    for (const id of usedIds) {
      if (!combined.includes(id)) combined.push(id);
    }
    return combined.slice(0, 8);
  }, [state]);

  return {
    pinnedIds: state.pinned,
    usageMap: state.usage,
    topToolIds,
    recordUse,
    togglePin,
    clearHistory,
  };
}
