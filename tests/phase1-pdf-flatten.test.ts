import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';

describe('Phase 1.9 PDF Flatten Form Fields', () => {
  it('detects 0 form fields on a flat PDF and says "No form fields found" without faking success', async () => {
    const extSrc = fs.readFileSync('src/tools/PdfExtendedTools.tsx', 'utf8');
    expect(extSrc).toContain('No form fields found');

    const mod = await import('../src/lib/pdfOperations').catch(() => null);
    expect(mod, 'src/lib/pdfOperations.ts must exist').not.toBeNull();
    expect(mod!.flattenPdfBytes).toBeTypeOf('function');

    // 1. PDF without form fields
    const plain = await PDFDocument.create();
    const font = await plain.embedFont(StandardFonts.Helvetica);
    plain.addPage([400, 400]).drawText('Plain PDF', { x: 40, y: 300, font });
    const plainBytes = new Uint8Array(await plain.save());

    const noFieldsRes = await mod!.flattenPdfBytes(plainBytes);
    expect(noFieldsRes.fieldCount).toBe(0);
    expect(noFieldsRes.bytes).toBeNull();

    // 2. PDF WITH an interactive AcroForm field
    const formPdf = await PDFDocument.create();
    const page = formPdf.addPage([400, 400]);
    const form = formPdf.getForm();
    const tf = form.createTextField('applicant.name');
    tf.setText('Krish Patel');
    tf.addToPage(page, { x: 40, y: 300, width: 180, height: 28 });
    const formBytes = new Uint8Array(await formPdf.save());

    const flatRes = await mod!.flattenPdfBytes(formBytes);
    expect(flatRes.fieldCount).toBe(1);
    expect(flatRes.bytes).not.toBeNull();

    const reloaded = await PDFDocument.load(flatRes.bytes!);
    expect(reloaded.getForm().getFields().length).toBe(0);
  });
});
