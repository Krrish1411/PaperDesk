import { useEffect, useState } from 'react';

export type ShortcutAction =
  | 'search'
  | 'home'
  | 'tools'
  | 'workflows'
  | 'settings'
  | 'theme'
  | 'sidebar'
  | 'wide'
  | 'back'
  | 'help';

export type ShortcutMap = Record<ShortcutAction, string>;

export const SHORTCUT_LABELS: Record<ShortcutAction, string> = {
  search: 'Global Tool Search',
  home: 'Go to Home',
  tools: 'Browse All Tools',
  workflows: 'Open Workflows',
  settings: 'Open Settings',
  theme: 'Toggle Dark / Light Theme',
  sidebar: 'Toggle Sidebar',
  wide: 'Toggle Wide / Centered View',
  back: 'Close Active Tool / Modal',
  help: 'Show Keyboard Shortcuts',
};

export const DEFAULT_SHORTCUTS: ShortcutMap = {
  search: 'Ctrl+K',
  home: 'Alt+H',
  tools: 'Alt+T',
  workflows: 'Alt+W',
  settings: 'Alt+S',
  theme: 'Alt+D',
  sidebar: 'Alt+B',
  wide: 'Alt+F',
  back: 'Escape',
  help: 'Shift+?',
};

const STORAGE_KEY = 'paperdesk_shortcuts_v1';

export function formatKeyCombo(e: KeyboardEvent): string | null {
  const key = e.key;
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(key)) return null;
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey && key !== '?') parts.push('Shift');
  const normKey = key === ' ' ? 'Space' : key.length === 1 ? key.toUpperCase() : key;
  if (key === '?' && e.shiftKey) parts.push('Shift');
  parts.push(normKey);
  return parts.join('+');
}

export function matchesShortcut(e: KeyboardEvent, combo: string): boolean {
  if (!combo) return false;
  const parts = combo.split('+');
  const targetKey = parts[parts.length - 1];
  const needCtrl = parts.includes('Ctrl');
  const needAlt = parts.includes('Alt');
  const needShift = parts.includes('Shift');

  if (Boolean(e.ctrlKey || e.metaKey) !== needCtrl) return false;
  if (e.altKey !== needAlt) return false;
  if (targetKey !== '?' && e.shiftKey !== needShift) return false;

  const pressed = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  return pressed === targetKey;
}

export function useShortcuts() {
  const [shortcuts, setShortcuts] = useState<ShortcutMap>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULT_SHORTCUTS, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_SHORTCUTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(shortcuts));
    } catch {
      // ignore
    }
  }, [shortcuts]);

  const updateShortcut = (action: ShortcutAction, combo: string) =>
    setShortcuts((prev) => ({ ...prev, [action]: combo }));

  const resetShortcuts = () => setShortcuts(DEFAULT_SHORTCUTS);

  return { shortcuts, updateShortcut, resetShortcuts };
}
