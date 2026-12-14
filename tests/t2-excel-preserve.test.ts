import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as XLSX from 'xlsx';
import { applyEditsToWorkbookBytes, loadWorkbookWithPreservation } from '../src/lib/excelPreserveEngine';

describe('T2: Excel load & save preserves formulas, number types, dates, and all sheets', () => {
  it('loads sample.xlsx with =B2*5, edits another cell, saves, and keeps formula & number types intact', () => {
    const raw = new Uint8Array(readFileSync(join(process.cwd(), 'tests/fixtures/sample.xlsx')));
    const { workbook, sheets, warning } = loadWorkbookWithPreservation(raw);

    expect(warning).toBeTruthy();
    expect(sheets[0].rows[1][2]).toBe('=B2*5');

    const initialCopy = sheets.map((s) => ({
      name: s.name,
      rows: s.rows.map((r) => [...r]),
    }));

    // Edit another cell (A2) and add numeric value in D2
    sheets[0].rows[1][0] = 'Updated Widget';
    sheets[0].rows[1][3] = '999';

    const savedBytes = applyEditsToWorkbookBytes(workbook, initialCopy, sheets);
    const reloaded = XLSX.read(savedBytes, { type: 'array', cellDates: true, cellFormula: true });
    const ws = reloaded.Sheets['Sheet1'];

    expect(ws['A2']?.v).toBe('Updated Widget');
    expect(ws['B2']?.t).toBe('n');
    expect(ws['B2']?.v).toBe(10);
    expect(ws['C2']?.f).toBe('B2*5');
    expect(ws['D2']?.t).toBe('n');
    expect(ws['D2']?.v).toBe(999);
  });

  it('preserves multi-sheet workbooks and date cells on round-trip', () => {
    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.aoa_to_sheet([
      ['Date', 'Amount', 'Formula'],
      [new Date('2026-12-14T00:00:00Z'), 250, { t: 'n', f: 'B2*2', v: 500 }],
    ]);
    const ws2 = XLSX.utils.aoa_to_sheet([['Notes'], ['Keep Sheet 2']]);
    XLSX.utils.book_append_sheet(wb, ws1, 'Sales');
    XLSX.utils.book_append_sheet(wb, ws2, 'Summary');
    const bytes = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx', cellDates: true }) as ArrayBuffer);

    const { workbook, sheets } = loadWorkbookWithPreservation(bytes);
    const initialCopy = sheets.map((s) => ({ name: s.name, rows: s.rows.map((r) => [...r]) }));

    sheets[1].rows[1][0] = 'Updated Summary';
    const out = applyEditsToWorkbookBytes(workbook, initialCopy, sheets);
    const check = XLSX.read(out, { type: 'array', cellDates: true, cellFormula: true });

    expect(check.SheetNames).toEqual(['Sales', 'Summary']);
    expect(check.Sheets['Sales']['A2']?.t).toBe('d');
    expect(check.Sheets['Sales']['B2']?.t).toBe('n');
    expect(check.Sheets['Sales']['B2']?.v).toBe(250);
    expect(check.Sheets['Sales']['C2']?.f).toBe('B2*2');
    expect(check.Sheets['Summary']['A2']?.v).toBe('Updated Summary');
  });
});
