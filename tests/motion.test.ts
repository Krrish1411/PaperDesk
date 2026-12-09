import { describe, expect, it } from 'vitest';
import {
  bumpMotionEpoch,
  getAssembleClass,
  getAssembleStyle,
  getMotionDurationScale,
  markStartupDone,
  resetMotionStateForTest,
  setMotionMode,
} from '../src/utils/motion';

describe('Kinetic Motion Engine', () => {
  it('assigns across all 4 randomized animation variants and physics tokens', () => {
    resetMotionStateForTest();
    setMotionMode('every-page');
    const seenVariants = new Set<string>();

    for (let i = 0; i < 40; i++) {
      const cls = getAssembleClass(`card-${i}`);
      expect(cls).toMatch(/^assemble-item assemble-v[0-3]$/);
      seenVariants.add(cls.split(' ')[1]);

      const style = getAssembleStyle(`card-${i}`) as Record<string, string>;
      expect(style['--dx']).toBeDefined();
      expect(style['--dy']).toBeDefined();
      expect(style['--delay']).toMatch(/ms$/);
      expect(style['--dur']).toMatch(/ms$/);
      expect(style['--rx']).toMatch(/deg$/);
      expect(style['--rot']).toMatch(/deg$/);
    }

    expect(seenVariants.size).toBe(4);
  });

  it('plays at 1x speed on first startup and doubles to 2x speed (0.5x duration) after 1st motion', () => {
    resetMotionStateForTest();
    expect(getMotionDurationScale()).toBe(1);
    const firstStyle = getAssembleStyle('hero-badge', 100, 1) as Record<string, string>;
    const firstDelay = parseInt(firstStyle['--delay'], 10);
    const firstDur = parseInt(firstStyle['--dur'], 10);
    expect(firstDelay).toBe(100);
    expect(firstDur).toBeGreaterThanOrEqual(440);

    markStartupDone();
    expect(getMotionDurationScale()).toBe(0.5);

    setMotionMode('every-page');
    const secondStyle = getAssembleStyle('hero-badge', 100, 1) as Record<string, string>;
    const secondDelay = parseInt(secondStyle['--delay'], 10);
    const secondDur = parseInt(secondStyle['--dur'], 10);
    expect(secondDelay).toBe(50);
    expect(secondDur).toBeLessThanOrEqual(310);

    resetMotionStateForTest();
  });

  it('respects startup, every-page, and minimal modes cleanly', () => {
    resetMotionStateForTest();
    markStartupDone();

    setMotionMode('startup');
    expect(getAssembleClass('hero-badge')).toBe('');
    expect(getAssembleStyle('hero-badge')).toEqual({});

    setMotionMode('every-page');
    const before = bumpMotionEpoch();
    const after = bumpMotionEpoch();
    expect(after).toBe(before + 1);
    expect(getAssembleClass('hero-badge')).toContain('assemble-item');

    setMotionMode('minimal');
    expect(getAssembleClass('hero-badge')).toBe('');
    expect(getAssembleStyle('hero-badge')).toEqual({});

    resetMotionStateForTest();
  });
});
