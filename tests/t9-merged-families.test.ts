import { describe, expect, it } from 'vitest';
import {
  ALL_PRESET_TOOLS,
  ALL_TOOLS,
  getMergedPresets,
  resolveToolTarget,
  type FamilyHubId,
} from '../src/tools/registry';

describe('T9: Merged preset families keep old IDs working and searchable', () => {
  const families: FamilyHubId[] = [
    'unit-converter',
    'social-resizer',
    'image-compress-resize',
    'text-transform',
    'calc-suite',
    'gen-suite',
  ];

  it('keeps every family hub live in ALL_TOOLS with merged presets inside getMergedPresets()', () => {
    for (const fam of families) {
      expect(ALL_TOOLS.some((t) => t.id === fam)).toBe(true);
      expect(getMergedPresets(fam).length).toBeGreaterThan(0);
    }
    // Micro-presets are merged out of top-level ALL_TOOLS into ALL_PRESET_TOOLS
    expect(ALL_TOOLS.length).toBeLessThan(220);
    expect(ALL_PRESET_TOOLS.length).toBeGreaterThan(100);
  });

  it('resolves old preset IDs to their family hub with initialPresetId selected', () => {
    const sampleOldIds: Array<[string, FamilyHubId]> = [
      ['conv-mi-km', 'unit-converter'],
      ['social-ig-post-square', 'social-resizer'],
      ['img-webp-hq', 'image-compress-resize'],
      ['txt-pig-latin', 'text-transform'],
    ];
    for (const [oldId, expectedFamily] of sampleOldIds) {
      const target = resolveToolTarget(oldId);
      expect(target?.tool.id).toBe(expectedFamily);
      expect(target?.initialPresetId).toBe(oldId);
    }
  });
});
