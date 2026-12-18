import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, FileText, X } from 'lucide-react';
import { getCategoryColor } from '../data/categoryColors';
import { ALL_TOOLS } from '../tools/registry';
import { ToolDefinition } from '../types/tool';
import { DynamicIcon } from './DynamicIcon';

interface FileOpenWithModalProps {
  file: File | null;
  onClose: () => void;
  onSelectTool: (tool: ToolDefinition, file: File) => void;
}

function getFileCandidates(file: File): { kindLabel: string; toolIds: string[] } {
  const name = file.name.toLowerCase();
  if (/\.(heic|heif)$/i.test(name)) {
    return {
      kindLabel: 'HEIC photo detected',
      toolIds: ['universal-converter', 'heic-to-jpg', 'image-compress-resize', 'photo-editor', 'exif-stripper'],
    };
  }
  if (name.endsWith('.svg')) {
    return {
      kindLabel: 'SVG vector detected',
      toolIds: ['universal-converter', 'svg-viewer-opt', 'svg-optimizer', 'image-compress-resize', 'code-formatter'],
    };
  }
  if (/\.(png|jpe?g|webp|gif|bmp|avif|ico)$/i.test(name)) {
    return {
      kindLabel: 'Image detected',
      toolIds: [
        'photo-editor',
        'universal-converter',
        'form-photo-kb',
        'doc-scanner',
        'image-compress-resize',
        'image-crop-rotate',
        'exif-stripper',
        'image-ocr',
        'image-watermark',
        'screenshot-mockup',
      ],
    };
  }
  if (name.endsWith('.pdf')) {
    return {
      kindLabel: 'PDF detected',
      toolIds: [
        'pdf-studio',
        'universal-converter',
        'pdf-form-filler',
        'searchable-pdf',
        'pdf-to-excel',
        'pdf-split',
        'pdf-sign',
        'pdf-compress',
        'pdf-rotate-reorder',
        'pdf-to-text',
      ],
    };
  }
  if (/\.(xlsx|xls|csv|tsv)$/i.test(name)) {
    return {
      kindLabel: 'Spreadsheet detected',
      toolIds: [
        'office-studio',
        'universal-converter',
        'excel-to-pdf',
        'sql-on-csv',
        'csv-cleaner',
        'csv-chart',
        'csv-xlsx-convert',
      ],
    };
  }
  if (/\.(mp4|mov|webm|mkv|avi|m4v|ogv)$/i.test(name)) {
    return {
      kindLabel: 'Video detected',
      toolIds: ['universal-converter', 'video-editor', 'video-compress', 'video-to-gif', 'audio-extract', 'file-encrypt'],
    };
  }
  if (/\.(mp3|wav|m4a|ogg|flac|aac|opus|wma)$/i.test(name)) {
    return {
      kindLabel: 'Audio detected',
      toolIds: ['universal-converter', 'audio-inspector', 'audio-convert', 'checksum-verify', 'file-encrypt'],
    };
  }
  if (/\.(json|yaml|yml|xml)$/i.test(name)) {
    return {
      kindLabel: 'Data file detected',
      toolIds: ['universal-converter', 'json-formatter', 'json-yaml-xml', 'json-diff', 'text-diff', 'word-counter'],
    };
  }
  if (/\.(docx|md|markdown|html|htm|txt)$/i.test(name)) {
    return {
      kindLabel: 'Document detected',
      toolIds: ['universal-converter', 'office-studio', 'markdown-editor', 'word-counter', 'md-to-pdf', 'text-diff'],
    };
  }
  if (name.endsWith('.zip')) {
    return {
      kindLabel: 'Archive detected',
      toolIds: ['zip-archive', 'checksum-verify', 'file-encrypt'],
    };
  }
  return {
    kindLabel: 'File detected',
    toolIds: ['universal-converter', 'bulk-rename', 'hex-viewer', 'magic-bytes', 'checksum-verify', 'file-encrypt', 'office-studio'],
  };
}

export function FileOpenWithModal({ file, onClose, onSelectTool }: FileOpenWithModalProps) {
  const [thumbUrl, setThumbUrl] = useState('');

  useEffect(() => {
    if (!file || !/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name)) {
      setThumbUrl('');
      return;
    }
    const url = URL.createObjectURL(file);
    setThumbUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const { kindLabel, tools } = useMemo(() => {
    if (!file) return { kindLabel: '', tools: [] as ToolDefinition[] };
    const { kindLabel: lbl, toolIds } = getFileCandidates(file);
    const resolved = toolIds
      .map((id) => ALL_TOOLS.find((t) => t.id === id))
      .filter((t): t is ToolDefinition => Boolean(t));
    return { kindLabel: lbl, tools: resolved };
  }, [file]);

  useEffect(() => {
    if (!file) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Enter' && tools[0]) {
        e.preventDefault();
        onSelectTool(tools[0], file);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [file, tools, onClose, onSelectTool]);

  if (!file) return null;

  const ext = file.name.split('.').pop()?.toUpperCase() ?? 'FILE';
  const sizeLabel =
    file.size > 1048576
      ? `${(file.size / 1048576).toFixed(1)} MB`
      : `${Math.max(1, Math.round(file.size / 1024))} KB`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop w-full max-w-2xl rounded-2xl surface-paper overflow-hidden grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)]"
      >
        {/* Left Preview Column */}
        <div className="p-5 border-b md:border-b-0 md:border-r border-[var(--edge)] bg-[var(--paper-2)] flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-md bg-black/10 dark:bg-white/10 text-[11px] font-bold">
                {kindLabel}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper)] h-36 overflow-hidden flex items-center justify-center">
              {thumbUrl ? (
                <img src={thumbUrl} alt={file.name} className="w-full h-full object-contain p-1.5" />
              ) : (
                <div className="flex flex-col items-center gap-1.5 opacity-65">
                  <FileText className="w-9 h-9" />
                  <span className="font-mono text-[11px] font-bold">{ext}</span>
                </div>
              )}
            </div>

            <div>
              <div className="text-sm font-bold truncate" title={file.name}>
                {file.name}
              </div>
              <div className="text-xs font-mono opacity-65 mt-0.5">
                {ext} · {sizeLabel}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] opacity-75 pt-2 border-t border-[var(--edge)]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span>Read by this tab only, not uploaded</span>
          </div>
        </div>

        {/* Right "Open With" Options */}
        <div className="p-5 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider opacity-60">Open with</div>
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
            {tools.map((tool, idx) => {
              const col = getCategoryColor(tool.category);
              const isPrimary = idx === 0;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onSelectTool(tool, file)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border text-left transition ${
                    isPrimary
                      ? 'bg-[var(--ink)] text-[var(--paper)] border-[var(--ink)] shadow-sm'
                      : 'bg-[var(--surface)] border-[var(--edge)] hover:border-[var(--edge-strong)]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      style={{ backgroundColor: `color-mix(in srgb, ${col} 85%, var(--surface))` }}
                      className="w-8 h-8 rounded-lg border border-black/20 text-zinc-950 flex items-center justify-center shrink-0"
                    >
                      <DynamicIcon name={tool.icon} className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold truncate">{tool.name}</span>
                      <span className={`block text-[11px] truncate ${isPrimary ? 'opacity-80' : 'opacity-65'}`}>
                        {tool.description}
                      </span>
                    </span>
                  </span>
                  {isPrimary ? (
                    <kbd className="px-2 py-0.5 rounded bg-black/20 dark:bg-white/20 text-[10px] font-mono shrink-0">
                      Enter
                    </kbd>
                  ) : (
                    <ArrowRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
