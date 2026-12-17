import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  ReceiptText,
  RotateCcw,
  Save,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { CustomSelect } from '../components/CustomSelect';
import { ToolSectionCard } from '../components/ToolWorkspace';
import {
  buildGstInvoicePdfBytes,
  buildUpiUri,
  computeGstInvoice,
  extractStateCodeFromGstin,
  getStateName,
  GST_RATES,
  GST_UNITS,
  GstInvoiceData,
  GstInvoiceKind,
  GstLineItem,
  INDIAN_STATES,
  validateGstin,
} from '../lib/gstInvoiceEngine';
import { formatINR } from '../lib/indiaFormat';
import { loadMyDetails } from '../lib/myDetailsStore';
import {
  addDocumentRecord,
  exportRegisterToExcelBytes,
  loadDocumentRegister,
} from '../lib/documentRegister';
import { publishOutput } from '../lib/publishOutput';
import { notifyToast } from '../context/ToastContext';

const DRAFT_KEY = 'paperdesk_gst_invoice_v1';

function createInitialInvoice(): GstInvoiceData {
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);
  const my = typeof window !== 'undefined' ? loadMyDetails() : null;
  const sellerState = my?.gstin ? extractStateCodeFromGstin(my.gstin) || '27' : '27';

  return {
    invoiceKind: 'TAX INVOICE',
    invoiceNumber: `GST/${new Date().getFullYear().toString().slice(-2)}-${(new Date().getFullYear() + 1).toString().slice(-2)}/001`,
    invoiceDate: today,
    dueDate: due,
    reverseCharge: false,
    roundOffEnabled: true,
    sellerName: my?.businessName || 'Your Business Enterprises',
    sellerGstin: my?.gstin || '',
    sellerStateCode: sellerState,
    sellerAddress: my?.address || 'Mumbai, Maharashtra',
    sellerPhone: my?.phone || '',
    sellerEmail: my?.email || '',
    buyerName: 'Client Pvt. Ltd.',
    buyerGstin: '',
    buyerAddress: 'Bengaluru, Karnataka',
    placeOfSupplyCode: sellerState,
    items: [
      {
        id: 'item-1',
        description: 'Consulting / Professional Services',
        hsn: '998314',
        qty: 1,
        unit: 'JOB',
        rate: 25000,
        discountPct: 0,
        gstRate: 18,
      },
    ],
    bankName: '',
    bankAccount: '',
    bankIfsc: '',
    upiId: my?.bankUpiText?.includes('@') ? my.bankUpiText.trim() : '',
    terms: 'Payment due within 14 days. Subject to local jurisdiction.',
    authorizedSignatory: 'Authorized Signatory',
  };
}

