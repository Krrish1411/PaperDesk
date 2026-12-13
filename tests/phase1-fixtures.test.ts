import { describe, expect, it } from 'vitest';
import { PDFDocument, degrees, StandardFonts } from 'pdf-lib';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { protectPdfBytesWithQpdf, unlockPdfBytesWithQpdf } from '../src/lib/pdfCryptoGuard';
import { decodeHeicBytes } from '../src/lib/heicDecoder';
import { buildVideoCompressArgs, summarizeSizeChange } from '../src/lib/ffmpegEngine';
import { sanitizeSvg } from '../src/lib/sanitize';

async function makePdf(text: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 200]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText(text, { x: 24, y: 120, size: 14, font });
  return doc.save();
}

describe('Phase 1 Bug #13: Fixture-based output tests', () => {
  it('PDF: merges, splits, rotates, and preserves page counts accurately', async () => {
    const a = await PDFDocument.load(await makePdf('Page One'));
    const b = await PDFDocument.load(await makePdf('Page Two'));

    const merged = await PDFDocument.create();
    const [p1] = await merged.copyPages(a, [0]);
    const [p2] = await merged.copyPages(b, [0]);
    merged.addPage(p1);
    p2.setRotation(degrees(90));
    merged.addPage(p2);
    const mergedBytes = await merged.save();

    const checkMerged = await PDFDocument.load(mergedBytes);
    expect(checkMerged.getPageCount()).toBe(2);
    expect(checkMerged.getPage(1).getRotation().angle).toBe(90);

    // Split page 2 only
    const split = await PDFDocument.create();
    const [onlyTwo] = await split.copyPages(checkMerged, [1]);
    split.addPage(onlyTwo);
    const splitBytes = await split.save();
    expect((await PDFDocument.load(splitBytes)).getPageCount()).toBe(1);
  });

  it('Spreadsheet: writes and reads back XLSX workbook and CSV accurately', () => {
    const rows = [
      { Item: 'Desk Lamp', Qty: 2, Price: 1250 },
      { Item: 'Notebook', Qty: 5, Price: 180 },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Invoice');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Uint8Array;

    const readWb = XLSX.read(buf, { type: 'array' });
    expect(readWb.SheetNames).toEqual(['Invoice']);
    const parsed = XLSX.utils.sheet_to_json<{ Item: string; Qty: number; Price: number }>(
      readWb.Sheets['Invoice']
    );
    expect(parsed).toEqual(rows);

    const csv = Papa.unparse(rows);
    const csvBack = Papa.parse<{ Item: string; Qty: string; Price: string }>(csv, { header: true });
    expect(csvBack.data.length).toBe(2);
    expect(csvBack.data[0].Item).toBe('Desk Lamp');
  });

  it('Image: decodes real HEIC fixture and sanitizes malicious SVG payloads', async () => {
    const sample = new Uint8Array(readFileSync(join(process.cwd(), 'tests/fixtures/sample.heic')));
    const decoded = await decodeHeicBytes(sample);
    expect(decoded.width).toBe(64);
    expect(decoded.height).toBe(48);

    const clean = sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><circle onload="alert(2)" r="10"/></svg>');
    expect(clean.toLowerCase()).not.toContain('<script');
    expect(clean.toLowerCase()).not.toContain('onload=');
  });

  it('Media: preserves audio in compress args and flags output growth', () => {
    const args = buildVideoCompressArgs({
      inputName: 'in.mp4',
      outputName: 'out.mp4',
      crf: 28,
      maxHeight: 'original',
    });
    expect(args).toContain('aac');
    expect(args).not.toContain('-an');
    expect(summarizeSizeChange(500, 650).isSmaller).toBe(false);
  });

  it('Encryption: AES-256 PDF protect/unlock round-trip and Web Crypto AES-GCM + SHA-256', async () => {
    const rawPdf = await makePdf('Confidential');
    const encPdf = await protectPdfBytesWithQpdf(rawPdf, 'TestPass#99');
    expect(new TextDecoder().decode(encPdf.slice(0, 5))).toBe('%PDF-');
    const decPdf = await unlockPdfBytesWithQpdf(encPdf, 'TestPass#99');
    expect((await PDFDocument.load(decPdf)).getPageCount()).toBe(1);

    // Web Crypto SHA-256 known vector
    const msg = new TextEncoder().encode('hello');
    const hashBuf = await crypto.subtle.digest('SHA-256', msg);
    const hex = Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    expect(hex).toBe('2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');

    // Web Crypto AES-GCM round-trip
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
      'encrypt',
      'decrypt',
    ]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, msg);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    expect(new TextDecoder().decode(pt)).toBe('hello');
  });
});
