import { useEffect, useState } from 'react';
import { MotionMode, setMotionMode } from '../utils/motion';

export type AccentPreset = 'indigo' | 'amber' | 'emerald' | 'rose' | 'cyan';
export type RadiusPreset = 'sharp' | 'rounded' | 'soft';
export type DensityPreset = 'comfortable' | 'compact';

export interface UiSettings {
  accent: AccentPreset;
  radius: RadiusPreset;
  density: DensityPreset;
  dotGrid: boolean;
  handwritten: boolean;
  sidebarCollapsed: boolean;
  showRecentFiles: boolean;
  keepFileCopies: boolean;
  showRecentTools: boolean;
  motionMode: MotionMode;
}

const STORAGE_KEY = 'paperdesk_ui_settings_v1';
const LEGACY_KEY = 'localbox_ui_settings_v1';

export const DEFAULT_UI_SETTINGS: UiSettings = {
  accent: 'indigo',
  radius: 'rounded',
  density: 'comfortable',
  dotGrid: false,
  handwritten: true,
  sidebarCollapsed: false,
  showRecentFiles: true,
  keepFileCopies: true,
  showRecentTools: true,
  motionMode: 'every-page',
};

const RADIUS_PX: Record<RadiusPreset, string> = {
  sharp: '6px',
  rounded: '12px',
  soft: '18px',
};

function loadSettings(): UiSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
    if (!raw) return DEFAULT_UI_SETTINGS;
    return { ...DEFAULT_UI_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_UI_SETTINGS;
  }
}

export function useUiSettings() {
  const [settings, setSettings] = useState<UiSettings>(loadSettings);

  useEffect(() => {
    const root = document.documentElement;
    root.style.removeProperty('--brand-accent');
    root.style.removeProperty('--brand-accent-hover');
    root.dataset.accent = settings.accent;
    root.style.setProperty('--card-radius', RADIUS_PX[settings.radius]);
    root.dataset.dotGrid = settings.dotGrid ? 'on' : 'off';
    root.dataset.density = settings.density;
    root.dataset.handwritten = settings.handwritten ? 'on' : 'off';
    setMotionMode(settings.motionMode);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  const updateSettings = (patch: Partial<UiSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const resetSettings = () => {
    setSettings(DEFAULT_UI_SETTINGS);
  };

  return { settings, updateSettings, resetSettings };
}
