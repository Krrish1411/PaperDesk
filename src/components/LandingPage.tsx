import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Clock,
  FileText,
  Lock,
  UploadCloud,
} from 'lucide-react';
import { ALL_TOOLS } from '../tools/registry';
import { RecentFileEntry } from '../hooks/useRecentFiles';
import { ToolDefinition } from '../types/tool';
import { getAssembleClass, getAssembleStyle } from '../utils/motion';
import { DynamicIcon } from './DynamicIcon';
import { ScrollReveal } from './ScrollReveal';

interface LandingPageProps {
  topTools: ToolDefinition[];
  pinnedTools: ToolDefinition[];
  recentFiles: RecentFileEntry[];
  showRecentFiles: boolean;
  showRecentTools: boolean;
  liveCount: number;
  onOpenTool: (tool: ToolDefinition, file?: File) => void;
  onReopenRecentFile: (entry: RecentFileEntry) => void;
  onDropRouteFile: (file: File) => void;
  onGoToDirectory: () => void;
  onGoToWorkflows: () => void;
  onGoToIntro?: () => void;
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

const COMMON_TASKS = [
  { label: 'Turn a scanned PDF into Excel', toolId: 'pdf-to-excel' },
  { label: 'Edit an Excel sheet or Word doc', toolId: 'office-studio' },
  { label: 'Split or extract PDF pages visually', toolId: 'pdf-split' },
  { label: 'Sign & watermark a contract PDF', toolId: 'pdf-sign' },
  { label: 'Strip GPS & EXIF from photos', toolId: 'exif-stripper' },
  { label: 'Extract emails from pasted text', toolId: 'extract-emails' },
  { label: 'Split an animated GIF into PNGs', toolId: 'gif-frames' },
  { label: 'Encrypt a sensitive file with AES-256', toolId: 'file-encrypt' },
];

const HERO_LINE_1 = 'Everything you need,';
const HERO_LINE_2 = 'right in your browser.';

let hasPlayedStartup = false;

export function LandingPage({
  topTools,
  pinnedTools,
  recentFiles,
  showRecentFiles,
  showRecentTools,
  liveCount,
  onOpenTool,
  onReopenRecentFile,
  onDropRouteFile,
  onGoToDirectory,
  onGoToWorkflows,
  onGoToIntro,
}: LandingPageProps) {
  const findTool = (id: string) => ALL_TOOLS.find((t) => t.id === id);

  const [typedCount, setTypedCount] = useState(() =>
    hasPlayedStartup ? HERO_LINE_1.length + HERO_LINE_2.length : 0,
  );
  const fullLen = HERO_LINE_1.length + HERO_LINE_2.length;

  useEffect(() => {
    if (hasPlayedStartup) return;
    const timer = setInterval(() => {
      setTypedCount((prev) => {
        if (prev >= fullLen) {
          clearInterval(timer);
          hasPlayedStartup = true;
          return prev;
        }
        return prev + 1;
      });
    }, 22);
    return () => clearInterval(timer);
  }, [fullLen]);

  const introDone = typedCount >= fullLen;
  const line1Text = HERO_LINE_1.slice(0, Math.min(typedCount, HERO_LINE_1.length));
  const line2Text =
    typedCount > HERO_LINE_1.length
      ? HERO_LINE_2.slice(0, typedCount - HERO_LINE_1.length)
      : '';

  const quickActions = [
    { label: 'Office Studio (Alpha)', id: 'office-studio' },
    { label: 'PDF → Excel (OCR)', id: 'pdf-to-excel' },
    { label: 'Excel → PDF', id: 'excel-to-pdf' },
    { label: 'PDF Split', id: 'pdf-split' },
    { label: 'PDF Merge', id: 'pdf-merge' },
    { label: 'Image Compress', id: 'image-compress-resize' },
  ];

  return (
    <div className="space-y-14 pb-10">
      {/* 1. Startup Kinetic Hero + Dropzone */}
      <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-8 lg:gap-10 items-stretch pt-1">
        <div className="flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span
                style={getAssembleStyle('hero-badge', 30, 120)}
                className={`${getAssembleClass('hero-badge')} inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[var(--edge)] bg-[var(--surface)] text-[11px] font-semibold shadow-xs`}
              >
                <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                Zero Upload · {liveCount} Local Tools
              </span>
              <span
                style={getAssembleStyle('hero-hand', 180, 160)}
                className={`${getAssembleClass('hero-hand')} font-hand text-xl opacity-75`}
              >
                runs right in your browser tab!
              </span>
            </div>

            <h1 className="text-[36px] sm:text-[48px] xl:text-[56px] font-extrabold tracking-[-0.04em] leading-[1.16] min-h-[120px] sm:min-h-[135px]">
              <span className="block">{line1Text}</span>
              {line2Text.length > 0 && (
                <span className="editorial-highlight mt-2">
                  {line2Text}
                </span>
              )}
              {!introDone && (
                <span className="inline-block w-[3px] h-[0.9em] bg-[var(--brand-accent)] ml-1 align-middle animate-caret" />
              )}
            </h1>

            <p
              style={getAssembleStyle('hero-subcopy', 280, 180)}
              className={`${getAssembleClass('hero-subcopy')} text-sm sm:text-base opacity-75 max-w-xl leading-relaxed`}
            >
              Open Excel workbooks, Word docs, and PDFs in Office Studio, convert scanned PDFs with dual-engine OCR, and run {liveCount} utilities — with zero servers, zero tracking, and instant local speed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={onGoToDirectory}
              style={getAssembleStyle('hero-cta-1', 360, 140)}
              className={`${getAssembleClass('hero-cta-1')} btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold`}
            >
              Browse {liveCount} Tools <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onGoToWorkflows}
              style={getAssembleStyle('hero-cta-2', 420, 140)}
              className={`${getAssembleClass('hero-cta-2')} btn-paper inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--surface)] text-xs sm:text-sm font-semibold`}
            >
              Chained Workflows
            </button>
            {onGoToIntro && (
              <button
                type="button"
                onClick={onGoToIntro}
                style={getAssembleStyle('hero-cta-3', 460, 140)}
                className={`${getAssembleClass('hero-cta-3')} px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold opacity-70 hover:opacity-100 underline decoration-dotted transition`}
              >
                How it works
              </button>
            )}
          </div>
        </div>

        {/* Dropzone Box Assembling In */}
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) onDropRouteFile(f);
          }}
          style={getAssembleStyle('hero-dropzone', 120, 180)}
          className={`${getAssembleClass('hero-dropzone')} dropzone-warm rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer min-h-[245px]`}
        >
          <div
            style={{ ...getAssembleStyle('drop-icon', 220, 160), backgroundColor: 'var(--cat-yellow)' }}
            className={`${getAssembleClass('drop-icon')} w-12 h-12 rounded-2xl cat-tile text-zinc-900 flex items-center justify-center mb-4`}
          >
            <UploadCloud className="w-6 h-6" />
          </div>
          <div
            style={getAssembleStyle('drop-title', 260, 140)}
            className={`${getAssembleClass('drop-title')} text-base font-bold tracking-tight`}
          >
            Open or drop any file
          </div>
          <p
            style={getAssembleStyle('drop-desc', 320, 160)}
            className={`${getAssembleClass('drop-desc')} text-xs opacity-70 max-w-xs mt-1 mb-4 leading-relaxed`}
          >
            PDF, Excel, Word, PNG, JPG, GIF, or ZIP — opens directly in Office Studio or its matching tool. Also press <kbd className="keycap">Ctrl+V</kbd> anywhere.
          </p>
          <span
            style={getAssembleStyle('drop-btn', 380, 160)}
            className={`${getAssembleClass('drop-btn')} btn-paper px-4 py-2 rounded-xl bg-[var(--surface)] text-xs font-semibold`}
          >
            Choose File
          </span>
          <input
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onDropRouteFile(f);
            }}
          />
        </label>
      </section>

      {/* 2. Quick Actions (Every Pill Randomly Staggered + Scroll Reveal) */}
      <ScrollReveal direction="up">
        <section className="space-y-3">
          <h2
            style={getAssembleStyle('h2-quick', 180, 160)}
            className={`${getAssembleClass('h2-quick')} text-[22px] font-extrabold tracking-[-0.03em]`}
          >
            Quick actions
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {quickActions.map((qa) => {
              const tool = findTool(qa.id);
              if (!tool) return null;
              const col = CAT_CSS[tool.category] ?? 'var(--cat-blue)';
              return (
                <button
                  key={qa.id}
                  onClick={() => onOpenTool(tool)}
                  style={getAssembleStyle(`qa-${qa.id}`, 180, 420)}
                  className={`${getAssembleClass(`qa-${qa.id}`)} btn-paper inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--surface)] text-xs font-semibold`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/15"
                    style={{ backgroundColor: col }}
                  />
                  {qa.label}
                </button>
              );
            })}
          </div>
        </section>
      </ScrollReveal>

      {/* 3. Your Workspace (Recent Files + Your Pinned Tools) */}
      {(showRecentFiles || pinnedTools.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-8">
          {showRecentFiles && (
            <ScrollReveal direction="left">
              <div className="space-y-3">
                <h2
                  style={getAssembleStyle('h2-recent', 240, 180)}
                  className={`${getAssembleClass('h2-recent')} text-[22px] font-extrabold tracking-[-0.03em]`}
                >
                  Recent files
                </h2>
                {recentFiles.length === 0 ? (
                  <div
                    style={getAssembleStyle('recent-empty', 280, 220)}
                    className={`${getAssembleClass('recent-empty')} surface-paper rounded-2xl p-6 text-xs opacity-65 flex items-center gap-3`}
                  >
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>Files you open or drop appear here locally for quick re-access during your session.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {recentFiles.map((rf) => (
                      <button
                        key={rf.id}
                        onClick={() => onReopenRecentFile(rf)}
                        style={getAssembleStyle(`rf-${rf.id}`, 240, 360)}
                        className={`${getAssembleClass(`rf-${rf.id}`)} card-paper p-3.5 text-left flex items-center gap-3`}
                      >
                        <div className="w-9 h-9 rounded-xl cat-tile bg-[var(--paper-2)] flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4 opacity-75" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold truncate">{rf.name}</div>
                          <div className="text-[11px] opacity-60">
                            {(rf.size / 1024).toFixed(1)} KB · {new Date(rf.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </ScrollReveal>
          )}

          <ScrollReveal direction="right" delayMs={60}>
            <div className="space-y-3">
              <h2
                style={getAssembleStyle('h2-yourtools', 260, 180)}
                className={`${getAssembleClass('h2-yourtools')} text-[22px] font-extrabold tracking-[-0.03em]`}
              >
                Your tools
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                {pinnedTools.slice(0, 4).map((tool) => {
                  const col = CAT_CSS[tool.category] ?? 'var(--cat-blue)';
                  return (
                    <button
                      key={tool.id}
                      onClick={() => onOpenTool(tool)}
                      style={getAssembleStyle(`pin-${tool.id}`, 260, 380)}
                      className={`${getAssembleClass(`pin-${tool.id}`)} card-paper p-3 flex items-center gap-3 text-left`}
                    >
                      <div
                        style={{ backgroundColor: `color-mix(in srgb, ${col} 55%, var(--surface))` }}
                        className="w-8 h-8 rounded-lg cat-tile text-zinc-900 flex items-center justify-center shrink-0"
                      >
                        <DynamicIcon name={tool.icon} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{tool.name}</div>
                        <div className="text-[11px] opacity-60 truncate">{tool.description}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </ScrollReveal>
        </section>
      )}

      {/* 4. Most Used (Each Card Assembles Organically + Scroll Reveal) */}
      {showRecentTools && topTools.length > 0 && (
        <ScrollReveal direction="up">
          <section className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-8 items-start pt-4 border-t border-[var(--edge)]">
            <div style={getAssembleStyle('most-text', 300, 180)} className={getAssembleClass('most-text')}>
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-50">Fast Access</p>
              <h2 className="mt-1 text-[38px] md:text-[46px] font-extrabold tracking-[-0.045em] leading-[0.95]">
                Most used
              </h2>
              <p className="mt-3 text-xs opacity-70 leading-relaxed">
                Your pinned and most opened tools stay one click away.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {topTools.map((tool) => {
                const col = CAT_CSS[tool.category] ?? 'var(--cat-blue)';
                return (
                  <button
                    key={tool.id}
                    onClick={() => onOpenTool(tool)}
                    style={getAssembleStyle(`most-${tool.id}`, 280, 420)}
                    className={`${getAssembleClass(`most-${tool.id}`)} card-paper p-4 text-left space-y-2.5`}
                  >
                    <div
                      style={{ backgroundColor: `color-mix(in srgb, ${col} 55%, var(--surface))` }}
                      className="w-9 h-9 rounded-xl cat-tile text-zinc-900 flex items-center justify-center"
                    >
                      <DynamicIcon name={tool.icon} className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-bold leading-snug">{tool.name}</div>
                  </button>
                );
              })}
            </div>
          </section>
        </ScrollReveal>
      )}

      {/* 5. Common Tasks (Each Task Box Assembles + Scroll Reveal) */}
      <ScrollReveal direction="up">
        <section className="space-y-4 pt-4 border-t border-[var(--edge)]">
          <div className="flex items-center justify-between">
            <h2
              style={getAssembleStyle('h2-tasks', 340, 160)}
              className={`${getAssembleClass('h2-tasks')} text-[22px] font-extrabold tracking-[-0.03em]`}
            >
              Common tasks
            </h2>
            <button
              onClick={onGoToDirectory}
              style={getAssembleStyle('tasks-all-btn', 380, 160)}
              className={`${getAssembleClass('tasks-all-btn')} btn-paper px-3.5 py-1.5 rounded-xl bg-[var(--surface)] text-xs font-semibold text-[var(--brand-accent)] inline-flex items-center gap-1`}
            >
              Browse all {liveCount} tools <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {COMMON_TASKS.map((task) => {
              const t = findTool(task.toolId);
              if (!t) return null;
              return (
                <button
                  key={task.label}
                  onClick={() => onOpenTool(t)}
                  style={getAssembleStyle(`task-${task.toolId}`, 320, 420)}
                  className={`${getAssembleClass(`task-${task.toolId}`)} card-paper px-4 py-3 text-left flex items-center justify-between gap-2 text-xs font-semibold`}
                >
                  <span className="truncate">{task.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-45 shrink-0" />
                </button>
              );
            })}
          </div>
        </section>
      </ScrollReveal>
    </div>
  );
}