export function GstInvoiceTool() {
  const [data, setData] = useState<GstInvoiceData>(() => {
    if (typeof window === 'undefined') return createInitialInvoice();
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        return { ...createInitialInvoice(), ...JSON.parse(saved) };
      }
    } catch {
      // ignore corrupt draft
    }
    return createInitialInvoice();
  });

  const [upiQrPreview, setUpiQrPreview] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [registerCount, setRegisterCount] = useState<number>(() =>
    typeof window !== 'undefined' ? loadDocumentRegister().length : 0
  );

  const savedClients = useMemo(
    () => (typeof window !== 'undefined' ? loadMyDetails().clients : []),
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota
    }
  }, [data]);

  const calc = useMemo(() => computeGstInvoice(data), [data]);
  const sellerGstinStatus = useMemo(() => validateGstin(data.sellerGstin), [data.sellerGstin]);
  const buyerGstinStatus = useMemo(() => validateGstin(data.buyerGstin), [data.buyerGstin]);

  useEffect(() => {
    let active = true;
    const upi = data.upiId.trim();
    if (!upi || calc.grandTotal <= 0) {
      setUpiQrPreview('');
      return;
    }
    const uri = buildUpiUri(upi, data.sellerName, calc.grandTotal, data.invoiceNumber);
    QRCode.toDataURL(uri, { width: 120, margin: 1 })
      .then((url) => {
        if (active) setUpiQrPreview(url);
      })
      .catch(() => {
        if (active) setUpiQrPreview('');
      });
    return () => {
      active = false;
    };
  }, [data.upiId, data.sellerName, data.invoiceNumber, calc.grandTotal]);

  const stateOptions = useMemo(
    () => INDIAN_STATES.map((s) => ({ value: s.code, label: `${s.code} — ${s.name}` })),
    []
  );

  const updateField = <K extends keyof GstInvoiceData>(key: K, value: GstInvoiceData[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSellerGstinChange = (raw: string) => {
    const upper = raw.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15);
    const detected = extractStateCodeFromGstin(upper);
    setData((prev) => ({
      ...prev,
      sellerGstin: upper,
      sellerStateCode: detected || prev.sellerStateCode,
    }));
  };

  const handleBuyerGstinChange = (raw: string) => {
    const upper = raw.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15);
    const detected = extractStateCodeFromGstin(upper);
    setData((prev) => ({
      ...prev,
      buyerGstin: upper,
      placeOfSupplyCode: detected || prev.placeOfSupplyCode,
    }));
  };

  const addItem = () => {
    setData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          description: '',
          hsn: '',
          qty: 1,
          unit: 'NOS',
          rate: 0,
          discountPct: 0,
          gstRate: 18,
        },
      ],
    }));
  };

  const updateItem = <K extends keyof GstLineItem>(id: string, key: K, value: GstLineItem[K]) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, [key]: value } : item)),
    }));
  };

  const removeItem = (id: string) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((i) => i.id !== id) : prev.items,
    }));
  };

  const handleDownloadPdf = async () => {
    setBusy(true);
    try {
      const bytes = await buildGstInvoicePdfBytes(data);
      const safeNum = (data.invoiceNumber || 'GST-Invoice').replace(/[^a-zA-Z0-9_-]/g, '_');
      publishOutput(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), `${safeNum}.pdf`, 'gst-invoice');
    } catch (e) {
      notifyToast('PDF export failed', {
        description: e instanceof Error ? e.message : 'Unable to generate invoice PDF.',
        tone: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveToRegister = () => {
    const avgRate =
      calc.totalTaxable > 0 ? Math.round((calc.totalTax / calc.totalTaxable) * 1000) / 10 : 0;
    const updated = addDocumentRecord({
      id: `gst-${data.invoiceNumber}-${data.invoiceDate}`,
      type: 'invoice',
      number: data.invoiceNumber || 'GST-001',
      date: data.invoiceDate,
      clientName: data.buyerName || 'Customer',
      clientGstin: data.buyerGstin,
      currency: '₹',
      gstPct: avgRate,
      subtotal: calc.totalTaxable,
      gstAmount: calc.totalTax,
      total: calc.grandTotal,
      notes: `${data.invoiceKind} • ${calc.isInterState ? 'IGST' : 'CGST+SGST'} • POS ${data.placeOfSupplyCode}`,
      items: data.items.map((i) => ({
        description: i.description || 'Item',
        qty: i.qty,
        rate: i.rate,
      })),
    });
    setRegisterCount(updated.length);
    notifyToast('Saved to Document Register', {
      description: `${data.invoiceNumber} (${formatINR(calc.grandTotal)}) recorded locally.`,
      tone: 'success',
    });
  };

  const handleExportRegister = () => {
    const records = loadDocumentRegister();
    if (records.length === 0) {
      notifyToast('Register is empty', {
        description: 'Save at least one invoice to export your Excel register.',
        tone: 'info',
      });
      return;
    }
    const bytes = exportRegisterToExcelBytes(records);
    publishOutput(
      new Blob([new Uint8Array(bytes)], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      `gst_invoice_register_${new Date().toISOString().slice(0, 10)}.xlsx`,
      'gst-invoice'
    );
  };

  const handleReset = () => {
    const fresh = createInitialInvoice();
    setData(fresh);
    notifyToast('Invoice draft reset', { tone: 'info' });
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--edge)] bg-[var(--surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
            <ReceiptText className="w-3.5 h-3.5" />
            {calc.isTaxExemptKind
              ? 'Bill of Supply (0% Tax)'
              : calc.isInterState
              ? 'Inter-State · IGST Auto-Applied'
              : 'Intra-State · CGST + SGST Split'}
          </span>
          <span className="text-xs opacity-65">
            Seller: <strong>{data.sellerStateCode}</strong> → POS: <strong>{data.placeOfSupplyCode}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--edge)] text-xs font-medium hover:bg-[var(--paper-2)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            type="button"
            onClick={handleSaveToRegister}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--edge-strong)] text-xs font-semibold hover:bg-[var(--paper-2)] transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save to Register ({registerCount})
          </button>
          <button
            type="button"
            onClick={handleExportRegister}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--edge)] text-xs font-medium hover:bg-[var(--paper-2)] transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Register Excel
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--brand-accent)] text-white text-xs font-bold hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            {busy ? 'Building PDF…' : 'Download GST PDF'}
          </button>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Structured Form */}
        <div className="xl:col-span-7 space-y-4">
          {/* Document Meta */}
          <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider opacity-65">Invoice Header</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold opacity-70 mb-1">Invoice Type</label>
                <CustomSelect
                  value={data.invoiceKind}
                  onChange={(val) => updateField('invoiceKind', val as GstInvoiceKind)}
                  options={[
                    { value: 'TAX INVOICE', label: 'Tax Invoice (GST)' },
                    { value: 'BILL OF SUPPLY', label: 'Bill of Supply (Exempt)' },
                    { value: 'EXPORT INVOICE', label: 'Export Invoice (IGST)' },
                  ]}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold opacity-70 mb-1">Invoice Number</label>
                <input
                  type="text"
                  value={data.invoiceNumber}
                  onChange={(e) => updateField('invoiceNumber', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold opacity-70 mb-1">Place of Supply</label>
                <CustomSelect
                  value={data.placeOfSupplyCode}
                  onChange={(val) => updateField('placeOfSupplyCode', val)}
                  options={stateOptions}
                  searchable
                  aria-label="Place of Supply"
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold opacity-70 mb-1">Invoice Date</label>
                <input
                  type="date"
                  value={data.invoiceDate}
                  onChange={(e) => updateField('invoiceDate', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold opacity-70 mb-1">Due Date</label>
                <input
                  type="date"
                  value={data.dueDate}
                  onChange={(e) => updateField('dueDate', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs"
                />
              </div>
              <div className="flex items-center gap-4 py-2">
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.reverseCharge}
                    onChange={(e) => updateField('reverseCharge', e.target.checked)}
                    className="rounded accent-[var(--brand-accent)]"
                  />
                  Reverse Charge
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data.roundOffEnabled}
                    onChange={(e) => updateField('roundOffEnabled', e.target.checked)}
                    className="rounded accent-[var(--brand-accent)]"
                  />
                  Round Off
                </label>
              </div>
            </div>
          </div>

          {/* Seller & Buyer Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider opacity-65">Seller (Your Business)</h3>
              <input
                type="text"
                placeholder="Business Legal Name"
                value={data.sellerName}
                onChange={(e) => updateField('sellerName', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-medium"
              />
              <div>
                <input
                  type="text"
                  placeholder="15-digit Seller GSTIN (e.g. 27ABCDE1234F1Z5)"
                  value={data.sellerGstin}
                  onChange={(e) => handleSellerGstinChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono uppercase"
                />
                <div className="mt-1 flex items-center gap-1 text-[10px]">
                  {sellerGstinStatus.valid ? (
                    <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
                  )}
                  <span className={sellerGstinStatus.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                    {sellerGstinStatus.message}
                  </span>
                </div>
              </div>
              <CustomSelect
                value={data.sellerStateCode}
                onChange={(val) => updateField('sellerStateCode', val)}
                options={stateOptions}
                searchable
                aria-label="Seller state"
                className="w-full"
              />
              <textarea
                rows={2}
                placeholder="Seller Address"
                value={data.sellerAddress}
                onChange={(e) => updateField('sellerAddress', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs resize-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Phone"
                  value={data.sellerPhone}
                  onChange={(e) => updateField('sellerPhone', e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] text-xs"
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={data.sellerEmail}
                  onChange={(e) => updateField('sellerEmail', e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] text-xs"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider opacity-65">Buyer (Bill To)</h3>
                {savedClients.length > 0 && (
                  <CustomSelect
                    value=""
                    placeholder="Pick saved client…"
                    size="sm"
                    onChange={(clientId) => {
                      const c = savedClients.find((x) => x.id === clientId);
                      if (!c) return;
                      const pos = extractStateCodeFromGstin(c.gstin);
                      setData((prev) => ({
                        ...prev,
                        buyerName: c.name,
                        buyerGstin: c.gstin.toUpperCase(),
                        buyerAddress: c.address,
                        placeOfSupplyCode: pos || prev.placeOfSupplyCode,
                      }));
                    }}
                    options={savedClients.map((c) => ({ value: c.id, label: c.name }))}
                    className="w-40"
                  />
                )}
              </div>
              <input
                type="text"
                placeholder="Buyer / Company Name"
                value={data.buyerName}
                onChange={(e) => updateField('buyerName', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-medium"
              />
              <div>
                <input
                  type="text"
                  placeholder="15-digit Buyer GSTIN (leave blank for B2C)"
                  value={data.buyerGstin}
                  onChange={(e) => handleBuyerGstinChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono uppercase"
                />
                <div className="mt-1 flex items-center gap-1 text-[10px]">
                  {buyerGstinStatus.valid ? (
                    <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
                  )}
                  <span className={buyerGstinStatus.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                    {buyerGstinStatus.message}
                  </span>
                </div>
              </div>
              <textarea
                rows={3}
                placeholder="Buyer Billing Address"
                value={data.buyerAddress}
                onChange={(e) => updateField('buyerAddress', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs resize-none"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider opacity-65">
                Line Items &amp; HSN / SAC Codes
              </h3>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--brand-accent)]/35 bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] text-xs font-semibold hover:bg-[var(--brand-accent)]/25 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item
              </button>
            </div>

            <div className="space-y-2.5">
              {data.items.map((item, idx) => {
                const lineCalc = calc.lines[idx];
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold opacity-50 w-5">#{idx + 1}</span>
                      <input
                        type="text"
                        placeholder="Item / Service Description"
                        value={item.description}
                        onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] text-xs"
                      />
                      <input
                        type="text"
                        placeholder="HSN / SAC"
                        value={item.hsn}
                        onChange={(e) => updateItem(item.id, 'hsn', e.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 8))}
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        disabled={data.items.length <= 1}
                        aria-label="Remove item"
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                      <div>
                        <label className="block text-[10px] opacity-60 mb-0.5">Qty</label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={item.qty}
                          onChange={(e) => updateItem(item.id, 'qty', Number(e.target.value) || 0)}
                          className="w-full px-2 py-1.5 rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] opacity-60 mb-0.5">Unit</label>
                        <CustomSelect
                          size="sm"
                          value={item.unit}
                          onChange={(val) => updateItem(item.id, 'unit', val)}
                          options={GST_UNITS.map((u) => ({ value: u, label: u }))}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] opacity-60 mb-0.5">Rate (₹)</label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={item.rate}
                          onChange={(e) => updateItem(item.id, 'rate', Number(e.target.value) || 0)}
                          className="w-full px-2 py-1.5 rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] opacity-60 mb-0.5">Disc %</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          value={item.discountPct}
                          onChange={(e) => updateItem(item.id, 'discountPct', Number(e.target.value) || 0)}
                          className="w-full px-2 py-1.5 rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] opacity-60 mb-0.5">GST %</label>
                        <CustomSelect
                          size="sm"
                          disabled={calc.isTaxExemptKind}
                          value={String(item.gstRate)}
                          onChange={(val) => updateItem(item.id, 'gstRate', Number(val))}
                          options={GST_RATES.map((r) => ({ value: String(r), label: `${r}%` }))}
                          className="w-full"
                        />
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] opacity-60">Line Total</div>
                        <div className="text-xs font-bold font-mono">
                          {formatINR(lineCalc?.lineTotal ?? 0)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bank, UPI QR & Terms */}
          <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider opacity-65">
              Payment, UPI QR &amp; Signatory
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Bank Name (e.g. HDFC Bank)"
                value={data.bankName}
                onChange={(e) => updateField('bankName', e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs"
              />
              <input
                type="text"
                placeholder="Account Number"
                value={data.bankAccount}
                onChange={(e) => updateField('bankAccount', e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
              />
              <input
                type="text"
                placeholder="IFSC Code"
                value={data.bankIfsc}
                onChange={(e) => updateField('bankIfsc', e.target.value.toUpperCase())}
                className="px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono uppercase"
              />
              <input
                type="text"
                placeholder="UPI ID for instant Pay QR (e.g. name@okaxis)"
                value={data.upiId}
                onChange={(e) => updateField('upiId', e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper-2)] text-xs font-mono"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Terms & Declaration"
                value={data.terms}
                onChange={(e) => updateField('terms', e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] text-xs"
              />
              <input
                type="text"
                placeholder="Authorized Signatory Label"
                value={data.authorizedSignatory}
                onChange={(e) => updateField('authorizedSignatory', e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] text-xs"
              />
            </div>
          </div>
        </div>

        {/* Right: Live A4 Paper Preview */}
        <div className="xl:col-span-5 xl:sticky xl:top-20">
          <div className="rounded-2xl border border-[var(--edge)] bg-[var(--surface)] text-[var(--ink)] shadow-lg overflow-hidden">
            {/* Invoice Top Bar */}
            <div className="bg-[var(--ink)] text-[var(--paper)] px-5 py-3 flex items-center justify-between">
              <span className="text-sm font-bold tracking-wide">{data.invoiceKind}</span>
              <span className="text-[11px] opacity-75">
                {calc.isTaxExemptKind ? 'Exempt Supply' : calc.isInterState ? 'IGST' : 'CGST + SGST'}
              </span>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Seller & Meta */}
              <div className="flex flex-wrap justify-between gap-3 pb-3 border-b border-[var(--edge)]">
                <div className="space-y-0.5 max-w-[55%]">
                  <div className="font-bold text-sm text-[var(--ink)]">{data.sellerName || 'Seller Name'}</div>
                  {data.sellerGstin && (
                    <div className="font-mono text-[11px] font-semibold text-[var(--ink-2)]">
                      GSTIN: {data.sellerGstin}
                    </div>
                  )}
                  <div className="text-[11px] text-[var(--ink-2)]">
                    State: {data.sellerStateCode} - {getStateName(data.sellerStateCode)}
                  </div>
                  {data.sellerAddress && (
                    <div className="text-[11px] text-[var(--ink-2)] opacity-85">{data.sellerAddress}</div>
                  )}
                </div>
                <div className="text-right space-y-0.5 text-[11px]">
                  <div>
                    <span className="text-[var(--ink-2)]">No:</span>{' '}
                    <strong className="font-mono">{data.invoiceNumber}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--ink-2)]">Date:</span> {data.invoiceDate}
                  </div>
                  <div>
                    <span className="text-[var(--ink-2)]">POS:</span> {data.placeOfSupplyCode} -{' '}
                    {getStateName(data.placeOfSupplyCode)}
                  </div>
                  <div>
                    <span className="text-[var(--ink-2)]">RCM:</span> {data.reverseCharge ? 'Yes' : 'No'}
                  </div>
                </div>
              </div>

              {/* Bill To */}
              <ToolSectionCard muted className="rounded-lg px-3 py-2 space-y-0.5">
                <div className="text-[10px] font-bold uppercase text-[var(--ink-3)]">Bill To</div>
                <div className="font-bold text-[var(--ink)]">{data.buyerName || 'Customer Name'}</div>
                <div className="text-[11px] text-[var(--ink-2)]">
                  {data.buyerGstin ? `GSTIN: ${data.buyerGstin}` : 'Unregistered Buyer'}
                </div>
                {data.buyerAddress && <div className="text-[11px] text-[var(--ink-2)] opacity-85">{data.buyerAddress}</div>}
              </ToolSectionCard>

              {/* Items Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-[var(--paper-2)] text-[var(--ink-2)] border-y border-[var(--edge)]">
                      <th className="py-1.5 px-1.5 text-left">Item</th>
                      <th className="py-1.5 px-1 text-center">HSN</th>
                      <th className="py-1.5 px-1 text-right">Taxable</th>
                      <th className="py-1.5 px-1 text-right">Tax</th>
                      <th className="py-1.5 px-1.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--edge)]">
                    {calc.lines.map((line) => (
                      <tr key={line.id}>
                        <td className="py-1.5 px-1.5">
                          <div className="font-medium text-[var(--ink)]">{line.description || '—'}</div>
                          <div className="text-[10px] text-[var(--ink-2)]">
                            {line.qty} {line.unit} × {formatINR(line.rate)}
                            {line.discountPct > 0 ? ` (-${line.discountPct}%)` : ''}
                          </div>
                        </td>
                        <td className="py-1.5 px-1 text-center font-mono text-[10px] text-[var(--ink-2)]">
                          {line.hsn || '—'}
                        </td>
                        <td className="py-1.5 px-1 text-right font-mono">{formatINR(line.taxableValue)}</td>
                        <td className="py-1.5 px-1 text-right font-mono text-[10px] text-[var(--ink-2)]">
                          {calc.isInterState
                            ? `IGST ${line.igstRate}%`
                            : `C+S ${line.gstRate}%`}
                        </td>
                        <td className="py-1.5 px-1.5 text-right font-mono font-semibold">
                          {formatINR(line.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="border-t border-[var(--edge)] pt-2.5 space-y-1 text-[11px]">
                <div className="flex justify-between text-[var(--ink-2)]">
                  <span>Taxable Subtotal</span>
                  <span className="font-mono">{formatINR(calc.totalTaxable)}</span>
                </div>
                {calc.isInterState ? (
                  <div className="flex justify-between text-[var(--ink-2)]">
                    <span>IGST</span>
                    <span className="font-mono">{formatINR(calc.totalIgst)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-[var(--ink-2)]">
                      <span>CGST</span>
                      <span className="font-mono">{formatINR(calc.totalCgst)}</span>
                    </div>
                    <div className="flex justify-between text-[var(--ink-2)]">
                      <span>SGST</span>
                      <span className="font-mono">{formatINR(calc.totalSgst)}</span>
                    </div>
                  </>
                )}
                {data.roundOffEnabled && calc.roundOff !== 0 && (
                  <div className="flex justify-between text-[var(--ink-2)]">
                    <span>Round Off</span>
                    <span className="font-mono">
                      {calc.roundOff >= 0 ? '+' : ''}
                      {calc.roundOff.toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center bg-[var(--ink)] text-[var(--paper)] px-3 py-2 rounded-lg font-bold text-xs mt-1.5">
                  <span>Grand Total</span>
                  <span className="font-mono text-sm">{formatINR(calc.grandTotal)}</span>
                </div>
              </div>

              <div className="rounded-lg bg-[var(--paper-2)] border border-[var(--edge)] px-3 py-2 text-[11px]">
                <span className="text-[10px] uppercase font-bold text-[var(--ink-3)] block">Amount in Words</span>
                <span className="font-semibold text-[var(--ink)]">{calc.amountInWords}</span>
              </div>

              {/* HSN Summary */}
              {!calc.isTaxExemptKind && calc.hsnSummary.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase text-[var(--ink-3)]">HSN / SAC Summary</div>
                  <div className="grid grid-cols-4 text-[10px] font-semibold bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-1 rounded">
                    <span>HSN</span>
                    <span className="text-right">Taxable</span>
                    <span className="text-right">Rate</span>
                    <span className="text-right">Total Tax</span>
                  </div>
                  {calc.hsnSummary.map((row) => (
                    <div
                      key={`${row.hsn}-${row.gstRate}`}
                      className="grid grid-cols-4 text-[10px] px-2 py-0.5 font-mono text-[var(--ink-2)]"
                    >
                      <span>{row.hsn}</span>
                      <span className="text-right">{formatINR(row.taxableValue)}</span>
                      <span className="text-right">{row.gstRate}%</span>
                      <span className="text-right">{formatINR(row.totalTax)}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* UPI QR + Signatory */}
              <div className="flex items-end justify-between pt-2 border-t border-[var(--edge)] gap-3">
                <div className="text-[10px] text-[var(--ink-2)] space-y-0.5">
                  {data.bankName && <div>Bank: {data.bankName}</div>}
                  {data.bankAccount && <div className="font-mono">A/C: {data.bankAccount}</div>}
                  {data.bankIfsc && <div className="font-mono">IFSC: {data.bankIfsc}</div>}
                  {data.upiId && <div className="font-mono">UPI: {data.upiId}</div>}
                </div>
                {upiQrPreview && (
                  <div className="text-center shrink-0">
                    <img
                      src={upiQrPreview}
                      alt="UPI Payment QR"
                      className="w-16 h-16 border border-[var(--edge)] bg-white rounded p-0.5"
                    />
                    <div className="text-[9px] font-semibold text-[var(--ink-2)] mt-0.5">Scan to Pay</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default GstInvoiceTool;

