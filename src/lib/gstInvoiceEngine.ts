import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import { amountToIndianWords, formatIndianNumber } from './indiaFormat';
import { ensureUnicodePdfFont } from './pdfUnicodeFont';

export interface IndianStateInfo {
  code: string;
  name: string;
}

export const INDIAN_STATES: IndianStateInfo[] = [
  { code: '01', name: 'Jammu & Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra & Nagar Haveli and Daman & Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman & Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
  { code: '97', name: 'Other Territory' },
];

export const GST_RATES = [0, 5, 12, 18, 28] as const;

export const GST_UNITS = [
  'NOS',
  'PCS',
  'HRS',
  'DAYS',
  'KGS',
  'GMS',
  'LTR',
  'MTR',
  'BOX',
  'SET',
  'SQF',
  'JOB',
] as const;

export type GstInvoiceKind = 'TAX INVOICE' | 'BILL OF SUPPLY' | 'EXPORT INVOICE';

export interface GstLineItem {
  id: string;
  description: string;
  hsn: string;
  qty: number;
  unit: string;
  rate: number;
  discountPct: number;
  gstRate: number;
}

export interface GstInvoiceData {
  invoiceKind: GstInvoiceKind;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  reverseCharge: boolean;
  roundOffEnabled: boolean;
  sellerName: string;
  sellerGstin: string;
  sellerStateCode: string;
  sellerAddress: string;
  sellerPhone: string;
  sellerEmail: string;
  buyerName: string;
  buyerGstin: string;
  buyerAddress: string;
  placeOfSupplyCode: string;
  items: GstLineItem[];
  bankName: string;
  bankAccount: string;
  bankIfsc: string;
  upiId: string;
  terms: string;
  authorizedSignatory: string;
}

export interface ComputedGstLineItem extends GstLineItem {
  grossAmount: number;
  discountAmount: number;
  taxableValue: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  lineTotal: number;
}

export interface HsnSummaryRow {
  hsn: string;
  taxableValue: number;
  gstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
}

export interface GstCalculationResult {
  isInterState: boolean;
  isTaxExemptKind: boolean;
  lines: ComputedGstLineItem[];
  hsnSummary: HsnSummaryRow[];
  totalTaxable: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  totalTax: number;
  rawTotal: number;
  roundOff: number;
  grandTotal: number;
  amountInWords: string;
}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function getStateName(code: string): string {
  return INDIAN_STATES.find((s) => s.code === code)?.name || 'Unknown';
}

export function extractStateCodeFromGstin(gstin: string): string | null {
  const clean = gstin.trim().toUpperCase();
  if (clean.length < 2) return null;
  const prefix = clean.slice(0, 2);
  return INDIAN_STATES.some((s) => s.code === prefix) ? prefix : null;
}

export function validateGstin(gstin: string): {
  valid: boolean;
  empty: boolean;
  stateCode: string | null;
  message: string;
} {
  const clean = gstin.trim().toUpperCase();
  if (!clean) {
    return { valid: true, empty: true, stateCode: null, message: 'Unregistered / Optional' };
  }
  if (clean.length !== 15) {
    return {
      valid: false,
      empty: false,
      stateCode: extractStateCodeFromGstin(clean),
      message: `Must be 15 characters (currently ${clean.length})`,
    };
  }
  const stateCode = extractStateCodeFromGstin(clean);
  if (!stateCode) {
    return {
      valid: false,
      empty: false,
      stateCode: null,
      message: `Unknown state code "${clean.slice(0, 2)}"`,
    };
  }
  if (!GSTIN_REGEX.test(clean)) {
    return {
      valid: false,
      empty: false,
      stateCode,
      message: 'Format mismatch (expected 2-digit state + 10-char PAN + entity + Z + check)',
    };
  }
  return {
    valid: true,
    empty: false,
    stateCode,
    message: `Valid GSTIN (${stateCode} - ${getStateName(stateCode)})`,
  };
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function computeGstInvoice(data: GstInvoiceData): GstCalculationResult {
  const isTaxExemptKind = data.invoiceKind === 'BILL OF SUPPLY';
  const isInterState =
    data.invoiceKind === 'EXPORT INVOICE' ||
    data.sellerStateCode !== data.placeOfSupplyCode;

  const lines: ComputedGstLineItem[] = data.items.map((item) => {
    const qty = Math.max(0, Number.isFinite(item.qty) ? item.qty : 0);
    const rate = Math.max(0, Number.isFinite(item.rate) ? item.rate : 0);
    const discountPct = Math.min(100, Math.max(0, Number.isFinite(item.discountPct) ? item.discountPct : 0));
    const effectiveRate = isTaxExemptKind ? 0 : Math.max(0, Number.isFinite(item.gstRate) ? item.gstRate : 0);

    const grossAmount = round2(qty * rate);
    const discountAmount = round2((grossAmount * discountPct) / 100);
    const taxableValue = round2(grossAmount - discountAmount);

    let cgstRate = 0;
    let sgstRate = 0;
    let igstRate = 0;
    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (effectiveRate > 0) {
      if (isInterState) {
        igstRate = effectiveRate;
        igstAmount = round2((taxableValue * igstRate) / 100);
      } else {
        cgstRate = effectiveRate / 2;
        sgstRate = effectiveRate / 2;
        cgstAmount = round2((taxableValue * cgstRate) / 100);
        sgstAmount = round2((taxableValue * sgstRate) / 100);
      }
    }

    const lineTotal = round2(taxableValue + cgstAmount + sgstAmount + igstAmount);
    return {
      ...item,
      qty,
      rate,
      discountPct,
      gstRate: effectiveRate,
      grossAmount,
      discountAmount,
      taxableValue,
      cgstRate,
      cgstAmount,
      sgstRate,
      sgstAmount,
      igstRate,
      igstAmount,
      lineTotal,
    };
  });

  const totalTaxable = round2(lines.reduce((acc, l) => acc + l.taxableValue, 0));
  const totalCgst = round2(lines.reduce((acc, l) => acc + l.cgstAmount, 0));
  const totalSgst = round2(lines.reduce((acc, l) => acc + l.sgstAmount, 0));
  const totalIgst = round2(lines.reduce((acc, l) => acc + l.igstAmount, 0));
  const totalTax = round2(totalCgst + totalSgst + totalIgst);
  const rawTotal = round2(totalTaxable + totalTax);
  const grandTotal = data.roundOffEnabled ? Math.round(rawTotal) : rawTotal;
  const roundOff = round2(grandTotal - rawTotal);

  // Group HSN/SAC summary by (hsn + gstRate)
  const hsnMap = new Map<string, HsnSummaryRow>();
  for (const line of lines) {
    const hsnKey = `${(line.hsn || 'N/A').trim()}__${line.gstRate}`;
    const existing = hsnMap.get(hsnKey);
    if (existing) {
      existing.taxableValue = round2(existing.taxableValue + line.taxableValue);
      existing.cgstAmount = round2(existing.cgstAmount + line.cgstAmount);
      existing.sgstAmount = round2(existing.sgstAmount + line.sgstAmount);
      existing.igstAmount = round2(existing.igstAmount + line.igstAmount);
      existing.totalTax = round2(existing.cgstAmount + existing.sgstAmount + existing.igstAmount);
    } else {
      hsnMap.set(hsnKey, {
        hsn: (line.hsn || 'N/A').trim(),
        taxableValue: line.taxableValue,
        gstRate: line.gstRate,
        cgstAmount: line.cgstAmount,
        sgstAmount: line.sgstAmount,
        igstAmount: line.igstAmount,
        totalTax: round2(line.cgstAmount + line.sgstAmount + line.igstAmount),
      });
    }
  }

  return {
    isInterState,
    isTaxExemptKind,
    lines,
    hsnSummary: Array.from(hsnMap.values()),
    totalTaxable,
    totalCgst,
    totalSgst,
    totalIgst,
    totalTax,
    rawTotal,
    roundOff,
    grandTotal,
    amountInWords: amountToIndianWords(grandTotal),
  };
}

export function buildUpiUri(upiId: string, payeeName: string, amount: number, invoiceNo: string): string {
  const cleanId = upiId.trim();
  const params = new URLSearchParams({
    pa: cleanId,
    pn: (payeeName || 'Business').trim().slice(0, 40),
    am: amount.toFixed(2),
    cu: 'INR',
    tn: `Invoice ${invoiceNo}`.slice(0, 50),
  });
  return `upi://pay?${params.toString()}`;
}

function fmtMoney(n: number): string {
  return `₹${formatIndianNumber(n, 2)}`;
}

export async function buildGstInvoicePdfBytes(data: GstInvoiceData): Promise<Uint8Array> {
  const calc = computeGstInvoice(data);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const fontName = await ensureUnicodePdfFont(doc);

  const pageW = doc.internal.pageSize.getWidth();
  const margin = 36;
  const contentW = pageW - margin * 2;
  let y = 36;

  // Header bar
  doc.setFillColor(24, 24, 27);
  doc.rect(margin, y, contentW, 34, 'F');
  doc.setFont(fontName, 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text(data.invoiceKind, margin + 12, y + 21);

  doc.setFont(fontName, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(212, 212, 216);
  const subTitle = calc.isTaxExemptKind
    ? 'Composition / Exempt Supply'
    : calc.isInterState
    ? 'Inter-State Supply (IGST)'
    : 'Intra-State Supply (CGST + SGST)';
  doc.text(subTitle, pageW - margin - 12, y + 21, { align: 'right' });
  y += 46;

  // Seller & Invoice Meta row
  doc.setTextColor(24, 24, 27);
  doc.setFont(fontName, 'bold');
  doc.setFontSize(12);
  doc.text(data.sellerName || 'Seller Business Name', margin, y);

  doc.setFont(fontName, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(63, 63, 70);
  let sellerY = y + 13;
  if (data.sellerGstin.trim()) {
    doc.setFont(fontName, 'bold');
    doc.text(`GSTIN: ${data.sellerGstin.trim().toUpperCase()}`, margin, sellerY);
    doc.setFont(fontName, 'normal');
    sellerY += 12;
  }
  doc.text(`State: ${data.sellerStateCode} - ${getStateName(data.sellerStateCode)}`, margin, sellerY);
  sellerY += 12;
  if (data.sellerAddress.trim()) {
    const addrLines = doc.splitTextToSize(data.sellerAddress.trim(), 270);
    doc.text(addrLines, margin, sellerY);
    sellerY += addrLines.length * 11;
  }
  const contactLine = [data.sellerPhone.trim(), data.sellerEmail.trim()].filter(Boolean).join('  |  ');
  if (contactLine) {
    doc.text(contactLine, margin, sellerY + 2);
    sellerY += 12;
  }

  // Right side Invoice Meta box
  const metaX = pageW - margin - 205;
  doc.setDrawColor(212, 212, 216);
  doc.setFillColor(250, 250, 250);
  doc.roundedRect(metaX, y - 10, 205, 76, 4, 4, 'FD');

  const metaRows: Array<[string, string]> = [
    ['Invoice No:', data.invoiceNumber || 'GST-001'],
    ['Invoice Date:', data.invoiceDate || '—'],
    ['Due Date:', data.dueDate || '—'],
    ['Place of Supply:', `${data.placeOfSupplyCode} - ${getStateName(data.placeOfSupplyCode)}`],
    ['Reverse Charge:', data.reverseCharge ? 'Yes' : 'No'],
  ];
  let metaY = y + 3;
  for (const [k, v] of metaRows) {
    doc.setFont(fontName, 'bold');
    doc.setFontSize(8);
    doc.setTextColor(82, 82, 91);
    doc.text(k, metaX + 8, metaY);
    doc.setFont(fontName, 'normal');
    doc.setTextColor(24, 24, 27);
    doc.text(v, metaX + 197, metaY, { align: 'right' });
    metaY += 13.5;
  }

  y = Math.max(sellerY + 6, y + 76);

  // Bill To box
  doc.setDrawColor(228, 228, 231);
  doc.setFillColor(249, 250, 251);
  doc.roundedRect(margin, y, contentW, 56, 4, 4, 'FD');
  doc.setFont(fontName, 'bold');
  doc.setFontSize(8);
  doc.setTextColor(113, 113, 122);
  doc.text('BILL TO (RECIPIENT)', margin + 10, y + 13);

  doc.setFont(fontName, 'bold');
  doc.setFontSize(10);
  doc.setTextColor(24, 24, 27);
  doc.text(data.buyerName || 'Customer / Client Name', margin + 10, y + 27);

  doc.setFont(fontName, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(63, 63, 70);
  const buyerMeta = [
    data.buyerGstin.trim() ? `GSTIN: ${data.buyerGstin.trim().toUpperCase()}` : 'GSTIN: Unregistered',
    `State: ${data.placeOfSupplyCode} - ${getStateName(data.placeOfSupplyCode)}`,
  ].join('   •   ');
  doc.text(buyerMeta, margin + 10, y + 39);
  if (data.buyerAddress.trim()) {
    doc.text(data.buyerAddress.trim().slice(0, 110), margin + 10, y + 50);
  }
  y += 66;

  // Line items table
  const headCols = calc.isInterState
    ? ['#', 'Description', 'HSN/SAC', 'Qty', 'Rate', 'Disc%', 'Taxable', 'IGST', 'Total']
    : ['#', 'Description', 'HSN/SAC', 'Qty', 'Rate', 'Disc%', 'Taxable', 'CGST', 'SGST', 'Total'];

  const bodyRows = calc.lines.map((line, idx) => {
    const base = [
      String(idx + 1),
      line.description || 'Item',
      line.hsn || '—',
      `${line.qty} ${line.unit}`,
      fmtMoney(line.rate),
      line.discountPct > 0 ? `${line.discountPct}%` : '—',
      fmtMoney(line.taxableValue),
    ];
    if (calc.isInterState) {
      return [...base, `${line.igstRate}%\n${fmtMoney(line.igstAmount)}`, fmtMoney(line.lineTotal)];
    }
    return [
      ...base,
      `${line.cgstRate}%\n${fmtMoney(line.cgstAmount)}`,
      `${line.sgstRate}%\n${fmtMoney(line.sgstAmount)}`,
      fmtMoney(line.lineTotal),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [headCols],
    body: bodyRows,
    styles: {
      font: fontName,
      fontSize: 7.5,
      cellPadding: 4.5,
      textColor: [24, 24, 27],
      lineColor: [228, 228, 231],
      lineWidth: 0.4,
    },
    headStyles: {
      fillColor: [39, 39, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [250, 250, 250],
    },
    columnStyles: {
      0: { cellWidth: 20, halign: 'center' },
      2: { cellWidth: 46, halign: 'center' },
      3: { cellWidth: 42, halign: 'right' },
      4: { halign: 'right' },
      5: { cellWidth: 32, halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      ...(calc.isInterState ? { 8: { halign: 'right', fontStyle: 'bold' } } : { 8: { halign: 'right' }, 9: { halign: 'right', fontStyle: 'bold' } }),
    },
  });

  const lastTableY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 120;
  y = lastTableY + 14;

  // Totals summary box (right) + Amount in words (left)
  const totalsW = 215;
  const totalsX = pageW - margin - totalsW;

  doc.setFont(fontName, 'bold');
  doc.setFontSize(8);
  doc.setTextColor(113, 113, 122);
  doc.text('AMOUNT IN WORDS', margin, y + 10);
  doc.setFont(fontName, 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(24, 24, 27);
  const wordsLines = doc.splitTextToSize(calc.amountInWords, contentW - totalsW - 18);
  doc.text(wordsLines, margin, y + 23);

  const summaryRows: Array<[string, string, boolean?]> = [
    ['Taxable Value', fmtMoney(calc.totalTaxable)],
    ...(calc.isInterState
      ? ([['Total IGST', fmtMoney(calc.totalIgst)]] as Array<[string, string, boolean?]>)
      : ([
          ['Total CGST', fmtMoney(calc.totalCgst)],
          ['Total SGST', fmtMoney(calc.totalSgst)],
        ] as Array<[string, string, boolean?]>)),
    ...(data.roundOffEnabled
      ? ([['Round Off', `${calc.roundOff >= 0 ? '+' : ''}${calc.roundOff.toFixed(2)}`]] as Array<[string, string, boolean?]>)
      : []),
    ['Grand Total', fmtMoney(calc.grandTotal), true],
  ];

  let sumY = y;
  for (const [label, val, isGrand] of summaryRows) {
    if (isGrand) {
      doc.setFillColor(24, 24, 27);
      doc.roundedRect(totalsX, sumY - 10, totalsW, 20, 3, 3, 'F');
      doc.setFont(fontName, 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(255, 255, 255);
      doc.text(label, totalsX + 8, sumY + 3);
      doc.text(val, totalsX + totalsW - 8, sumY + 3, { align: 'right' });
      sumY += 24;
    } else {
      doc.setFont(fontName, 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(82, 82, 91);
      doc.text(label, totalsX + 8, sumY + 2);
      doc.setTextColor(24, 24, 27);
      doc.text(val, totalsX + totalsW - 8, sumY + 2, { align: 'right' });
      sumY += 15;
    }
  }

  y = Math.max(y + wordsLines.length * 12 + 28, sumY + 6);

  // HSN/SAC Summary table (GST compliance requirement)
  if (!calc.isTaxExemptKind && calc.hsnSummary.length > 0) {
    doc.setFont(fontName, 'bold');
    doc.setFontSize(8);
    doc.setTextColor(82, 82, 91);
    doc.text('HSN / SAC TAX SUMMARY', margin, y);
    y += 6;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [
        calc.isInterState
          ? ['HSN / SAC', 'Taxable Value', 'IGST %', 'IGST Amount', 'Total Tax']
          : ['HSN / SAC', 'Taxable Value', 'CGST %', 'CGST Amt', 'SGST %', 'SGST Amt', 'Total Tax'],
      ],
      body: calc.hsnSummary.map((row) =>
        calc.isInterState
          ? [row.hsn, fmtMoney(row.taxableValue), `${row.gstRate}%`, fmtMoney(row.igstAmount), fmtMoney(row.totalTax)]
          : [
              row.hsn,
              fmtMoney(row.taxableValue),
              `${row.gstRate / 2}%`,
              fmtMoney(row.cgstAmount),
              `${row.gstRate / 2}%`,
              fmtMoney(row.sgstAmount),
              fmtMoney(row.totalTax),
            ]
      ),
      styles: {
        font: fontName,
        fontSize: 7.5,
        cellPadding: 3.5,
        textColor: [24, 24, 27],
        lineColor: [228, 228, 231],
        lineWidth: 0.4,
      },
      headStyles: {
        fillColor: [244, 244, 245],
        textColor: [39, 39, 42],
        fontStyle: 'bold',
      },
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 60) + 14;
  }

  // Bank Details + Optional UPI QR + Authorized Signatory
  const pageH = doc.internal.pageSize.getHeight();
  if (y + 96 > pageH - 28) {
    doc.addPage();
    y = 40;
  }

  doc.setDrawColor(228, 228, 231);
  doc.line(margin, y, pageW - margin, y);
  y += 12;

  let bankY = y;
  doc.setFont(fontName, 'bold');
  doc.setFontSize(8);
  doc.setTextColor(82, 82, 91);
  doc.text('BANK & PAYMENT DETAILS', margin, bankY);
  bankY += 12;
  doc.setFont(fontName, 'normal');
  doc.setFontSize(8);
  doc.setTextColor(24, 24, 27);
  if (data.bankName.trim()) {
    doc.text(`Bank: ${data.bankName.trim()}`, margin, bankY);
    bankY += 11;
  }
  if (data.bankAccount.trim()) {
    doc.text(`A/C No: ${data.bankAccount.trim()}`, margin, bankY);
    bankY += 11;
  }
  if (data.bankIfsc.trim()) {
    doc.text(`IFSC: ${data.bankIfsc.trim().toUpperCase()}`, margin, bankY);
    bankY += 11;
  }
  if (data.upiId.trim()) {
    doc.text(`UPI ID: ${data.upiId.trim()}`, margin, bankY);
    bankY += 11;
  }
  if (data.terms.trim()) {
    bankY += 4;
    doc.setTextColor(113, 113, 122);
    const termLines = doc.splitTextToSize(`Terms: ${data.terms.trim()}`, 260);
    doc.text(termLines, margin, bankY);
  }

  // Optional UPI QR code (only when UPI ID provided & amount > 0)
  if (data.upiId.trim() && calc.grandTotal > 0) {
    try {
      const upiUri = buildUpiUri(data.upiId, data.sellerName, calc.grandTotal, data.invoiceNumber);
      const qrDataUrl = await QRCode.toDataURL(upiUri, { width: 140, margin: 1 });
      const qrX = pageW - margin - 205;
      doc.addImage(qrDataUrl, 'PNG', qrX, y - 2, 62, 62);
      doc.setFont(fontName, 'bold');
      doc.setFontSize(7);
      doc.setTextColor(82, 82, 91);
      doc.text('Scan to Pay via UPI', qrX + 31, y + 68, { align: 'center' });
    } catch {
      // Ignore QR error in headless environments if canvas is unavailable
    }
  }

  // Authorized Signatory block
  const sigX = pageW - margin - 125;
  doc.setFont(fontName, 'normal');
  doc.setFontSize(8);
  doc.setTextColor(82, 82, 91);
  doc.text(`For ${data.sellerName || 'Seller'}`, sigX + 62, y + 4, { align: 'center' });
  doc.setDrawColor(161, 161, 170);
  doc.line(sigX, y + 48, sigX + 125, y + 48);
  doc.setFont(fontName, 'bold');
  doc.setFontSize(8);
  doc.setTextColor(24, 24, 27);
  doc.text(data.authorizedSignatory || 'Authorized Signatory', sigX + 62, y + 60, { align: 'center' });

  const ab = doc.output('arraybuffer');
  return new Uint8Array(ab);
}
