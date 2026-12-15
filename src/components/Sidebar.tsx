import { useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Home,
  LayoutGrid,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../data/toolsCatalog';
import { getCategoryColor } from '../data/categoryColors';
import { ToolCategory, ToolDefinition } from '../types/tool';
import { getAssembleClass, getAssembleStyle } from '../utils/motion';
import { BrandLogo } from './BrandLogo';
import { BuyMeCoffeeButton } from './BuyMeCoffeeButton';
import { DynamicIcon } from './DynamicIcon';

export type PageView = 'home' | 'intro' | 'tools' | 'workflows' | 'settings' | 'privacy';

export interface SidebarGroup {
  id: string;
  label: string;
  icon: string;
  categories: ToolCategory[];
}

export const SIDEBAR_GROUPS: SidebarGroup[] = [
  { id: 'pdf', label: 'PDF', icon: 'FileText', categories: ['pdf'] },
  { id: 'sheets-docs', label: 'Sheets & Docs', icon: 'FileSpreadsheet', categories: ['office', 'spreadsheet', 'document'] },
  { id: 'images-media', label: 'Images & Media', icon: 'Image', categories: ['image', 'media', 'design'] },
  { id: 'business', label: 'Business', icon: 'Briefcase', categories: ['business', 'social'] },
  { id: 'more', label: 'More', icon: 'Grid2x2', categories: ['calculator', 'developer', 'security', 'files', 'utilities'] },
];

interface SidebarProps {
  page: PageView;
  activeTool: ToolDefinition | null;
  selectedCategory: ToolCategory | 'all';
  liveTools: ToolDefinition[];
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onOpenSearch: () => void;
  onNavigate: (page: PageView) => void;
  onSelectCategory: (cat: ToolCategory) => void;
  onOpenTool?: (tool: ToolDefinition) => void;
}

export function Sidebar({
  page,
  activeTool,
  selectedCategory,
  liveTools,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onOpenSearch,
  onNavigate,
  onSelectCategory,
  onOpenTool,
}: SidebarProps) {
  const topNav: { id: PageView; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'tools', label: 'All Tools', icon: LayoutGrid },
    { id: 'workflows', label: 'Workflows', icon: GitBranch },
  ];

  const bottomNav: { id: PageView; label: string; icon: typeof Settings }[] = [
    { id: 'intro', label: 'Introduction', icon: Sparkles },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
  ];

  useEffect(() => {
    if (!mobileOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const content = (isDrawer: boolean) => {
    const mini = !isDrawer && collapsed;
    return (
      <div
        className={`h-full flex flex-col justify-between ${
          isDrawer
            ? 'overflow-y-auto overscroll-contain pt-[env(safe-area-inset-top)] pb-[calc(1rem+env(safe-area-inset-bottom))]'
            : 'overflow-hidden p-3 gap-3'
        }`}
      >
        {isDrawer && (
          <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-3.5 py-3 border-b border-[var(--edge)] bg-[var(--paper-2)]/96 backdrop-blur-sm shrink-0">
            <button
              type="button"
              onClick={() => {
                onNavigate('home');
                onCloseMobile();
              }}
              className="flex items-center gap-2 font-extrabold tracking-[-0.03em] text-sm"
            >
              <BrandLogo size={26} />
              <span>PaperDesk</span>
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] hover:bg-black/5 dark:hover:bg-white/5 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className={`flex-1 flex flex-col space-y-3 ${isDrawer ? 'p-3' : 'min-h-0'}`}>
          {!isDrawer && (
            <div className={`flex items-center ${mini ? 'justify-center' : 'justify-between'} px-1.5 pt-1`}>
              {!mini && (
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-50">
                  Navigation
                </span>
              )}
              <button
                type="button"
                onClick={onToggleCollapse}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="p-1.5 rounded-lg border border-[var(--edge)] hover:bg-black/5 dark:hover:bg-white/5 transition"
              >
                {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              onOpenSearch();
              if (isDrawer) onCloseMobile();
            }}
            title="Search Tools (Ctrl+K)"
            style={getAssembleStyle('sidebar-search', 60, 220)}
            className={`${getAssembleClass('sidebar-search')} w-full flex items-center ${mini ? 'justify-center px-2' : 'justify-between px-3'} py-2.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--edge-strong)] text-xs transition`}
          >
            <span className="inline-flex items-center gap-2 opacity-75">
              <Search className="w-3.5 h-3.5" />
              {!mini && <span>Find a tool...</span>}
            </span>
            {!mini && <kbd className="keycap">Ctrl+K</kbd>}
          </button>

          <nav className="space-y-1">
            {topNav.map((item) => {
              const Icon = item.icon;
              const active = !activeTool && page === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => {
                    onNavigate(item.id);
                    if (isDrawer) onCloseMobile();
                  }}
                  title={mini ? item.label : undefined}
                  style={getAssembleStyle(`nav-${item.id}`, 80, 260)}
                  className={`${getAssembleClass(`nav-${item.id}`)} w-full flex items-center ${mini ? 'justify-center px-2' : 'gap-2.5 px-3'} py-2 rounded-xl border text-xs font-semibold transition ${
                    active
                      ? 'bg-[var(--surface)] border-[var(--edge-strong)] shadow-xs text-[var(--brand-accent)]'
                      : 'border-transparent opacity-75 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!mini && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {!mini && (
            <div className={`flex-1 flex flex-col space-y-2 pt-3 border-t border-[var(--edge)] ${isDrawer ? '' : 'min-h-0'}`}>
              <div className="px-3 text-[11px] font-bold uppercase tracking-wider opacity-50 shrink-0">
                Tools
              </div>
              <div className={`${isDrawer ? 'space-y-1.5 py-1' : 'flex-1 min-h-0 overflow-y-auto pr-1 space-y-1.5 py-1'}`}>
                {SIDEBAR_GROUPS.map((grp) => {
                  const groupCats = CATEGORIES.filter((c) => grp.categories.includes(c.id));
                  const groupTools = liveTools.filter((t) => grp.categories.includes(t.category));
                  const count = groupTools.length;
                  const active =
                    !activeTool &&
                    page === 'tools' &&
                    selectedCategory !== 'all' &&
                    grp.categories.includes(selectedCategory);
                  const dot = getCategoryColor(grp.categories[0]);
                  return (
                    <div key={grp.id} className="space-y-1">
                      <button
                        onClick={() => {
                          onSelectCategory(grp.categories[0]);
                          if (isDrawer) onCloseMobile();
                        }}
                        style={{
                          ...getAssembleStyle(`sidegrp-${grp.id}`, 140, 420),
                          ...(active ? { backgroundColor: `color-mix(in srgb, ${dot} 22%, var(--surface))` } : {}),
                        }}
                        className={`${getAssembleClass(`sidegrp-${grp.id}`)} w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[13px] transition ${
                          active
                            ? 'border border-[var(--edge-strong)] shadow-xs font-bold text-[var(--ink)]'
                            : 'text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 font-medium'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5 truncate">
                          <span
                            className="w-6 h-6 rounded-lg shrink-0 border border-black/20 text-zinc-950 flex items-center justify-center shadow-2xs"
                            style={{ backgroundColor: dot }}
                          >
                            <DynamicIcon name={grp.icon} className="w-3.5 h-3.5" />
                          </span>
                          <span className="truncate">{grp.label}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 shrink-0 text-[11px] font-mono text-[var(--ink-3)]">
                          <span>{count}</span>
                          <ChevronRight className={`w-3 h-3 transition-transform ${active ? 'rotate-90' : ''}`} />
                        </span>
                      </button>

                      {active && (
                        <div className="ml-5 pl-3 border-l border-[var(--edge-strong)] space-y-0.5 py-0.5">
                          {groupCats.length > 1 ? (
                            groupCats.map((cat) => (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => {
                                  onSelectCategory(cat.id);
                                  if (isDrawer) onCloseMobile();
                                }}
                                className={`w-full text-left px-2 py-1 rounded-lg text-[12px] truncate transition ${
                                  selectedCategory === cat.id
                                    ? 'font-bold text-[var(--ink)] bg-black/5 dark:bg-white/5'
                                    : 'text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5'
                                }`}
                              >
                                {cat.label}
                              </button>
                            ))
                          ) : (
                            onOpenTool &&
                            groupTools.slice(0, 4).map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => {
                                  onOpenTool(t);
                                  if (isDrawer) onCloseMobile();
                                }}
                                className="w-full text-left px-2 py-1 rounded-lg text-[12px] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 truncate transition"
                              >
                                {t.name}
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className={`pt-2 border-t border-[var(--edge)] space-y-1 shrink-0 ${isDrawer ? 'px-3 pb-2' : ''}`}>
          {bottomNav.map((item) => {
            const Icon = item.icon;
            const active = !activeTool && page === item.id;
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  if (isDrawer) onCloseMobile();
                }}
                title={mini ? item.label : undefined}
                style={getAssembleStyle(`botnav-${item.id}`, 240, 320)}
                className={`${getAssembleClass(`botnav-${item.id}`)} w-full flex items-center ${mini ? 'justify-center px-2' : 'gap-2.5 px-3'} py-2 rounded-xl border text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--surface)] border-[var(--edge-strong)] text-[var(--brand-accent)]'
                    : 'border-transparent opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!mini && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}

          <div
            style={getAssembleStyle('sidebar-bmc', 280, 220)}
            className={`${getAssembleClass('sidebar-bmc')} pt-2`}
          >
            <BuyMeCoffeeButton compact={mini} className="w-full" />
          </div>

          {!mini && (
            <div
              style={getAssembleStyle('sidebar-credit', 310, 200)}
              className={`${getAssembleClass('sidebar-credit')} pt-2 px-2 text-[11px] font-semibold opacity-65 text-center`}
            >
              Crafted By{' '}
              <a
                href="https://krrish1411.github.io/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-dotted hover:opacity-100"
              >
                Krish Patel
              </a>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Properly Attached Docked Left Sidebar (Flush with Top Header & Left Edge) */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-[var(--edge)] bg-[var(--paper-2)] transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        <div className="sticky top-14 h-[calc(100vh-3.5rem)] overflow-hidden">
          {content(false)}
        </div>
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-[70] lg:hidden flex bg-black/50 backdrop-blur-xs"
          onClick={onCloseMobile}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-from-left w-[min(19rem,86vw)] h-[100dvh] bg-[var(--paper-2)] border-r border-[var(--edge)] shadow-2xl overflow-hidden"
          >
            {content(true)}
          </div>
        </div>
      )}
    </>
  );
}
