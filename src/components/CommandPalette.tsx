import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, ShieldCheck, X } from 'lucide-react';
import { getCategoryColor } from '../data/categoryColors';
import { ToolDefinition } from '../types/tool';
import { DynamicIcon } from './DynamicIcon';
import { scoreSearchAlias } from '../lib/searchAliases';
import { ALL_PRESET_TOOLS } from '../tools/registry';

interface CommandPaletteProps {
  open: boolean;
  tools: ToolDefinition[];
  onClose: () => void;
  onSelect: (tool: ToolDefinition) => void;
}

export function CommandPalette({ open, tools, onClose, onSelect }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tools.slice(0, 14);
    const pool = [...tools, ...ALL_PRESET_TOOLS];
    return pool
      .map((t) => {
        const hay = [t.name, t.description, t.details, t.category, ...t.tags, ...(t.extensions ?? [])]
          .join(' ')
          .toLowerCase();
        const aliasScore = scoreSearchAlias(t.id, q);
        const textScore = hay.includes(q) ? 50 : 0;
        const nameScore = t.name.toLowerCase().includes(q) ? 40 : 0;
        return { tool: t, score: aliasScore + textScore + nameScore };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20)
      .map((item) => item.tool);
  }, [query, tools]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  const highlighted = matches[activeIdx];
  const highlightedCol = getCategoryColor(highlighted?.category);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(matches.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && highlighted) {
      e.preventDefault();
      onSelect(highlighted);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="animate-modal-pop w-full max-w-3xl rounded-2xl surface-paper overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--edge)]">
          <Search className="w-4 h-4 text-[var(--brand-accent)] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${tools.length} tools, extensions (.pdf, .xlsx), or actions...`}
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 opacity-60">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 max-h-[60vh]">
          <div className="md:col-span-7 overflow-y-auto divide-y divide-[var(--edge)] border-r border-[var(--edge)]">
            {matches.length === 0 ? (
              <div className="p-8 text-center text-xs opacity-60">No tools matched &ldquo;{query}&rdquo;</div>
            ) : (
              matches.map((tool, idx) => {
                const col = getCategoryColor(tool.category);
                return (
                  <button
                    key={tool.id}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => {
                      onSelect(tool);
                      onClose();
                    }}
                    className={`w-full text-left px-4 py-2.5 flex items-center gap-3 transition ${
                      idx === activeIdx
                        ? 'bg-[var(--surface-2)]'
                        : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div
                      style={{ backgroundColor: `color-mix(in srgb, ${col} 55%, var(--surface))` }}
                      className="w-8 h-8 rounded-lg cat-tile text-zinc-900 flex items-center justify-center shrink-0"
                    >
                      <DynamicIcon name={tool.icon} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate">{tool.name}</div>
                      <div className="text-[11px] opacity-65 truncate">{tool.description}</div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 opacity-40 shrink-0" />
                  </button>
                );
              })
            )}
          </div>

          <div className="hidden md:flex md:col-span-5 flex-col justify-between p-5 bg-[var(--paper-2)]">
            {highlighted ? (
              <div className="space-y-3.5">
                <div
                  style={{ backgroundColor: `color-mix(in srgb, ${highlightedCol} 55%, var(--surface))` }}
                  className="w-11 h-11 rounded-xl cat-tile text-zinc-900 flex items-center justify-center"
                >
                  <DynamicIcon name={highlighted.icon} className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold">{highlighted.name}</h4>
                  <p className="text-xs opacity-70 mt-1 leading-relaxed">
                    {highlighted.description}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-[11px] opacity-80 leading-relaxed">
                  <div className="font-semibold mb-1">How it works locally</div>
                  {highlighted.details}
                </div>
                {highlighted.extensions && (
                  <div className="flex flex-wrap gap-1">
                    {highlighted.extensions.map((ext) => (
                      <span key={ext} className="px-2 py-0.5 rounded border border-[var(--edge)] bg-[var(--surface)] text-[10px] font-mono">
                        {ext}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div />
            )}
            <div className="flex items-center justify-between text-[11px] opacity-60 pt-3 border-t border-[var(--edge)]">
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" /> Zero Upload
              </span>
              <span>↑↓ · ↵ Open</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
