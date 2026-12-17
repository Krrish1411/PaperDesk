import { useState } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { useFileTray, type LatestTrayOutput } from '../context/FileTrayContext';
import { getSendToSuggestionsForOutput } from '../lib/toolContracts';
import { ALL_TOOLS } from '../tools/registry';
import type { ToolDefinition } from '../types/tool';
import { DynamicIcon } from './DynamicIcon';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export interface InlineNextStepBarProps {
  activeTool: ToolDefinition | null;
  onOpenTool: (tool: ToolDefinition, file?: File) => void;
  /** Optional explicit override (primarily for isolated component testing; reads useFileTray() by default) */
  latestOutputOverride?: LatestTrayOutput | null;
  toolsPool?: ToolDefinition[];
}

export function InlineNextStepBar({
  activeTool,
  onOpenTool,
  latestOutputOverride,
  toolsPool,
}: InlineNextStepBarProps) {
  const { latestOutput: trayLatestOutput } = useFileTray();
  const [dismissedId, setDismissedId] = useState<string | null>(null);

  const latestOutput = latestOutputOverride !== undefined ? latestOutputOverride : trayLatestOutput;
  if (!latestOutput || !activeTool || latestOutput.toolId !== activeTool.id) {
    return null;
  }
  if (dismissedId === latestOutput.id) {
    return null;
  }

  const tools = toolsPool ?? ALL_TOOLS.filter((t) => t.implemented !== false);
  const suggestions = getSendToSuggestionsForOutput(activeTool, latestOutput.file, tools, 3);
  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Next Step output chaining suggestions"
      className="card-paper rounded-2xl border border-[var(--brand-accent)]/40 bg-[var(--paper-2)]/85 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] text-[11px] font-extrabold">
          <Sparkles className="w-3.5 h-3.5" />
          Next Step
        </span>
        <span className="text-xs font-semibold truncate max-w-[220px]" title={latestOutput.file.name}>
          {latestOutput.file.name}
        </span>
        <span className="font-mono text-[11px] text-[var(--ink-3)]">
          ({formatBytes(latestOutput.file.size)})
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {suggestions.map((target) => (
          <button
            key={target.id}
            type="button"
            onClick={() => onOpenTool(target, latestOutput.file)}
            className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--edge)] hover:border-[var(--brand-accent)] text-xs font-semibold inline-flex items-center gap-1.5 min-h-[36px]"
          >
            <DynamicIcon name={target.icon} className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
            <span>Send to {target.name}</span>
            <ArrowRight className="w-3 h-3 opacity-70" />
          </button>
        ))}

        <button
          type="button"
          onClick={() => setDismissedId(latestOutput.id)}
          aria-label="Dismiss next step bar"
          className="p-1.5 rounded-xl text-[var(--ink-3)] hover:text-[var(--ink)] hover:bg-[var(--surface)] transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
