import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('Phase 1 Bug #10: Zero runtime CDN dependencies (fonts & Tesseract)', () => {
  it('removes Google Fonts CDN links from index.html', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf-8');
    expect(html).not.toMatch(/fonts\.googleapis\.com/i);
    expect(html).not.toMatch(/fonts\.gstatic\.com/i);
  });

  it('uses self-hosted Tesseract worker, core, and language data paths', async () => {
    const mod = await import('../src/lib/tesseractLocal');
    const paths = mod.getTesseractLocalPaths('http://localhost:4173/PaperDesk/');
    expect(paths.workerPath).toContain('tesseract/worker.min.js');
    expect(paths.corePath).toContain('tesseract/');
    expect(paths.langPath).toContain('tesseract/lang');
    expect(paths.workerPath).not.toMatch(/jsdelivr|unpkg|cdnjs|tessdata\.projectnaptha/i);

    const pdfToExcel = readFileSync(join(process.cwd(), 'src/lib/pdfToExcelEngine.ts'), 'utf-8');
    const ocrTool = readFileSync(join(process.cwd(), 'src/tools/ImageOcrZipTools.tsx'), 'utf-8');
    expect(pdfToExcel).toContain('createLocalOcrWorker');
    expect(ocrTool).toContain('createLocalOcrWorker');
  });
});

describe('Phase 1 Bug #11: Offline PWA heavy engine manager', () => {
  it('exposes engine groups with cache names and URL lists for Download for offline', async () => {
    const mod = await import('../src/lib/offlineManager');
    expect(mod.HEAVY_ENGINE_CACHE_NAME).toBe('paperdesk-heavy-engines-v1');
    const groups = mod.getOfflineEngineGroups('./');
    expect(groups.length).toBeGreaterThanOrEqual(2);
    expect(groups.some((g) => g.id === 'ocr')).toBe(true);
    expect(groups.some((g) => g.id === 'video')).toBe(true);
    for (const g of groups) {
      expect(g.urls.length).toBeGreaterThan(0);
      expect(g.estimatedMb).toBeGreaterThan(0);
    }
  });
});
