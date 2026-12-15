import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Phase 1.12 Dependency Security & Bundled Tarballs', () => {
  it('uses maintained SheetJS tarball (0.20.x+) and patched jsPDF / jsPDF-AutoTable / DOMPurify versions', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as {
      dependencies: Record<string, string>;
    };
    const readInstalledVersion = (pkgPath: string): string | undefined => {
      if (!fs.existsSync(pkgPath)) return undefined;
      return (JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version?: string }).version;
    };

    const hasLock = fs.existsSync('package-lock.json');
    const lock = hasLock
      ? (JSON.parse(fs.readFileSync('package-lock.json', 'utf8')) as {
          packages: Record<string, { version?: string; resolved?: string }>;
        })
      : null;

    expect(pkg.dependencies.xlsx).toMatch(/^https:\/\/cdn\.sheetjs\.com\/xlsx-0\.20\./);

    const xlsxVersion = lock
      ? lock.packages['node_modules/xlsx']?.version
      : readInstalledVersion('node_modules/xlsx/package.json');
    expect(xlsxVersion).toBeDefined();
    expect(xlsxVersion?.startsWith('0.20.')).toBe(true);

    const jspdfVersion = lock
      ? lock.packages['node_modules/jspdf']?.version
      : readInstalledVersion('node_modules/jspdf/package.json');
    expect(jspdfVersion).toBeDefined();
    const [jsMajor, jsMinor, jsPatch] = (jspdfVersion ?? '0.0.0').split('.').map(Number);
    expect(jsMajor > 4 || (jsMajor === 4 && (jsMinor > 2 || (jsMinor === 2 && jsPatch >= 1)))).toBe(true);

    const atVersion = lock
      ? lock.packages['node_modules/jspdf-autotable']?.version
      : readInstalledVersion('node_modules/jspdf-autotable/package.json');
    expect(atVersion).toBeDefined();
    const [atMajor] = (atVersion ?? '0.0.0').split('.').map(Number);
    expect(atMajor).toBeGreaterThanOrEqual(5);

    // Ensure no vulnerable nested dompurify <= 3.4.18 remains anywhere in node_modules
    const dompurifyEntries: Array<[string, string]> = [];
    if (lock) {
      for (const [k, v] of Object.entries(lock.packages)) {
        if (k.endsWith('node_modules/dompurify') && v.version) {
          dompurifyEntries.push([k, v.version]);
        }
      }
    } else {
      for (const candidate of [
        'node_modules/dompurify/package.json',
        'node_modules/jspdf/node_modules/dompurify/package.json',
      ]) {
        const ver = readInstalledVersion(candidate);
        if (ver) dompurifyEntries.push([candidate, ver]);
      }
    }
    expect(dompurifyEntries.length).toBeGreaterThan(0);
    for (const [k, version] of dompurifyEntries) {
      const [maj, min, pat] = version.split('.').map(Number);
      const safe = maj > 3 || (maj === 3 && (min > 4 || (min === 4 && pat >= 19)));
      expect(safe, `Unsafe dompurify ${version} at ${k}`).toBe(true);
    }
  });
});
