import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

describe('Phase 1.6 PDF Redact (Exact Character Boxes, Split Text, Preview, Warnings & Non-Extractable)', () => {
  it('boxes only matched characters, catches split text across items, detects 0 matches and scanned pages, and removes redacted text layer', async () => {
    const extSrc = fs.readFileSync('src/tools/PdfExtendedTools.tsx', 'utf8');
    // Must not blindly download redacted.pdf on 0 hits or skip preview
    expect(extSrc).toContain('0 matches');
    expect(extSrc.toLowerCase()).toContain('scanned');

    const redactMod = await import('../src/lib/pdfRedactEngine').catch(() => null);
    expect(redactMod, 'src/lib/pdfRedactEngine.ts must exist').not.toBeNull();

    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

    // Build a PDF with:
    // Page 1: whole line with secret token in the middle + split-item secret on next line
    // Page 2: completely blank / image-only scanned simulation (0 text items)
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);

    const p1 = doc.addPage([595, 842]);
    // Long line where only "SECRET-999" should be boxed
    p1.drawText('Visible prefix before SECRET-999 visible suffix after text', {
      x: 50,
      y: 740,
      size: 12,
      font,
      color: rgb(0, 0, 0),
    });
    // Split text across 3 separate drawText calls (simulates separate PDF text runs)
    p1.drawText('CON', { x: 50, y: 700, size: 12, font });
    p1.drawText('FID', { x: 76, y: 700, size: 12, font });
    p1.drawText('ENTIAL', { x: 95, y: 700, size: 12, font });

    // Page 2: scanned page simulation (just a rectangle, no text operators)
    const p2 = doc.addPage([595, 842]);
    p2.drawRectangle({ x: 50, y: 500, width: 300, height: 100, color: rgb(0.9, 0.9, 0.9) });

    const pdfBytes = new Uint8Array(await doc.save());

    // 1. Scan for "SECRET-999"
    const scanSecret = await redactMod!.scanPdfRedactions(pdfBytes, 'SECRET-999', pdfjs);
    expect(scanSecret.totalMatches).toBe(1);
    expect(scanSecret.scannedPages).toEqual([2]);

    const page1Hits = scanSecret.pages[0].boxes;
    expect(page1Hits.length).toBe(1);
    // The full line spans ~330pt of 595pt (~55% of page width), while "SECRET-999" is only ~12% of page width!
    // Old bug boxed the whole item (>50% of page width). New box must be tight (< 22% of page width)!
    expect(page1Hits[0].wPct).toBeLessThan(22);
    expect(page1Hits[0].xPct).toBeGreaterThan(20);

    // 2. Scan for split text "CONFIDENTIAL"
    const scanSplit = await redactMod!.scanPdfRedactions(pdfBytes, 'CONFIDENTIAL', pdfjs);
    expect(scanSplit.totalMatches).toBe(1);
    expect(scanSplit.pages[0].boxes.length).toBe(1);
    expect(scanSplit.pages[0].boxes[0].wPct).toBeGreaterThan(8);
    expect(scanSplit.pages[0].boxes[0].wPct).toBeLessThan(25);

    // 3. Scan for 0 matches
    const scanZero = await redactMod!.scanPdfRedactions(pdfBytes, 'NOT_IN_DOCUMENT', pdfjs);
    expect(scanZero.totalMatches).toBe(0);
    expect(scanZero.scannedPages).toEqual([2]);

    // 4. Export redacted PDF with rasterized redacted pages -> text on redacted page must NOT be extractable
    const fakePng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    const outBytes = await redactMod!.applyPdfRedactions(pdfBytes, {
      redactedPageIndices: [0],
      renderRedactedPagePng: async () => ({
        pngBytes: new Uint8Array(fakePng),
        width: 595,
        height: 842,
      }),
    });

    const reloaded = await pdfjs.getDocument({ data: new Uint8Array(outBytes), isEvalSupported: false }).promise;
    expect(reloaded.numPages).toBe(2);
    const extractedP1 = (await (await reloaded.getPage(1)).getTextContent()).items
      .map((i) => ('str' in i ? i.str : ''))
      .join(' ');
    expect(extractedP1).not.toContain('SECRET-999');
    expect(extractedP1).not.toContain('CONFIDENTIAL');
  });
});
