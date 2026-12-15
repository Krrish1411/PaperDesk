import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: Array<SelectOption | string>;
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  preserveSelection?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  menuClassName?: string;
  id?: string;
  'aria-label'?: string;
}

interface MenuCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  disabled = false,
  searchable,
  searchPlaceholder = 'Filter options…',
  preserveSelection = false,
  size = 'md',
  className = '',
  menuClassName = '',
  id,
  'aria-label': ariaLabel,
}: CustomSelectProps) {
  const normalized = useMemo<SelectOption[]>(
    () =>
      options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt
      ),
    [options]
  );

  const showSearch = searchable ?? normalized.length >= 10;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [coords, setCoords] = useState<MenuCoords | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  const selectedOption = useMemo(
    () => normalized.find((o) => o.value === value) ?? null,
    [normalized, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalized;
    return normalized.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.description && o.description.toLowerCase().includes(q))
    );
  }, [normalized, query]);

  const updateCoords = useCallback(() => {
    if (typeof window === 'undefined' || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const spaceBelow = viewportH - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const preferredH = 280;
    const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      140,
      Math.min(preferredH, openUp ? spaceAbove - 6 : spaceBelow - 6)
    );
    const minWidth = Math.max(rect.width, 160);
    const width = Math.min(Math.max(rect.width, minWidth), viewportW - 16);
    const left = Math.max(8, Math.min(rect.left, viewportW - width - 8));
    const top = openUp ? rect.top - 6 : rect.bottom + 6;
    setCoords({
      top,
      left,
      width,
      maxHeight,
      placement: openUp ? 'top' : 'bottom',
    });
  }, []);

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    setQuery('');
    if (restoreFocus && !preserveSelection) {
      triggerRef.current?.focus();
    }
  }, [preserveSelection]);

  const openMenu = useCallback(() => {
    if (disabled) return;
    setQuery('');
    const currentIdx = normalized.findIndex((o) => o.value === value && !o.disabled);
    setActiveIndex(currentIdx >= 0 ? currentIdx : normalized.findIndex((o) => !o.disabled));
    setOpen(true);
  }, [disabled, normalized, value]);

  const selectOption = useCallback(
    (opt: SelectOption) => {
      if (opt.disabled) return;
      onChange(opt.value);
      closeMenu(true);
    },
    [onChange, closeMenu]
  );

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
  }, [open, updateCoords, filtered.length]);

  useEffect(() => {
    if (!open) return;
    if (showSearch && !preserveSelection) {
      const t = window.setTimeout(() => searchInputRef.current?.focus(), 0);
      return () => window.clearTimeout(t);
    }
  }, [open, showSearch, preserveSelection]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        (triggerRef.current?.contains(target) || menuRef.current?.contains(target))
      ) {
        return;
      }
      closeMenu(false);
    };
    const onScrollOrResize = () => updateCoords();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      }
    };
    window.addEventListener('mousedown', onPointerDown, true);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown, true);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, closeMenu, updateCoords]);

  useEffect(() => {
    if (!open) return;
    if (activeIndex >= filtered.length) {
      setActiveIndex(filtered.length > 0 ? 0 : -1);
    }
  }, [open, filtered.length, activeIndex]);

  useEffect(() => {
    if (!open || activeIndex < 0 || !menuRef.current) return;
    const el = menuRef.current.querySelector<HTMLElement>(
      `[data-option-index="${activeIndex}"]`
    );
    el?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  const moveHighlight = (delta: number) => {
    if (filtered.length === 0) return;
    let next = activeIndex;
    for (let i = 0; i < filtered.length; i += 1) {
      next = (next + delta + filtered.length) % filtered.length;
      if (!filtered[next].disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveHighlight(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveHighlight(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      const first = filtered.findIndex((o) => !o.disabled);
      if (first >= 0) setActiveIndex(first);
    } else if (e.key === 'End') {
      e.preventDefault();
      for (let i = filtered.length - 1; i >= 0; i -= 1) {
        if (!filtered[i].disabled) {
          setActiveIndex(i);
          break;
        }
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && filtered[activeIndex]) {
        selectOption(filtered[activeIndex]);
      }
    } else if (e.key === 'Tab') {
      closeMenu(false);
    }
  };

  const paddingClass =
    size === 'sm' ? 'px-2.5 py-1.5 text-xs rounded-lg' : 'px-3 py-2 text-xs rounded-xl';

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        disabled={disabled}
        onMouseDown={preserveSelection ? (e) => e.preventDefault() : undefined}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={`custom-select-trigger inline-flex items-center justify-between gap-2 text-left border border-[var(--edge-strong)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand-accent)]/60 focus-visible:border-[var(--brand-accent)] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${paddingClass} ${className}`}
      >
        <span className={`truncate ${selectedOption ? '' : 'opacity-60'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 opacity-65 transition-transform duration-150 ${
            open ? 'rotate-180 text-[var(--brand-accent)] opacity-100' : ''
          }`}
        />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel || 'Options'}
            onMouseDown={preserveSelection ? (e) => e.preventDefault() : undefined}
            style={{
              position: 'fixed',
              left: coords.left,
              top: coords.top,
              width: coords.width,
              transform: coords.placement === 'top' ? 'translateY(-100%)' : undefined,
              zIndex: 9999,
            }}
            className={`custom-select-menu rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-lg)] overflow-hidden animate-modal-pop ${menuClassName}`}
          >
            {showSearch && (
              <div className="p-2 border-b border-[var(--edge)] bg-[var(--paper-2)] flex items-center gap-2">
                <Search className="w-3.5 h-3.5 opacity-55 shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={searchPlaceholder}
                  className="w-full bg-transparent text-xs outline-none placeholder:opacity-55"
                />
              </div>
            )}

            <div
              style={{ maxHeight: coords.maxHeight }}
              className="overflow-y-auto p-1 space-y-0.5"
            >
              {filtered.length === 0 ? (
                <div className="px-3 py-2.5 text-xs opacity-60 text-center">
                  No matching options
                </div>
              ) : (
                filtered.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={`${opt.value}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      data-option-index={idx}
                      onMouseDown={preserveSelection ? (e) => e.preventDefault() : undefined}
                      onMouseEnter={() => !opt.disabled && setActiveIndex(idx)}
                      onClick={() => selectOption(opt)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        isSelected
                          ? 'bg-[var(--brand-accent)]/14 text-[var(--brand-accent)] font-semibold'
                          : isActive
                          ? 'bg-[var(--paper-2)] text-[var(--ink)]'
                          : 'text-[var(--ink)] hover:bg-[var(--paper-2)]'
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{opt.label}</span>
                        {opt.description && (
                          <span className="block text-[10px] opacity-65 truncate mt-0.5">
                            {opt.description}
                          </span>
                        )}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
