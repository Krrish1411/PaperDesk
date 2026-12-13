import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { ALL_TOOLS } from '../src/tools/registry';
import { getToolContract, getNextToolsFor, detectFileDataKind } from '../src/lib/toolContracts';
import { enforceTraySizeLimit, makeTrayItemFromFile } from '../src/lib/fileTrayStore';
import { convertDocumentRecord, exportRegisterToExcelBytes } from '../src/lib/documentRegister';
import { createBackupPayload, parseBackupPayload, restoreBackupPayload } from '../src/lib/backupManager';
import { WORKFLOWS } from '../src/components/WorkflowsPage';

describe('Phase 2: Tool contracts, File Tray, Workflows, Documents & Backup', () => {
  it('assigns non-empty accepts/produces contracts to every tool in ALL_TOOLS', () => {
    expect(ALL_TOOLS.length).toBeGreaterThan(150);
    for (const tool of ALL_TOOLS) {
      const c = getToolContract(tool);
      expect(c.accepts.length).toBeGreaterThan(0);
      expect(c.produces.length).toBeGreaterThan(0);
    }
    const { primary } = getNextToolsFor(ALL_TOOLS.find((t) => t.id === 'pdf-merge')!, ALL_TOOLS, 3);
    expect(primary.length).toBe(3);
    expect(detectFileDataKind({ name: 'report.pdf', type: 'application/pdf' })).toBe('pdf');
    expect(detectFileDataKind({ name: 'photo.heic', type: '' })).toBe('image');
  });

  it('verifies every toolId referenced in WORKFLOWS exists in ALL_TOOLS (including video-to-gif)', () => {
    const ids = new Set(ALL_TOOLS.map((t) => t.id));
    for (const wf of WORKFLOWS) {
      for (const step of wf.steps) {
        expect(ids.has(step.toolId), `Missing toolId "${step.toolId}" in workflow "${wf.title}"`).toBe(true);
      }
    }
  });

  it('evicts oldest File Tray items when exceeding maxTotalMb', () => {
    const oldItem = {
      ...makeTrayItemFromFile(new Blob([new Uint8Array(6 * 1024 * 1024)]), 'old.pdf'),
      createdAt: 1000,
    };
    const newItem = {
      ...makeTrayItemFromFile(new Blob([new Uint8Array(6 * 1024 * 1024)]), 'new.pdf'),
      createdAt: 2000,
    };
    const { kept, evicted } = enforceTraySizeLimit([oldItem, newItem], 10);
    expect(kept.map((x) => x.name)).toEqual(['new.pdf']);
    expect(evicted.map((x) => x.name)).toEqual(['old.pdf']);
  });

  it('chains Quote -> Invoice -> Receipt and exports register to valid XLSX', () => {
    const quote = {
      id: 'q1',
      type: 'quote' as const,
      number: 'QT-101',
      date: '2026-12-13',
      clientName: 'Acme Pvt Ltd',
      clientGstin: '24ABCDE1234F1Z5',
      currency: '₹',
      gstPct: 18,
      subtotal: 10000,
      gstAmount: 1800,
      total: 11800,
      notes: 'Valid 15 days',
      items: [{ description: 'Audit', qty: 1, rate: 10000 }],
    };
    const inv = convertDocumentRecord(quote, 'invoice');
    expect(inv.type).toBe('invoice');
    expect(inv.sourceId).toBe('q1');
    const rcp = convertDocumentRecord(inv, 'receipt');
    expect(rcp.type).toBe('receipt');
    expect(rcp.sourceId).toBe(inv.id);

    const xlsxBytes = exportRegisterToExcelBytes([quote, inv, rcp]);
    const wb = XLSX.read(xlsxBytes, { type: 'array' });
    expect(wb.SheetNames).toContain('Register');
    const rows = XLSX.utils.sheet_to_json(wb.Sheets['Register']);
    expect(rows.length).toBe(3);
  });

  it('exports, parses, and restores PaperDesk backup JSON safely', () => {
    const mem = new Map<string, string>([
      ['paperdesk_theme', 'dark'],
      ['paperdesk_my_details_v1', '{"businessName":"PaperDesk Demo"}'],
      ['unrelated_key', 'ignore-me'],
    ]);
    const mockStorage = {
      get length() { return mem.size; },
      key: (i: number) => Array.from(mem.keys())[i] ?? null,
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => { mem.set(k, v); },
      removeItem: (k: string) => { mem.delete(k); },
      clear: () => mem.clear(),
    } as Storage;

    const payload = createBackupPayload(mockStorage);
    expect(Object.keys(payload.entries)).toEqual(['paperdesk_theme', 'paperdesk_my_details_v1']);
    const parsed = parseBackupPayload(JSON.stringify(payload));
    mem.clear();
    const restored = restoreBackupPayload(parsed, mockStorage);
    expect(restored).toBe(2);
    expect(mem.get('paperdesk_theme')).toBe('dark');
  });
});
