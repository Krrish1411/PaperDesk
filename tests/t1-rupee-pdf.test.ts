import { describe, expect, it } from 'vitest';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { buildInvoicePdfBytes, defaultState, type BusinessDocType } from '../src/tools/InvoiceStudioTool';

async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const doc = await pdfjsLib.getDocument({ data: bytes.slice(), disableWorker: true } as unknown as Parameters<typeof pdfjsLib.getDocument>[0]).promise;
  let out = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    out += tc.items.map((it) => ('str' in it ? it.str : '')).join(' ') + '\n';
  }
  return out;
}

describe('T1: Rupee symbol ₹ renders cleanly in Business PDFs', () => {
  const docTypes: BusinessDocType[] = ['invoice', 'quote', 'receipt', 'credit-note', 'packing-slip'];

  it.each(docTypes)('embeds Unicode font and extracts ₹ cleanly for %s', async (docType) => {
    const state = {
      ...defaultState(docType),
      currency: 'INR',
      items: [{ id: '1', description: 'Consulting Package', qty: 2, price: 12500 }],
      taxRate: 18,
    };
    const pdfBytes = await buildInvoicePdfBytes(state, docType);
    const text = await extractPdfText(pdfBytes);

    expect(text).toContain('₹25,000.00');
    expect(text).toContain('₹29,500.00');
    expect(text).not.toContain('¹25,000.00');
  });
});
