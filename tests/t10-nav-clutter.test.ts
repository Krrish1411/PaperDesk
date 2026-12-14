import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SIDEBAR_GROUPS } from '../src/components/Sidebar';
import { COMMON_TASKS } from '../src/components/LandingPage';
import { ToolGuideSection } from '../src/components/ToolGuideSection';
import { CATEGORIES } from '../src/data/toolsCatalog';
import { ALL_TOOLS } from '../src/tools/registry';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('T10: Simplified 5-group sidebar, 5 home tasks, collapsed guide, non-overlapping tray', () => {
  it('groups all categories into exactly 5 sidebar groups', () => {
    expect(SIDEBAR_GROUPS.map((g) => g.label)).toEqual([
      'PDF',
      'Sheets & Docs',
      'Images & Media',
      'Business',
      'More',
    ]);
    const covered = new Set(SIDEBAR_GROUPS.flatMap((g) => g.categories));
    for (const cat of CATEGORIES) {
      expect(covered.has(cat.id)).toBe(true);
    }
  });

  it('keeps home common tasks focused (4-5 items)', () => {
    expect(COMMON_TASKS.length).toBeGreaterThanOrEqual(4);
    expect(COMMON_TASKS.length).toBeLessThanOrEqual(5);
  });

  it('renders ToolGuideSection collapsed by default', () => {
    const html = renderToStaticMarkup(React.createElement(ToolGuideSection, { tool: ALL_TOOLS[0] }));
    expect(html).toContain('<details');
    expect(html).not.toMatch(/<details[^>]*\sopen(=|\s|>)/i);
  });

  it('anchors FileTrayBar on the bottom-right so it does not cover the sidebar', () => {
    const src = readFileSync(join(process.cwd(), 'src/components/FileTrayBar.tsx'), 'utf8');
    expect(src).toContain('left-auto');
    expect(src).toContain('right-3');
  });
});
