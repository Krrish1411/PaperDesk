import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { matchesSearchAlias, NATURAL_SEARCH_ALIASES } from '../src/lib/searchAliases';
import { formatINR, formatIndianNumber } from '../src/lib/indiaFormat';
import { ALL_TOOLS } from '../src/tools/registry';

describe('Phase 3: Hinglish search aliases & India-friendly defaults', () => {
  it('matches natural-language and Hinglish search phrases accurately', () => {
    expect(matchesSearchAlias('pdf-compress', 'pdf chhota karo')).toBe(true);
    expect(matchesSearchAlias('image-compress-resize', 'photo ka size kam')).toBe(true);
    expect(matchesSearchAlias('pdf-merge', 'pdf jodo')).toBe(true);
    expect(matchesSearchAlias('invoice-gen', 'bill banao')).toBe(true);
    expect(matchesSearchAlias('pdf-compress', 'unrelated query xyz')).toBe(false);
  });

  it('references only valid tool IDs in NATURAL_SEARCH_ALIASES', () => {
    const validIds = new Set(ALL_TOOLS.map((t) => t.id));
    for (const id of Object.keys(NATURAL_SEARCH_ALIASES)) {
      expect(validIds.has(id), `Invalid alias toolId "${id}"`).toBe(true);
    }
  });

  it('formats INR with lakh/crore grouping', () => {
    expect(formatIndianNumber(1234567)).toBe('12,34,567');
    expect(formatINR(150000, false)).toContain('1,50,000');
  });
});

describe('Phase 4: Tray slide & reduced-motion CSS', () => {
  it('defines tray-sheet-in animation and respects prefers-reduced-motion', () => {
    const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf-8');
    expect(css).toContain('.tray-sheet-in');
    expect(css).toContain('prefers-reduced-motion: reduce');
  });
});
