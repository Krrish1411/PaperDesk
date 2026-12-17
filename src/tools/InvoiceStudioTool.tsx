import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  FilePlus2,
  ImagePlus,
  Plus,
  Printer,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { ensureUnicodePdfFont } from '../lib/pdfUnicodeFont';
import { loadMyDetails } from '../lib/myDetailsStore';
import {
  addDocumentRecord,
  exportRegisterToExcelBytes,
  loadDocumentRegister,
} from '../lib/documentRegister';
import { CustomSelect } from '../components/CustomSelect';

export type BusinessDocType = 'invoice' | 'quote' | 'credit-note' | 'receipt' | 'packing-slip';
type TemplateStyle = 'classic' | 'modern' | 'minimal';
type StampType = 'none' | 'PAID' | 'DRAFT' | 'OVERDUE' | 'VOID' | 'APPROVED';

interface LineItem {
  id: string;
  description: string;
  qty: number;
  price: number;
}

export interface InvoiceState {
  docNo: string;
  date: string;
  dueDate: string;
  paymentTerms: string;
  poNumber: string;
  currency: string;
  stamp: StampType;
  paper: 'letter' | 'a4';
  template: TemplateStyle;
  accent: string;
  logoDataUrl: string;
  qtyLabel: string;
  taxRate: number;
  discountRate: number;
  fromName: string;
  fromAddress: string;
  toName: string;
  toAddress: string;
  paymentDetails: string;
  notes: string;
  terms: string;
  items: LineItem[];
}

const CURRENCIES: Record<string, string> = {
  USD: '$',
  INR: '₹',
  EUR: '€',
  GBP: '£',
  AED: 'AED ',
  CAD: 'CA$',
  AUD: 'A$',
};

export function defaultState(docType: BusinessDocType): InvoiceState {
  const my = loadMyDetails();
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const prefix =
    docType === 'quote'
      ? 'QUO'
      : docType === 'credit-note'
        ? 'CN'
        : docType === 'receipt'
          ? 'REC'
          : docType === 'packing-slip'
            ? 'PKG'
            : 'INV';
  const currencyCode =
    my.defaultCurrency === '$'
      ? 'USD'
      : my.defaultCurrency === '€'
        ? 'EUR'
        : my.defaultCurrency === '£'
          ? 'GBP'
          : my.defaultCurrency === 'AED '
            ? 'AED'
            : 'INR';
  const fromAddrParts = [my.address, my.gstin ? `GSTIN: ${my.gstin}` : '', my.email || my.phone]
    .filter(Boolean)
    .join('\n');
  return {
    docNo: `${prefix}-2026-001`,
    date: today,
    dueDate: due,
    paymentTerms: docType === 'receipt' ? 'Paid in full' : 'Net 14',
    poNumber: '',
    currency: currencyCode,
    stamp: docType === 'receipt' ? 'PAID' : 'none',
    paper: 'a4',
    template: 'classic',
    accent: '#FFD84D',
    logoDataUrl: my.logoDataUrl || '',
    qtyLabel: 'Qty',
    taxRate: typeof my.defaultGstPct === 'number' ? my.defaultGstPct : 18,
    discountRate: 0,
    fromName: my.businessName || 'Your Business Name',
    fromAddress: fromAddrParts || 'Office Address, City, State, PIN\nGSTIN: 24ABCDE1234F1Z5',
    toName: my.clients[0]?.name || 'Client Company Pvt. Ltd.',
    toAddress: my.clients[0]?.gstin ? `GSTIN: ${my.clients[0].gstin}` : 'Client Address, City, State, PIN',
    paymentDetails: my.bankUpiText || 'UPI: yourname@bank\nBank transfer: Account / IFSC details',
    notes: 'Thank you for your business!',
    terms: 'Payment due within 14 days of the invoice date.',
    items: [
      { id: '1', description: 'Consulting & Services', qty: 1, price: 25000 },
      { id: '2', description: 'Design & Documentation', qty: 1, price: 10000 },
    ],
  };
}

function getDocTitle(docType: BusinessDocType): string {
  return docType === 'quote'
    ? 'QUOTE / ESTIMATE'
    : docType === 'credit-note'
      ? 'CREDIT NOTE'
      : docType === 'receipt'
        ? 'PAYMENT RECEIPT'
        : docType === 'packing-slip'
          ? 'PACKING SLIP'
          : 'INVOICE';
}

