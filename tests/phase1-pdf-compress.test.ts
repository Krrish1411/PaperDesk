import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts, PDFName, rgb } from 'pdf-lib';

describe('Phase 1.4 PDF Compress (Preserve Text Layer & Never Grow)', () => {
  it('recompresses streams/images only, preserves selectable text, and keeps original when not smaller', async () => {
    const extSrc = fs.readFileSync('src/tools/PdfExtendedTools.tsx', 'utf8');
    // Must not rasterize pages in runCompress
    const compressSlice = extSrc.slice(extSrc.indexOf('runCompress'), extSrc.indexOf('runPageNumbers'));
    expect(compressSlice).not.toContain('embedJpg');
    expect(compressSlice).not.toContain('page.render');

    const mod = await import('../src/lib/pdfOperations');
    const compressFn = (mod as Record<string, unknown>).compressPdfBytes as
      | ((
          bytes: Uint8Array,
          opts?: {
            quality?: number;
            recompressImage?: (info: {
              kind: 'jpeg' | 'rgba';
              bytes?: Uint8Array;
              rgba?: Uint8ClampedArray;
              width: number;
              height: number;
              channels: number;
              quality: number;
            }) => Promise<{ jpegBytes: Uint8Array; width: number; height: number } | null>;
          },
        ) => Promise<{
          bytes: Uint8Array;
          keptOriginal: boolean;
          originalSize: number;
          compressedSize: number;
          imagesRecompressed: number;
        }>)
      | undefined;

    expect(compressFn, 'compressPdfBytes must be exported from src/lib/pdfOperations').toBeTypeOf('function');

    // 1. Build a ~2-3 KB text PDF with uncompressed object streams (typical pdf-lib output)
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([595, 842]);
    for (let i = 0; i < 30; i++) {
      page.drawText(`Selectable PaperDesk Text Line ${i + 1} - Invoice Item #${1000 + i}`, {
        x: 50,
        y: 780 - i * 22,
        size: 11,
        font,
        color: rgb(0.1, 0.1, 0.1),
      });
    }
    const textPdfBytes = new Uint8Array(await doc.save({ useObjectStreams: false }));
    expect(textPdfBytes.length).toBeLessThan(10_000);

    const res1 = await compressFn!(textPdfBytes, { quality: 65 });
    // Must NEVER inflate a ~2-3 KB PDF to 160 KB
    expect(res1.bytes.length).toBeLessThanOrEqual(textPdfBytes.length);

    // Verify text layer is still 100% selectable via pdfjs-dist
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const loaded = await pdfjs.getDocument({ data: new Uint8Array(res1.bytes), isEvalSupported: false }).promise;
    const p1 = await loaded.getPage(1);
    const tc = await p1.getTextContent();
    const extractedText = tc.items.map((it) => ('str' in it ? it.str : '')).join(' ');
    expect(extractedText).toContain('Selectable PaperDesk Text Line 1');
    expect(extractedText).toContain('Invoice Item #1029');

    // 2. Re-compressing already compact bytes should keep original and report keptOriginal=true
    const res2 = await compressFn!(res1.bytes, { quality: 65 });
    expect(res2.keptOriginal).toBe(true);
    expect(res2.bytes.length).toBe(res1.bytes.length);

    // 3. Embedded large image stream + text: image stream gets recompressed while text remains selectable
    const imgDoc = await PDFDocument.create();
    const imgFont = await imgDoc.embedFont(StandardFonts.Helvetica);
    const imgPage = imgDoc.addPage([595, 842]);
    imgPage.drawText('Caption Above Embedded Photo', { x: 40, y: 780, size: 12, font: imgFont });
    // Embed an uncompressed/raw-flate 128x128 RGB image stream (49 KB raw)
    const rawRgb = new Uint8Array(128 * 128 * 3);
    for (let i = 0; i < rawRgb.length; i++) rawRgb[i] = (i * 17) & 255;
    const rawStream = imgDoc.context.stream(rawRgb, {
      Type: PDFName.of('XObject'),
      Subtype: PDFName.of('Image'),
      Width: 128,
      Height: 128,
      ColorSpace: PDFName.of('DeviceRGB'),
      BitsPerComponent: 8,
    });
    const imgRef = imgDoc.context.register(rawStream);
    // Attach to page XObject resources
    const xobjs = imgDoc.context.obj({ Im0: imgRef });
    const resources = imgPage.node.Resources();
    resources?.set(PDFName.of('XObject'), xobjs);

    const imgPdfBytes = new Uint8Array(await imgDoc.save({ useObjectStreams: false }));
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);

    const resImg = await compressFn!(imgPdfBytes, {
      quality: 60,
      recompressImage: async () => ({ jpegBytes: fakeJpeg, width: 128, height: 128 }),
    });
    expect(resImg.keptOriginal).toBe(false);
    expect(resImg.imagesRecompressed).toBe(1);
    expect(resImg.bytes.length).toBeLessThan(imgPdfBytes.length);

    const loadedImgPdf = await pdfjs.getDocument({ data: new Uint8Array(resImg.bytes), isEvalSupported: false }).promise;
    const tcImg = await (await loadedImgPdf.getPage(1)).getTextContent();
    expect(tcImg.items.map((it) => ('str' in it ? it.str : '')).join(' ')).toContain('Caption Above Embedded Photo');
  });
});
