import { useEffect, useRef, useState } from 'react';
import { Check, FolderPlus, Plus } from 'lucide-react';
import { ToolCollection } from '../hooks/useToolCollections';
import { notifyToast } from '../context/ToastContext';

interface CollectionPickerProps {
  toolId: string;
  toolName: string;
  collections: ToolCollection[];
  onToggle: (collectionId: string, toolId: string) => void;
  onCreate: (name: string, initialToolIds?: string[]) => ToolCollection | null;
}

export function CollectionPicker({
  toolId,
  toolName,
  collections,
  onToggle,
  onCreate,
}: CollectionPickerProps) {
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  const memberCount = collections.filter((c) => c.toolIds.includes(toolId)).length;

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleCreate = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const created = onCreate(trimmed, [toolId]);
    if (created) {
      notifyToast(`Added to "${created.name}"`, { description: toolName, tone: 'success' });
      setNewName('');
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`btn-paper inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold ${
          memberCount > 0 ? 'bg-[var(--paper-2)] border-[var(--brand-accent)]/50' : 'bg-[var(--surface)]'
        }`}
        title="Save tool to a custom collection"
      >
        <FolderPlus className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">{memberCount > 0 ? `Saved (${memberCount})` : 'Save'}</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 z-50 surface-paper rounded-2xl border border-[var(--edge-strong)] p-3 shadow-xl space-y-2.5 animate-modal-pop">
          <div className="text-[11px] font-bold opacity-65">Add to Collection</div>
          <div className="max-h-44 overflow-y-auto space-y-1">
            {collections.length === 0 ? (
              <div className="text-xs opacity-60 py-2">No collections yet. Create one below.</div>
            ) : (
              collections.map((col) => {
                const active = col.toolIds.includes(toolId);
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => {
                      onToggle(col.id, toolId);
                      notifyToast(
                        active ? `Removed from "${col.name}"` : `Added to "${col.name}"`,
                        { description: toolName, tone: 'info' },
                      );
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs font-semibold transition ${
                      active
                        ? 'bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]'
                        : 'hover:bg-[var(--paper-2)]'
                    }`}
                  >
                    <span className="truncate">{col.name}</span>
                    <span className="inline-flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] opacity-60 tabular-nums">{col.toolIds.length}</span>
                      {active && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="pt-2 border-t border-[var(--edge)] flex gap-1.5">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleCreate();
                }
              }}
              placeholder="New pack name..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] text-xs outline-none"
            />
            <button
              type="button"
              disabled={!newName.trim()}
              onClick={handleCreate}
              className="btn-primary px-2.5 py-1.5 rounded-lg text-xs font-bold disabled:opacity-40 inline-flex items-center"
              title="Create collection and add tool"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
