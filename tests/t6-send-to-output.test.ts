import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_TOOLS } from '../src/tools/registry';
import { getSendToSuggestionsForOutput, getToolContract } from '../src/lib/toolContracts';

describe('T6: Send to carries the latest output and respects tool contracts', () => {
  const liveTools = ALL_TOOLS.filter((t) => t.implemented !== false);
  const mergeTool = liveTools.find((t) => t.id === 'pdf-merge')!;
  const calcTool = liveTools.find((t) => t.category === 'calculator')!;
  const genTool = liveTools.find((t) => t.id === 'password-gen' || t.category === 'utilities')!;

  it('shows 0 suggestions before an output exists', () => {
    expect(getSendToSuggestionsForOutput(mergeTool, null, liveTools, 3)).toEqual([]);
  });

  it('suggests max 3 compatible PDF tools (including pdf-sign) once merged.pdf exists', () => {
    const mergedFile = new File([new Uint8Array([1, 2, 3])], 'merged.pdf', { type: 'application/pdf' });
    const suggestions = getSendToSuggestionsForOutput(mergeTool, mergedFile, liveTools, 3);

    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(3);
    for (const s of suggestions) {
      expect(s.id).not.toBe('pdf-merge');
      const c = getToolContract(s);
      expect(c.accepts.includes('pdf') || c.accepts.includes('any-file')).toBe(true);
      expect(c.accepts).not.toContain('none');
    }

    // Verify ToolRouter passes droppedFile -> initialFile for PdfSignTool
    const routerSrc = readFileSync(join(process.cwd(), 'src/components/ToolRouter.tsx'), 'utf8');
    expect(routerSrc).toContain("case 'pdf-sign':");
    expect(routerSrc).toContain('<PdfSignTool initialFile={droppedFile}');
  });

  it('never shows Send to on calculators or generators', () => {
    const dummy = new File(['123'], 'out.txt', { type: 'text/plain' });
    expect(getSendToSuggestionsForOutput(calcTool, dummy, liveTools, 3)).toEqual([]);
    expect(getSendToSuggestionsForOutput(genTool, dummy, liveTools, 3)).toEqual([]);
  });
});
