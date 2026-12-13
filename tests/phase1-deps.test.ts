import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Phase 1.12 Dependency Security & Bundled Tarballs', () => {
  it('uses maintained SheetJS tarball (0.20.x+) and patched jsPDF / jsPDF-AutoTable / DOMPurify versions', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as {
      dependencies: Record<string, string>;
    };
    const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8')) as {
      packages: Record<string, { version?: string; resolved?: string }>;
    };

    expect(pkg.dependencies.xlsx).toMatch(/^https:\/\/cdn\.sheetjs\.com\/xlsx-0\.20\./);

    const xlsxLock = lock.packages['node_modules/xlsx'];
    expect(xlsxLock?.version).toBeDefined();
    expect(xlsxLock?.version?.startsWith('0.20.')).toBe(true);

    const jspdfLock = lock.packages['node_modules/jspdf'];
    expect(jspdfLock?.version).toBeDefined();
    const [jsMajor, jsMinor, jsPatch] = (jspdfLock?.version ?? '0.0.0').split('.').map(Number);
    expect(jsMajor > 4 || (jsMajor === 4 && (jsMinor > 2 || (jsMinor === 2 && jsPatch >= 1)))).toBe(true);

    const atLock = lock.packages['node_modules/jspdf-autotable'];
    expect(atLock?.version).toBeDefined();
    const [atMajor] = (atLock?.version ?? '0.0.0').split('.').map(Number);
    expect(atMajor).toBeGreaterThanOrEqual(5);

    // Ensure no vulnerable nested dompurify <= 3.4.18 remains anywhere in node_modules
    for (const [k, v] of Object.entries(lock.packages)) {
      if (k.endsWith('node_modules/dompurify') && v.version) {
        const [maj, min, pat] = v.version.split('.').map(Number);
        const safe = maj > 3 || (maj === 3 && (min > 4 || (min === 4 && pat >= 19)));
        expect(safe, `Unsafe dompurify ${v.version} at ${k}`).toBe(true);
      }
    }
  });
});