function computeInvoiceTotals(state: InvoiceState) {
  const subtotal = state.items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
  const discountAmt = subtotal * ((Number(state.discountRate) || 0) / 100);
  const taxable = Math.max(0, subtotal - discountAmt);
  const taxAmt = taxable * ((Number(state.taxRate) || 0) / 100);
  return { subtotal, discountAmt, taxAmt, total: taxable + taxAmt };
}

export async function buildInvoicePdfBytes(state: InvoiceState, docType: BusinessDocType): Promise<Uint8Array> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    unit: 'pt',
    format: state.paper === 'a4' ? 'a4' : 'letter',
  });
  const pdfFont = await ensureUnicodePdfFont(doc);
  const docTitle = getDocTitle(docType);
  const sym = CURRENCIES[state.currency] ?? '$';
  const fmt = (n: number) =>
    `${sym}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const { subtotal, discountAmt, taxAmt, total } = computeInvoiceTotals(state);

  const pw = doc.internal.pageSize.getWidth();
  let y = 48;

  if (state.template === 'modern') {
    doc.setFillColor(state.accent);
    doc.rect(0, 0, pw, 12, 'F');
  }

  if (state.logoDataUrl) {
    try {
      doc.addImage(state.logoDataUrl, 'PNG', 44, y - 6, 48, 48);
    } catch {
      // skip unsupported logo format
    }
  }

  doc.setFont(pdfFont, 'bold');
  doc.setFontSize(26);
  doc.setTextColor('#18181b');
  doc.text(docTitle, state.logoDataUrl ? 104 : 44, y + 22);

  // From block (right aligned)
  doc.setFontSize(10);
  doc.text(state.fromName, pw - 44, y, { align: 'right' });
  doc.setFont(pdfFont, 'normal');
  doc.setTextColor('#52525b');
  const fromLines = state.fromAddress.split('\n');
  fromLines.forEach((line, i) => doc.text(line, pw - 44, y + 14 + i * 13, { align: 'right' }));

  y += 72;
  doc.setDrawColor('#18181b');
  doc.setLineWidth(state.template === 'minimal' ? 0.6 : 1.5);
  doc.line(44, y, pw - 44, y);
  y += 22;

  // Bill To & Meta
  doc.setFont(pdfFont, 'bold');
  doc.setFontSize(9);
  doc.setTextColor('#71717a');
  doc.text('BILL TO', 44, y);
  doc.text(`${docTitle} NO.`, pw - 160, y, { align: 'right' });
  doc.setTextColor('#18181b');
  doc.text(state.docNo, pw - 44, y, { align: 'right' });

  doc.setFontSize(11);
  doc.text(state.toName, 44, y + 16);
  doc.setFont(pdfFont, 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor('#52525b');
  state.toAddress.split('\n').forEach((line, i) => doc.text(line, 44, y + 30 + i * 13));

  doc.text(`DATE: ${state.date}`, pw - 44, y + 16, { align: 'right' });
  doc.text(`DUE DATE: ${state.dueDate}`, pw - 44, y + 30, { align: 'right' });
  if (state.poNumber) doc.text(`PO / REF: ${state.poNumber}`, pw - 44, y + 44, { align: 'right' });

  y += 86;

  // Table header
  if (state.template === 'classic') {
    doc.setFillColor('#111827');
    doc.rect(44, y, pw - 88, 24, 'F');
    doc.setTextColor('#ffffff');
  } else {
    doc.setFillColor('#f4f4f5');
    doc.rect(44, y, pw - 88, 24, 'F');
    doc.setTextColor('#18181b');
  }
  doc.setFont(pdfFont, 'bold');
  doc.setFontSize(9);
  doc.text('DESCRIPTION', 54, y + 16);
  doc.text(state.qtyLabel.toUpperCase(), pw - 205, y + 16, { align: 'right' });
  doc.text('PRICE', pw - 130, y + 16, { align: 'right' });
  doc.text('AMOUNT', pw - 54, y + 16, { align: 'right' });
  y += 28;

  doc.setFont(pdfFont, 'normal');
  doc.setTextColor('#18181b');
  state.items.forEach((it) => {
    const amt = (Number(it.qty) || 0) * (Number(it.price) || 0);
    doc.text(it.description || '—', 54, y + 14);
    doc.text(String(it.qty), pw - 205, y + 14, { align: 'right' });
    doc.text(fmt(Number(it.price) || 0), pw - 130, y + 14, { align: 'right' });
    doc.setFont(pdfFont, 'bold');
    doc.text(fmt(amt), pw - 54, y + 14, { align: 'right' });
    doc.setFont(pdfFont, 'normal');
    doc.setDrawColor('#e4e4e7');
    doc.setLineWidth(0.6);
    doc.line(44, y + 22, pw - 44, y + 22);
    y += 26;
  });

  y += 14;
  const sumX = pw - 220;
  doc.setFontSize(10);
  doc.text('Subtotal', sumX, y);
  doc.text(fmt(subtotal), pw - 54, y, { align: 'right' });
  y += 18;
  if (state.discountRate > 0) {
    doc.text(`Discount (${state.discountRate}%)`, sumX, y);
    doc.text(`-${fmt(discountAmt)}`, pw - 54, y, { align: 'right' });
    y += 18;
  }
  doc.text(`Tax (${state.taxRate}%)`, sumX, y);
  doc.text(fmt(taxAmt), pw - 54, y, { align: 'right' });
  y += 12;

  doc.setFillColor(state.accent);
  doc.rect(sumX - 10, y, 186, 26, 'F');
  doc.setDrawColor('#18181b');
  doc.rect(sumX - 10, y, 186, 26, 'S');
  doc.setFont(pdfFont, 'bold');
  doc.setFontSize(11);
  doc.text('Total', sumX, y + 17);
  doc.text(fmt(total), pw - 54, y + 17, { align: 'right' });
  y += 52;

  const footBlocks = [
    ['PAYMENT DETAILS', state.paymentDetails],
    ['NOTES', state.notes],
    ['TERMS', state.terms],
  ] as const;
  footBlocks.forEach(([title, body]) => {
    if (!body.trim()) return;
    doc.setFont(pdfFont, 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor('#71717a');
    doc.text(title, 44, y);
    y += 13;
    doc.setFont(pdfFont, 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor('#27272a');
    body.split('\n').forEach((line) => {
      doc.text(line, 44, y);
      y += 13;
    });
    y += 10;
  });

  return new Uint8Array(doc.output('arraybuffer'));
}

export default function InvoiceStudioTool({ docType = 'invoice' }: { docType?: BusinessDocType }) {
  const storageKey = `paperdesk_bizdoc_${docType}`;
  const [state, setState] = useState<InvoiceState>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return { ...defaultState(docType), ...JSON.parse(saved) };
    } catch {
      // ignore storage errors
    }
    return defaultState(docType);
  });
  const [inspectorTab, setInspectorTab] = useState<'document' | 'parties' | 'payment'>('document');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state, storageKey]);

  const sym = CURRENCIES[state.currency] ?? '$';
  const fmt = (n: number) =>
    `${sym}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const docTitle =
    docType === 'quote'
      ? 'QUOTE / ESTIMATE'
      : docType === 'credit-note'
        ? 'CREDIT NOTE'
        : docType === 'receipt'
          ? 'PAYMENT RECEIPT'
          : docType === 'packing-slip'
            ? 'PACKING SLIP'
            : 'INVOICE';

  const { subtotal, discountAmt, taxAmt, total } = useMemo(() => {
    const sub = state.items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
    const disc = sub * ((Number(state.discountRate) || 0) / 100);
    const taxable = Math.max(0, sub - disc);
    const tax = taxable * ((Number(state.taxRate) || 0) / 100);
    return { subtotal: sub, discountAmt: disc, taxAmt: tax, total: taxable + tax };
  }, [state.items, state.discountRate, state.taxRate]);

  const patch = (p: Partial<InvoiceState>) => setState((prev) => ({ ...prev, ...p }));

  const updateItem = (id: string, p: Partial<LineItem>) =>
    patch({ items: state.items.map((it) => (it.id === id ? { ...it, ...p } : it)) });

  const moveItem = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= state.items.length) return;
    const copy = [...state.items];
    const [removed] = copy.splice(idx, 1);
    copy.splice(next, 0, removed);
    patch({ items: copy });
  };

  const duplicateItem = (idx: number) => {
    const src = state.items[idx];
    const copy = [...state.items];
    copy.splice(idx + 1, 0, { ...src, id: String(Date.now() + Math.random()) });
    patch({ items: copy });
  };

  const deleteItem = (id: string) => {
    if (state.items.length <= 1) return;
    patch({ items: state.items.filter((it) => it.id !== id) });
  };

  const addItem = () =>
    patch({
      items: [
        ...state.items,
        { id: String(Date.now() + Math.random()), description: 'New item', qty: 1, price: 100 },
      ],
    });

  const handleLogoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') patch({ logoDataUrl: reader.result });
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSnapshot = () => {
    localStorage.setItem(storageKey, JSON.stringify(state));
    addDocumentRecord({
      id: `${docType}-${state.docNo}`,
      type: docType,
      number: state.docNo,
      date: state.date,
      clientName: state.toName,
      clientGstin: state.toAddress,
      currency: CURRENCIES[state.currency] || state.currency,
      gstPct: state.taxRate,
      subtotal,
      gstAmount: taxAmt,
      total,
      notes: state.notes,
      items: state.items.map((i) => ({ description: i.description, qty: i.qty, rate: i.price })),
    });
    setSavedNotice('Saved to register');
    setTimeout(() => setSavedNotice(''), 1800);
  };

  const handleExportRegister = () => {
    const records = loadDocumentRegister();
    if (records.length === 0) {
      setSavedNotice('Register is empty — click Save first');
      setTimeout(() => setSavedNotice(''), 2200);
      return;
    }
    const bytes = exportRegisterToExcelBytes(records);
    triggerDownload(
      new Blob([new Uint8Array(bytes)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      'paperdesk-document-register.xlsx'
    );
  };

  const exportPdf = async () => {
    const bytes = await buildInvoicePdfBytes(state, docType);
    triggerDownload(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), `${state.docNo || docTitle}.pdf`);
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--edge)]">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm">{state.docNo}</span>
          <span className="opacity-65 font-mono">{state.items.length} items · {fmt(total)}</span>
          {savedNotice && <span className="text-emerald-600 dark:text-emerald-400 font-semibold">· {savedNotice}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setState(defaultState(docType))} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] inline-flex items-center gap-1.5 font-semibold">
            <FilePlus2 className="w-3.5 h-3.5" /> New
          </button>
          <button type="button" onClick={handleSaveSnapshot} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] inline-flex items-center gap-1.5 font-semibold">
            <Save className="w-3.5 h-3.5" /> Save
          </button>
          <button type="button" onClick={handleExportRegister} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] inline-flex items-center gap-1.5 font-semibold">
            <Download className="w-3.5 h-3.5" /> Register (.xlsx)
          </button>
          <button type="button" onClick={() => window.print()} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] inline-flex items-center gap-1.5 font-semibold">
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
          <button type="button" onClick={exportPdf} className="btn-primary px-4 py-1.5 rounded-xl inline-flex items-center gap-1.5 font-bold">
            <Download className="w-3.5 h-3.5" /> Export PDF
          </button>
        </div>
      </div>

      {/* 3-Column Full-Screen Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-[340px_minmax(0,1fr)_310px] gap-4 items-start">
        {/* LEFT COLUMN: Line Items */}
        <div className="space-y-3 p-3.5 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-sm">Line Items</span>
            <label className="flex items-center gap-1.5">
              <span className="opacity-65 text-[11px]">Qty column</span>
              <input
                value={state.qtyLabel}
                onChange={(e) => patch({ qtyLabel: e.target.value })}
                className="w-16 px-2 py-1 rounded-lg border border-[var(--edge)] bg-[var(--surface)] text-center font-semibold"
              />
            </label>
          </div>

          <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
            {state.items.map((it, idx) => {
              const amt = (Number(it.qty) || 0) * (Number(it.price) || 0);
              return (
                <div key={it.id} className="p-3 rounded-xl border border-[var(--edge)] bg-[var(--surface)] space-y-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      value={it.description}
                      onChange={(e) => updateItem(it.id, { description: e.target.value })}
                      placeholder="Item or service description"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] font-semibold"
                    />
                    <button type="button" disabled={idx === 0} onClick={() => moveItem(idx, -1)} title="Move up" className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 opacity-70 hover:opacity-100 disabled:opacity-20 disabled:pointer-events-none">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" disabled={idx === state.items.length - 1} onClick={() => moveItem(idx, 1)} title="Move down" className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 opacity-70 hover:opacity-100 disabled:opacity-20 disabled:pointer-events-none">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => duplicateItem(idx)} title="Duplicate" className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 opacity-70 hover:opacity-100">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => deleteItem(it.id)} title="Remove" className="p-1 rounded hover:bg-rose-500/15 text-rose-500">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-[80px_1fr_auto] gap-2 items-end">
                    <label className="block">
                      <span className="text-[10px] opacity-60 block">{state.qtyLabel}</span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={it.qty}
                        onChange={(e) => updateItem(it.id, { qty: Number(e.target.value) })}
                        className="w-full px-2 py-1 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] opacity-60 block">Price ({sym.trim()})</span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={it.price}
                        onChange={(e) => updateItem(it.id, { price: Number(e.target.value) })}
                        className="w-full px-2 py-1 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] font-mono text-right"
                      />
                    </label>
                    <div className="font-mono font-bold text-right pb-1">{fmt(amt)}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <button type="button" onClick={addItem} className="btn-paper w-full py-2 rounded-xl bg-[var(--surface)] inline-flex items-center justify-center gap-1.5 font-bold">
            <Plus className="w-3.5 h-3.5" /> Add Item
          </button>

          <div className="pt-2 border-t border-[var(--edge)] space-y-1 font-mono">
            <div className="flex justify-between opacity-75"><span>Subtotal</span><span>{fmt(subtotal)}</span></div>
            {state.discountRate > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Discount ({state.discountRate}%)</span><span>-{fmt(discountAmt)}</span>
              </div>
            )}
            <div className="flex justify-between opacity-75"><span>Tax ({state.taxRate}%)</span><span>{fmt(taxAmt)}</span></div>
            <div className="flex justify-between text-sm font-extrabold pt-1 border-t border-[var(--edge)]">
              <span>TOTAL</span><span>{fmt(total)}</span>
            </div>
          </div>
        </div>

        {/* CENTER COLUMN: Live Paper Preview */}
        <div className="rounded-2xl border border-[var(--edge)] bg-[#141311] p-4 sm:p-6 flex justify-center overflow-auto">
          <div
            className="relative w-full max-w-[680px] bg-white text-[#18181b] rounded-md shadow-2xl p-8 sm:p-10 space-y-6"
            style={{
              minHeight: state.paper === 'a4' ? '820px' : '780px',
              borderTop: state.template === 'modern' ? `10px solid ${state.accent}` : undefined,
            }}
          >
            {state.stamp !== 'none' && (
              <div className="pointer-events-none absolute top-24 right-10 -rotate-12 border-4 border-rose-500/60 text-rose-500/60 font-black text-3xl px-4 py-1 tracking-widest rounded-lg uppercase">
                {state.stamp}
              </div>
            )}

            {/* Header */}
            <div className="flex justify-between items-start gap-4 pb-5 border-b-2 border-[#18181b]">
              <div className="flex items-center gap-3">
                {state.logoDataUrl && (
                  <img src={state.logoDataUrl} alt="Logo" className="w-12 h-12 object-contain rounded" />
                )}
                <h2 className="text-3xl font-black tracking-tight">{docTitle}</h2>
              </div>
              <div className="text-right text-xs leading-relaxed">
                <div className="font-bold text-sm">{state.fromName}</div>
                <div className="text-[#52525b] whitespace-pre-line">{state.fromAddress}</div>
              </div>
            </div>

            {/* Parties & Dates */}
            <div className="flex flex-wrap justify-between gap-4 text-xs">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#71717a] mb-1">Bill To</div>
                <div className="font-bold text-sm">{state.toName}</div>
                <div className="text-[#52525b] whitespace-pre-line">{state.toAddress}</div>
              </div>
              <div className="text-right space-y-1 font-mono text-[11px]">
                <div><span className="text-[#71717a]">{docTitle} NO. </span><span className="font-bold">{state.docNo}</span></div>
                <div><span className="text-[#71717a]">DATE </span><span className="font-semibold">{state.date}</span></div>
                <div><span className="text-[#71717a]">DUE DATE </span><span className="font-semibold">{state.dueDate}</span></div>
                {state.poNumber && <div><span className="text-[#71717a]">PO / REF </span><span className="font-semibold">{state.poNumber}</span></div>}
              </div>
            </div>

            {/* Table */}
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr
                  className={
                    state.template === 'classic'
                      ? 'bg-[#09090b] text-white'
                      : 'bg-[#f4f4f5] text-[#18181b] border-y border-[#d4d4d8]'
                  }
                >
                  <th className="text-left py-2 px-3 font-bold uppercase tracking-wider text-[10px]">Description</th>
                  <th className="text-right py-2 px-3 font-bold uppercase tracking-wider text-[10px]">{state.qtyLabel}</th>
                  <th className="text-right py-2 px-3 font-bold uppercase tracking-wider text-[10px]">Price</th>
                  <th className="text-right py-2 px-3 font-bold uppercase tracking-wider text-[10px]">Amount</th>
                </tr>
              </thead>
              <tbody>
                {state.items.map((it) => (
                  <tr key={it.id} className="border-b border-[#e4e4e7]">
                    <td className="py-2.5 px-3 font-medium">{it.description || '—'}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{it.qty}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{fmt(Number(it.price) || 0)}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold">
                      {fmt((Number(it.qty) || 0) * (Number(it.price) || 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Summary */}
            <div className="flex justify-end">
              <div className="w-64 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#52525b]">Subtotal</span>
                  <span className="font-mono">{fmt(subtotal)}</span>
                </div>
                {state.discountRate > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount ({state.discountRate}%)</span>
                    <span className="font-mono">-{fmt(discountAmt)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#52525b]">Tax ({state.taxRate}%)</span>
                  <span className="font-mono">{fmt(taxAmt)}</span>
                </div>
                <div
                  className="flex justify-between items-center px-3 py-2 font-extrabold text-sm border-2 border-[#18181b]"
                  style={{ backgroundColor: state.template === 'minimal' ? '#f4f4f5' : state.accent }}
                >
                  <span>Total</span>
                  <span className="font-mono">{fmt(total)}</span>
                </div>
              </div>
            </div>

            {/* Footer Notes */}
            <div className="pt-4 space-y-3 text-xs text-[#3f3f46]">
              {state.paymentDetails.trim() && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#71717a]">Payment Details</div>
                  <div className="whitespace-pre-line">{state.paymentDetails}</div>
                </div>
              )}
              {state.notes.trim() && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#71717a]">Notes</div>
                  <div className="whitespace-pre-line">{state.notes}</div>
                </div>
              )}
              {state.terms.trim() && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#71717a]">Terms</div>
                  <div className="whitespace-pre-line">{state.terms}</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Document, Look, Parties, Payment */}
        <div className="space-y-3 p-3.5 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)]">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--surface)] border border-[var(--edge)]">
            {([
              ['document', 'Document'],
              ['parties', 'From / To'],
              ['payment', 'Tax / Notes'],
            ] as const).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setInspectorTab(id)}
                className={`py-1.5 rounded-lg font-semibold transition ${
                  inspectorTab === id ? 'bg-[var(--brand-accent)] text-white dark:text-[var(--paper)]' : 'opacity-70 hover:opacity-100'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {inspectorTab === 'document' && (
            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="opacity-70 font-semibold">Document No.</span>
                <input value={state.docNo} onChange={(e) => patch({ docNo: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)] font-mono" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="opacity-70 font-semibold">Date</span>
                  <input type="date" value={state.date} onChange={(e) => patch({ date: e.target.value })} className="w-full px-2 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)]" />
                </label>
                <label className="block space-y-1">
                  <span className="opacity-70 font-semibold">Due Date</span>
                  <input type="date" value={state.dueDate} onChange={(e) => patch({ dueDate: e.target.value })} className="w-full px-2 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)]" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="block space-y-1">
                  <span className="opacity-70 font-semibold block">Currency</span>
                  <CustomSelect
                    size="sm"
                    value={state.currency}
                    onChange={(v) => patch({ currency: v })}
                    aria-label="Invoice Currency"
                    className="w-full"
                    options={Object.entries(CURRENCIES).map(([code, s]) => ({
                      value: code,
                      label: `${code} (${s.trim()})`,
                    }))}
                  />
                </div>
                <div className="block space-y-1">
                  <span className="opacity-70 font-semibold block">Status Stamp</span>
                  <CustomSelect
                    size="sm"
                    value={state.stamp}
                    onChange={(v) => patch({ stamp: v as StampType })}
                    aria-label="Status Stamp"
                    className="w-full"
                    options={['none', 'PAID', 'DRAFT', 'OVERDUE', 'APPROVED', 'VOID'].map((st) => ({
                      value: st,
                      label: st === 'none' ? 'None' : st,
                    }))}
                  />
                </div>
              </div>
              <label className="block space-y-1">
                <span className="opacity-70 font-semibold">Reference / PO No.</span>
                <input value={state.poNumber} placeholder="Optional PO #" onChange={(e) => patch({ poNumber: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)]" />
              </label>

              <div className="pt-2 border-t border-[var(--edge)] space-y-2">
                <span className="font-bold opacity-80 block">Template &amp; Look</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['classic', 'modern', 'minimal'] as const).map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => patch({ template: tpl })}
                      className={`py-1.5 rounded-lg border capitalize font-semibold ${
                        state.template === tpl ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'
                      }`}
                    >
                      {tpl}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="opacity-70 font-semibold">Accent Color</span>
                  <div className="flex items-center gap-2">
                    <input type="color" value={state.accent} onChange={(e) => patch({ accent: e.target.value })} className="w-8 h-7 rounded border border-[var(--edge)] cursor-pointer" />
                    <span className="font-mono text-[11px]">{state.accent}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['letter', 'a4'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => patch({ paper: p })}
                      className={`py-1.5 rounded-lg border uppercase font-semibold ${
                        state.paper === p ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <label className="btn-paper flex-1 py-1.5 px-3 rounded-lg bg-[var(--surface)] cursor-pointer inline-flex items-center justify-center gap-1.5 font-semibold">
                    <ImagePlus className="w-3.5 h-3.5" /> {state.logoDataUrl ? 'Change Logo' : 'Add Logo'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleLogoUpload(e.target.files[0])} />
                  </label>
                  {state.logoDataUrl && (
                    <button type="button" onClick={() => patch({ logoDataUrl: '' })} className="p-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)] text-rose-500">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {inspectorTab === 'parties' && (
            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="opacity-70 font-semibold">From (Your Studio / Name)</span>
                <input value={state.fromName} onChange={(e) => patch({ fromName: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)] font-semibold" />
              </label>
              <label className="block space-y-1">
                <span className="opacity-70 font-semibold">From Address &amp; Contact</span>
                <textarea rows={3} value={state.fromAddress} onChange={(e) => patch({ fromAddress: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)]" />
              </label>
              <label className="block space-y-1 pt-2 border-t border-[var(--edge)]">
                <span className="opacity-70 font-semibold">Bill To (Client Name)</span>
                <input value={state.toName} onChange={(e) => patch({ toName: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)] font-semibold" />
              </label>
              <label className="block space-y-1">
                <span className="opacity-70 font-semibold">Client Address</span>
                <textarea rows={3} value={state.toAddress} onChange={(e) => patch({ toAddress: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)]" />
              </label>
            </div>
          )}

          {inspectorTab === 'payment' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="opacity-70 font-semibold">Tax Rate (%)</span>
                  <input type="number" min={0} step="any" value={state.taxRate} onChange={(e) => patch({ taxRate: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)] font-mono" />
                </label>
                <label className="block space-y-1">
                  <span className="opacity-70 font-semibold">Discount (%)</span>
                  <input type="number" min={0} max={100} step="any" value={state.discountRate} onChange={(e) => patch({ discountRate: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)] font-mono" />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="opacity-70 font-semibold">Payment Details</span>
                <textarea rows={3} value={state.paymentDetails} onChange={(e) => patch({ paymentDetails: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)]" />
              </label>
              <label className="block space-y-1">
                <span className="opacity-70 font-semibold">Notes</span>
                <textarea rows={2} value={state.notes} onChange={(e) => patch({ notes: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)]" />
              </label>
              <label className="block space-y-1">
                <span className="opacity-70 font-semibold">Terms</span>
                <textarea rows={2} value={state.terms} onChange={(e) => patch({ terms: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)]" />
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
