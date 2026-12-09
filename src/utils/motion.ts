import type { CSSProperties } from 'react';

export type MotionMode = 'startup' | 'every-page' | 'minimal';

const DIRS: [number, number][] = [
  [-24, 0],
  [24, 0],
  [0, 20],
  [0, -16],
  [-16, 14],
  [16, 14],
];

const VARIANT_COUNT = 4;

let startupDone = false;
let motionEpoch = 0;

function syncDocumentMotionSpeed() {
  if (typeof document === 'undefined') return;
  if (startupDone || motionEpoch > 0) {
    document.documentElement.dataset.motionSpeed = '2x';
  } else {
    delete document.documentElement.dataset.motionSpeed;
  }
}

function readInitialMotionMode(): MotionMode {
  try {
    if (typeof localStorage === 'undefined') return 'every-page';
    const raw =
      localStorage.getItem('paperdesk_ui_settings_v1') ??
      localStorage.getItem('localbox_ui_settings_v1');
    if (!raw) return 'every-page';
    const parsed = JSON.parse(raw);
    if (parsed?.motionMode === 'startup' || parsed?.motionMode === 'minimal' || parsed?.motionMode === 'every-page') {
      return parsed.motionMode;
    }
  } catch {
    // ignore storage read issues
  }
  return 'every-page';
}

let currentMotionMode: MotionMode = readInitialMotionMode();

export function setMotionMode(mode: MotionMode): void {
  currentMotionMode = mode;
}

export function getMotionMode(): MotionMode {
  return currentMotionMode;
}

export function markStartupDone(): void {
  startupDone = true;
  syncDocumentMotionSpeed();
}

export function isStartupDone(): boolean {
  return startupDone;
}

export function bumpMotionEpoch(): number {
  motionEpoch += 1;
  syncDocumentMotionSpeed();
  return motionEpoch;
}

export function getMotionEpoch(): number {
  return motionEpoch;
}

/**
 * First startup pass plays at 1x speed; every subsequent motion runs at 2x speed (0.5x duration/delay)
 * so repeated page switches stay fast and never feel sluggish.
 */
export function getMotionDurationScale(): number {
  return startupDone || motionEpoch > 0 ? 0.5 : 1;
}

export function resetMotionStateForTest(): void {
  startupDone = false;
  motionEpoch = 0;
  currentMotionMode = 'startup';
  syncDocumentMotionSpeed();
}

export function shouldAnimateAssemble(force = false): boolean {
  if (currentMotionMode === 'minimal') return false;
  if (force || currentMotionMode === 'every-page') return true;
  return !startupDone;
}

function hashSeed(seed: string | number): number {
  const s = String(seed);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Generates deterministic pseudo-random directional offset, tilt/rotation physics,
 * duration, and stagger delay. Automatically doubles animation speed (0.5x delay/duration)
 * after the first startup motion completes.
 */
export function getAssembleStyle(
  seed: string | number,
  minDelay = 40,
  spread = 520,
  force = false,
): CSSProperties {
  if (!shouldAnimateAssemble(force)) return {};
  const h = hashSeed(`${seed}:${motionEpoch}`);
  const h2 = hashSeed(`${seed}:phys:${motionEpoch}`);
  const [dx, dy] = DIRS[h % DIRS.length];
  const scale = getMotionDurationScale();
  const delay = Math.round((minDelay + (h % spread)) * scale);
  const dur = Math.round((440 + (h2 % 180)) * scale);
  const rx = ((h2 % 13) - 6) * 1.4;
  const ry = (((h2 >> 3) % 13) - 6) * 1.4;
  const rot = ((h2 >> 5) % 7) - 3;
  const skew = (((h2 >> 7) % 5) - 2) * 0.9;
  return {
    '--dx': `${dx}px`,
    '--dy': `${dy}px`,
    '--delay': `${delay}ms`,
    '--dur': `${dur}ms`,
    '--rx': `${rx.toFixed(1)}deg`,
    '--ry': `${ry.toFixed(1)}deg`,
    '--rot': `${rot}deg`,
    '--skew': `${skew.toFixed(1)}deg`,
  } as CSSProperties;
}

/**
 * Returns `.assemble-item` plus one of 4 randomized animation variants.
 */
export function getAssembleClass(seed?: string | number, force = false): string {
  if (!shouldAnimateAssemble(force)) return '';
  const variant =
    seed !== undefined ? hashSeed(`${seed}:var:${motionEpoch}`) % VARIANT_COUNT : 0;
  return `assemble-item assemble-v${variant}`;
}
