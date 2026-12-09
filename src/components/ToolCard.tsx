import { ArrowUpRight, Pin } from 'lucide-react';
import { CATEGORIES } from '../data/toolsCatalog';
import { ToolDefinition } from '../types/tool';
import { getAssembleClass, getAssembleStyle } from '../utils/motion';
import { DynamicIcon } from './DynamicIcon';

interface ToolCardProps {
  tool: ToolDefinition;
  isPinned: boolean;
  onOpen: (tool: ToolDefinition) => void;
  onTogglePin: (id: string) => void;
}

const CAT_CSS: Record<string, string> = {
  office: 'var(--cat-blue)',
  pdf: 'var(--cat-coral)',
  spreadsheet: 'var(--cat-acid)',
  image: 'var(--cat-yellow)',
  document: 'var(--cat-lavender)',
  calculator: 'var(--cat-mint)',
  developer: 'var(--cat-cyan)',
  security: 'var(--cat-orange)',
  media: 'var(--cat-magenta)',
};

export function ToolCard({ tool, isPinned, onOpen, onTogglePin }: ToolCardProps) {
  const catColor = CAT_CSS[tool.category] ?? 'var(--cat-blue)';
  const catLabel = CATEGORIES.find((c) => c.id === tool.category)?.label ?? tool.category;

  return (
    <div
      onClick={() => onOpen(tool)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(tool)}
      style={getAssembleStyle(tool.id, 60, 420)}
      className={`${getAssembleClass(tool.id)} card-paper group relative flex flex-col justify-between p-5 cursor-pointer`}
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div
            style={{ backgroundColor: `color-mix(in srgb, ${catColor} 58%, var(--surface))` }}
            className="w-10 h-10 rounded-xl cat-tile text-zinc-900 flex items-center justify-center group-hover:scale-105 transition-transform duration-150"
          >
            <DynamicIcon name={tool.icon} className="w-4.5 h-4.5" />
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin(tool.id);
              }}
              title={isPinned ? 'Unpin' : 'Pin'}
              className={`p-1.5 rounded-lg transition ${
                isPinned
                  ? 'bg-amber-300/80 text-zinc-900'
                  : 'text-zinc-400 opacity-0 group-hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
            <span className="p-1.5 rounded-lg text-zinc-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition">
              <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>

        <h3 className="text-[15px] font-bold tracking-[-0.02em] mb-1 group-hover:text-[var(--brand-accent)] transition-colors">
          {tool.name}
        </h3>
        <p className="text-xs opacity-70 line-clamp-2 leading-relaxed">
          {tool.description}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-[var(--edge)] flex items-center justify-between gap-1.5 flex-wrap text-[10px]">
        <span className="opacity-55 font-medium">{catLabel}</span>
        <div className="flex items-center gap-1">
          {tool.badges?.slice(0, 1).map((b) => (
            <span
              key={b}
              style={{ backgroundColor: `color-mix(in srgb, ${catColor} 45%, var(--surface))` }}
              className="px-2 py-0.5 rounded-md font-semibold text-zinc-900"
            >
              {b}
            </span>
          ))}
          {tool.extensions?.slice(0, 2).map((ext) => (
            <span
              key={ext}
              className="px-1.5 py-0.5 rounded border border-[var(--edge)] font-mono opacity-75"
            >
              {ext}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
