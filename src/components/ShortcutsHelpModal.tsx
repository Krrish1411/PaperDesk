import { Keyboard, X } from 'lucide-react';
import { SHORTCUT_LABELS, type ShortcutAction } from '../hooks/useShortcuts';

export interface ShortcutsHelpModalProps {
  open: boolean;
  shortcuts: Record<ShortcutAction, string>;
  onClose: () => void;
  onOpenSettings: () => void;
}

export function ShortcutsHelpModal({
  open,
  shortcuts,
  onClose,
  onOpenSettings,
}: ShortcutsHelpModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4" onClick={onClose}>
      <div className="surface-paper w-full max-w-lg rounded-2xl p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--edge)] pb-2.5">
          <div className="font-extrabold text-sm inline-flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[var(--brand-accent)]" /> Keyboard Shortcuts
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-black/5"><X className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {(Object.keys(SHORTCUT_LABELS) as ShortcutAction[]).map((act) => (
            <div key={act} className="flex items-center justify-between px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
              <span>{SHORTCUT_LABELS[act]}</span>
              <kbd className="keycap">{shortcuts[act]}</kbd>
            </div>
          ))}
        </div>
        <div className="flex justify-between items-center pt-1 text-[11px] opacity-65">
          <span>You can customize any shortcut in Settings.</span>
          <button type="button" onClick={() => { onClose(); onOpenSettings(); }} className="text-[var(--brand-accent)] font-bold hover:underline">
            Customize in Settings
          </button>
        </div>
      </div>
    </div>
  );
}
