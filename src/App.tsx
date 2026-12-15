import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  FolderHeart,
  Keyboard,
  Maximize2,
  Menu,
  Minimize2,
  MonitorPlay,
  Moon,
  Pin,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { CATEGORIES } from './data/toolsCatalog';
import { getCategoryColor } from './data/categoryColors';
import { ALL_TOOLS, resolveToolTarget } from './tools/registry';
import { ToolCategory, ToolDefinition } from './types/tool';
import { useTheme } from './hooks/useTheme';
import { useToolUsage } from './hooks/useToolUsage';
import { useUiSettings } from './hooks/useUiSettings';
import { RecentFileEntry, useRecentFiles } from './hooks/useRecentFiles';
import { useShortcuts, matchesShortcut, SHORTCUT_LABELS, ShortcutAction } from './hooks/useShortcuts';
import { checkPdfEncrypted, unlockPdfFileWithQpdf } from './lib/pdfCryptoGuard';
import { registerOutputSink, setActiveToolSource } from './lib/publishOutput';
import {
  advanceWorkflowStep,
  goBackWorkflowStep,
  recordWorkflowStepOutput,
  retryWorkflowStep,
  startWorkflowRun,
  type WorkflowDef,
  type WorkflowRunState,
} from './lib/workflowRunner';
import { DynamicIcon } from './components/DynamicIcon';
import { CommandPalette } from './components/CommandPalette';
import { BrandLogo } from './components/BrandLogo';
import { FileOpenWithModal } from './components/FileOpenWithModal';
import { IntroPage } from './components/IntroPage';
import { RollingCounter } from './components/RollingCounter';
import { ToolCard } from './components/ToolCard';
import { ToolGuideSection } from './components/ToolGuideSection';
import { ToolRouter } from './components/ToolRouter';
import { LandingPage } from './components/LandingPage';
import { WorkflowsPage } from './components/WorkflowsPage';
import { SettingsPage } from './components/SettingsPage';
import { PrivacyPage } from './components/PrivacyPage';
import { PageView, Sidebar } from './components/Sidebar';
import { ScrollReveal } from './components/ScrollReveal';
import { FileTrayBar } from './components/FileTrayBar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ToastContainer } from './components/ToastContainer';
import { CollectionPicker } from './components/CollectionPicker';
import { useToolCollections } from './hooks/useToolCollections';
import { notifyToast } from './context/ToastContext';
import { useFileTray } from './context/FileTrayContext';
import { getSendToSuggestionsForOutput } from './lib/toolContracts';
import { scoreSearchAlias } from './lib/searchAliases';
import {
  bumpMotionEpoch,
  getAssembleClass,
  getAssembleStyle,
  markStartupDone,
} from './utils/motion';

