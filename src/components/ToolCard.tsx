import { ArrowRight, Pin } from 'lucide-react';
import { CATEGORIES } from '../data/toolsCatalog';
import { ToolDefinition } from '../types/tool';
import { getAssembleClass, getAssembleStyle } from '../utils/motion';
import { DynamicIcon } from './DynamicIcon';
import { ToolVisual } from './ToolVisual';

interface ToolCardProps {
  tool: ToolDefinition;
  isPinned: boolean;
  variant?: 'featured' | 'compact' | 'default';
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

export function ToolCard({
  tool,
  isPinned,
  variant = 'default',
  onOpen,
  onTogglePin,
}: ToolCardProps) {
  const catColor = CAT_CSS[tool.category] ?? 'var(--cat-blue)';
  const catLabel = CATEGORIES.find((c) => c.id === tool.category)?.label ?? tool.category;
  const tileBg = `color-mix(in srgb, ${catColor} 78%, var(--surface))`;

  if (variant === 'featured') {
    return (
      <div
        onClick={() => onOpen(tool)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onOpen(tool)}
        style={getAssembleStyle(tool.id, 60, 360)}
        className={`${getAssembleClass(tool.id)} card-paper group relative flex flex-col justify-between p-4 cursor-pointer`}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
            <span className="opacity-65 truncate">{catLabel}</span>
            <span className="inline-flex items-center gap-1.5">
              {tool.badges?.[0] && (
                <span className="px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-[10px] font-bold">
                  {tool.badges[0]}
                </span>
              )}
              <span className="opacity-55">Featured</span>
            </span>
          </div>

          <div
            style={{ backgroundColor: `color-mix(in srgb, ${catColor} 14%, var(--paper-2))` }}
            className="h-32 rounded-xl border border-[var(--edge)] overflow-hidden"
          >
            <ToolVisual tool={tool} catColor={catColor} />
          </div>

          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center gap-2.5">
              <div
                style={{ backgroundColor: tileBg }}
                className="w-7 h-7 rounded-lg border border-black/15 text-zinc-900 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"
              >
                <DynamicIcon name={tool.icon} className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-[15px] font-bold tracking-[-0.02em] leading-snug truncate group-hover:text-[var(--brand-accent)] transition-colors">
                {tool.name}
              </h3>
            </div>
            <p className="text-xs opacity-70 line-clamp-2 leading-relaxed">
              {tool.description}
            </p>
          </div>
        </div>

        <div className="mt-4 pt-2.5 border-t border-[var(--edge)] flex items-center justify-between text-[11px]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin(tool.id);
            }}
            title={isPinned ? 'Unpin' : 'Pin'}
            className={`p-1 rounded-lg transition ${
              isPinned
                ? 'bg-amber-300/85 text-zinc-900'
                : 'opacity-40 group-hover:opacity-90 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Pin className="w-3 h-3" />
          </button>
          <span className="inline-flex items-center gap-1 font-bold opacity-75 group-hover:opacity-100 group-hover:translate-x-0.5 transition">
            Open <ArrowRight className="w-3 h-3" />
          </span>
        </div>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div
        onClick={() => onOpen(tool)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onOpen(tool)}
        style={getAssembleStyle(tool.id, 80, 380)}
        className={`${getAssembleClass(tool.id)} card-paper group flex flex-col justify-between p-4 cursor-pointer`}
      >
        <div className="flex items-start justify-between gap-2 mb-2.5">
          <div
            style={{ backgroundColor: tileBg }}
            className="w-8 h-8 rounded-lg border border-black/15 text-zinc-900 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"
          >
            <DynamicIcon name={tool.icon} className="w-4 h-4" />
          </div>
          <span className="px-2 py-0.5 rounded-md border border-[var(--edge)] text-[10px] font-semibold opacity-65">
            {tool.badges?.[0] ?? catLabel.split(' ')[0]}
          </span>
        </div>
        <div>
          <h3 className="text-[14px] font-bold tracking-[-0.02em] leading-snug mb-1 group-hover:text-[var(--brand-accent)] transition-colors">
            {tool.name}
          </h3>
          <p className="text-[11px] opacity-70 line-clamp-2 leading-relaxed">
            {tool.description}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => onOpen(tool)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(tool)}
      style={getAssembleStyle(tool.id, 60, 420)}
      className={`${getAssembleClass(tool.id)} card-paper group relative flex flex-col justify-between p-4.5 cursor-pointer`}
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div
            style={{ backgroundColor: tileBg }}
            className="w-9 h-9 rounded-xl border border-black/15 text-zinc-900 flex items-center justify-center group-hover:scale-105 transition-transform duration-150"
          >
            <DynamicIcon name={tool.icon} className="w-4.5 h-4.5" />
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin(tool.id);
              }}
              title={isPinned ? 'Unpin' : 'Pin'}
              className={`p-1.5 rounded-lg transition ${
                isPinned
                  ? 'bg-amber-300/85 text-zinc-900'
                  : 'text-zinc-400 opacity-0 group-hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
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
        <span className="inline-flex items-center gap-1 font-bold text-[11px] opacity-70 group-hover:opacity-100">
          Open <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </div>
  );
}
