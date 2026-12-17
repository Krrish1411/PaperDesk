import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Cpu, Download, HardDrive, RefreshCw, Trash2, Zap } from 'lucide-react';
import { notifyToast } from '../context/ToastContext';
import {
  formatStorageSize,
  freeBrowserMemory,
  getJsHeapTelemetry,
  getStorageTelemetry,
  type JsHeapTelemetry,
  type StorageTelemetry,
} from '../lib/memoryTelemetry';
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
  const [telemetry, setTelemetry] = useState<StorageTelemetry | null>(null);
  const [heap, setHeap] = useState<JsHeapTelemetry | null>(null);
  const [ramNotice, setRamNotice] = useState<string | null>(null);

  const refreshTelemetry = useCallback(async () => {
    const [st, hp] = await Promise.all([
      getStorageTelemetry(),
      Promise.resolve(getJsHeapTelemetry()),
    ]);
    setTelemetry(st);
    setHeap(hp);
  }, []);

  const refreshCached = useCallback(async () => {
    const next: Record<string, GroupState> = {};
    for (const g of groups) {
      const cached = await isEngineGroupCached(g).catch(() => false);
      next[g.id] = { cached, downloading: false, pct: cached ? 100 : 0, error: '' };
    }
    setStates(next);
    await refreshTelemetry();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTelemetry]);

  useEffect(() => {
    void refreshCached();
  }, [refreshCached]);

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
      await refreshTelemetry();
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

  const handleUnloadWasm = async () => {
    const msg = await freeBrowserMemory();
    setRamNotice(msg);
    notifyToast(msg, { tone: 'success' });
    await refreshTelemetry();
  };

  const handleClear = async () => {
    await clearHeavyEngineCache();
    await refreshCached();
    notifyToast('Cleared cached offline WASM engines.', { tone: 'info' });
  };

  return (
    <div className="space-y-4">
      {/* RAM & Browser Storage Telemetry Panel */}
      <div className="rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[var(--brand-accent)]" />
            <h3 className="text-xs font-extrabold uppercase tracking-tight">
              RAM &amp; Browser Storage
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {heap && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)] font-mono text-[11px] font-semibold">
                <Cpu className="w-3 h-3 text-[var(--brand-accent)]" />
                JS Heap: {formatStorageSize(heap.usedBytes)} / {formatStorageSize(heap.limitBytes)} ({heap.usedPct}%)
              </span>
            )}
            <button
              type="button"
              onClick={() => void refreshTelemetry()}
              aria-label="Refresh memory telemetry"
              className="p-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-3)] hover:text-[var(--ink)]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] font-semibold">
            <span>
              Storage Used:{' '}
              {telemetry
                ? `${formatStorageSize(telemetry.usageBytes)}${telemetry.quotaBytes > 0 ? ` / ${formatStorageSize(telemetry.quotaBytes)}` : ''}`
                : 'Measuring…'}
            </span>
            {telemetry && telemetry.quotaBytes > 0 && (
              <span className="font-mono text-[var(--ink-3)]">{telemetry.usagePct}%</span>
            )}
          </div>
          <div className="w-full h-2 rounded-full bg-[var(--edge)] overflow-hidden">
            <div
              className="h-full bg-[var(--brand-accent)] transition-all"
              style={{ width: `${telemetry ? Math.max(telemetry.usageBytes > 0 ? 2 : 0, telemetry.usagePct) : 0}%` }}
            />
          </div>
        </div>

        {telemetry && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-xl border border-[var(--edge)] bg-[var(--surface)] px-3 py-2 flex items-center justify-between">
              <span className="text-[var(--ink-3)] font-semibold">Offline WASM Engines</span>
              <span className="font-mono font-bold">{formatStorageSize(telemetry.heavyEngineCacheBytes)}</span>
            </div>
            <div className="rounded-xl border border-[var(--edge)] bg-[var(--surface)] px-3 py-2 flex items-center justify-between">
              <span className="text-[var(--ink-3)] font-semibold">
                File Tray ({telemetry.trayItemCount} {telemetry.trayItemCount === 1 ? 'item' : 'items'})
              </span>
              <span className="font-mono font-bold">{formatStorageSize(telemetry.trayBytes)}</span>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => void handleUnloadWasm()}
            className="btn-paper inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface)] border border-[var(--edge)]"
          >
            <Zap className="w-3.5 h-3.5 text-[var(--brand-accent)]" /> Unload Heavy WASM Engines (Free RAM)
          </button>
          <button
            type="button"
            onClick={() => void handleClear()}
            className="btn-paper inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface)] border border-[var(--edge)]"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear Cached Engines
          </button>
        </div>

        {ramNotice && (
          <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            {ramNotice}
          </p>
        )}
      </div>

      {/* Offline Engine Download Groups */}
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
                    onClick={() => void handleDownload(g)}
                    className="btn-paper inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--paper-2)] disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {st.downloading ? `Downloading ${st.pct}%` : 'Download for offline'}
                  </button>
                )}
              </div>
              {st.downloading && (
                <div className="w-full h-1.5 rounded-full bg-[var(--edge)] overflow-hidden">
                  <div className="h-full bg-[var(--brand-accent)] transition-all" style={{ width: `${st.pct}%` }} />
                </div>
              )}
              {st.error && <p className="text-[11px] text-rose-500 font-medium">{st.error}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
