import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TOOLS_CATALOG } from '../src/data/toolsCatalog';

describe('Phase 1 Bug #7: HEIC decoder', () => {
  it('detects HEIC files by magic bytes and decodes a real .heic fixture to RGBA pixels', async () => {
    const { isHeicBytes, decodeHeicBytes } = await import('../src/lib/heicDecoder');
    const sample = new Uint8Array(readFileSync(join(process.cwd(), 'tests/fixtures/sample.heic')));

    expect(isHeicBytes(sample)).toBe(true);
    expect(isHeicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]))).toBe(false);

    const decoded = await decodeHeicBytes(sample);
    expect(decoded.width).toBe(64);
    expect(decoded.height).toBe(48);
    expect(decoded.rgba.length).toBe(64 * 48 * 4);

    // Center pixel should be close to the fixture color (220, 80, 40)
    const idx = (24 * 64 + 32) * 4;
    expect(decoded.rgba[idx]).toBeGreaterThan(190);
    expect(decoded.rgba[idx + 1]).toBeGreaterThan(50);
    expect(decoded.rgba[idx + 1]).toBeLessThan(115);
    expect(decoded.rgba[idx + 2]).toBeLessThan(75);
    expect(decoded.rgba[idx + 3]).toBe(255);
  });

  it('throws a clear error on invalid HEIC bytes', async () => {
    const { decodeHeicBytes } = await import('../src/lib/heicDecoder');
    await expect(decodeHeicBytes(new Uint8Array([1, 2, 3, 4, 5, 6]))).rejects.toThrow(/HEIC|decode|invalid/i);
  });
});

describe('Phase 1 Bug #8: Plain Background Remover honesty', () => {
  it('renames Background Remover to Plain Background Remover while keeping id bg-remover', () => {
    const tool = TOOLS_CATALOG.find((t) => t.id === 'bg-remover');
    expect(tool).toBeDefined();
    expect(tool?.name).toBe('Plain Background Remover');
    expect(tool?.tags.join(' ').toLowerCase()).toContain('background');
  });
});
