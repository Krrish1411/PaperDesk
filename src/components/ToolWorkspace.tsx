import { useState, type ReactNode } from 'react';
import { Upload } from 'lucide-react';

export interface ToolSplitLayoutProps {
  controls: ReactNode;
  preview: ReactNode;
  /** Desktop 12-col split ratio: '5-7' (default), '4-8', or '6-6' */
  ratio?: '4-8' | '5-7' | '6-6';
  /** Keep preview sticky while scrolling controls on desktop */
  stickyPreview?: boolean;
  /** Optional banner or top toolbar spanning full width above the split */
  topBar?: ReactNode;
  className?: string;
}

/**
 * Unified 2-Column Split Workbench:
 * - Mobile & Tablet (< lg): cleanly stacked controls + live preview/output
 * - Desktop (lg+): side-by-side 12-col split with optional sticky preview panel
 */
export function ToolSplitLayout({
  controls,
  preview,
  ratio = '5-7',
  stickyPreview = true,
  topBar,
  className = '',
}: ToolSplitLayoutProps) {
  const leftCols =
    ratio === '4-8' ? 'lg:col-span-4' : ratio === '6-6' ? 'lg:col-span-6' : 'lg:col-span-5';
  const rightCols =
    ratio === '4-8' ? 'lg:col-span-8' : ratio === '6-6' ? 'lg:col-span-6' : 'lg:col-span-7';

  return (
    <div className={`space-y-4 text-xs ${className}`}>
      {topBar && <div className="min-w-0">{topBar}</div>}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className={`${leftCols} space-y-4 min-w-0`}>{controls}</div>
        <div className={`${rightCols} space-y-4 min-w-0 ${stickyPreview ? 'lg:sticky lg:top-20' : ''}`}>
          {preview}
        </div>
      </div>
    </div>
  );
}

export interface ToolStageLayoutProps {
  /** Primary visual window (document preview, page grid, diff viewer, canvas) */
  stage: ReactNode;
  /** Editable controls, presets, sliders, and export actions placed below the stage */
  controls: ReactNode;
  /** Optional top upload/status strip */
  topBar?: ReactNode;
  className?: string;
}

/**
 * Unified 1-Window Stage + Bottom Editable Controls:
 * - Keeps the visual document/canvas prominent on top across mobile, tablet, and PC
 * - Places all editable controls cleanly underneath in a structured deck
 */
export function ToolStageLayout({
  stage,
  controls,
  topBar,
  className = '',
}: ToolStageLayoutProps) {
  return (
    <div className={`space-y-4 text-xs ${className}`}>
      {topBar && <div className="min-w-0">{topBar}</div>}
      <div className="rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]/75 p-3 sm:p-5 min-w-0">
        {stage}
      </div>
      <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 sm:p-5 space-y-4 min-w-0">
        {controls}
      </div>
    </div>
  );
}

export interface ToolSectionCardProps {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  muted?: boolean;
  className?: string;
}

/**
 * Consistent PaperDesk inner card for tool control groups and preview panes.
 */
export function ToolSectionCard({
  title,
  subtitle,
  actions,
  children,
  muted = false,
  className = '',
}: ToolSectionCardProps) {
  return (
    <div
      className={`rounded-2xl border border-[var(--edge)] ${
        muted ? 'bg-[var(--paper-2)]/70' : 'bg-[var(--surface)]'
      } p-4 space-y-3 min-w-0 ${className}`}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--edge)] pb-2.5">
          <div className="min-w-0">
            {title && <h3 className="text-xs font-extrabold tracking-tight truncate">{title}</h3>}
            {subtitle && <p className="text-[11px] opacity-65 mt-0.5">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-1.5 shrink-0">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export interface ToolDropzoneProps {
  title: string;
  subtitle?: string;
  accept?: string;
  multiple?: boolean;
  icon?: ReactNode;
  compact?: boolean;
  onFiles: (files: File[]) => void;
}

/**
 * Consistent responsive file upload dropzone used across tools.
 */
export function ToolDropzone({
  title,
  subtitle,
  accept,
  multiple = false,
  icon,
  compact = false,
  onFiles,
}: ToolDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  return (
    <label
      data-dragging={isDragging}
      onDragEnter={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsDragging(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const dropped = Array.from(e.dataTransfer.files || []);
        if (dropped.length > 0) onFiles(multiple ? dropped : [dropped[0]]);
      }}
      className={`dropzone-warm drop-lift flex flex-col items-center justify-center rounded-2xl cursor-pointer transition text-center ${
        isDragging ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/8' : ''
      } ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-7'}`}
    >
      <div className="mb-1.5">{icon ?? <Upload className="w-6 h-6 text-[var(--brand-accent)]" />}</div>
      <span className="text-xs sm:text-sm font-semibold break-all max-w-full">{title}</span>
      {subtitle && <span className="text-[11px] opacity-65 mt-1 max-w-md">{subtitle}</span>}
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          const list = e.target.files ? Array.from(e.target.files) : [];
          if (list.length > 0) onFiles(list);
        }}
      />
    </label>
  );
}
