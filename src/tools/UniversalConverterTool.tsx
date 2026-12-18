import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Music,
  Play,
  SlidersHorizontal,
  Square,
  Table,
  Trash2,
  X,
} from 'lucide-react';
import { CustomSelect } from '../components/CustomSelect';
import { NumericSlider } from '../components/NumericSlider';
import { ToolDropzone, ToolSectionCard } from '../components/ToolWorkspace';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { terminateFFmpeg } from '../lib/ffmpegEngine';
import { publishOutput } from '../lib/publishOutput';
import {
  combineImagesToSinglePdf,
  convertFileUniversal,
  DEFAULT_CONVERSION_OPTIONS,
  detectAvifEncodeSupport,
  detectFileCategory,
  getCompatibleTargets,
  getFileExtension,
  normalizeSourceExtension,
  type ConversionOptions,
  type ConversionResult,
  type ConverterCategory,
} from '../lib/universalConverter';

interface QueueItem {
  id: string;
  file: File;
  category: ConverterCategory;
  sourceExt: string;
  targetExt: string;
  status: 'ready' | 'converting' | 'done' | 'error';
  progress: number;
  statusNote?: string;
  error?: string;
  result?: ConversionResult;
}

const ACCEPTED_EXTENSIONS =
  '.mp4,.webm,.mov,.mkv,.avi,.m4v,.ogv,.mp3,.wav,.flac,.ogg,.m4a,.aac,.opus,.wma,.png,.jpg,.jpeg,.webp,.avif,.heic,.heif,.bmp,.gif,.svg,.ico,.pdf,.docx,.md,.markdown,.html,.htm,.txt,.xlsx,.xls,.csv,.tsv,.json,.yaml,.yml,.xml';

const CATEGORY_META: Record<
  ConverterCategory,
  { label: string; short: string; pillClass: string }
