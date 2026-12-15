import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  buildGstInvoicePdfBytes,
  computeGstInvoice,
  extractStateCodeFromGstin,
  GstInvoiceData,
  validateGstin,
} from '../src/lib/gstInvoiceEngine';
import { amountToIndianWords } from '../src/lib/indiaFormat';
import { padJpegToMinBytes, solveExactKb } from '../src/lib/exactKbEncoder';
import {
  applyHomographyPoint,
  applyPerspectiveWarp,
  solveHomography,
} from '../src/lib/perspectiveWarp';
import {
  computeBulkRenames,
  DEFAULT_BULK_RENAME_OPTIONS,
} from '../src/lib/bulkRenameEngine';
import { fillPdfAcroFormBytes, inspectPdfFormFields } from '../src/tools/PdfFormFillerTool';
import { scoreSearchAlias } from '../src/lib/searchAliases';

describe('Indian GST Tax Invoice Engine', () => {
  const baseInvoice: GstInvoiceData = {
    invoiceKind: 'TAX INVOICE',
    invoiceNumber: 'GST/26-27/042',
    invoiceDate: '2026-12-14',
    dueDate: '2026-12-28',
    reverseCharge: false,
    roundOffEnabled: true,
    sellerName: 'Acme Tech Solutions Pvt Ltd',
    sellerGstin: '27ABCDE1234F1Z5',
    sellerStateCode: '27',
    sellerAddress: 'Andheri East, Mumbai',
    sellerPhone: '+91 9820000000',
    sellerEmail: 'billing@acme.in',
    buyerName: 'Bharat Traders',
    buyerGstin: '27XYZAB9876K1Z2',
    buyerAddress: 'Pune, Maharashtra',
    placeOfSupplyCode: '27',
    items: [
      {
        id: '1',
        description: 'Cloud Consulting',
        hsn: '998314',
        qty: 2,
        unit: 'JOB',
        rate: 50000,
        discountPct: 10,
        gstRate: 18,
      },
      {
        id: '2',
        description: 'UI Design Support',
        hsn: '998314',
        qty: 1,
        unit: 'JOB',
        rate: 10000,
        discountPct: 0,
        gstRate: 18,
      },
    ],
    bankName: 'HDFC Bank',
    bankAccount: '50200011223344',
    bankIfsc: 'HDFC0000123',
    upiId: '',
    terms: 'Payment due in 14 days.',
    authorizedSignatory: 'Director',
  };

  it('validates 15-digit GSTIN and extracts state codes accurately', () => {
    expect(validateGstin('27ABCDE1234F1Z5').valid).toBe(true);
    expect(extractStateCodeFromGstin('27ABCDE1234F1Z5')).toBe('27');
    expect(validateGstin('99ABCDE1234F1Z5').valid).toBe(false);
    expect(validateGstin('27SHORT').valid).toBe(false);
    expect(validateGstin('').empty).toBe(true);
  });

  it('auto-splits intra-state tax into CGST + SGST and groups HSN summary', () => {
    const calc = computeGstInvoice(baseInvoice);
    expect(calc.isInterState).toBe(false);
    // Item 1: 2*50000*(1-0.1) = 90000; Item 2: 10000 -> total taxable = 100000
    expect(calc.totalTaxable).toBe(100000);
    expect(calc.totalCgst).toBe(9000);
    expect(calc.totalSgst).toBe(9000);
    expect(calc.totalIgst).toBe(0);
    expect(calc.grandTotal).toBe(118000);
    expect(calc.hsnSummary).toHaveLength(1);
    expect(calc.hsnSummary[0].hsn).toBe('998314');
    expect(calc.hsnSummary[0].taxableValue).toBe(100000);
    expect(calc.amountInWords).toBe('Rupees One Lakh Eighteen Thousand Only');
  });

  it('switches automatically to IGST for inter-state Place of Supply', () => {
    const inter = computeGstInvoice({ ...baseInvoice, placeOfSupplyCode: '29' });
    expect(inter.isInterState).toBe(true);
    expect(inter.totalCgst).toBe(0);
    expect(inter.totalSgst).toBe(0);
    expect(inter.totalIgst).toBe(18000);
    expect(inter.grandTotal).toBe(118000);
  });

  it('formats Indian currency words with Crore, Lakh, and Paise accurately', () => {
    expect(amountToIndianWords(125430.5)).toBe(
      'Rupees One Lakh Twenty Five Thousand Four Hundred Thirty and Fifty Paise Only'
    );
    expect(amountToIndianWords(10000000)).toBe('Rupees One Crore Only');
  });

  it('builds a valid GST Tax Invoice PDF with embedded Unicode NotoSans font', async () => {
    const bytes = await buildGstInvoicePdfBytes(baseInvoice);
    expect(bytes.byteLength).toBeGreaterThan(5000);
    const header = new TextDecoder('latin1').decode(bytes.subarray(0, 5));
    expect(header).toBe('%PDF-');
  });
});

describe('Form Photo & Signature Exact KB Encoder', () => {
  it('converges strictly inside [minBytes, maxBytes] via binary search', async () => {
    // Simulated encoder: quality 0.0 -> 5 KB, quality 1.0 -> 105 KB
    const fakeEncode = async (q: number) => new Uint8Array(Math.round(5000 + q * 100000));
    const minBytes = 20 * 1024;
    const maxBytes = 50 * 1024;
    const res = await solveExactKb(fakeEncode, minBytes, maxBytes);
    expect(res.withinRange).toBe(true);
    expect(res.bytes.byteLength).toBeGreaterThanOrEqual(minBytes);
    expect(res.bytes.byteLength).toBeLessThanOrEqual(maxBytes);
  });

  it('pads ultra-small valid JPEGs cleanly with standard COM (FF FE) marker', () => {
    // Minimal synthetic JPEG SOI + EOI
    const miniJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x02, 0xff, 0xd9]);
    const padded = padJpegToMinBytes(miniJpeg, 10240);
    expect(padded.byteLength).toBeGreaterThanOrEqual(10240);
    expect(padded[0]).toBe(0xff);
    expect(padded[1]).toBe(0xd8);
    expect(padded[2]).toBe(0xff);
    expect(padded[3]).toBe(0xfe); // JPEG COM marker
    expect(padded[padded.length - 2]).toBe(0xff);
    expect(padded[padded.length - 1]).toBe(0xd9); // EOI preserved
  });
});

