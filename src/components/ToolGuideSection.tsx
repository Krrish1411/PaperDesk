import { CATEGORIES } from '../data/toolsCatalog';
import { getCategoryColor } from '../data/categoryColors';
import { ToolDefinition } from '../types/tool';

export function ToolGuideSection({ tool }: { tool: ToolDefinition }) {
  const catMeta = CATEGORIES.find((c) => c.id === tool.category);
  const catLabel = catMeta?.label ?? tool.category;
  const catColor = getCategoryColor(tool.category);
  const extText =
    tool.extensions && tool.extensions.length > 0
      ? `Works directly with ${tool.extensions.join(', ')} files.`
      : 'Works directly with pasted text, numbers, or local browser inputs.';

  const steps =
    tool.extensions && tool.extensions.length > 0
      ? [
          `Open ${tool.name} and drop your file onto the page, or click to pick one from your device.`,
          `Adjust any settings, filters, or options — previews update live in your browser.`,
          `Download or copy the finished result straight to your device with zero server uploads.`,
        ]
      : [
          `Enter or paste your data right into ${tool.name}.`,
          `Customize options, toggles, or presets to shape the output exactly how you want it.`,
          `Copy the result in one click or save it locally as a file.`,
        ];

  return (
    <details className="pt-6 mt-6 border-t border-[var(--edge)] group">
      <summary className="cursor-pointer select-none list-none flex items-center justify-between gap-3 py-2 text-sm font-bold text-[var(--ink-2)] hover:text-[var(--ink)]">
        <span>How to use {tool.name} online, with no upload</span>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-[var(--edge)] bg-[var(--surface)] group-open:hidden">
          Show guide
        </span>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-[var(--edge)] bg-[var(--surface)] hidden group-open:inline">
          Hide guide
        </span>
      </summary>
      <div className="space-y-6 pt-4">
      <div className="space-y-2 max-w-3xl">
        <div className="text-xs font-semibold text-[var(--ink-3)]">
          {catLabel} · Free · No upload · No sign-up
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-[-0.03em] text-[var(--ink)]">
          How to use {tool.name} online, with no upload
        </h2>
        <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
          {tool.description} {tool.details}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card-paper p-5 space-y-1.5">
          <div className="text-xs font-bold text-[var(--ink-3)]">What it does</div>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">{tool.details}</p>
        </div>
        <div className="card-paper p-5 space-y-1.5">
          <div className="text-xs font-bold text-[var(--ink-3)]">Formats &amp; export</div>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">{extText} Outputs are generated cleanly in browser memory.</p>
        </div>
        <div className="card-paper p-5 space-y-1.5">
          <div className="text-xs font-bold text-[var(--ink-3)]">Privacy &amp; speed</div>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            Runs 100% inside this browser tab. Files never leave your computer or touch any remote server.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {steps.map((step, i) => (
          <div key={i} className="card-paper p-5 space-y-2.5">
            <span
              style={{ backgroundColor: `color-mix(in srgb, ${catColor} 85%, var(--surface))` }}
              className="w-6 h-6 rounded-md border border-black/20 text-zinc-950 font-mono text-xs font-bold inline-flex items-center justify-center"
            >
              {i + 1}
            </span>
            <p className="text-xs text-[var(--ink-2)] leading-relaxed">{step}</p>
          </div>
        ))}
      </div>

      {tool.tags.length > 0 && (
        <div className="text-[11px] text-[var(--ink-3)] flex flex-wrap gap-1.5 items-center">
          <span className="font-semibold">Tags:</span>
          {tool.tags.map((tag) => (
            <span key={tag} className="px-2 py-0.5 rounded-md border border-[var(--edge)]">
              {tag}
            </span>
          ))}
        </div>
      )}
      </div>
    </details>
  );
}
