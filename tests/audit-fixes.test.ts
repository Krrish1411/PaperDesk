import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { resolveRootAsset } from '../src/lib/assetUrl';
import { neutralizeCsvRows } from '../src/lib/csvSafe';
import { sanitizeZipEntryName } from '../src/tools/ImageOcrZipTools';

describe('PaperDesk Master Audit Fixes', () => {
  it('resolves root static assets properly from prerendered /tools/<slug>/ deep links', () => {
    vi.stubGlobal('window', {
      location: {
        href: 'https://krrish1411.github.io/PaperDesk/tools/gst-invoice/',
      },
    });
    try {
      const assets = [
        'ffmpeg/ffmpeg-core.js',
        'tesseract/worker.min.js',
        'fonts/NotoSans-Regular.ttf',
        'sw.js',
      ];
      for (const rel of assets) {
        const resolved = resolveRootAsset(rel);
        expect(resolved).toBe(`https://krrish1411.github.io/PaperDesk/${rel}`);
        expect(resolved).not.toContain('/tools/gst-invoice/');
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('neutralizes dangerous CSV formula prefixes (CWE-1236)', () => {
    expect(
      neutralizeCsvRows([['=SUM(A1:A2)', '+123', '-cmd', '@foo', 'normal']]),
    ).toEqual([["'=SUM(A1:A2)", "'+123", "'-cmd", "'@foo", 'normal']]);
  });

  it('sanitizes ZIP entry paths against traversal (zip-slip)', () => {
    expect(sanitizeZipEntryName('../../../etc/passwd')).toBe('etc/passwd');
    expect(sanitizeZipEntryName('..\\..\\windows\\system32\\cmd.exe')).toBe('windows/system32/cmd.exe');
    expect(sanitizeZipEntryName('../../')).toBe('unnamed_file');
  });

  it('enforces CSP, FOUC-free HTML theme script, and valid Chromium PWA PNG icons', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('Content-Security-Policy');
    expect(html).not.toMatch(/<html[^>]*\bclass=["'][^"']*\bdark\b/i);
    expect(html).toContain('paperdesk_theme');

    const manifestRaw = fs.readFileSync(
      path.resolve(process.cwd(), 'public/manifest.webmanifest'),
      'utf8',
    );
    const manifest = JSON.parse(manifestRaw) as {
      icons?: { src: string; sizes: string; type: string; purpose?: string }[];
    };
    const icons = manifest.icons ?? [];
    expect(icons.some((i) => i.sizes === '192x192' && i.type === 'image/png')).toBe(true);
    expect(icons.some((i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'any')).toBe(true);
    expect(icons.some((i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'maskable')).toBe(true);
  });
});