describe('Document Scanner Perspective Homography Engine', () => {
  it('maps 4 skewed corners back to exact rectangle coordinates', () => {
    const dst: [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }] = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 200 },
      { x: 0, y: 200 },
    ];
    const src: [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }] = [
      { x: 20, y: 15 },
      { x: 180, y: 25 },
      { x: 195, y: 280 },
      { x: 10, y: 265 },
    ];
    const H = solveHomography(dst, src);
    for (let i = 0; i < 4; i++) {
      const mapped = applyHomographyPoint(H, dst[i].x, dst[i].y);
      expect(mapped.x).toBeCloseTo(src[i].x, 4);
      expect(mapped.y).toBeCloseTo(src[i].y, 4);
    }
  });

  it('warps pixel buffers cleanly with Magic Scan and B&W filters', () => {
    const sw = 20;
    const sh = 20;
    const src = new Uint8ClampedArray(sw * sh * 4);
    src.fill(240);
    const out = applyPerspectiveWarp(
      { data: src, width: sw, height: sh },
      [
        { x: 2, y: 2 },
        { x: 18, y: 2 },
        { x: 18, y: 18 },
        { x: 2, y: 18 },
      ],
      16,
      16,
      'magic'
    );
    expect(out.length).toBe(16 * 16 * 4);
    expect(out[0]).toBe(255); // paper whitened cleanly
    expect(out[3]).toBe(255); // opaque alpha
  });
});

describe('PDF Form Filler Engine (AcroForm Fill + Flatten)', () => {
  it('inspects, fills, and optionally flattens real pdf-lib AcroForm fields', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 400]);
    const form = doc.getForm();

    const nameField = form.createTextField('applicant.name');
    nameField.addToPage(page, { x: 20, y: 340, width: 200, height: 24 });

    const agreeBox = form.createCheckBox('terms.agree');
    agreeBox.addToPage(page, { x: 20, y: 300, width: 16, height: 16 });

    const stateDrop = form.createDropdown('applicant.state');
    stateDrop.addOptions(['Maharashtra', 'Karnataka', 'Delhi']);
    stateDrop.addToPage(page, { x: 20, y: 260, width: 160, height: 24 });

    const blankBytes = await doc.save();

    const inspected = await inspectPdfFormFields(blankBytes);
    expect(inspected.fields).toHaveLength(3);
    expect(new Set(inspected.fields.map((f) => f.kind))).toEqual(
      new Set(['text', 'checkbox', 'dropdown'])
    );

    // Editable fill
    const filledBytes = await fillPdfAcroFormBytes(
      blankBytes,
      {
        'applicant.name': 'Aarav Sharma',
        'terms.agree': true,
        'applicant.state': 'Maharashtra',
      },
      false
    );
    const afterEdit = await inspectPdfFormFields(filledBytes);
    expect(afterEdit.fields.find((f) => f.name === 'applicant.name')?.value).toBe('Aarav Sharma');
    expect(afterEdit.fields.find((f) => f.name === 'terms.agree')?.value).toBe(true);
    expect(afterEdit.fields.find((f) => f.name === 'applicant.state')?.value).toBe('Maharashtra');

    // Flattened fill locks all interactive fields (0 fields remain)
    const flatBytes = await fillPdfAcroFormBytes(
      blankBytes,
      { 'applicant.name': 'Aarav Sharma', 'terms.agree': true },
      true
    );
    const afterFlat = await inspectPdfFormFields(flatBytes);
    expect(afterFlat.fields).toHaveLength(0);
  });
});

describe('Bulk File Renamer Engine & Search Aliases', () => {
  it('applies prefix, regex replace, sequential numbering, and automatic collision deduping', () => {
    const { items, regexError } = computeBulkRenames(
      ['IMG_001.JPG', 'IMG_002.JPG', 'IMG_001.JPG'],
      {
        ...DEFAULT_BULK_RENAME_OPTIONS,
        find: 'IMG_',
        replace: 'Bill_',
        prefix: 'FY26_',
        lowercaseExtension: true,
      }
    );
    expect(regexError).toBeNull();
    expect(items[0].renamed).toBe('FY26_Bill_001.jpg');
    expect(items[1].renamed).toBe('FY26_Bill_002.jpg');
    expect(items[2].renamed).toBe('FY26_Bill_001 (2).jpg');
    expect(items[2].deduplicated).toBe(true);
  });

  it('resolves Hinglish & task search aliases for all newly added tools', () => {
    expect(scoreSearchAlias('gst-invoice', 'gst tax invoice')).toBeGreaterThan(0);
    expect(scoreSearchAlias('form-photo-kb', 'ssc photo')).toBeGreaterThan(0);
    expect(scoreSearchAlias('pdf-form-filler', 'fill pdf form')).toBeGreaterThan(0);
    expect(scoreSearchAlias('doc-scanner', 'camscanner')).toBeGreaterThan(0);
    expect(scoreSearchAlias('searchable-pdf', 'searchable pdf')).toBeGreaterThan(0);
    expect(scoreSearchAlias('bulk-rename', 'bulk rename')).toBeGreaterThan(0);
  });
});
