import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToast } from '../context/ToastContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed top-16 left-3 right-3 sm:left-auto sm:right-4 z-[90] flex flex-col gap-2 sm:w-full sm:max-w-sm pointer-events-none"
    >
      {toasts.map((t) => {
        const Icon =
          t.tone === 'error'
            ? XCircle
            : t.tone === 'warning'
              ? AlertTriangle
              : t.tone === 'info'
                ? Info
                : CheckCircle2;
        const iconCls =
          t.tone === 'error'
            ? 'text-rose-500'
            : t.tone === 'warning'
              ? 'text-amber-500'
              : t.tone === 'info'
                ? 'text-sky-500'
                : 'text-emerald-600 dark:text-emerald-400';

        return (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto surface-paper rounded-xl border border-[var(--edge-strong)] px-3.5 py-2.5 shadow-lg flex items-start gap-2.5 animate-modal-pop"
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconCls}`} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold leading-snug truncate text-[var(--ink)]">{t.title}</div>
              {t.description && (
                <div className="text-[11px] opacity-70 truncate mt-0.5 text-[var(--ink-2)]">
                  {t.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg opacity-55 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
