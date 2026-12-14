import * as XLSX from 'xlsx';

export interface SheetTabData {
  name: string;
  rows: string[][];
}

export interface LoadedWorkbookResult {
  workbook: XLSX.WorkBook;
  sheets: SheetTabData[];
  warning: string | null;
}

function cellToDisplayString(cell: XLSX.CellObject | undefined): string {
  if (!cell) return '';
  if (cell.f) return `=${cell.f}`;
  if (cell.v instanceof Date) return cell.v.toISOString().slice(0, 10);
  if (cell.v === undefined || cell.v === null) return '';
  return String(cell.v);
}

export function loadWorkbookWithPreservation(bytes: Uint8Array): LoadedWorkbookResult {
  const workbook = XLSX.read(bytes, {
    type: 'array',
    cellDates: true,
    cellFormula: true,
    cellNF: true,
  });

  const sheets: SheetTabData[] = workbook.SheetNames.map((name) => {
    const ws = workbook.Sheets[name];
    const ref = ws?.['!ref'];
    const range = ref ? XLSX.utils.decode_range(ref) : { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };
    const minRows = Math.max(80, range.e.r + 26);
    const minCols = Math.max(16, range.e.c + 5);
    const rows = Array.from({ length: minRows }, (_, r) =>
      Array.from({ length: minCols }, (_, c) => {
        if (!ws || r > range.e.r || c > range.e.c) return '';
        const addr = XLSX.utils.encode_cell({ r, c });
        return cellToDisplayString(ws[addr] as XLSX.CellObject | undefined);
      }),
    );
    return { name, rows };
  });

  const warning =
    'Preserves formulas, numbers, dates, and all sheets. Rich cell colors/borders/charts from desktop Excel may not round-trip in browser SheetJS.';

  return { workbook, sheets, warning };
}

function parseEditedCell(raw: string): XLSX.CellObject | null {
  if (raw === '') return null;
  if (raw.startsWith('=') && raw.length > 1) {
    return { t: 'n', f: raw.slice(1) };
  }
  if (/^-?\d+(\.\d+)?$/.test(raw.trim())) {
    const num = Number(raw.trim());
    if (Number.isFinite(num)) return { t: 'n', v: num };
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    const dt = new Date(`${raw.trim()}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime())) return { t: 'd', v: dt };
  }
  return { t: 's', v: raw };
}

export function applyEditsToWorkbookBytes(
  baseWorkbook: XLSX.WorkBook | null,
  initialSheets: SheetTabData[],
  editedSheets: SheetTabData[],
): Uint8Array {
  const wb: XLSX.WorkBook = baseWorkbook
    ? {
        ...baseWorkbook,
        SheetNames: [...baseWorkbook.SheetNames],
        Sheets: { ...baseWorkbook.Sheets },
      }
    : XLSX.utils.book_new();

  editedSheets.forEach((editedSheet, idx) => {
    const existingWs = wb.Sheets[editedSheet.name];
    const initialSheet = initialSheets[idx];

    if (!existingWs) {
      // Newly added sheet or blank workbook
      const ws: XLSX.WorkSheet = {};
      let maxR = 0;
      let maxC = 0;
      editedSheet.rows.forEach((row, r) => {
        row.forEach((val, c) => {
          const cell = parseEditedCell(val);
          if (cell) {
            ws[XLSX.utils.encode_cell({ r, c })] = cell;
            if (r > maxR) maxR = r;
            if (c > maxC) maxC = c;
          }
        });
      });
      ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: maxR, c: maxC } });
      if (!wb.SheetNames.includes(editedSheet.name)) {
        wb.SheetNames.push(editedSheet.name);
      }
      wb.Sheets[editedSheet.name] = ws;
      return;
    }

    // Clone worksheet object shallowly and mutate only changed cells
    const ws: XLSX.WorkSheet = { ...existingWs };
    const existingRange = ws['!ref']
      ? XLSX.utils.decode_range(ws['!ref'])
      : { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };
    let maxR = existingRange.e.r;
    let maxC = existingRange.e.c;

    editedSheet.rows.forEach((row, r) => {
      row.forEach((val, c) => {
        const origVal = initialSheet?.rows[r]?.[c] ?? '';
        if (val === origVal) return; // Unedited cell stays 100% untouched!

        const addr = XLSX.utils.encode_cell({ r, c });
        const parsed = parseEditedCell(val);
        if (!parsed) {
          delete ws[addr];
        } else {
          ws[addr] = parsed;
          if (r > maxR) maxR = r;
          if (c > maxC) maxC = c;
        }
      });
    });

    ws['!ref'] = XLSX.utils.encode_range({
      s: existingRange.s,
      e: { r: maxR, c: maxC },
    });
    wb.Sheets[editedSheet.name] = ws;
  });

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx', cellDates: true });
  return new Uint8Array(out as ArrayBuffer);
}
