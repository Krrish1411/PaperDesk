import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import JSZip from 'jszip';

const fixture = (name: string) => readFileSync(join(process.cwd(), 'tests/fixtures', name));

describe('T0: Real file fixtures & deploy gate', () => {
  it('reads sample.pdf and verifies valid PDF header and page count', async () => {
    const bytes = new Uint8Array(fixture('sample.pdf'));
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
  });

  it('reads sample.png and sample.jpg magic signatures', () => {
    const png = new Uint8Array(fixture('sample.png'));
    expect(Array.from(png.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);

    const jpg = new Uint8Array(fixture('sample.jpg'));
    expect(Array.from(jpg.slice(0, 3))).toEqual([0xff, 0xd8, 0xff]);
  });

  it('parses sample.csv accurately', () => {
    const csvText = fixture('sample.csv').toString('utf8');
    const parsed = Papa.parse<{ Item: string; Qty: string; Price: string }>(csvText, {
      header: true,
      skipEmptyLines: true,
    });
    expect(parsed.data).toHaveLength(2);
    expect(parsed.data[0]).toEqual({ Item: 'Notebook', Qty: '2', Price: '150' });
  });

  it('reads sample.xlsx preserving numeric types and formula =B2*5', () => {
    const wb = XLSX.read(fixture('sample.xlsx'), { type: 'buffer' });
    expect(wb.SheetNames).toContain('Sheet1');
    const sheet = wb.Sheets['Sheet1'];
    expect(sheet['B2']?.t).toBe('n');
    expect(sheet['B2']?.v).toBe(10);
    expect(sheet['C2']?.f).toBe('B2*5');
    expect(sheet['C2']?.v).toBe(50);
  });

  it('reads sample.docx zip and extracts document XML text', async () => {
    const zip = await JSZip.loadAsync(fixture('sample.docx'));
    const docXml = await zip.file('word/document.xml')?.async('string');
    expect(docXml).toBeTruthy();
    expect(docXml).toContain('PaperDesk DOCX Fixture');
  });

  it('deploy workflow runs npm test before build and deploy', () => {
    const yml = readFileSync(join(process.cwd(), '.github/workflows/deploy.yml'), 'utf8');
    const testIdx = yml.indexOf('npm test');
    const buildIdx = yml.indexOf('npm run build');
    expect(testIdx).toBeGreaterThan(-1);
    expect(buildIdx).toBeGreaterThan(testIdx);
    expect(yml).toContain('needs: build');
  });
});
