import {
  Keyboard,
  Menu,
  MonitorPlay,
  Moon,
  Search,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { type PageView } from './Sidebar';
import { getAssembleClass, getAssembleStyle } from '../utils/motion';

export interface AppHeaderProps {
  liveToolsCount: number;
  searchShortcut: string;
  helpShortcut: string;
  theme: 'light' | 'dark';
  onOpenMobileMenu: () => void;
  onNavigate: (page: PageView) => void;
  onOpenPalette: () => void;
  onOpenHelp: () => void;
  onOpenOffice: () => void;
  onToggleTheme: () => void;
}

export function AppHeader({
  liveToolsCount,
  searchShortcut,
  helpShortcut,
  theme,
  onOpenMobileMenu,
  onNavigate,
  onOpenPalette,
  onOpenHelp,
  onOpenOffice,
  onToggleTheme,
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--edge)] bg-[var(--paper)]/96 backdrop-blur-md pt-[env(safe-area-inset-top)]">
      <div className="w-full px-3 sm:px-5 h-14 flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="lg:hidden btn-paper w-10 h-10 rounded-xl bg-[var(--surface)] inline-flex items-center justify-center shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('home')}
            style={getAssembleStyle('hdr-brand', 10, 120)}
            className={`${getAssembleClass('hdr-brand')} flex items-center gap-2 font-extrabold tracking-[-0.03em] text-sm sm:text-base hover:opacity-80 transition min-w-0`}
          >
            <BrandLogo size={28} />
            <span className="truncate">PaperDesk</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('privacy')}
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
            onClick={onOpenPalette}
            aria-label="Search tools"
            className="sm:hidden btn-paper w-10 h-10 rounded-xl bg-[var(--surface)] inline-flex items-center justify-center"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Full Search Bar on Tablet & Desktop */}
          <button
            type="button"
            onClick={onOpenPalette}
            style={getAssembleStyle('hdr-search', 120, 150)}
            className={`${getAssembleClass('hdr-search')} hidden sm:flex surface-paper items-center gap-3 px-3.5 py-1.5 rounded-xl text-xs opacity-85 hover:opacity-100 transition sm:min-w-[200px] lg:min-w-[250px] justify-between`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Search {liveToolsCount} tools...</span>
            </span>
            <kbd className="keycap hidden md:inline-flex">{searchShortcut}</kbd>
          </button>

          <button
            type="button"
            onClick={onOpenHelp}
            title={`Keyboard Shortcuts (${helpShortcut})`}
            className="btn-paper hidden md:inline-flex p-2 rounded-xl bg-[var(--surface)]"
          >
            <Keyboard className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenOffice}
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
            onClick={onToggleTheme}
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
  );
}
