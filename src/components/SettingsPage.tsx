import { useEffect, useState } from 'react';
import { ExternalLink, Globe, HardDrive, Keyboard, RotateCcw, Trash2 } from 'lucide-react';
import { Theme } from '../hooks/useTheme';
import {
  formatKeyCombo,
  SHORTCUT_LABELS,
  ShortcutAction,
  ShortcutMap,
} from '../hooks/useShortcuts';
import {
  AccentPreset,
  DensityPreset,
  RadiusPreset,
  UiSettings,
} from '../hooks/useUiSettings';
import { getAssembleClass, getAssembleStyle } from '../utils/motion';
import { BuyMeCoffeeButton } from './BuyMeCoffeeButton';
import { OfflineEnginesCard } from './OfflineEnginesCard';
import { MyDetailsCard } from './MyDetailsCard';

interface SettingsPageProps {
  theme: Theme;
  onToggleTheme: () => void;
  settings: UiSettings;
  onUpdateSettings: (patch: Partial<UiSettings>) => void;
  onResetSettings: () => void;
  onClearHistory: () => void;
  onClearRecentFiles: () => void;
  shortcuts: ShortcutMap;
  onUpdateShortcut: (action: ShortcutAction, combo: string) => void;
  onResetShortcuts: () => void;
}

