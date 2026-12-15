import { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Download,
  FolderArchive,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { CustomSelect } from '../components/CustomSelect';
import {
  BulkRenameOptions,
  CaseTransform,
  computeBulkRenames,
  DEFAULT_BULK_RENAME_OPTIONS,
  NumberPosition,
} from '../lib/bulkRenameEngine';
import { publishOutput } from '../lib/publishOutput';
import { notifyToast } from '../context/ToastContext';

interface BulkRenamerToolProps {
  initialFile?: File | null;
}

export function BulkRenamerTool({ initialFile }: BulkRenamerToolProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [opts, setOpts] = useState<BulkRenameOptions>(DEFAULT_BULK_RENAME_OPTIONS);
  const [zipping, setZipping] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialFile) {
      setFiles((prev) => (prev.some((f) => f.name === initialFile.name && f.size === initialFile.size) ? prev : [...prev, initialFile]));
    }
  }, [initialFile]);

  const addFiles = (list: FileList | File[]) => {
    const incoming = Array.from(list);
    if (incoming.length === 0) return;
    setFiles((prev) => [...prev, ...incoming]);
  };

  const moveFile = (idx: number, delta: number) => {
    setFiles((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const { items: previews, regexError } = useMemo(
    () => computeBulkRenames(files.map((f) => f.name), opts),
    [files, opts]
  );

  const changedCount = useMemo(() => previews.filter((p) => p.changed).length, [previews]);

  const handleDownloadZip = async () => {
    if (files.length === 0 || regexError) return;
    setZipping(true);
    try {
      const zip = new JSZip();
      for (let i = 0; i < files.length; i++) {
        const buf = await files[i].arrayBuffer();
        zip.file(previews[i].renamed, buf);
      }
      const bytes = await zip.generateAsync({ type: 'uint8array' });
      publishOutput(
        new Blob([new Uint8Array(bytes)], { type: 'application/zip' }),
        `renamed_${files.length}_files.zip`,
        'bulk-rename'
      );
    } catch (e) {
      notifyToast('ZIP export failed', {
        description: e instanceof Error ? e.message : 'Unable to package renamed files.',
        tone: 'error',
      });
    } finally {
      setZipping(false);
    }
  };

  const updateOpt = <K extends keyof BulkRenameOptions>(key: K, value: BulkRenameOptions[K]) => {
    setOpts((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-5">
      {/* Dropzone */}
      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
        }}
        className="rounded-2xl border-2 border-dashed border-[var(--edge-strong)] hover:border-[var(--brand-accent)] bg-[var(--surface)] p-6 text-center cursor-pointer transition-colors"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <Upload className="w-7 h-7 mx-auto mb-2 text-[var(--brand-accent)]" />
        <p className="text-sm font-semibold">
          {files.length > 0
            ? `${files.length} file${files.length === 1 ? '' : 's'} queued · Click or drop to add more`
            : 'Drop Multiple Files to Batch Rename'}
        </p>
        <p className="text-xs opacity-60 mt-1">
          Works on photos, invoices, PDFs, audio, or any file type — downloads all renamed files cleanly as a ZIP.
        </p>
      </div>

      {/* Rules + Live Preview Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Rename Rules */}
        <div className="lg:col-span-5 rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider opacity-65">Rename Rules</h3>
            <button
              type="button"
              onClick={() => setOpts(DEFAULT_BULK_RENAME_OPTIONS)}
              className="inline-flex items-center gap-1 text-[11px] opacity-70 hover:opacity-100 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset Rules
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold opacity-70 mb-1">Prefix</label>
              <input
                type="text"
                placeholder="e.g. FY26_"
                value={opts.prefix}
                onChange={(e) => updateOpt('prefix', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold opacity-70 mb-1">Suffix</label>
              <input
                type="text"
                placeholder="e.g. _final"
                value={opts.suffix}
                onChange={(e) => updateOpt('suffix', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--edge)]">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold opacity-70 mb-1">Find</label>
                <input
                  type="text"
                  placeholder="Text or regex…"
                  value={opts.find}
                  onChange={(e) => updateOpt('find', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold opacity-70 mb-1">Replace With</label>
                <input
                  type="text"
                  placeholder="Replacement"
                  value={opts.replace}
                  onChange={(e) => updateOpt('replace', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={opts.useRegex}
                  onChange={(e) => updateOpt('useRegex', e.target.checked)}
                  className="rounded accent-[var(--brand-accent)]"
                />
                Regex
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={opts.caseInsensitive}
                  onChange={(e) => updateOpt('caseInsensitive', e.target.checked)}
                  className="rounded accent-[var(--brand-accent)]"
                />
                Case-insensitive
              </label>
            </div>
            {regexError && (
              <div className="text-[11px] text-rose-500 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {regexError}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[var(--edge)]">
            <div>
              <label className="block text-[11px] font-semibold opacity-70 mb-1">Case Style</label>
              <CustomSelect
                value={opts.caseTransform}
                onChange={(v) => updateOpt('caseTransform', v as CaseTransform)}
                options={[
                  { value: 'keep', label: 'Keep Original' },
                  { value: 'lower', label: 'lowercase' },
                  { value: 'upper', label: 'UPPERCASE' },
                  { value: 'title', label: 'Title Case' },
                  { value: 'kebab', label: 'kebab-case' },
                  { value: 'snake', label: 'snake_case' },
                ]}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold opacity-70 mb-1">Numbering</label>
              <CustomSelect
                value={opts.numberPosition}
                onChange={(v) => updateOpt('numberPosition', v as NumberPosition)}
                options={[
                  { value: 'none', label: 'Off' },
                  { value: 'prefix', label: 'Prefix (001_name)' },
                  { value: 'suffix', label: 'Suffix (name_001)' },
                  { value: 'replace', label: 'Replace Name (prefix001)' },
                ]}
                className="w-full"
              />
            </div>
          </div>

          {opts.numberPosition !== 'none' && (
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] opacity-65 mb-0.5">Start At</label>
                <input
                  type="number"
                  value={opts.numberStart}
                  onChange={(e) => updateOpt('numberStart', Number(e.target.value) || 1)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] opacity-65 mb-0.5">Zero Pad</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={opts.numberPad}
                  onChange={(e) => updateOpt('numberPad', Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] opacity-65 mb-0.5">Separator</label>
                <input
                  type="text"
                  maxLength={3}
                  value={opts.numberSeparator}
                  onChange={(e) => updateOpt('numberSeparator', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
                />
              </div>
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-[var(--edge)] text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={opts.addDateStamp}
                onChange={(e) => updateOpt('addDateStamp', e.target.checked)}
                className="rounded accent-[var(--brand-accent)]"
              />
              Prepend today&apos;s date ({new Date().toISOString().slice(0, 10)}_)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={opts.lowercaseExtension}
                onChange={(e) => updateOpt('lowercaseExtension', e.target.checked)}
                className="rounded accent-[var(--brand-accent)]"
              />
              Normalize file extension to lowercase (.JPG → .jpg)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={opts.cleanSpecialChars}
                onChange={(e) => updateOpt('cleanSpecialChars', e.target.checked)}
                className="rounded accent-[var(--brand-accent)]"
              />
              Strip special characters from filename
            </label>
          </div>
        </div>

        {/* Right: Live Before -> After Preview Table */}
        <div className="lg:col-span-7 rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider opacity-65">
                Live Preview ({files.length} files · {changedCount} changed)
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {files.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFiles([])}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--edge)] text-xs text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                >
                  Clear All
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={files.length === 0 || zipping || Boolean(regexError)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--brand-accent)] text-white text-xs font-bold hover:opacity-95 disabled:opacity-45 cursor-pointer shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                {zipping ? 'Packaging ZIP…' : `Download Renamed ZIP (${files.length})`}
              </button>
            </div>
          </div>

          {files.length === 0 ? (
            <div className="min-h-[260px] rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] flex flex-col items-center justify-center p-6 text-center opacity-55">
              <FolderArchive className="w-9 h-9 mb-2 opacity-50" />
              <p className="text-xs">Add files above to preview exact before → after filenames.</p>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-1">
              {previews.map((item, idx) => (
                <div
                  key={`${item.original}-${idx}`}
                  className="flex items-center gap-2 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] px-3 py-2 text-xs"
                >
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveFile(idx, -1)}
                      aria-label="Move up"
                      className="p-0.5 rounded hover:bg-[var(--surface)] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === files.length - 1}
                      onClick={() => moveFile(idx, 1)}
                      aria-label="Move down"
                      className="p-0.5 rounded hover:bg-[var(--surface)] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-1.5">
                    <span className="truncate font-mono text-[11px] opacity-65" title={item.original}>
                      {item.original}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-40 hidden sm:block shrink-0" />
                    <span
                      className={`truncate font-mono text-[11px] font-semibold ${
                        item.changed ? 'text-emerald-600 dark:text-emerald-400' : 'opacity-80'
                      }`}
                      title={item.renamed}
                    >
                      {item.renamed}
                      {item.deduplicated && (
                        <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          deduped
                        </span>
                      )}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFile(idx)}
                    aria-label="Remove file"
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default BulkRenamerTool;

