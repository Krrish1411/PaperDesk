import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getMergedPresets } from '../src/tools/registry';

describe('T11: India ₹ calculator defaults, touch Ctrl+V removal, and 44px mobile rules', () => {
  it('uses ₹ default units in merged calc-suite formulas with Currency selector in ParameterizedEngines', () => {
    const calcPresets = getMergedPresets('calc-suite');
    const gst = calcPresets.find((t) => t.id === 'calc-sales-tax');
    expect(gst?.engine?.kind).toBe('calc-formula');
    if (gst?.engine?.kind === 'calc-formula') {
      expect(gst.engine.resultUnit).toBe('₹');
      expect(gst.engine.inputs[0].unit).toBe('₹');
    }

    const src = readFileSync(join(process.cwd(), 'src/tools/ParameterizedEngines.tsx'), 'utf8');
    expect(src).toContain('aria-label="Currency"');
    expect(src).toContain('INR (₹)');
  });

  it('wraps the full Ctrl+V sentence in .kbd-hint so touch devices hide the whole sentence', () => {
    const landing = readFileSync(join(process.cwd(), 'src/components/LandingPage.tsx'), 'utf8');
    expect(landing).toContain('<span className="kbd-hint"> Also press <kbd className="keycap">Ctrl+V</kbd> anywhere.</span>');

    const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8');
    expect(css).toContain('min-height: 44px');
    expect(css).toContain('overflow-x: clip');
  });
});
