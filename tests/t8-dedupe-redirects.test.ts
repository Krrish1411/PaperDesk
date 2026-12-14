import { describe, expect, it } from 'vitest';
import { ALL_PRESET_TOOLS, ALL_TOOLS, getToolById, resolveToolId, TOOL_ID_REDIRECTS } from '../src/tools/registry';

describe('T8: Duplicate tool IDs removed and old IDs redirect to canonical tools', () => {
  const pairs: Array<[string, string]> = [
    ['conv-c-f', 'celsius-to-fahrenheit'],
    ['conv-f-c', 'fahrenheit-to-celsius'],
    ['conv-km-mi', 'km-to-miles'],
    ['conv-kg-lb', 'kg-to-lbs'],
    ['conv-l-gal', 'liters-to-gallons'],
    ['conv-sqm-sqft', 'sqm-to-sqft'],
    ['img-grayscale', 'image-grayscale'],
    ['img-sepia', 'image-sepia'],
    ['img-invert', 'image-invert'],
    ['img-flip-h', 'image-flip-h'],
    ['img-rot-90', 'image-rotate-90'],
    ['img-circle-avatar', 'circle-crop'],
  ];

  it.each(pairs)('removes %s from catalog and redirects to %s', (oldId, canonicalId) => {
    expect(ALL_TOOLS.some((t) => t.id === oldId)).toBe(false);
    expect(ALL_PRESET_TOOLS.some((t) => t.id === oldId)).toBe(false);
    expect(
      ALL_TOOLS.some((t) => t.id === canonicalId) || ALL_PRESET_TOOLS.some((t) => t.id === canonicalId),
    ).toBe(true);
    expect(TOOL_ID_REDIRECTS[oldId]).toBe(canonicalId);
    expect(resolveToolId(oldId)).toBe(resolveToolId(canonicalId));
    expect(getToolById(oldId)?.id).toBe(resolveToolId(canonicalId));
  });
});