const WIDE_TOOL_IDS = new Set([
  'office-studio',
  'xlsx-viewer',
  'docx-converter',
  'pdf-sign',
  'pdf-verify-sign',
  'pdf-studio',
  'pdf-split',
  'pdf-merge',
  'pdf-rotate-reorder',
  'pdf-crop',
  'pdf-compare',
  'pdf-to-excel',
  'excel-to-pdf',
  'csv-chart',
  'csv-json-convert',
  'json-formatter',
  'regex-tester',
  'jwt-decoder',
  'markdown-editor',
  'text-diff',
  'sql-on-csv',
  'photo-editor',
  'video-editor',
  'invoice-gen',
  'quote-po-maker',
  'credit-note',
  'receipt-gen',
  'packing-slip',
  'svg-viewer-opt',
  'image-compress-resize',
  'image-crop-rotate',
  'screenshot-mockup',
  'image-watermark',
  'bg-remover',
  'color-palette',
  'image-censor',
  'image-collage',
  'image-grid-split',
  'contact-sheet',
  'social-resizer',
  'gst-invoice',
  'form-photo-kb',
  'pdf-form-filler',
  'doc-scanner',
  'searchable-pdf',
  'bulk-rename',
  'pdf-compress',
  'pdf-protect',
  'pdf-unlock',
  'pdf-flatten',
  'pdf-redact',
  'pdf-page-numbers',
  'pdf-nup',
  'pdf-to-images',
  'images-to-pdf',
  'pdf-to-text',
  'pdf-metadata',
  'image-ocr',
  'exif-stripper',
  'zip-archive',
  'file-encrypt',
  'csv-cleaner',
  'csv-xlsx-convert',
  'json-yaml-xml',
  'md-table-gen',
  'html-table-extract',
  'json-diff',
  'mock-data-gen',
]);

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const { pinnedIds, topToolIds, recordUse, togglePin, clearHistory } = useToolUsage();
  const { settings, updateSettings, resetSettings } = useUiSettings();
  const { recentFiles, addRecentFile, getCachedFile, clearRecentFiles } = useRecentFiles();
  const { shortcuts, updateShortcut, resetShortcuts } = useShortcuts();
  const {
    collections,
    createCollection,
    deleteCollection,
    toggleToolInCollection,
  } = useToolCollections();
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [newCollectionName, setNewCollectionName] = useState('');

  const [page, setPage] = useState<PageView>('home');
  const [activeTool, setActiveTool] = useState<ToolDefinition | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | undefined>(undefined);
  const [openTabs, setOpenTabs] = useState<ToolDefinition[]>([]);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState<string | null>(null);
  const [latestOutput, setLatestOutput] = useState<{ toolId: string; file: File } | null>(null);
  const [workflowRun, setWorkflowRun] = useState<WorkflowRunState | null>(null);
  const { addFile: addToTray } = useFileTray();
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [lockedPdfPrompt, setLockedPdfPrompt] = useState<{ file: File; tool: ToolDefinition } | null>(null);
  const [lockedPw, setLockedPw] = useState('');
  const [lockedErr, setLockedErr] = useState('');
  const [unlockingPdf, setUnlockingPdf] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ToolCategory | 'all'>('all');
  const [globalDragActive, setGlobalDragActive] = useState(false);
  const [navEpoch, setNavEpoch] = useState(0);
  const [toolWideOverride, setToolWideOverride] = useState<boolean | null>(null);
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  const [sortMode, setSortMode] = useState<'recommended' | 'recent' | 'az'>('recommended');

  const liveTools = useMemo(() => ALL_TOOLS.filter((t) => t.implemented), []);
  const officeTool = useMemo(() => ALL_TOOLS.find((t) => t.id === 'office-studio')!, []);

  // Sync deep-linked hash (#tool=<id> or #page=<view>) and Browser Back/Forward without page reloads
  useEffect(() => {
    const applyHash = () => {
      const h = window.location.hash;
      if (h.startsWith('#tool=')) {
        const rawId = decodeURIComponent(h.slice(6));
        const target = resolveToolTarget(rawId, liveTools);
        if (target) {
          const canonHash = `#tool=${encodeURIComponent(target.tool.id)}`;
          if (!target.initialPresetId && target.tool.id !== rawId) {
            window.history.replaceState(null, '', canonHash);
          }
          setActiveTool(target.tool);
          setActivePresetId(target.initialPresetId);
          setToolWideOverride(null);
          return;
        }
      } else if (h.startsWith('#page=')) {
        const pv = h.slice(6) as PageView;
        if (['home', 'intro', 'tools', 'workflows', 'settings', 'privacy'].includes(pv)) {
          setActiveTool(null);
          setPage(pv);
          return;
        }
      }
      if (!h) {
        const initSlug =
          (window as { __PAPERDESK_INITIAL_TOOL__?: string }).__PAPERDESK_INITIAL_TOOL__ ||
          window.location.pathname.match(/\/tools\/([^/]+)\/?$/)?.[1];
        if (initSlug) {
          const target = resolveToolTarget(decodeURIComponent(initSlug), liveTools);
          if (target) {
            setActiveTool(target.tool);
            setActivePresetId(target.initialPresetId);
            setToolWideOverride(null);
            return;
          }
        }
        setActiveTool(null);
        setPage('home');
      }
    };
    applyHash();
    window.addEventListener('popstate', applyHash);
    return () => window.removeEventListener('popstate', applyHash);
  }, [liveTools]);

  useEffect(() => {
    const t = setTimeout(() => markStartupDone(), 1600);
    return () => clearTimeout(t);
  }, []);

  const openTool = useCallback(
    (tool: ToolDefinition, file?: File, skipEncryptCheck?: boolean, initialText?: string) => {
      if (file && !skipEncryptCheck && file.name.toLowerCase().endsWith('.pdf') && tool.id !== 'pdf-unlock') {
        checkPdfEncrypted(file).then((encrypted) => {
          if (encrypted) {
            setLockedPw('');
            setLockedErr('');
            setLockedPdfPrompt({ file, tool });
          } else {
            openTool(tool, file, true, initialText);
          }
        });
        return;
      }
      const target = resolveToolTarget(tool.id, liveTools);
      const resolvedTool = target?.tool ?? tool;
      const presetId = target?.initialPresetId;
      markStartupDone();
      recordUse(resolvedTool.id);
      if (file) {
        addRecentFile(file, resolvedTool.id, settings.showRecentFiles, settings.keepFileCopies);
        void addToTray(file, file.name, resolvedTool.id);
      }
      setDroppedFile(file ?? null);
      setPastedText(initialText ?? null);
      setActiveTool(resolvedTool);
      setActivePresetId(presetId);
      setOpenTabs((prev) => {
        if (prev.some((t) => t.id === resolvedTool.id)) return prev;
        return [...prev.slice(-4), resolvedTool];
      });
      setToolWideOverride(null);
      const nextHash = `#tool=${encodeURIComponent(presetId ?? resolvedTool.id)}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [recordUse, addRecentFile, addToTray, liveTools, settings.showRecentFiles, settings.keepFileCopies],
  );

  const navigate = useCallback(
    (target: PageView) => {
      markStartupDone();
      if (settings.motionMode === 'every-page') {
        setNavEpoch(bumpMotionEpoch());
      }
      setActiveTool(null);
      setPastedText(null);
      setPage(target);
      const nextHash = target === 'home' ? '#page=home' : `#page=${target}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [settings.motionMode],
  );

  const exitActiveTool = useCallback(() => {
    setActiveTool(null);
    setPastedText(null);
    const fallbackHash = `#page=${page}`;
    if (window.location.hash !== fallbackHash) {
      window.history.pushState(null, '', fallbackHash);
    }
  }, [page]);

  const handleSmartDropRoute = useCallback(
    (file: File) => {
      setPendingFile(file);
    },
    [],
  );

  const handleReopenRecentFile = useCallback(
    (entry: RecentFileEntry) => {
      const tool = ALL_TOOLS.find((t) => t.id === entry.toolId) ?? officeTool;
      const cached = getCachedFile(entry.id);
      openTool(tool, cached ?? undefined);
    },
    [getCachedFile, officeTool, openTool],
  );

  useEffect(() => {
    setActiveToolSource(activeTool?.id ?? null);
  }, [activeTool]);

  useEffect(() => {
    return registerOutputSink((blob, filename, sourceToolId) => {
      if (!sourceToolId) return;
      const outFile = blob instanceof File ? blob : new File([blob], filename, { type: blob.type || 'application/octet-stream' });
      setLatestOutput({ toolId: sourceToolId, file: outFile });
      setWorkflowRun((prev) => {
        if (!prev) return null;
        const activeStep = prev.workflow.steps[prev.stepIndex];
        if (!activeStep || activeStep.toolId !== sourceToolId) return prev;
        return recordWorkflowStepOutput(prev, outFile);
      });
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      const editing = tag === 'input' || tag === 'textarea' || (document.activeElement as HTMLElement)?.isContentEditable;
      if (matchesShortcut(e, shortcuts.search)) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (matchesShortcut(e, shortcuts.back)) {
        if (helpOpen) { setHelpOpen(false); return; }
        if (paletteOpen) { setPaletteOpen(false); return; }
        if (activeTool) exitActiveTool();
      } else if (!editing) {
        if (matchesShortcut(e, shortcuts.help)) { e.preventDefault(); setHelpOpen((v) => !v); }
        else if (matchesShortcut(e, shortcuts.home)) { e.preventDefault(); navigate('home'); }
        else if (matchesShortcut(e, shortcuts.tools)) { e.preventDefault(); setSelectedCategory('all'); navigate('tools'); }
        else if (matchesShortcut(e, shortcuts.workflows)) { e.preventDefault(); navigate('workflows'); }
        else if (matchesShortcut(e, shortcuts.settings)) { e.preventDefault(); navigate('settings'); }
        else if (matchesShortcut(e, shortcuts.theme)) { e.preventDefault(); toggleTheme(); }
        else if (matchesShortcut(e, shortcuts.sidebar)) { e.preventDefault(); updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed }); }
        else if (matchesShortcut(e, shortcuts.wide) && activeTool) {
          e.preventDefault();
          const curWide = toolWideOverride !== null ? toolWideOverride : WIDE_TOOL_IDS.has(activeTool.id);
          setToolWideOverride(!curWide);
        }
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || (document.activeElement as HTMLElement)?.isContentEditable) {
        return;
      }
      const pastedFile = e.clipboardData?.files?.[0];
      if (pastedFile) {
        e.preventDefault();
        handleSmartDropRoute(pastedFile);
        return;
      }
      const text = e.clipboardData?.getData('text')?.trim();
      if (!text) return;
      if (/^eyJ[A-Za-z0-9_-]+\.eyJ/.test(text)) {
        const jwt = ALL_TOOLS.find((t) => t.id === 'jwt-decoder');
        if (jwt) openTool(jwt, undefined, true, text);
      } else if (text.startsWith('{') || text.startsWith('[')) {
        const jf = ALL_TOOLS.find((t) => t.id === 'json-formatter');
        if (jf) openTool(jf, undefined, true, text);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    };
  }, [
    activeTool,
    exitActiveTool,
    handleSmartDropRoute,
    helpOpen,
    navigate,
    openTool,
    paletteOpen,
    settings.sidebarCollapsed,
    shortcuts,
    toggleTheme,
    toolWideOverride,
    updateSettings,
  ]);

  useEffect(() => {
    let dragCounter = 0;
    const onDragEnter = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        dragCounter++;
        setGlobalDragActive(true);
      }
    };
    const onDragLeave = () => {
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) setGlobalDragActive(false);
    };
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      dragCounter = 0;
      setGlobalDragActive(false);
      if (activeTool) return;
      const f = e.dataTransfer?.files?.[0];
      if (f) {
        e.preventDefault();
        handleSmartDropRoute(f);
      }
    };
    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [activeTool, handleSmartDropRoute]);

  const topTools = useMemo(() => {
    return topToolIds
      .map((id) => liveTools.find((t) => t.id === id))
      .filter((t): t is ToolDefinition => Boolean(t));
  }, [topToolIds, liveTools]);

  const pinnedTools = useMemo(() => {
    return pinnedIds
      .map((id) => liveTools.find((t) => t.id === id))
      .filter((t): t is ToolDefinition => Boolean(t));
  }, [pinnedIds, liveTools]);

  const organizedSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CATEGORIES.map((cat) => {
      if (selectedCategory !== 'all' && cat.id !== selectedCategory) return null;
      let items = liveTools.filter((t) => {
        if (t.category !== cat.id) return false;
        if (!q) return true;
        const hay = [t.name, t.description, t.details, ...t.tags, ...(t.extensions ?? [])]
          .join(' ')
          .toLowerCase();
        return hay.includes(q) || scoreSearchAlias(t.id, q) > 0;
      });
      if (items.length === 0) return null;
      if (sortMode === 'az') {
        items = [...items].sort((a, b) => a.name.localeCompare(b.name));
      } else if (sortMode === 'recent') {
        items = [...items].sort((a, b) => {
          const ia = topToolIds.indexOf(a.id);
          const ib = topToolIds.indexOf(b.id);
          return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
        });
      }
      return { cat, items };
    }).filter((x): x is { cat: (typeof CATEGORIES)[number]; items: ToolDefinition[] } => Boolean(x));
  }, [liveTools, searchQuery, selectedCategory, sortMode, topToolIds]);

  const selectCategoryFilter = (cat: ToolCategory | 'all') => {
    markStartupDone();
    if (settings.motionMode === 'every-page') {
      setNavEpoch(bumpMotionEpoch());
    }
    setSelectedCategory(cat);
  };

  const activeCatColor = activeTool ? getCategoryColor(activeTool.category) : 'var(--cat-blue)';

  return (
    <div className="min-h-screen paper-bg flex flex-col">
      {globalDragActive && !activeTool && (
        <div
          style={{ backgroundColor: 'color-mix(in srgb, var(--cat-yellow) 92%, var(--paper))' }}
          className="fixed inset-4 z-50 rounded-3xl border-2 border-dashed border-[var(--ink)] text-zinc-900 flex flex-col items-center justify-center pointer-events-none animate-modal-pop"
        >
          <UploadCloud className="w-14 h-14 mb-3" />
          <div className="text-2xl font-extrabold tracking-tight">Drop File to Open Locally</div>
          <div className="font-hand text-2xl mt-1">Zero uploads — processed inside browser RAM!</div>
        </div>
      )}

      {/* Full-Width Attached Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--edge)] bg-[var(--paper)]/96 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="w-full px-3 sm:px-5 h-14 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden btn-paper w-10 h-10 rounded-xl bg-[var(--surface)] inline-flex items-center justify-center shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => navigate('home')}
              style={getAssembleStyle('hdr-brand', 10, 120)}
              className={`${getAssembleClass('hdr-brand')} flex items-center gap-2 font-extrabold tracking-[-0.03em] text-sm sm:text-base hover:opacity-80 transition min-w-0`}
            >
              <BrandLogo size={28} />
              <span className="truncate">PaperDesk</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('privacy')}
              style={{ ...getAssembleStyle('hdr-privacy', 80, 140), backgroundColor: 'color-mix(in srgb, var(--cat-mint) 42%, var(--surface))' }}
              className={`${getAssembleClass('hdr-privacy')} hidden xl:inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-lg border border-[var(--edge)] text-zinc-900 font-semibold hover:opacity-85 transition shrink-0`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Zero Server Uploads
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Compact Search Trigger on Mobile */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search tools"
              className="sm:hidden btn-paper w-10 h-10 rounded-xl bg-[var(--surface)] inline-flex items-center justify-center"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Full Search Bar on Tablet & Desktop */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              style={getAssembleStyle('hdr-search', 120, 150)}
              className={`${getAssembleClass('hdr-search')} hidden sm:flex surface-paper items-center gap-3 px-3.5 py-1.5 rounded-xl text-xs opacity-85 hover:opacity-100 transition sm:min-w-[200px] lg:min-w-[250px] justify-between`}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Search {liveTools.length} tools...</span>
              </span>
              <kbd className="keycap hidden md:inline-flex">{shortcuts.search}</kbd>
            </button>

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              title={`Keyboard Shortcuts (${shortcuts.help})`}
              className="btn-paper hidden md:inline-flex p-2 rounded-xl bg-[var(--surface)]"
            >
              <Keyboard className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => openTool(officeTool)}
              style={getAssembleStyle('hdr-office', 160, 150)}
              className={`${getAssembleClass('hdr-office')} btn-primary hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold`}
            >
              <MonitorPlay className="w-3.5 h-3.5" />
              <span>Office Studio</span>
              <span className="px-1.5 py-0.5 rounded bg-amber-300 text-zinc-900 text-[9px] font-extrabold uppercase tracking-wider leading-none">
                Alpha
              </span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Paper' : 'Switch to Dark Charcoal'}
              title={theme === 'dark' ? 'Switch to Light Paper' : 'Switch to Dark Charcoal'}
              style={getAssembleStyle('hdr-theme', 200, 140)}
              className={`${getAssembleClass('hdr-theme')} btn-paper w-10 h-10 sm:w-auto sm:h-auto sm:p-2 rounded-xl bg-[var(--surface)] inline-flex items-center justify-center`}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Flush Attached Sidebar + Fluid Content Area */}
      <div className="w-full flex-1 flex">
        <Sidebar
          page={page}
          activeTool={activeTool}
          selectedCategory={selectedCategory}
          liveTools={liveTools}
          collapsed={settings.sidebarCollapsed}
          mobileOpen={mobileMenuOpen}
          onToggleCollapse={() => updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed })}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onOpenSearch={() => setPaletteOpen(true)}
          onNavigate={navigate}
          onSelectCategory={(cat) => {
            setSelectedCategory(cat);
            navigate('tools');
          }}
          onOpenTool={(t) => openTool(t)}
        />

        <main
          className={`flex-1 min-w-0 pb-28 md:pb-24 ${
            activeTool && (toolWideOverride !== null ? toolWideOverride : WIDE_TOOL_IDS.has(activeTool.id))
              ? 'px-3 sm:px-5 pt-4'
              : 'px-3.5 sm:px-6 lg:px-10 pt-5 sm:pt-7'
          }`}
        >
          {activeTool ? (
            (() => {
              const defaultWide = WIDE_TOOL_IDS.has(activeTool.id);
              const isWide = toolWideOverride !== null ? toolWideOverride : defaultWide;
              const containerCls = isWide ? 'w-full' : 'max-w-5xl mx-auto w-full';
              return (
                <div key={activeTool.id} className={`animate-page-in space-y-5 ${containerCls}`}>
                  {openTabs.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 pb-1 border-b border-[var(--edge)]">
                      {openTabs.map((tabTool) => {
                        const isCur = tabTool.id === activeTool.id;
                        return (
                          <div
                            key={tabTool.id}
                            className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-xl border text-xs font-semibold transition ${
                              isCur
                                ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]'
                                : 'border-[var(--edge)] bg-[var(--surface)] opacity-80 hover:opacity-100'
                            }`}
                          >
                            <button type="button" onClick={() => openTool(tabTool)} className="inline-flex items-center gap-1.5 truncate max-w-[160px]">
                              <DynamicIcon name={tabTool.icon} className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{tabTool.name}</span>
                            </button>
                            <button
                              type="button"
                              title="Close tab"
                              onClick={() => {
                                const next = openTabs.filter((x) => x.id !== tabTool.id);
                                setOpenTabs(next);
                                if (isCur) {
                                  if (next.length > 0) openTool(next[next.length - 1]);
                                  else exitActiveTool();
                                }
                              }}
                              className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={exitActiveTool}
                        className="btn-paper inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--surface)] text-xs font-semibold shrink-0"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Back</span>
                      </button>
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                        <div
                          style={{ backgroundColor: `color-mix(in srgb, ${activeCatColor} 58%, var(--surface))` }}
                          className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl cat-tile text-zinc-900 flex items-center justify-center shrink-0"
                        >
                          <DynamicIcon name={activeTool.icon} className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-base sm:text-lg font-extrabold tracking-tight leading-tight truncate">
                              {activeTool.name}
                            </h1>
                            {activeTool.id === 'office-studio' && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-300/85 text-zinc-900 border border-black/15 text-[10px] font-bold uppercase tracking-wider shrink-0">
                                Alpha Development
                              </span>
                            )}
                          </div>
                          <p className="text-xs opacity-65 line-clamp-2 sm:line-clamp-none">{activeTool.details}</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setToolWideOverride(!isWide)}
                        title={isWide ? 'Switch to Centered Comfort Width' : 'Expand Workspace Width'}
                        className="btn-paper hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--surface)] text-xs font-semibold"
                      >
                        {isWide ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                        {isWide ? 'Centered' : 'Wide'}
                      </button>
                      <CollectionPicker
                        toolId={activeTool.id}
                        toolName={activeTool.name}
                        collections={collections}
                        onToggle={toggleToolInCollection}
                        onCreate={createCollection}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const wasPinned = pinnedIds.includes(activeTool.id);
                          togglePin(activeTool.id);
                          notifyToast(wasPinned ? `Unpinned ${activeTool.name}` : `Pinned ${activeTool.name}`, {
                            tone: 'info',
                          });
                        }}
                        className={`btn-paper inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold ${
                          pinnedIds.includes(activeTool.id)
                            ? 'bg-[var(--cat-yellow)] text-zinc-900'
                            : 'bg-[var(--surface)]'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                        {pinnedIds.includes(activeTool.id) ? 'Pinned' : 'Pin'}
                      </button>
                    </div>
                  </div>

                  {workflowRun && (
                    <div className="card-paper rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--brand-accent)]/50 bg-[var(--paper-2)]">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
                          <span className="px-2 py-0.5 rounded-md bg-[var(--brand-accent)] text-white dark:text-zinc-950">
                            Step {workflowRun.stepIndex + 1} of {workflowRun.workflow.steps.length}
                          </span>
                          <span className="truncate">{workflowRun.workflow.title}</span>
                        </div>
                        <div className="text-[11px] opacity-75">
                          {workflowRun.stepOutputs[workflowRun.stepIndex]
                            ? `Review output: ${workflowRun.stepOutputs[workflowRun.stepIndex]!.name}`
                            : workflowRun.currentInput
                              ? `Input loaded: ${workflowRun.currentInput.name}`
                              : `Run ${workflowRun.workflow.steps[workflowRun.stepIndex]?.label ?? 'this step'} to generate output`}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {workflowRun.stepIndex > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const prevState = goBackWorkflowStep(workflowRun);
                              setWorkflowRun(prevState);
                              const prevTool = ALL_TOOLS.find((t) => t.id === prevState.workflow.steps[prevState.stepIndex]?.toolId);
                              if (prevTool) openTool(prevTool, prevState.currentInput ?? undefined);
                            }}
                            className="btn-paper px-3 py-1.5 rounded-xl text-xs font-semibold"
                          >
                            Back
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setWorkflowRun((prev) => (prev ? retryWorkflowStep(prev) : null))}
                          className="btn-paper px-3 py-1.5 rounded-xl text-xs font-semibold"
                        >
                          Retry
                        </button>
                        {workflowRun.stepIndex + 1 < workflowRun.workflow.steps.length ? (
                          <button
                            type="button"
                            onClick={() => {
                              const nextState = advanceWorkflowStep(workflowRun);
                              setWorkflowRun(nextState);
                              const nextTool = ALL_TOOLS.find((t) => t.id === nextState.workflow.steps[nextState.stepIndex]?.toolId);
                              if (nextTool) openTool(nextTool, nextState.currentInput ?? undefined);
                            }}
                            className="btn-primary px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1"
                          >
                            <span>Next Step</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setWorkflowRun(null)}
                            className="btn-primary px-3.5 py-1.5 rounded-xl text-xs font-bold"
                          >
                            Finish Workflow
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setWorkflowRun(null)}
                          className="px-2 py-1.5 rounded-xl text-xs opacity-65 hover:opacity-100"
                        >
                          Exit
                        </button>
                      </div>
                    </div>
                  )}

                  <div className={`tool-workbench surface-paper rounded-2xl ${isWide ? 'p-3 sm:p-4' : 'p-4 sm:p-6'}`}>
                    <ToolRouter tool={activeTool} droppedFile={droppedFile} pastedText={pastedText} initialPresetId={activePresetId} onBack={exitActiveTool} />
                  </div>

                  {(() => {
                    const currentOutput =
                      latestOutput && latestOutput.toolId === activeTool.id ? latestOutput.file : null;
                    const suggestions = getSendToSuggestionsForOutput(activeTool, currentOutput, liveTools, 3);
                    if (!currentOutput || suggestions.length === 0) return null;
                    return (
                      <div className="space-y-2 pt-1 pb-12">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider opacity-55 mr-1">
                            Send {currentOutput.name} to:
                          </span>
                          {suggestions.map((rt) => (
                            <button
                              key={rt.id}
                              type="button"
                              onClick={() => openTool(rt, currentOutput)}
                              className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] text-xs font-semibold inline-flex items-center gap-1.5 min-h-[36px]"
                            >
                              <DynamicIcon name={rt.icon} className="w-3.5 h-3.5 opacity-75" />
                              <span>{rt.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  <ToolGuideSection tool={activeTool} />
                </div>
              );
            })()
          ) : page === 'home' ? (
            <div key={settings.motionMode === 'every-page' ? `page-home-${navEpoch}` : 'page-home'} className="animate-page-in">
              <LandingPage
                topTools={topTools}
                pinnedTools={pinnedTools}
                recentFiles={recentFiles}
                showRecentFiles={settings.showRecentFiles}
                showRecentTools={settings.showRecentTools}
                liveCount={liveTools.length}
                onOpenTool={(t, f) => openTool(t, f)}
                onReopenRecentFile={handleReopenRecentFile}
                onDropRouteFile={handleSmartDropRoute}
                onGoToDirectory={() => {
                  setSelectedCategory('all');
                  navigate('tools');
                }}
                onGoToWorkflows={() => navigate('workflows')}
                onGoToIntro={() => navigate('intro')}
              />
            </div>
          ) : page === 'intro' ? (
            <div key={settings.motionMode === 'every-page' ? `page-intro-${navEpoch}` : 'page-intro'} className="animate-page-in">
              <IntroPage
                liveCount={liveTools.length}
                onStartBrowsing={() => {
                  setSelectedCategory('all');
                  navigate('tools');
                }}
                onOpenOfficeStudio={() => openTool(officeTool)}
                onGoToHome={() => navigate('home')}
                onGoToWorkflows={() => navigate('workflows')}
              />
            </div>
          ) : page === 'workflows' ? (
            <div key={settings.motionMode === 'every-page' ? `page-workflows-${navEpoch}` : 'page-workflows'} className="animate-page-in">
              <WorkflowsPage
                onOpenTool={(t) => openTool(t)}
                onStartWorkflow={(wf: WorkflowDef, file: File | null) => {
                  const runState = startWorkflowRun(wf, file);
                  setWorkflowRun(runState);
                  const firstTool = ALL_TOOLS.find((t) => t.id === wf.steps[0]?.toolId);
                  if (firstTool) openTool(firstTool, file ?? undefined);
                }}
              />
            </div>
          ) : page === 'settings' ? (
            <div key={settings.motionMode === 'every-page' ? `page-settings-${navEpoch}` : 'page-settings'} className="animate-page-in">
              <SettingsPage
                theme={theme}
                onToggleTheme={toggleTheme}
                settings={settings}
                onUpdateSettings={updateSettings}
                onResetSettings={resetSettings}
                onClearHistory={clearHistory}
                onClearRecentFiles={clearRecentFiles}
                shortcuts={shortcuts}
                onUpdateShortcut={updateShortcut}
                onResetShortcuts={resetShortcuts}
              />
            </div>
          ) : page === 'privacy' ? (
            <div key={settings.motionMode === 'every-page' ? `page-privacy-${navEpoch}` : 'page-privacy'} className="animate-page-in">
              <PrivacyPage />
            </div>
          ) : (
            /* ================= EDITORIAL TOOL DIRECTORY ================= */
            <div key={settings.motionMode === 'every-page' ? `page-tools-${navEpoch}` : 'page-tools'} className="space-y-10 animate-page-in">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider opacity-50">Browse</p>
                  <h1 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.045em] leading-[0.95] mt-1 inline-flex items-baseline">
                    <RollingCounter value={liveTools.length} />
                    <span className="inline-block w-1 h-[0.82em] bg-[var(--brand-accent)] align-baseline cursor-fast-blink ml-1 mr-2.5 rounded-xs" />
                    <span>tools</span>
                  </h1>
                </div>

                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 opacity-45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter tools, extensions, or Hindi/common terms..."
                    className="surface-paper w-full pl-10 pr-9 py-2.5 rounded-xl text-xs outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => {
                    setActiveCollectionId(null);
                    selectCategoryFilter('all');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 ${
                    selectedCategory === 'all' && !activeCollectionId
                      ? 'btn-primary'
                      : 'btn-paper bg-[var(--surface)]'
                  }`}
                >
                  All Sections ({liveTools.length})
                </button>
                {CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat.id && !activeCollectionId;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => {
                        setActiveCollectionId(null);
                        selectCategoryFilter(cat.id);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 ${
                        active ? 'btn-primary' : 'btn-paper bg-[var(--surface)]'
                      }`}
                    >
                      <DynamicIcon name={cat.icon} className="w-3.5 h-3.5" />
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {/* Custom Tool Collections Bar */}
              <div className="surface-paper rounded-2xl p-3.5 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <FolderHeart className="w-4 h-4 text-[var(--brand-accent)]" />
                    <span>My Collections</span>
                    <span className="opacity-55 font-normal">· Organize your daily tool packs locally</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      value={newCollectionName}
                      onChange={(e) => setNewCollectionName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newCollectionName.trim()) {
                          const c = createCollection(newCollectionName);
                          if (c) {
                            setActiveCollectionId(c.id);
                            setNewCollectionName('');
                            notifyToast(`Created collection "${c.name}"`, { tone: 'success' });
                          }
                        }
                      }}
                      placeholder="New collection name..."
                      className="px-2.5 py-1.5 rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] text-xs outline-none w-44"
                    />
                    <button
                      type="button"
                      disabled={!newCollectionName.trim()}
                      onClick={() => {
                        const c = createCollection(newCollectionName);
                        if (c) {
                          setActiveCollectionId(c.id);
                          setNewCollectionName('');
                          notifyToast(`Created collection "${c.name}"`, { tone: 'success' });
                        }
                      }}
                      className="btn-primary px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" /> New
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {collections.map((col) => {
                    const active = activeCollectionId === col.id;
                    return (
                      <div
                        key={col.id}
                        className={`inline-flex items-center gap-1 rounded-xl border text-xs font-semibold transition ${
                          active
                            ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]'
                            : 'border-[var(--edge)] bg-[var(--surface)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveCollectionId(active ? null : col.id)}
                          className="px-3 py-1.5 inline-flex items-center gap-1.5"
                        >
                          <span>{col.name}</span>
                          <span className="text-[10px] opacity-65 tabular-nums">({col.toolIds.length})</span>
                        </button>
                        <button
                          type="button"
                          title={`Delete ${col.name}`}
                          onClick={() => {
                            if (activeCollectionId === col.id) setActiveCollectionId(null);
                            deleteCollection(col.id);
                            notifyToast(`Deleted "${col.name}"`, { tone: 'info' });
                          }}
                          className="pr-2 py-1.5 opacity-55 hover:opacity-100 hover:text-rose-500 transition"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                {activeCollectionId && (() => {
                  const col = collections.find((c) => c.id === activeCollectionId);
                  if (!col) return null;
                  const colTools = col.toolIds
                    .map((id) => liveTools.find((t) => t.id === id))
                    .filter((t): t is ToolDefinition => Boolean(t));
                  return (
                    <div className="pt-2 border-t border-[var(--edge)] space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold">{col.name} ({colTools.length} tools)</span>
                        <button
                          type="button"
                          onClick={() => setActiveCollectionId(null)}
                          className="text-[11px] opacity-65 hover:opacity-100 underline"
                        >
                          Show all sections
                        </button>
                      </div>
                      {colTools.length === 0 ? (
                        <div className="text-xs opacity-65 py-4">
                          No tools in this collection yet. Open any tool and click <strong>Save</strong> in the top bar to add it here.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                          {colTools.map((tool) => (
                            <ToolCard
                              key={tool.id}
                              tool={tool}
                              isPinned={pinnedIds.includes(tool.id)}
                              onOpen={(t) => openTool(t)}
                              onTogglePin={togglePin}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="space-y-14">
                {organizedSections.map(({ cat, items }, secIdx) => {
                  const catColor = getCategoryColor(cat.id);
                  const sectionNum = String(
                    CATEGORIES.findIndex((c) => c.id === cat.id) + 1 || secIdx + 1,
                  ).padStart(2, '0');
                  const isBentoMode = !searchQuery.trim() && items.length >= 4 && sortMode === 'recommended';
                  const featuredItems = isBentoMode ? items.slice(0, 3) : [];
                  const compactSideItems =
                    selectedCategory === 'all' && isBentoMode ? items.slice(3, 5) : [];
                  const popularStrip =
                    selectedCategory !== 'all' && !searchQuery.trim() && items.length > 5
                      ? items.slice(3, 7)
                      : [];
                  const extraItems =
                    selectedCategory === 'all' && isBentoMode
                      ? items.slice(5)
                      : isBentoMode
                        ? items.slice(3)
                        : items;
                  const isExpanded =
                    selectedCategory !== 'all' || Boolean(expandedCats[cat.id]);

                  return (
                    <ScrollReveal key={cat.id} direction="up">
                      <section className="space-y-5">
                        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--edge)] pb-4">
                          <div className="space-y-2">
                            <div className="inline-flex items-center gap-2">
                              <span
                                style={{ backgroundColor: `color-mix(in srgb, ${catColor} 88%, var(--surface))` }}
                                className="w-6 h-6 rounded-md border border-black/20 text-zinc-950 font-mono text-[11px] font-bold flex items-center justify-center"
                              >
                                {sectionNum}
                              </span>
                              <span className="text-xs font-semibold text-[var(--ink-2)]">{cat.label}</span>
                            </div>
                            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-[-0.04em] leading-none text-[var(--ink)]">
                              {cat.label}
                            </h2>
                            <p className="text-xs sm:text-sm text-[var(--ink-2)]">{cat.description}</p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-right leading-tight">
                              <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">{items.length}</div>
                              <div className="text-[11px] text-[var(--ink-3)]">tools</div>
                            </div>
                            {selectedCategory === 'all' && (
                              <button
                                type="button"
                                onClick={() => selectCategoryFilter(cat.id)}
                                title={`Browse all ${cat.label} tools`}
                                className="btn-paper w-9 h-9 rounded-xl bg-[var(--surface)] flex items-center justify-center"
                              >
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </header>

                        {popularStrip.length > 0 && (
                          <div className="space-y-2.5">
                            <div className="text-xs font-bold uppercase tracking-wider text-[var(--ink-3)]">Popular</div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                              {popularStrip.map((pt) => (
                                <button
                                  key={pt.id}
                                  type="button"
                                  onClick={() => openTool(pt)}
                                  className="card-paper px-3.5 py-3 text-left flex items-center gap-3 group"
                                >
                                  <span
                                    style={{ backgroundColor: `color-mix(in srgb, ${catColor} 88%, var(--surface))` }}
                                    className="w-8 h-8 rounded-lg border border-black/20 text-zinc-950 flex items-center justify-center shrink-0"
                                  >
                                    <DynamicIcon name={pt.icon} className="w-4 h-4" />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[var(--ink)] truncate group-hover:text-[var(--brand-accent)] transition-colors">
                                      {pt.name}
                                    </div>
                                    <div className="text-[11px] text-[var(--ink-2)] truncate">{pt.description}</div>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {selectedCategory !== 'all' && (
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="text-[var(--ink-3)] font-semibold mr-1">Sort</span>
                              {([
                                ['recommended', 'Recommended'],
                                ['recent', 'Recently used'],
                                ['az', 'A–Z'],
                              ] as const).map(([id, lbl]) => (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => setSortMode(id)}
                                  className={`px-3 py-1.5 rounded-xl font-semibold transition ${
                                    sortMode === id ? 'btn-primary' : 'btn-paper bg-[var(--surface)]'
                                  }`}
                                >
                                  {lbl}
                                </button>
                              ))}
                            </div>
                            <span className="text-xs text-[var(--ink-3)] font-mono">
                              All {cat.label} tools ({items.length})
                            </span>
                          </div>
                        )}

                        {isBentoMode ? (
                          <div className="space-y-4">
                            <div
                              className={`grid grid-cols-1 gap-4 ${
                                compactSideItems.length > 0
                                  ? 'xl:grid-cols-[minmax(0,3fr)_minmax(0,1.2fr)]'
                                  : ''
                              }`}
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                {featuredItems.map((tool) => (
                                  <ToolCard
                                    key={tool.id}
                                    tool={tool}
                                    variant="featured"
                                    isPinned={pinnedIds.includes(tool.id)}
                                    onOpen={(t) => openTool(t)}
                                    onTogglePin={togglePin}
                                  />
                                ))}
                              </div>

                              {compactSideItems.length > 0 && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-4">
                                  {compactSideItems.map((tool) => (
                                    <ToolCard
                                      key={tool.id}
                                      tool={tool}
                                      variant="compact"
                                      isPinned={pinnedIds.includes(tool.id)}
                                      onOpen={(t) => openTool(t)}
                                      onTogglePin={togglePin}
                                    />
                                  ))}
                                </div>
                              )}
                            </div>

                            {extraItems.length > 0 && (
                              <>
                                {isExpanded && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pt-1">
                                    {extraItems.map((tool) => (
                                      <ToolCard
                                        key={tool.id}
                                        tool={tool}
                                        isPinned={pinnedIds.includes(tool.id)}
                                        onOpen={(t) => openTool(t)}
                                        onTogglePin={togglePin}
                                      />
                                    ))}
                                  </div>
                                )}

                                {selectedCategory === 'all' && (
                                  <div className="flex items-center justify-between pt-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedCats((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))
                                      }
                                      className="btn-paper inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--surface)] text-xs font-semibold"
                                    >
                                      {isExpanded ? (
                                        <>
                                          <ChevronUp className="w-3.5 h-3.5" /> Hide remaining {extraItems.length} tools
                                        </>
                                      ) : (
                                        <>
                                          <ChevronDown className="w-3.5 h-3.5" /> Show all {items.length} {cat.label} tools (+{extraItems.length} more)
                                        </>
                                      )}
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {items.map((tool) => (
                              <ToolCard
                                key={tool.id}
                                tool={tool}
                                isPinned={pinnedIds.includes(tool.id)}
                                onOpen={(t) => openTool(t)}
                                onTogglePin={togglePin}
                              />
                            ))}
                          </div>
                        )}
                      </section>
                    </ScrollReveal>
                  );
                })}

                {organizedSections.length === 0 && (
                  <div className="surface-paper rounded-2xl p-10 text-center text-xs opacity-60">
                    No tools found for &ldquo;{searchQuery}&rdquo;.
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        tools={ALL_TOOLS}
        onClose={() => setPaletteOpen(false)}
        onSelect={(t) => openTool(t)}
      />

      <FileOpenWithModal
        file={pendingFile}
        onClose={() => setPendingFile(null)}
        onSelectTool={(t, f) => {
          setPendingFile(null);
          openTool(t, f);
        }}
      />

      {lockedPdfPrompt && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setLockedPdfPrompt(null)}>
          <div className="surface-paper w-full max-w-md rounded-2xl p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--edge)] pb-2.5">
              <div className="font-extrabold text-sm text-amber-600 dark:text-amber-400">Encrypted / Locked PDF Detected</div>
              <button type="button" onClick={() => setLockedPdfPrompt(null)} className="p-1 rounded-lg hover:bg-black/5"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs opacity-80 leading-relaxed">
              <strong>{lockedPdfPrompt.file.name}</strong> is password-protected or encrypted. Enter its password to unlock it losslessly (preserving 100% original text &amp; layout) before opening <strong>{lockedPdfPrompt.tool.name}</strong>.
            </p>
            <input
              type="password"
              autoFocus
              value={lockedPw}
              onChange={(e) => setLockedPw(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !unlockingPdf) {
                  e.preventDefault();
                  (document.getElementById('pdf-guard-unlock-btn') as HTMLButtonElement | null)?.click();
                }
              }}
              placeholder="Enter PDF password..."
              className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-xs font-mono"
            />
            {lockedErr && <div className="text-xs text-rose-500 font-semibold">{lockedErr}</div>}
            <div className="flex flex-wrap gap-2 justify-end">
              <button type="button" onClick={() => setLockedPdfPrompt(null)} className="btn-paper px-3.5 py-2 rounded-xl bg-[var(--surface)] text-xs font-semibold">
                Cancel
              </button>
              <button
                id="pdf-guard-unlock-btn"
                type="button"
                disabled={unlockingPdf}
                onClick={async () => {
                  setUnlockingPdf(true);
                  setLockedErr('');
                  try {
                    const unlocked = await unlockPdfFileWithQpdf(lockedPdfPrompt.file, lockedPw);
                    const targetTool = lockedPdfPrompt.tool;
                    setLockedPdfPrompt(null);
                    openTool(targetTool, unlocked, true);
                  } catch (err) {
                    setLockedErr(err instanceof Error ? err.message : 'Incorrect password.');
                  } finally {
                    setUnlockingPdf(false);
                  }
                }}
                className="btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
              >
                {unlockingPdf ? 'Unlocking...' : 'Unlock & Continue'}
              </button>
            </div>
          </div>
        </div>
      )}

      {helpOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setHelpOpen(false)}>
          <div className="surface-paper w-full max-w-lg rounded-2xl p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--edge)] pb-2.5">
              <div className="font-extrabold text-sm inline-flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-[var(--brand-accent)]" /> Keyboard Shortcuts
              </div>
              <button type="button" onClick={() => setHelpOpen(false)} className="p-1 rounded-lg hover:bg-black/5"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {(Object.keys(SHORTCUT_LABELS) as ShortcutAction[]).map((act) => (
                <div key={act} className="flex items-center justify-between px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
                  <span>{SHORTCUT_LABELS[act]}</span>
                  <kbd className="keycap">{shortcuts[act]}</kbd>
                </div>
              ))}
            </div>
            <div className="flex justify-between items-center pt-1 text-[11px] opacity-65">
              <span>You can customize any shortcut in Settings.</span>
              <button type="button" onClick={() => { setHelpOpen(false); navigate('settings'); }} className="text-[var(--brand-accent)] font-bold hover:underline">
                Customize in Settings
              </button>
            </div>
          </div>
        </div>
      )}
      <FileTrayBar
        activeToolId={activeTool?.id}
        onSendFileToTool={(file, tool) => {
          void addToTray(file, file.name, activeTool?.id);
          openTool(tool, file);
        }}
      />
      <MobileBottomNav
        page={page}
        hasActiveTool={Boolean(activeTool)}
        onNavigate={(nextPage) => {
          setSelectedCategory('all');
          navigate(nextPage);
        }}
        onOpenSearch={() => setPaletteOpen(true)}
      />
      <ToastContainer />
    </div>
  );
}