> = {
  video: {
    label: 'Video',
    short: 'VIDEO',
    pillClass: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30',
  },
  audio: {
    label: 'Audio',
    short: 'AUDIO',
    pillClass: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/30',
  },
  image: {
    label: 'Images',
    short: 'IMAGE',
    pillClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  pdf: {
    label: 'PDFs',
    short: 'PDF',
    pillClass: 'bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/30',
  },
  document: {
    label: 'Documents',
    short: 'DOC',
    pillClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
  data: {
    label: 'Data & Sheets',
    short: 'DATA',
    pillClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
};

function CategoryIcon({ category }: { category: ConverterCategory }) {
  switch (category) {
    case 'video':
      return <Film className="w-4 h-4 shrink-0" />;
    case 'audio':
      return <Music className="w-4 h-4 shrink-0" />;
    case 'image':
      return <ImageIcon className="w-4 h-4 shrink-0" />;
    case 'pdf':
      return <FileText className="w-4 h-4 shrink-0" />;
    case 'document':
      return <FileText className="w-4 h-4 shrink-0" />;
    case 'data':
      return <Table className="w-4 h-4 shrink-0" />;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDeltaBadge(origBytes: number, outBytes: number): { text: string; isSmaller: boolean } {
  if (origBytes <= 0) return { text: '0%', isSmaller: true };
  if (outBytes <= origBytes) {
    const pct = Math.round((1 - outBytes / origBytes) * 100);
    return { text: `-${pct}%`, isSmaller: true };
  }
  const pct = Math.round((outBytes / origBytes - 1) * 100);
  return { text: `+${pct}%`, isSmaller: false };
}

function pickDefaultTarget(
  category: ConverterCategory,
  sourceExt: string,
  avifSupported: boolean,
): string {
  const targets = getCompatibleTargets(category, sourceExt, avifSupported);
  const preferred: Record<ConverterCategory, string[]> = {
    video: ['mp3', 'mp4', 'webm'],
    audio: ['mp3', 'wav', 'm4a'],
    image: ['webp', 'png', 'jpg'],
    pdf: ['png', 'txt', 'md'],
    document: ['pdf', 'html', 'md'],
    data: ['json', 'csv', 'xlsx'],
  };
  for (const ext of preferred[category]) {
    if (targets.some((t) => t.ext === ext)) return ext;
  }
  return targets[0]?.ext ?? '';
}

export default function UniversalConverterTool({ initialFile }: { initialFile?: File | null }) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [avifSupported, setAvifSupported] = useState(false);
  const [options, setOptions] = useState<ConversionOptions>(DEFAULT_CONVERSION_OPTIONS);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | ConverterCategory>('all');
  const [busy, setBusy] = useState(false);
  const [combiningPdf, setCombiningPdf] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [ffmpegUsed, setFfmpegUsed] = useState(false);
  const [notice, setNotice] = useState('');

  const cancelRef = useRef(false);
  const lastInitialFileRef = useRef<File | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    let active = true;
    void detectAvifEncodeSupport().then((supported) => {
      if (active) setAvifSupported(supported);
    });
    return () => {
      active = false;
    };
  }, []);

  const addFilesToQueue = (files: File[]) => {
    const accepted: QueueItem[] = [];
    const rejected: string[] = [];

    for (const file of files) {
      const cat = detectFileCategory(file);
      if (!cat) {
        rejected.push(file.name);
        continue;
      }
      const sourceExt = normalizeSourceExtension(getFileExtension(file) || '');
      const targetExt = pickDefaultTarget(cat, sourceExt, avifSupported);
      if (!targetExt) {
        rejected.push(file.name);
        continue;
      }
      seqRef.current += 1;
      accepted.push({
        id: `uc-${Date.now()}-${seqRef.current}`,
        file,
        category: cat,
        sourceExt,
        targetExt,
        status: 'ready',
        progress: 0,
      });
    }

    if (accepted.length > 0) {
      setQueue((prev) => [...prev, ...accepted]);
    }
    if (rejected.length > 0) {
      setNotice(`Unsupported file format skipped: ${rejected.slice(0, 3).join(', ')}`);
    } else if (accepted.length > 0) {
      setNotice('');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile !== lastInitialFileRef.current) {
      lastInitialFileRef.current = initialFile;
      addFilesToQueue([initialFile]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const categoryCounts = useMemo(() => {
    const counts: Partial<Record<ConverterCategory, number>> = {};
    for (const item of queue) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [queue]);

  const presentCategories = useMemo(
    () => (Object.keys(categoryCounts) as ConverterCategory[]).filter((c) => (categoryCounts[c] ?? 0) > 0),
    [categoryCounts],
  );

  useEffect(() => {
    if (activeFilter !== 'all' && !(categoryCounts[activeFilter] && categoryCounts[activeFilter]! > 0)) {
      setActiveFilter('all');
    }
  }, [activeFilter, categoryCounts]);

  const filterPillKeys = useMemo(
    () => ['all', ...presentCategories] as Array<'all' | ConverterCategory>,
    [presentCategories],
  );

  const { containerRef: filterContainerRef, registerItem: registerFilterItem, pillStyle: filterPillStyle } =
    useSlidingPill(activeFilter, `${filterPillKeys.join('|')}:${queue.length}`);

  const visibleQueue = useMemo(
    () => (activeFilter === 'all' ? queue : queue.filter((item) => item.category === activeFilter)),
    [queue, activeFilter],
  );

  const completedItems = useMemo(
    () => queue.filter((item) => item.status === 'done' && item.result),
    [queue],
  );

  const imageQueueItems = useMemo(
    () => queue.filter((item) => item.category === 'image'),
    [queue],
  );

  const pendingOrConvertibleCount = useMemo(() => {
    const nonDone = queue.filter((item) => item.status !== 'done').length;
    return nonDone > 0 ? nonDone : queue.length;
  }, [queue]);

  const showImageOption = Boolean(categoryCounts.image || categoryCounts.pdf);
  const showAudioOption = Boolean(categoryCounts.audio || categoryCounts.video);
  const showVideoOption = Boolean(categoryCounts.video);
  const showPdfOption = Boolean(categoryCounts.pdf);
  const hasAnyAdvancedOption = showImageOption || showAudioOption || showVideoOption || showPdfOption;

  const setItemTarget = (id: string, targetExt: string) => {
    setQueue((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              targetExt,
              status: 'ready',
              progress: 0,
              error: undefined,
              result: undefined,
            }
          : item,
      ),
    );
  };

  const setBulkCategoryTarget = (category: ConverterCategory, targetExt: string) => {
    setQueue((prev) =>
      prev.map((item) => {
        if (item.category !== category) return item;
        if (item.sourceExt === targetExt) return item;
        return {
          ...item,
          targetExt,
          status: 'ready',
          progress: 0,
          error: undefined,
          result: undefined,
        };
      }),
    );
  };

  const removeItem = (id: string) => {
    if (busy) return;
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const clearQueue = () => {
    if (busy) return;
    setQueue([]);
    setNotice('');
  };

  const handleConvertAll = async () => {
    if (busy || queue.length === 0) return;
    const toProcess = queue.some((item) => item.status !== 'done')
      ? queue.filter((item) => item.status !== 'done')
      : queue;

    cancelRef.current = false;
    setBusy(true);
    setNotice('');
    let latestResult: ConversionResult | null = null;
    let completedNow = 0;

    for (const item of toProcess) {
      if (cancelRef.current) {
        setNotice('Conversion queue stopped after current step.');
        break;
      }

      if (item.category === 'video' || item.category === 'audio') {
        setFfmpegUsed(true);
      }

      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? { ...q, status: 'converting', progress: 0.05, statusNote: 'Starting...', error: undefined }
            : q,
        ),
      );

      try {
        const res = await convertFileUniversal(item.file, item.targetExt, {
          ...options,
          onProgress: (ratio) => {
            setQueue((prev) =>
              prev.map((q) => (q.id === item.id ? { ...q, progress: Math.max(0.05, Math.min(1, ratio)) } : q)),
            );
          },
          onStatus: (msg) => {
            setQueue((prev) =>
              prev.map((q) => (q.id === item.id ? { ...q, statusNote: msg } : q)),
            );
          },
        });
        latestResult = res;
        completedNow += 1;
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? {
                  ...q,
                  status: 'done',
                  progress: 1,
                  statusNote: res.note,
                  result: res,
                }
              : q,
          ),
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Conversion failed.';
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, status: 'error', progress: 0, error: msg, statusNote: undefined }
              : q,
          ),
        );
      }
    }

    if (latestResult && completedNow > 0) {
      publishOutput(latestResult.blob, latestResult.filename, 'universal-converter');
    }

    setBusy(false);
  };

  const handleDownloadAllZip = async () => {
    if (zipBusy || completedItems.length < 2) return;
    setZipBusy(true);
    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      const usedNames = new Map<string, number>();

      for (const item of completedItems) {
        if (!item.result) continue;
        const baseName = item.result.filename;
        const seen = usedNames.get(baseName) ?? 0;
        usedNames.set(baseName, seen + 1);
        let finalName = baseName;
        if (seen > 0) {
          const dot = baseName.lastIndexOf('.');
          finalName = dot > 0 ? `${baseName.slice(0, dot)}-${seen + 1}${baseName.slice(dot)}` : `${baseName}-${seen + 1}`;
        }
        zip.file(finalName, item.result.blob);
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      publishOutput(zipBlob, 'converted-files.zip', 'universal-converter');
    } finally {
      setZipBusy(false);
    }
  };

  const handleCombineImagesPdf = async () => {
    if (combiningPdf || imageQueueItems.length < 2) return;
    setCombiningPdf(true);
    setNotice('');
    try {
      const res = await combineImagesToSinglePdf(
        imageQueueItems.map((i) => i.file),
        options.imageQuality,
      );
      publishOutput(res.blob, res.filename, 'universal-converter');
      setNotice(`Combined ${imageQueueItems.length} images into ${res.filename}.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to combine images into PDF.');
    } finally {
      setCombiningPdf(false);
    }
  };

  const handleFreeWasmRam = () => {
    terminateFFmpeg();
    setFfmpegUsed(false);
    setNotice('FFmpeg WebAssembly worker unloaded from browser RAM.');
  };

  return (
    <div className="space-y-4 text-xs">
      <ToolDropzone
        multiple
        accept={ACCEPTED_EXTENSIONS}
        title="Drop any Video, Audio, Image, PDF, Word Doc, or Data file"
        subtitle="Auto-detects formats and converts 100% locally in your browser — sequential 8 GB RAM-safe queue, zero uploads."
        onFiles={addFilesToQueue}
      />

      {notice && (
        <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] px-3.5 py-2.5 flex items-center justify-between gap-2 font-medium text-[var(--ink)]">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            aria-label="Dismiss notice"
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 opacity-70"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {queue.length === 0 ? (
        <ToolSectionCard
          title="Supported Offline Matrix"
          subtitle="Drop one or many mixed files above to inspect compatible output targets."
          muted
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {(
              [
                ['video', 'MP4, WebM, MOV, MKV, AVI', 'MP3, WAV, M4A, OGG, FLAC, MP4, WebM, GIF, JPG/PNG frame'],
                ['audio', 'MP3, WAV, FLAC, OGG, M4A, AAC', 'MP3, WAV (Lossless), M4A / AAC, OGG, FLAC'],
                ['image', 'PNG, JPG, WebP, HEIC, SVG, BMP, GIF, ICO', 'PNG, JPG, WebP, BMP (24-bit), ICO (256px), PDF, AVIF*'],
                ['pdf', 'PDF Documents', 'PNG / JPG / WebP pages (ZIP), Plain Text, Markdown, HTML'],
                ['document', 'DOCX, Markdown, HTML, TXT', 'PDF (Unicode ₹), Standalone HTML, Markdown, Plain Text'],
                ['data', 'XLSX, XLS, CSV, TSV, JSON, YAML, XML', 'XLSX, Safe CSV/TSV, JSON, YAML, XML'],
              ] as Array<[ConverterCategory, string, string]>
            ).map(([cat, inputs, outputs]) => {
              const meta = CATEGORY_META[cat];
              return (
                <div
                  key={cat}
                  className="rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${meta.pillClass}`}>
                      {meta.short}
                    </span>
                    <span className="font-bold text-[var(--ink)]">{meta.label}</span>
                  </div>
                  <div className="text-[11px] opacity-75">
                    <span className="font-semibold">In:</span> {inputs}
                  </div>
                  <div className="text-[11px] opacity-65 flex items-start gap-1">
                    <ArrowRight className="w-3 h-3 shrink-0 mt-0.5 text-[var(--brand-accent)]" />
                    <span>{outputs}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </ToolSectionCard>
      ) : (
        <div className="space-y-4">
          {/* Category Filter Bar + Primary Actions */}
          <ToolSectionCard
            title={`Conversion Queue (${queue.length} file${queue.length === 1 ? '' : 's'})`}
            subtitle={
              busy
                ? 'Converting sequentially (1 file at a time) to keep browser RAM safe...'
                : 'Pick compatible target formats per file or use bulk category controls.'
            }
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {ffmpegUsed && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleFreeWasmRam}
                    className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1.5 disabled:opacity-45"
                  >
                    <Cpu className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
                    Free WASM RAM
                  </button>
                )}
                {completedItems.length >= 2 && (
                  <button
                    type="button"
                    disabled={zipBusy || busy}
                    onClick={() => void handleDownloadAllZip()}
                    className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1.5 disabled:opacity-45"
                  >
                    <Archive className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
                    {zipBusy ? 'Zipping...' : `Download All as ZIP (${completedItems.length})`}
                  </button>
                )}
                {!busy && (
                  <button
                    type="button"
                    onClick={clearQueue}
                    className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear
                  </button>
                )}
                {busy ? (
                  <button
                    type="button"
                    onClick={() => {
                      cancelRef.current = true;
                    }}
                    className="btn-paper px-3.5 py-1.5 rounded-xl border-rose-500/50 bg-rose-500/12 text-rose-600 dark:text-rose-400 font-bold inline-flex items-center gap-1.5"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" /> Cancel Queue
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleConvertAll()}
                    className="btn-primary px-4 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Convert All ({pendingOrConvertibleCount}{' '}
                    {pendingOrConvertibleCount === 1 ? 'file' : 'files'})
                  </button>
                )}
              </div>
            }
          >
            {/* Category quick-filter sliding pills (when multiple categories present) */}
            {presentCategories.length >= 2 && (
              <div
                ref={filterContainerRef}
                className="relative inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]"
              >
                <div
                  aria-hidden="true"
                  style={filterPillStyle}
                  className="sliding-pill rounded-lg bg-[var(--brand-accent)]/15 border border-[var(--brand-accent)]/60"
                />
                {filterPillKeys.map((key) => {
                  const isActive = activeFilter === key;
                  const count = key === 'all' ? queue.length : categoryCounts[key] ?? 0;
                  const lbl = key === 'all' ? `All (${count})` : `${CATEGORY_META[key].label} (${count})`;
                  return (
                    <button
                      key={key}
                      ref={registerFilterItem(key)}
                      type="button"
                      onClick={() => setActiveFilter(key)}
                      className={`relative z-10 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors tabular-nums-fluid ${
                        isActive ? 'text-[var(--brand-accent)]' : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Bulk category controls + Combine Images to PDF */}
            {(presentCategories.some((c) => (categoryCounts[c] ?? 0) >= 2) || imageQueueItems.length >= 2) && (
              <div className="flex flex-wrap items-center gap-2.5 p-2.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]/75">
                {presentCategories
                  .filter((c) => (categoryCounts[c] ?? 0) >= 2)
                  .map((cat) => {
                    const opts = getCompatibleTargets(cat, '', avifSupported).map((t) => ({
                      value: t.ext,
                      label: t.label,
                    }));
                    const sampleItem = queue.find((q) => q.category === cat);
                    return (
                      <div key={cat} className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[11px] font-semibold text-[var(--ink-2)] whitespace-nowrap">
                          Set all {CATEGORY_META[cat].label} →
                        </span>
                        <div className="w-40 sm:w-44">
                          <CustomSelect
                            size="sm"
                            aria-label={`Set target for all ${CATEGORY_META[cat].label}`}
                            value={sampleItem?.targetExt ?? opts[0]?.value ?? ''}
                            options={opts}
                            onChange={(val) => setBulkCategoryTarget(cat, val)}
                            disabled={busy}
                          />
                        </div>
                      </div>
                    );
                  })}

                {imageQueueItems.length >= 2 && (
                  <button
                    type="button"
                    disabled={busy || combiningPdf}
                    onClick={() => void handleCombineImagesPdf()}
                    className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-bold inline-flex items-center gap-1.5 text-[var(--brand-accent)] disabled:opacity-45"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    {combiningPdf ? 'Combining PDF...' : `Combine All Images into 1 PDF (${imageQueueItems.length})`}
                  </button>
                )}
              </div>
            )}

            {/* Queue Items List */}
            <div className="space-y-2.5">
              {visibleQueue.map((item) => {
                const meta = CATEGORY_META[item.category];
                const targets = getCompatibleTargets(item.category, item.sourceExt, avifSupported);
                const targetOptions = targets.map((t) => ({
                  value: t.ext,
                  label: t.label,
                }));
                const largeVideo = item.category === 'video' && item.file.size > 100 * 1024 * 1024;
                const delta =
                  item.status === 'done' && item.result
                    ? formatDeltaBadge(item.file.size, item.result.blob.size)
                    : null;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]/55 p-3 space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-lg border border-[var(--edge)] bg-[var(--surface)] flex items-center justify-center shrink-0 text-[var(--brand-accent)]">
                          <CategoryIcon category={item.category} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="font-bold text-[var(--ink)] truncate max-w-[200px] sm:max-w-[320px]" title={item.file.name}>
                              {item.file.name}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${meta.pillClass}`}>
                              {meta.short}
                            </span>
                            <span className="font-mono text-[11px] text-[var(--ink-3)] tabular-nums-fluid">
                              {formatBytes(item.file.size)}
                            </span>
                            {largeVideo && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-semibold">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                &gt;100 MB video · slower in WASM
                              </span>
                            )}
                          </div>

                          {/* Status Row */}
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            {item.status === 'ready' && (
                              <span className="text-[var(--ink-3)] font-medium">Ready</span>
                            )}
                            {item.status === 'converting' && (
                              <span className="inline-flex items-center gap-1 text-[var(--brand-accent)] font-bold tabular-nums-fluid">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                Converting {Math.round(item.progress * 100)}%
                                {item.statusNote ? ` · ${item.statusNote}` : ''}
                              </span>
                            )}
                            {item.status === 'done' && item.result && (
                              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums-fluid">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                Done · {formatBytes(item.result.blob.size)}
                                {delta && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                      delta.isSmaller
                                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                    }`}
                                  >
                                    {delta.text}
                                  </span>
                                )}
                                {item.result.note && (
                                  <span className="text-[var(--ink-3)] font-normal">({item.result.note})</span>
                                )}
                              </span>
                            )}
                            {item.status === 'error' && (
                              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                Error: {item.error || 'Conversion failed'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Target Selector + Actions */}
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                        <div className="w-full sm:w-52">
                          <CustomSelect
                            size="sm"
                            aria-label={`Target format for ${item.file.name}`}
                            value={item.targetExt}
                            options={targetOptions}
                            onChange={(val) => setItemTarget(item.id, val)}
                            disabled={busy}
                          />
                        </div>

                        {item.status === 'done' && item.result && (
                          <button
                            type="button"
                            onClick={() =>
                              publishOutput(item.result!.blob, item.result!.filename, 'universal-converter')
                            }
                            className="btn-primary px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.file.name}`}
                          className="btn-paper p-2 rounded-xl bg-[var(--surface)] text-[var(--ink-3)] hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {item.status === 'converting' && (
                      <div className="h-1.5 w-full rounded-full bg-[var(--surface)] border border-[var(--edge)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--brand-accent)] transition-[width] duration-150"
                          style={{ width: `${Math.max(5, Math.round(item.progress * 100))}%` }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </ToolSectionCard>

          {/* Collapsible Advanced Options (.accordion-grid pure CSS transition) */}
          {hasAnyAdvancedOption && (
            <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] overflow-hidden">
              <button
                type="button"
                aria-expanded={optionsOpen}
                onClick={() => setOptionsOpen((prev) => !prev)}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[var(--paper-2)]/60 transition-colors"
              >
                <span className="inline-flex items-center gap-2 font-extrabold text-xs text-[var(--ink)]">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
                  Advanced Encoding Options
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[var(--ink-2)] transition-transform duration-200 ${
                    optionsOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div className="accordion-grid" data-open={optionsOpen ? 'true' : 'false'}>
                <div>
                  <div className="px-4 pb-4 pt-2 border-t border-[var(--edge)] grid grid-cols-1 md:grid-cols-2 gap-4">
                    {showImageOption && (
                      <NumericSlider
                        label="Image Quality"
                        unit="%"
                        min={15}
                        max={100}
                        step={1}
                        value={options.imageQuality}
                        onChange={(val) => setOptions((prev) => ({ ...prev, imageQuality: val }))}
                        disabled={busy}
                      />
                    )}

                    {showVideoOption && (
                      <NumericSlider
                        label="Video Quality (CRF — lower is sharper)"
                        min={18}
                        max={35}
                        step={1}
                        value={options.videoCrf}
                        onChange={(val) => setOptions((prev) => ({ ...prev, videoCrf: val }))}
                        disabled={busy}
                      />
                    )}

                    {showAudioOption && (
                      <div className="space-y-1.5">
                        <span className="font-semibold text-[var(--ink)] block">Audio Bitrate</span>
                        <CustomSelect
                          aria-label="Audio Bitrate"
                          value={options.audioBitrate}
                          options={[
                            { value: '128k', label: '128 kbps (Compact)' },
                            { value: '192k', label: '192 kbps (Balanced)' },
                            { value: '320k', label: '320 kbps (High Fidelity)' },
                          ]}
                          onChange={(val) =>
                            setOptions((prev) => ({
                              ...prev,
                              audioBitrate: val as ConversionOptions['audioBitrate'],
                            }))
                          }
                          disabled={busy}
                        />
                      </div>
                    )}

                    {showPdfOption && (
                      <div className="space-y-1.5">
                        <span className="font-semibold text-[var(--ink)] block">PDF Render DPI</span>
                        <CustomSelect
                          aria-label="PDF Render DPI"
                          value={String(options.pdfDpi)}
                          options={[
                            { value: '150', label: '150 DPI (Fast & Light)' },
                            { value: '200', label: '200 DPI (Sharp)' },
                            { value: '300', label: '300 DPI (Print Quality)' },
                          ]}
                          onChange={(val) =>
                            setOptions((prev) => ({
                              ...prev,
                              pdfDpi: Number(val) as ConversionOptions['pdfDpi'],
                            }))
                          }
                          disabled={busy}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