export function SettingsPage({
  theme,
  onToggleTheme,
  settings,
  onUpdateSettings,
  onResetSettings,
  onClearHistory,
  onClearRecentFiles,
  shortcuts,
  onUpdateShortcut,
  onResetShortcuts,
}: SettingsPageProps) {
  const [storageInfo, setStorageInfo] = useState('Calculating...');
  const [recordingAction, setRecordingAction] = useState<ShortcutAction | null>(null);

  useEffect(() => {
    if (!recordingAction) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const combo = formatKeyCombo(e);
      if (combo) {
        onUpdateShortcut(recordingAction, combo);
        setRecordingAction(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [recordingAction, onUpdateShortcut]);

  useEffect(() => {
    if (navigator.storage?.estimate) {
      navigator.storage.estimate().then((est) => {
        const usedKb = ((est.usage ?? 0) / 1024).toFixed(1);
        const quotaMb = ((est.quota ?? 0) / (1024 * 1024)).toFixed(0);
        setStorageInfo(`${usedKb} KB used of ~${quotaMb} MB browser quota`);
      });
    } else {
      setStorageInfo('Stored locally in browser storage');
    }
  }, []);

  const accents: { id: AccentPreset; label: string; swatch: string }[] = [
    { id: 'indigo', label: 'Cobalt Blue', swatch: 'bg-[#3554f5]' },
    { id: 'amber', label: 'Warm Ochre', swatch: 'bg-amber-500' },
    { id: 'emerald', label: 'Sage Mint', swatch: 'bg-emerald-600' },
    { id: 'rose', label: 'Editorial Coral', swatch: 'bg-rose-600' },
    { id: 'cyan', label: 'Teal Cyan', swatch: 'bg-cyan-600' },
  ];

  return (
    <div className="space-y-8 animate-fade-up max-w-4xl">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider opacity-55">Settings</p>
        <h1 className="mt-1 text-4xl sm:text-5xl font-extrabold tracking-[-0.04em] leading-none">
          Settings
        </h1>
        <p className="mt-3 text-sm sm:text-base opacity-75 max-w-2xl">
          Everything here is stored in this browser only. Nothing is synced or sent anywhere.
        </p>
      </div>

      <div className="space-y-4">
        {/* Theme */}
        <div
          style={getAssembleStyle('settings-theme', 40, 160)}
          className={`${getAssembleClass('settings-theme')} card-paper p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
        >
          <div>
            <h2 className="text-sm font-bold uppercase tracking-tight">Theme</h2>
            <p className="text-xs opacity-65 mt-0.5">Warm Studio Paper (Light) or Matte Charcoal (Dark).</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => theme === 'dark' && onToggleTheme()}
              className={`btn-paper px-4 py-2 rounded-xl text-xs font-semibold ${
                theme === 'light' ? 'bg-[var(--brand-accent)] text-white' : 'bg-[var(--surface)]'
              }`}
            >
              Light Paper
            </button>
            <button
              onClick={() => theme === 'light' && onToggleTheme()}
              className={`btn-paper px-4 py-2 rounded-xl text-xs font-semibold ${
                theme === 'dark' ? 'bg-[var(--brand-accent)] text-white' : 'bg-[var(--surface)]'
              }`}
            >
              Dark Charcoal
            </button>
          </div>
        </div>

        {/* Recent Files */}
        <div
          style={getAssembleStyle('settings-recent', 80, 180)}
          className={`${getAssembleClass('settings-recent')} card-paper p-5 space-y-4`}
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-tight">Recent files</h2>
              <p className="text-xs opacity-65 mt-0.5">Show recently opened PDFs, spreadsheets, and images on Home.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.showRecentFiles}
              onChange={(e) => onUpdateSettings({ showRecentFiles: e.target.checked })}
              className="w-4 h-4 accent-[var(--brand-accent)]"
            />
          </div>

          <div className="pt-3 border-t border-[var(--edge)] flex items-center justify-between gap-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-tight">Keep copies of recent files</h3>
              <p className="text-xs opacity-65 mt-0.5">Cache opened files in tab RAM during this session so you can re-open in one click.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.keepFileCopies}
              onChange={(e) => onUpdateSettings({ keepFileCopies: e.target.checked })}
              className="w-4 h-4 accent-[var(--brand-accent)]"
            />
          </div>
        </div>

        {/* Sidebar & Recent Tools */}
        <div
          style={getAssembleStyle('settings-sidebar', 110, 200)}
          className={`${getAssembleClass('settings-sidebar')} card-paper p-5 space-y-4`}
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-tight">Sidebar</h2>
              <p className="text-xs opacity-65 mt-0.5">Collapse desktop sidebar to compact rounded icon rail.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.sidebarCollapsed}
              onChange={(e) => onUpdateSettings({ sidebarCollapsed: e.target.checked })}
              className="w-4 h-4 accent-[var(--brand-accent)]"
            />
          </div>

          <div className="pt-3 border-t border-[var(--edge)] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-tight">Recently used tools</h2>
              <p className="text-xs opacity-65 mt-0.5">Surface your most used tools automatically on the Home page.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.showRecentTools}
              onChange={(e) => onUpdateSettings({ showRecentTools: e.target.checked })}
              className="w-4 h-4 accent-[var(--brand-accent)]"
            />
          </div>
        </div>

        {/* Appearance Customization */}
        <div
          style={getAssembleStyle('settings-appearance', 135, 210)}
          className={`${getAssembleClass('settings-appearance')} card-paper p-5 space-y-4`}
        >
          <h2 className="text-sm font-bold uppercase tracking-tight">Appearance &amp; Craft</h2>
          <div className="flex flex-wrap gap-2">
            {accents.map((a) => (
              <button
                key={a.id}
                onClick={() => onUpdateSettings({ accent: a.id })}
                className={`btn-paper inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                  settings.accent === a.id ? 'bg-[var(--brand-accent)] text-white' : 'bg-[var(--surface)]'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${a.swatch}`} />
                {a.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <div className="text-xs font-semibold opacity-70 mb-1.5">Corner Radius</div>
              <div className="flex gap-2">
                {(['sharp', 'rounded', 'soft'] as RadiusPreset[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => onUpdateSettings({ radius: r })}
                    className={`btn-paper flex-1 py-1.5 rounded-xl text-xs font-semibold capitalize ${
                      settings.radius === r ? 'bg-[var(--brand-accent)] text-white' : 'bg-[var(--surface)]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold opacity-70 mb-1.5">Card Density</div>
              <div className="flex gap-2">
                {(['comfortable', 'compact'] as DensityPreset[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => onUpdateSettings({ density: d })}
                    className={`btn-paper flex-1 py-1.5 rounded-xl text-xs font-semibold capitalize ${
                      settings.density === d ? 'bg-[var(--brand-accent)] text-white' : 'bg-[var(--surface)]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-2 text-xs font-semibold">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.dotGrid}
                onChange={(e) => onUpdateSettings({ dotGrid: e.target.checked })}
                className="accent-[var(--brand-accent)] w-4 h-4"
              />
              <span>Subtle Paper Dot-Grid</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.handwritten}
                onChange={(e) => onUpdateSettings({ handwritten: e.target.checked })}
                className="accent-[var(--brand-accent)] w-4 h-4"
              />
              <span>Handwritten Studio Notes</span>
            </label>
          </div>
        </div>

        {/* Customizable Keyboard Shortcuts */}
        <div
          style={getAssembleStyle('settings-shortcuts', 140, 220)}
          className={`${getAssembleClass('settings-shortcuts')} card-paper p-5 space-y-3`}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-tight inline-flex items-center gap-1.5">
                <Keyboard className="w-4 h-4 text-[var(--brand-accent)]" />
                Keyboard Shortcuts
              </h2>
              <p className="text-xs opacity-65 mt-0.5">
                Click any shortcut button, then press your preferred key combination to rebind.
              </p>
            </div>
            <button onClick={onResetShortcuts} className="btn-paper inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface)]">
              <RotateCcw className="w-3.5 h-3.5" /> Reset Shortcuts
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {(Object.keys(SHORTCUT_LABELS) as ShortcutAction[]).map((act) => {
              const listening = recordingAction === act;
              return (
                <div key={act} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] text-xs">
                  <span className="font-semibold opacity-85">{SHORTCUT_LABELS[act]}</span>
                  <button
                    type="button"
                    onClick={() => setRecordingAction(listening ? null : act)}
                    className={`px-2.5 py-1 rounded-lg font-mono font-bold border transition ${
                      listening
                        ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-white animate-pulse'
                        : 'border-[var(--edge-strong)] bg-[var(--surface)]'
                    }`}
                  >
                    {listening ? 'Press keys...' : shortcuts[act]}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Local Data */}
        <div
          style={getAssembleStyle('settings-local-data', 160, 220)}
          className={`${getAssembleClass('settings-local-data')} card-paper p-5 space-y-3`}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-tight">Local data</h2>
              <p className="text-xs opacity-65 mt-0.5 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5" /> {storageInfo}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button onClick={onClearRecentFiles} className="btn-paper inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--surface)]">
              <Trash2 className="w-3.5 h-3.5" /> Clear Recent Files
            </button>
            <button onClick={onClearHistory} className="btn-paper inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--surface)]">
              <Trash2 className="w-3.5 h-3.5" /> Clear Pinned &amp; Tool History
            </button>
            <button onClick={onResetSettings} className="btn-paper inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--surface)]">
              <RotateCcw className="w-3.5 h-3.5" /> Reset All Preferences
            </button>
          </div>
        </div>

        {/* My Details & Backup */}
        <div
          style={getAssembleStyle('settings-my-details', 170, 220)}
          className={`${getAssembleClass('settings-my-details')} card-paper p-5 space-y-3`}
        >
          <div>
            <h2 className="text-sm font-bold uppercase tracking-tight">My Details &amp; Backup</h2>
            <p className="text-xs opacity-65 mt-0.5">
              Save your business details, GSTIN, UPI/bank info, and clients once for Invoice, Quote, Receipt, Credit Note, and Packing Slip tools. Export or restore all local data as one JSON file.
            </p>
          </div>
          <MyDetailsCard />
        </div>

        {/* Offline engines */}
        <div
          style={getAssembleStyle('settings-offline', 175, 220)}
          className={`${getAssembleClass('settings-offline')} card-paper p-5 space-y-3`}
        >
          <div>
            <h2 className="text-sm font-bold uppercase tracking-tight">Offline engines</h2>
            <p className="text-xs opacity-65 mt-0.5">
              Core app tools are precached automatically. Download heavy OCR and Video engines once to use them completely offline.
            </p>
          </div>
          <OfflineEnginesCard />
        </div>

        {/* Contact & Support */}
        <div
          style={getAssembleStyle('settings-contact', 190, 220)}
          className={`${getAssembleClass('settings-contact')} card-paper p-5 space-y-3`}
        >
          <div>
            <h2 className="text-sm font-bold uppercase tracking-tight">Contact &amp; Support</h2>
            <p className="text-xs opacity-65 mt-0.5">
              Crafted by Krish Patel. Visit my main website for more projects, updates, or to get in touch.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="https://krrish1411.github.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-paper inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--surface)]"
            >
              <Globe className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
              <span>krrish1411.github.io</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
            <BuyMeCoffeeButton />
          </div>
        </div>
      </div>
    </div>
  );
}
