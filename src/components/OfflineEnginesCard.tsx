import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Trash2 } from 'lucide-react';
import {
  clearHeavyEngineCache,
  downloadEngineGroup,
  getOfflineEngineGroups,
  isEngineGroupCached,
  type OfflineEngineGroup,
} from '../lib/offlineManager';

interface GroupState {
  cached: boolean;
  downloading: boolean;
  pct: number;
  error: string;
}

export function OfflineEnginesCard() {
  const groups = getOfflineEngineGroups(import.meta.env.BASE_URL || './');
  const [states, setStates] = useState<Record<string, GroupState>>({});

  const refreshCached = async () => {
    const next: Record<string, GroupState> = {};
    for (const g of groups) {
      const cached = await isEngineGroupCached(g).catch(() => false);
      next[g.id] = { cached, downloading: false, pct: cached ? 100 : 0, error: '' };
    }
    setStates(next);
  };

  useEffect(() => {
    void refreshCached();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownload = async (group: OfflineEngineGroup) => {
    setStates((prev) => ({
      ...prev,
      [group.id]: { cached: false, downloading: true, pct: 0, error: '' },
    }));
    try {
      await downloadEngineGroup(group, (p) => {
        const pct =
          p.totalFiles > 0 ? Math.min(99, Math.round(((p.completedFiles + 0.1) / p.totalFiles) * 100)) : 0;
        setStates((prev) => ({
          ...prev,
          [group.id]: { cached: false, downloading: true, pct, error: '' },
        }));
      });
      setStates((prev) => ({
        ...prev,
        [group.id]: { cached: true, downloading: false, pct: 100, error: '' },
      }));
    } catch (err) {
      setStates((prev) => ({
        ...prev,
        [group.id]: {
          cached: false,
          downloading: false,
          pct: 0,
          error: err instanceof Error ? err.message : 'Download failed.',
        },
      }));
    }
  };

  const handleClear = async () => {
    await clearHeavyEngineCache();
    await refreshCached();
  };

  return (
    <div className="space-y-3">
      {groups.map((g) => {
        const st = states[g.id] ?? { cached: false, downloading: false, pct: 0, error: '' };
        return (
          <div
            key={g.id}
            className="rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3.5 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold">{g.label}</div>
                <div className="text-[11px] opacity-65">
                  {g.description} (~{g.estimatedMb} MB)
                </div>
              </div>
              {st.cached ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Ready offline
                </span>
              ) : (
                <button
                  type="button"
                  disabled={st.downloading}
                  onClick={() => handleDownload(g)}
                  className="btn-paper inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--paper-2)] disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  {st.downloading ? `Downloading ${st.pct}%` : 'Download for offline'}
                </button>
              )}
            </div>
            {st.downloading && (
              <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div className="h-full bg-[var(--brand-accent)] transition-all" style={{ width: `${st.pct}%` }} />
              </div>
            )}
            {st.error && <p className="text-[11px] text-rose-500 font-medium">{st.error}</p>}
          </div>
        );
      })}
      <button
        type="button"
        onClick={handleClear}
        className="btn-paper inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface)]"
      >
        <Trash2 className="w-3.5 h-3.5" /> Clear Cached Heavy Engines
      </button>
    </div>
  );
}
