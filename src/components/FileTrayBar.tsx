import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  FileText,
  Layers,
  Trash2,
  X,
} from 'lucide-react';
import { useFileTray } from '../context/FileTrayContext';
import { formatBytes } from '../lib/ffmpegEngine';
import { getCompatibleToolsForKind } from '../lib/toolContracts';
import { ALL_TOOLS } from '../tools/registry';
import type { ToolDefinition } from '../types/tool';

interface FileTrayBarProps {
  onSendFileToTool: (file: File, tool: ToolDefinition) => void;
  activeToolId?: string;
}

export function FileTrayBar({ onSendFileToTool, activeToolId }: FileTrayBarProps) {
  const { items, isOpen, lastAddedId, setIsOpen, removeItem, clearTray, settings, updateSettings, toFile } =
    useFileTray();
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  const totalBytes = useMemo(() => items.reduce((acc, it) => acc + it.size, 0), [items]);

  if (items.length === 0 && !isOpen) return null;

  return (
    <div
      className="fixed bottom-[4.75rem] md:bottom-4 right-3 sm:right-5 left-auto z-40 pointer-events-none flex justify-end w-[calc(100%-1.5rem)] md:w-auto md:min-w-[360px] md:max-w-lg"
      aria-label="File Tray"
    >
      <div className="pointer-events-auto w-full rounded-2xl border border-[var(--edge-strong)] bg-[var(--surface)] shadow-xl transition-transform duration-200 ease-out">
        {/* Collapsed bar */}
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="flex items-center gap-2 text-xs font-semibold min-h-[36px] touch-manipulation"
            aria-expanded={isOpen}
            aria-label={isOpen ? 'Collapse File Tray' : 'Expand File Tray'}
          >
            <Layers className="w-4 h-4 text-[var(--brand-accent)]" />
            <span>
              File Tray ({items.length}) · {formatBytes(totalBytes)}
            </span>
            {isOpen ? <ChevronDown className="w-4 h-4 opacity-60" /> : <ChevronUp className="w-4 h-4 opacity-60" />}
          </button>

          <div className="flex items-center gap-2">
            {items[0] && !isOpen && (
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] opacity-75 max-w-[200px] truncate ${
                  lastAddedId === items[0].id ? 'tray-sheet-in' : ''
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                {items[0].name}
              </span>
            )}
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => void clearTray()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border border-[var(--edge)] hover:border-rose-500/50 hover:text-rose-500 transition min-h-[32px]"
                aria-label="Clear File Tray"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Expanded tray drawer */}
        <div
          className={`overflow-hidden transition-all duration-200 ease-out ${
            isOpen ? 'max-h-[45vh] opacity-100 border-t border-[var(--edge)]' : 'max-h-0 opacity-0'
          }`}
        >
          <div className="p-3 space-y-2 overflow-y-auto max-h-[36vh]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] opacity-75 pb-1 border-b border-[var(--edge)]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.keepFiles}
                  onChange={(e) => updateSettings({ keepFiles: e.target.checked })}
                  className="accent-[var(--brand-accent)]"
                />
                <span>Keep files in this browser (IndexedDB, max {settings.maxTotalMb} MB)</span>
              </label>
            </div>

            {items.length === 0 ? (
              <p className="text-xs opacity-60 py-3 text-center">
                No files in tray yet. Dropped files and tool outputs appear here for quick handoff.
              </p>
            ) : (
              items.map((item) => {
                const compatible = getCompatibleToolsForKind(item.kind, ALL_TOOLS, activeToolId);
                const primary = compatible.slice(0, 3);
                const showMore = expandedItemId === item.id;
                const more = compatible.slice(3, 12);

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-2.5 space-y-2 ${
                      lastAddedId === item.id ? 'tray-sheet-in' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{item.name}</div>
                        <div className="text-[10px] opacity-60">
                          {item.kind.toUpperCase()} · {formatBytes(item.size)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeItem(item.id)}
                        className="p-1.5 rounded-lg hover:bg-zinc-500/15 opacity-70 hover:opacity-100"
                        aria-label={`Remove ${item.name} from tray`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {primary.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wider opacity-55">
                          Send to:
                        </span>
                        {primary.map((tool) => (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => onSendFileToTool(toFile(item), tool)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border border-[var(--edge-strong)] bg-[var(--surface)] hover:border-[var(--brand-accent)] transition"
                          >
                            <span>{tool.name}</span>
                            <ArrowRight className="w-3 h-3 opacity-60" />
                          </button>
                        ))}
                        {more.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setExpandedItemId(showMore ? null : item.id)}
                            className="px-2 py-1 rounded-lg text-[11px] font-medium opacity-75 hover:opacity-100 underline"
                          >
                            {showMore ? 'Less' : `More (${more.length})`}
                          </button>
                        )}
                      </div>
                    )}

                    {showMore && more.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--edge)]">
                        {more.map((tool) => (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => onSendFileToTool(toFile(item), tool)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] border border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--brand-accent)]"
                          >
                            {tool.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
