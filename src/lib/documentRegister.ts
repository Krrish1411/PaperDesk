import * as XLSX from 'xlsx';

export type DocRecordType = 'quote' | 'invoice' | 'receipt' | 'credit-note' | 'packing-slip';

export interface DocLineItem {
  description: string;
  qty: number;
  rate: number;
}

export interface DocumentRecord {
  id: string;
  type: DocRecordType;
  number: string;
  date: string;
  clientName: string;
  clientGstin: string;
  currency: string;
  gstPct: number;
  subtotal: number;
  gstAmount: number;
  total: number;
  notes: string;
  items: DocLineItem[];
  sourceId?: string;
}

export const DOCUMENT_REGISTER_KEY = 'paperdesk_document_register_v1';

export function loadDocumentRegister(): DocumentRecord[] {
  try {
    const raw = localStorage.getItem(DOCUMENT_REGISTER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DocumentRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveDocumentRegister(records: DocumentRecord[]): void {
  try {
    localStorage.setItem(DOCUMENT_REGISTER_KEY, JSON.stringify(records));
  } catch {
    // ignore
  }
}

export function addDocumentRecord(record: DocumentRecord): DocumentRecord[] {
  const existing = loadDocumentRegister().filter((r) => r.id !== record.id);
  const next = [record, ...existing];
  saveDocumentRegister(next);
  return next;
}

/**
 * One-click conversion across the documents chain: Quote -> Invoice -> Receipt.
 */
export function convertDocumentRecord(
  source: DocumentRecord,
  targetType: DocRecordType
): DocumentRecord {
  const prefix =
    targetType === 'invoice'
      ? 'INV'
      : targetType === 'receipt'
      ? 'RCP'
      : targetType === 'credit-note'
      ? 'CN'
      : targetType === 'packing-slip'
      ? 'PS'
      : 'QT';
  const suffix = String(Date.now()).slice(-4);
  return {
    ...source,
    id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: targetType,
    number: `${prefix}-${suffix}`,
    date: new Date().toISOString().slice(0, 10),
    sourceId: source.id,
  };
}

export function exportRegisterToExcelBytes(records: DocumentRecord[]): Uint8Array {
  const rows = records.map((r) => ({
    Type: r.type.toUpperCase(),
    Number: r.number,
    Date: r.date,
    Client: r.clientName,
    GSTIN: r.clientGstin,
    Currency: r.currency,
    Subtotal: r.subtotal,
    'GST %': r.gstPct,
    'GST Amount': r.gstAmount,
    Total: r.total,
    Notes: r.notes,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Register');
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
}
