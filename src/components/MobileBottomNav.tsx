import { Home, Layers, LayoutGrid, Search } from 'lucide-react';
import { useFileTray } from '../context/FileTrayContext';
import type { PageView } from './Sidebar';

interface MobileBottomNavProps {
  page: PageView;
  hasActiveTool: boolean;
  onNavigate: (page: PageView) => void;
  onOpenSearch: () => void;
}

export function MobileBottomNav({
  page,
  hasActiveTool,
  onNavigate,
  onOpenSearch,
}: MobileBottomNavProps) {
  const { items, isOpen, setIsOpen } = useFileTray();

  const homeActive = !hasActiveTool && page === 'home';
  const toolsActive = hasActiveTool || page === 'tools';

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-[var(--edge)] bg-[var(--paper)]/96 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-15 px-1">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-current={homeActive ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
            homeActive
              ? 'text-[var(--brand-accent)]'
              : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
          }`}
        >
          <span
            className={`px-3 py-1 rounded-full transition-colors ${
              homeActive ? 'bg-[var(--brand-accent)]/14' : ''
            }`}
          >
            <Home className="w-4 h-4" />
          </span>
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tools')}
          aria-current={toolsActive ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
            toolsActive
              ? 'text-[var(--brand-accent)]'
              : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
          }`}
        >
          <span
            className={`px-3 py-1 rounded-full transition-colors ${
              toolsActive ? 'bg-[var(--brand-accent)]/14' : ''
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
          </span>
          <span>Tools</span>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold text-[var(--ink-2)] hover:text-[var(--ink)] transition-colors"
        >
          <span className="px-3 py-1 rounded-full">
            <Search className="w-4 h-4" />
          </span>
          <span>Search</span>
        </button>

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
            isOpen
              ? 'text-[var(--brand-accent)]'
              : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
          }`}
        >
          <span
            className={`relative px-3 py-1 rounded-full transition-colors ${
              isOpen ? 'bg-[var(--brand-accent)]/14' : ''
            }`}
          >
            <Layers className="w-4 h-4" />
            {items.length > 0 && (
              <span className="absolute -top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--brand-accent)] text-white dark:text-zinc-950 text-[9px] font-extrabold flex items-center justify-center leading-none">
                {items.length > 9 ? '9+' : items.length}
              </span>
            )}
          </span>
          <span>Tray</span>
        </button>
      </div>
    </nav>
  );
}
