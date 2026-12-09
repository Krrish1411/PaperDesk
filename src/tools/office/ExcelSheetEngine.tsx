import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowUpZA,
  Bold,
  ChevronDown,
  Columns3,
  Copy,
  Download,
  Filter,
  Italic,
  PaintBucket,
  Plus,
  Redo2,
  Rows3,
  Scissors,
  Sigma,
  Trash2,
  Undo2,
} from 'lucide-react';

export interface SheetTab {
  name: string;
  /** 2D string array */
  rows: string[][];
}

export interface CellCoord {
  r: number;
  c: number;
}

export interface SelectionRange {
  anchor: CellCoord;
  focus: CellCoord;
}

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  bg?: string;
  numFmt?: 'general' | 'currency' | 'percent' | 'fixed2';
}

interface ExcelSheetEngineProps {
  sheets: SheetTab[];
  activeIdx: number;
  zoom: number;
  findQuery: string;
  onChangeSheets: (next: SheetTab[], pushUndo?: boolean) => void;
  onChangeActiveIdx: (idx: number) => void;
  onStatusChange: (msg: string) => void;
  onExportXlsx: () => void;
  onExportCsv: () => void;
}

const ROW_HEIGHT = 28;
const DEFAULT_COL_W = 112;

export function colLabel(idx: number): string {
  let s = '';
  let n = idx;
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

function parseCellRef(ref: string): CellCoord | null {
  const m = /^([A-Z]+)(\d+)$/i.exec(ref.trim());
  if (!m) return null;
  const letters = m[1].toUpperCase();
  let c = 0;
  for (let i = 0; i < letters.length; i++) {
    c = c * 26 + (letters.charCodeAt(i) - 64);
  }
  return { r: parseInt(m[2], 10) - 1, c: c - 1 };
}

function evalFormula(raw: string, rows: string[][], depth = 0): string {
  if (!raw.startsWith('=') || depth > 8) return raw;
  const expr = raw.slice(1).trim();

  const getNum = (r: number, c: number): number => {
    const v = rows[r]?.[c] ?? '';
    const ev = v.startsWith('=') ? evalFormula(v, rows, depth + 1) : v;
    const n = parseFloat(ev.replace(/[$,%]/g, ''));
    return Number.isFinite(n) ? n : 0;
  };

  const expand = (token: string): number[] => {
    const parts = token.split(':').map((p) => p.trim());
    if (parts.length === 1) {
      const cell = parseCellRef(parts[0]);
      return cell ? [getNum(cell.r, cell.c)] : [];
    }
    const a = parseCellRef(parts[0]);
    const b = parseCellRef(parts[1]);
    if (!a || !b) return [];
    const out: number[] = [];
    for (let r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) {
      for (let c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) {
        const rawCell = rows[r]?.[c] ?? '';
        if (rawCell !== '') out.push(getNum(r, c));
      }
    }
    return out;
  };

  const fnMatch = /^(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\(([^)]+)\)$/i.exec(expr);
  if (fnMatch) {
    const fn = fnMatch[1].toUpperCase();
    const nums = fnMatch[2].split(',').flatMap((arg) => expand(arg));
    if (nums.length === 0) return '0';
    if (fn === 'SUM') return String(Number(nums.reduce((a, b) => a + b, 0).toFixed(4)));
    if (fn === 'AVERAGE' || fn === 'AVG')
      return String(Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(4)));
    if (fn === 'MIN') return String(Math.min(...nums));
    if (fn === 'MAX') return String(Math.max(...nums));
    if (fn === 'COUNT') return String(nums.length);
  }

  try {
    const replaced = expr.replace(/\b([A-Z]+\d+)\b/gi, (m) => {
      const cell = parseCellRef(m);
      return cell ? String(getNum(cell.r, cell.c)) : '0';
    });
    if (/^[0-9+\-*/().\s]+$/.test(replaced)) {
      const val = Function(`"use strict"; return (${replaced});`)();
      if (typeof val === 'number' && Number.isFinite(val)) {
        return String(Number(val.toFixed(6)));
      }
    }
  } catch {
    return '#ERR';
  }
  return raw;
}

function formatDisplayValue(val: string, style?: CellStyle): string {
  if (!style?.numFmt || style.numFmt === 'general') return val;
  const n = parseFloat(val);
  if (!Number.isFinite(n)) return val;
  if (style.numFmt === 'currency') return `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (style.numFmt === 'percent') return `${(n * 100).toFixed(1)}%`;
  if (style.numFmt === 'fixed2') return n.toFixed(2);
  return val;
}

function normRange(sel: SelectionRange) {
  return {
    r1: Math.min(sel.anchor.r, sel.focus.r),
    r2: Math.max(sel.anchor.r, sel.focus.r),
    c1: Math.min(sel.anchor.c, sel.focus.c),
    c2: Math.max(sel.anchor.c, sel.focus.c),
  };
}

interface MemoRowProps {
  rIdx: number;
  row: string[];
  evalRow: string[];
  colWidths: number[];
  selBounds: { r1: number; r2: number; c1: number; c2: number };
  anchor: CellCoord;
  editing: CellCoord | null;
  editDraft: string;
  findQuery: string;
  styles: Record<string, CellStyle>;
  sheetIdx: number;
  onCellPointerDown: (r: number, c: number, e: React.PointerEvent) => void;
  onCellPointerEnter: (r: number, c: number) => void;
  onCellDoubleClick: (r: number, c: number) => void;
  onSelectRow: (r: number) => void;
  onEditDraftChange: (val: string) => void;
  onCommitEdit: (dir?: 'down' | 'right' | 'stay') => void;
  onCancelEdit: () => void;
}

const SheetRow = React.memo(function SheetRow({
  rIdx,
  row,
  evalRow,
  colWidths,
  selBounds,
  anchor,
  editing,
  editDraft,
  findQuery,
  styles,
  sheetIdx,
  onCellPointerDown,
  onCellPointerEnter,
  onCellDoubleClick,
  onSelectRow,
  onEditDraftChange,
  onCommitEdit,
  onCancelEdit,
}: MemoRowProps) {
  const rowSelected = rIdx >= selBounds.r1 && rIdx <= selBounds.r2;

  return (
    <div
      className="flex border-b border-zinc-200 dark:border-zinc-800/80"
      style={{ height: ROW_HEIGHT }}
    >
      {/* Row Header */}
      <button
        type="button"
        onClick={() => onSelectRow(rIdx)}
        className={`w-11 shrink-0 text-[11px] font-mono border-r border-zinc-200 dark:border-zinc-800 flex items-center justify-center select-none transition ${
          rowSelected
            ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-semibold'
            : 'bg-zinc-100/90 dark:bg-zinc-900/90 text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
        }`}
      >
        {rIdx + 1}
      </button>

      {row.map((_, cIdx) => {
        const inSel =
          rIdx >= selBounds.r1 && rIdx <= selBounds.r2 && cIdx >= selBounds.c1 && cIdx <= selBounds.c2;
        const isAnchor = anchor.r === rIdx && anchor.c === cIdx;
        const isEditing = editing?.r === rIdx && editing?.c === cIdx;
        const style = styles[`${sheetIdx}:${rIdx}:${cIdx}`];
        const evaluated = evalRow[cIdx] ?? '';
        const formatted = formatDisplayValue(evaluated, style);
        const isFindMatch =
          findQuery.length > 0 && formatted.toLowerCase().includes(findQuery.toLowerCase());

        return (
          <div
            key={cIdx}
            style={{ width: colWidths[cIdx] ?? DEFAULT_COL_W, backgroundColor: !inSel ? style?.bg : undefined }}
            onPointerDown={(e) => onCellPointerDown(rIdx, cIdx, e)}
            onPointerEnter={() => onCellPointerEnter(rIdx, cIdx)}
            onDoubleClick={() => onCellDoubleClick(rIdx, cIdx)}
            className={`shrink-0 px-2 border-r border-zinc-200 dark:border-zinc-800/80 flex items-center text-xs select-none truncate cursor-cell relative ${
              isAnchor
                ? 'ring-2 ring-inset ring-indigo-500 bg-white dark:bg-zinc-950 z-10'
                : inSel
                  ? 'bg-indigo-500/12 dark:bg-indigo-500/18'
                  : ''
            } ${isFindMatch ? 'bg-amber-400/25!' : ''} ${style?.bold ? 'font-semibold' : ''} ${
              style?.italic ? 'italic' : ''
            } ${
              style?.align === 'center'
                ? 'justify-center'
                : style?.align === 'right'
                  ? 'justify-end'
                  : 'justify-start'
            }`}
          >
            {isEditing ? (
              <input
                autoFocus
                value={editDraft}
                onChange={(e) => onEditDraftChange(e.target.value)}
                onBlur={() => onCommitEdit('stay')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    onCommitEdit('down');
                  } else if (e.key === 'Tab') {
                    e.preventDefault();
                    e.stopPropagation();
                    onCommitEdit('right');
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    onCancelEdit();
                  }
                }}
                className="w-full h-full bg-white dark:bg-zinc-950 outline-none font-mono text-xs"
              />
            ) : (
              <span className="truncate w-full" style={{ textAlign: style?.align ?? 'left' }}>
                {formatted}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
});

export function ExcelSheetEngine({
  sheets,
  activeIdx,
  zoom,
  findQuery,
  onChangeSheets,
  onChangeActiveIdx,
  onStatusChange,
  onExportXlsx,
  onExportCsv,
}: ExcelSheetEngineProps) {
  const sheet = sheets[activeIdx];
  const rows = sheet?.rows ?? [];
  const colCount = rows[0]?.length ?? 0;

  const [selection, setSelection] = useState<SelectionRange>({
    anchor: { r: 0, c: 0 },
    focus: { r: 0, c: 0 },
  });
  const [editing, setEditing] = useState<CellCoord | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [styles, setStyles] = useState<Record<string, CellStyle>>({});
  const [colWidths, setColWidths] = useState<number[]>([]);
  const [freezeHeader, setFreezeHeader] = useState(true);
  const [ribbonTab, setRibbonTab] = useState<'home' | 'insert' | 'data'>('home');
  const [fillMenuOpen, setFillMenuOpen] = useState(false);
  const [fmtMenuOpen, setFmtMenuOpen] = useState(false);

  // Filter / Sort dropdown per column (Excel AutoFilter)
  const [filterCol, setFilterCol] = useState<number | null>(null);
  const [hiddenValuesByCol, setHiddenValuesByCol] = useState<Record<number, Set<string>>>({});
  const [filterSearch, setFilterSearch] = useState('');

  // Undo / Redo history stacks
  const [undoStack, setUndoStack] = useState<SheetTab[][]>([]);
  const [redoStack, setRedoStack] = useState<SheetTab[][]>([]);

  // Mouse drag selection
  const draggingRef = useRef(false);
  const gridScrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(480);

  useEffect(() => {
    setColWidths((prev) =>
      Array.from({ length: colCount }, (_, i) => prev[i] ?? DEFAULT_COL_W),
    );
  }, [colCount]);

  useEffect(() => {
    const el = gridScrollRef.current;
    if (!el) return;
    const obs = new ResizeObserver(() => setViewportH(el.clientHeight));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const up = () => {
      draggingRef.current = false;
    };
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  // Pre-evaluate visible/all formulas cleanly only when `rows` changes (never on cursor move!)
  const evaluatedRows = useMemo(() => {
    return rows.map((row) =>
      row.map((cell) => (cell.startsWith('=') ? evalFormula(cell, rows) : cell)),
    );
  }, [rows]);

  // Apply active column filters cleanly while keeping original row indices
  const visibleRowEntries = useMemo(() => {
    const activeFilters = Object.entries(hiddenValuesByCol).filter(
      ([, set]) => set && set.size > 0,
    );
    const list: { origIdx: number; row: string[]; evalRow: string[] }[] = [];
    for (let r = 0; r < rows.length; r++) {
      if (r === 0 && freezeHeader) {
        list.push({ origIdx: r, row: rows[r], evalRow: evaluatedRows[r] });
        continue;
      }
      let hidden = false;
      for (const [colKey, hiddenSet] of activeFilters) {
        const c = Number(colKey);
        const val = evaluatedRows[r]?.[c] ?? '';
        if (hiddenSet.has(val)) {
          hidden = true;
          break;
        }
      }
      if (!hidden) {
        list.push({ origIdx: r, row: rows[r], evalRow: evaluatedRows[r] });
      }
    }
    return list;
  }, [rows, evaluatedRows, hiddenValuesByCol, freezeHeader]);

  const selBounds = useMemo(() => normRange(selection), [selection]);

  // Live Excel Status Bar stats for selected multi-cell range
  const rangeStats = useMemo(() => {
    let count = 0;
    let numCount = 0;
    let sum = 0;
    let min = Infinity;
    let max = -Infinity;
    const area = (selBounds.r2 - selBounds.r1 + 1) * (selBounds.c2 - selBounds.c1 + 1);
    if (area > 1 && area <= 5000) {
      for (let r = selBounds.r1; r <= selBounds.r2; r++) {
        for (let c = selBounds.c1; c <= selBounds.c2; c++) {
          const v = evaluatedRows[r]?.[c] ?? '';
          if (v !== '') {
            count++;
            const n = parseFloat(v.replace(/[$,%]/g, ''));
            if (Number.isFinite(n)) {
              numCount++;
              sum += n;
              if (n < min) min = n;
              if (n > max) max = n;
            }
          }
        }
      }
    }
    return {
      area,
      count,
      numCount,
      sum: Number(sum.toFixed(4)),
      avg: numCount > 0 ? Number((sum / numCount).toFixed(4)) : 0,
      min: numCount > 0 ? min : 0,
      max: numCount > 0 ? max : 0,
    };
  }, [selBounds, evaluatedRows]);

  const mutateSheets = useCallback(
    (updater: (prev: SheetTab[]) => SheetTab[]) => {
      setUndoStack((u) => [...u.slice(-29), sheets]);
      setRedoStack([]);
      onChangeSheets(updater(sheets), true);
    },
    [sheets, onChangeSheets],
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, sheets]);
    setUndoStack((u) => u.slice(0, -1));
    onChangeSheets(prev, false);
    onStatusChange('Undo');
  }, [undoStack, sheets, onChangeSheets, onStatusChange]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, sheets]);
    setRedoStack((r) => r.slice(0, -1));
    onChangeSheets(next, false);
    onStatusChange('Redo');
  }, [redoStack, sheets, onChangeSheets, onStatusChange]);

  const setCellValue = useCallback(
    (r: number, c: number, val: string) => {
      mutateSheets((prev) =>
        prev.map((s, idx) => {
          if (idx !== activeIdx) return s;
          const nextRows = s.rows.map((row, rIdx) =>
            rIdx === r ? row.map((cell, cIdx) => (cIdx === c ? val : cell)) : row,
          );
          return { ...s, rows: nextRows };
        }),
      );
    },
    [activeIdx, mutateSheets],
  );

  const commitEdit = useCallback(
    (dir: 'down' | 'right' | 'stay' = 'stay') => {
      if (!editing) return;
      const currentRaw = rows[editing.r]?.[editing.c] ?? '';
      if (editDraft !== currentRaw) {
        setCellValue(editing.r, editing.c, editDraft);
      }
      const { r, c } = editing;
      setEditing(null);
      if (dir === 'down') {
        const nr = Math.min(rows.length - 1, r + 1);
        setSelection({ anchor: { r: nr, c }, focus: { r: nr, c } });
      } else if (dir === 'right') {
        const nc = Math.min(colCount - 1, c + 1);
        setSelection({ anchor: { r, c: nc }, focus: { r, c: nc } });
      }
    },
    [editing, editDraft, rows, colCount, setCellValue],
  );

  const startEdit = useCallback(
    (r: number, c: number, initialChar?: string) => {
      setEditing({ r, c });
      setEditDraft(initialChar !== undefined ? initialChar : (rows[r]?.[c] ?? ''));
    },
    [rows],
  );

  const copySelectionToClipboard = useCallback(async () => {
    const lines: string[] = [];
    for (let r = selBounds.r1; r <= selBounds.r2; r++) {
      const cells: string[] = [];
      for (let c = selBounds.c1; c <= selBounds.c2; c++) {
        cells.push(rows[r]?.[c] ?? '');
      }
      lines.push(cells.join('\t'));
    }
    const tsv = lines.join('\n');
    try {
      await navigator.clipboard.writeText(tsv);
      onStatusChange(`Copied ${selBounds.r2 - selBounds.r1 + 1}×${selBounds.c2 - selBounds.c1 + 1} cells`);
    } catch {
      onStatusChange('Clipboard write blocked');
    }
  }, [selBounds, rows, onStatusChange]);

  const pasteFromClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return;
      const pasted = text.replace(/\r/g, '').split('\n').map((l) => l.split('\t'));
      const startR = selBounds.r1;
      const startC = selBounds.c1;
      mutateSheets((prev) =>
        prev.map((s, idx) => {
          if (idx !== activeIdx) return s;
          const nextRows = s.rows.map((r) => [...r]);
          pasted.forEach((pRow, dr) => {
            pRow.forEach((val, dc) => {
              if (nextRows[startR + dr] && startC + dc < colCount) {
                nextRows[startR + dr][startC + dc] = val;
              }
            });
          });
          return { ...s, rows: nextRows };
        }),
      );
      onStatusChange(`Pasted ${pasted.length} row(s)`);
    } catch {
      onStatusChange('Use browser paste permission to paste from Excel');
    }
  }, [selBounds, mutateSheets, activeIdx, colCount, onStatusChange]);

  const clearSelection = useCallback(() => {
    mutateSheets((prev) =>
      prev.map((s, idx) => {
        if (idx !== activeIdx) return s;
        const nextRows = s.rows.map((row, r) =>
          r >= selBounds.r1 && r <= selBounds.r2
            ? row.map((cell, c) => (c >= selBounds.c1 && c <= selBounds.c2 ? '' : cell))
            : row,
        );
        return { ...s, rows: nextRows };
      }),
    );
  }, [mutateSheets, activeIdx, selBounds]);

  const fillDown = useCallback(() => {
    if (selBounds.r2 <= selBounds.r1) return;
    mutateSheets((prev) =>
      prev.map((s, idx) => {
        if (idx !== activeIdx) return s;
        const nextRows = s.rows.map((r) => [...r]);
        for (let c = selBounds.c1; c <= selBounds.c2; c++) {
          const src = nextRows[selBounds.r1][c];
          for (let r = selBounds.r1 + 1; r <= selBounds.r2; r++) {
            nextRows[r][c] = src;
          }
        }
        return { ...s, rows: nextRows };
      }),
    );
    onStatusChange('Filled Down (Ctrl+D)');
  }, [selBounds, mutateSheets, activeIdx, onStatusChange]);

  const fillRight = useCallback(() => {
    if (selBounds.c2 <= selBounds.c1) return;
    mutateSheets((prev) =>
      prev.map((s, idx) => {
        if (idx !== activeIdx) return s;
        const nextRows = s.rows.map((r) => [...r]);
        for (let r = selBounds.r1; r <= selBounds.r2; r++) {
          const src = nextRows[r][selBounds.c1];
          for (let c = selBounds.c1 + 1; c <= selBounds.c2; c++) {
            nextRows[r][c] = src;
          }
        }
        return { ...s, rows: nextRows };
      }),
    );
    onStatusChange('Filled Right (Ctrl+R)');
  }, [selBounds, mutateSheets, activeIdx, onStatusChange]);

  const applyStyleToSelection = useCallback(
    (patch: Partial<CellStyle> | ((cur?: CellStyle) => CellStyle)) => {
      setStyles((prev) => {
        const next = { ...prev };
        for (let r = selBounds.r1; r <= selBounds.r2; r++) {
          for (let c = selBounds.c1; c <= selBounds.c2; c++) {
            const key = `${activeIdx}:${r}:${c}`;
            const cur = prev[key];
            next[key] = typeof patch === 'function' ? patch(cur) : { ...cur, ...patch };
          }
        }
        return next;
      });
    },
    [selBounds, activeIdx],
  );

  // Ctrl+Arrow jump target finder (authentic Excel Ctrl+Arrow behavior)
  const findJumpTarget = useCallback(
    (from: CellCoord, dr: number, dc: number): CellCoord => {
      let r = from.r;
      let c = from.c;
      const isFilled = (rr: number, cc: number) => (rows[rr]?.[cc] ?? '').trim() !== '';
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows.length || nc < 0 || nc >= colCount) return from;

      if (isFilled(r, c) && isFilled(nr, nc)) {
        while (
          r + dr >= 0 &&
          r + dr < rows.length &&
          c + dc >= 0 &&
          c + dc < colCount &&
          isFilled(r + dr, c + dc)
        ) {
          r += dr;
          c += dc;
        }
        return { r, c };
      }

      // Skip blanks until next filled cell or boundary
      r = nr;
      c = nc;
      while (
        r + dr >= 0 &&
        r + dr < rows.length &&
        c + dc >= 0 &&
        c + dc < colCount &&
        !isFilled(r, c)
      ) {
        r += dr;
        c += dc;
      }
      return { r, c };
    },
    [rows, colCount],
  );

  const insertAutoSum = useCallback(() => {
    const { r, c } = selection.anchor;
    let startR = r - 1;
    while (startR > 0 && Number.isFinite(parseFloat(evaluatedRows[startR]?.[c] ?? ''))) {
      startR--;
    }
    const top = Math.min(r - 1, startR + (Number.isFinite(parseFloat(evaluatedRows[startR]?.[c] ?? '')) ? 0 : 1));
    if (r > 0 && top <= r - 1) {
      const col = colLabel(c);
      setCellValue(r, c, `=SUM(${col}${top + 1}:${col}${r})`);
      onStatusChange(`Inserted =SUM(${col}${top + 1}:${col}${r})`);
    }
  }, [selection.anchor, evaluatedRows, setCellValue, onStatusChange]);

  const sortColumn = (col: number, dir: 'asc' | 'desc') => {
    mutateSheets((prev) =>
      prev.map((s, idx) => {
        if (idx !== activeIdx) return s;
        const header = freezeHeader ? [s.rows[0]] : [];
        const body = freezeHeader ? s.rows.slice(1) : [...s.rows];
        const nonEmpty = body.filter((r) => r.some((cell) => cell !== ''));
        const empty = body.filter((r) => !r.some((cell) => cell !== ''));
        nonEmpty.sort((a, b) => {
          const av = a[col] ?? '';
          const bv = b[col] ?? '';
          const an = parseFloat(av);
          const bn = parseFloat(bv);
          let cmp = 0;
          if (Number.isFinite(an) && Number.isFinite(bn)) cmp = an - bn;
          else cmp = av.localeCompare(bv);
          return dir === 'asc' ? cmp : -cmp;
        });
        return { ...s, rows: [...header, ...nonEmpty, ...empty] };
      }),
    );
    setFilterCol(null);
    onStatusChange(`Sorted Column ${colLabel(col)} (${dir.toUpperCase()})`);
  };

  const handleGridKeyDown = (e: React.KeyboardEvent) => {
    if (editing) return;
    const mod = e.ctrlKey || e.metaKey;
    const shift = e.shiftKey;
    const alt = e.altKey;
    const key = e.key;

    if (alt && key === 'ArrowDown') {
      e.preventDefault();
      setFilterCol(selection.anchor.c);
      setFilterSearch('');
      return;
    }
    if (alt && key === '=') {
      e.preventDefault();
      insertAutoSum();
      return;
    }
    if (mod && key.toLowerCase() === 'z') {
      e.preventDefault();
      if (shift) handleRedo();
      else handleUndo();
      return;
    }
    if (mod && key.toLowerCase() === 'y') {
      e.preventDefault();
      handleRedo();
      return;
    }
    if (mod && key.toLowerCase() === 'c') {
      e.preventDefault();
      copySelectionToClipboard();
      return;
    }
    if (mod && key.toLowerCase() === 'x') {
      e.preventDefault();
      copySelectionToClipboard().then(() => clearSelection());
      return;
    }
    if (mod && key.toLowerCase() === 'v') {
      e.preventDefault();
      pasteFromClipboard();
      return;
    }
    if (mod && key.toLowerCase() === 'd') {
      e.preventDefault();
      fillDown();
      return;
    }
    if (mod && key.toLowerCase() === 'r') {
      e.preventDefault();
      fillRight();
      return;
    }
    if (mod && key.toLowerCase() === 'a') {
      e.preventDefault();
      setSelection({ anchor: { r: 0, c: 0 }, focus: { r: rows.length - 1, c: colCount - 1 } });
      return;
    }
    if (mod && key.toLowerCase() === 'b') {
      e.preventDefault();
      applyStyleToSelection((cur) => ({ ...cur, bold: !cur?.bold }));
      return;
    }
    if (mod && key.toLowerCase() === 'i') {
      e.preventDefault();
      applyStyleToSelection((cur) => ({ ...cur, italic: !cur?.italic }));
      return;
    }
    if (mod && key === ' ') {
      e.preventDefault();
      setSelection({
        anchor: { r: 0, c: selection.anchor.c },
        focus: { r: rows.length - 1, c: selection.anchor.c },
      });
      return;
    }
    if (shift && key === ' ') {
      e.preventDefault();
      setSelection({
        anchor: { r: selection.anchor.r, c: 0 },
        focus: { r: selection.anchor.r, c: colCount - 1 },
      });
      return;
    }

    const dirs: Record<string, [number, number]> = {
      ArrowDown: [1, 0],
      ArrowUp: [-1, 0],
      ArrowRight: [0, 1],
      ArrowLeft: [0, -1],
    };

    if (key in dirs) {
      e.preventDefault();
      const [dr, dc] = dirs[key];
      const base = shift ? selection.focus : selection.anchor;
      const nextPos = mod
        ? findJumpTarget(base, dr, dc)
        : {
            r: Math.max(0, Math.min(rows.length - 1, base.r + dr)),
            c: Math.max(0, Math.min(colCount - 1, base.c + dc)),
          };
      if (shift) {
        setSelection((prev) => ({ ...prev, focus: nextPos }));
      } else {
        setSelection({ anchor: nextPos, focus: nextPos });
      }
      // Keep virtualized scroll aligned with focus cell
      const el = gridScrollRef.current;
      if (el) {
        const y = nextPos.r * ROW_HEIGHT;
        if (y < el.scrollTop + ROW_HEIGHT) el.scrollTop = Math.max(0, y - ROW_HEIGHT);
        else if (y > el.scrollTop + viewportH - ROW_HEIGHT * 3)
          el.scrollTop = y - viewportH + ROW_HEIGHT * 3;
      }
      return;
    }

    if (key === 'Tab') {
      e.preventDefault();
      const dc = shift ? -1 : 1;
      const nc = Math.max(0, Math.min(colCount - 1, selection.anchor.c + dc));
      setSelection({ anchor: { r: selection.anchor.r, c: nc }, focus: { r: selection.anchor.r, c: nc } });
    } else if (key === 'Enter' || key === 'F2') {
      e.preventDefault();
      startEdit(selection.anchor.r, selection.anchor.c);
    } else if (key === 'Delete' || key === 'Backspace') {
      e.preventDefault();
      clearSelection();
    } else if (key.length === 1 && !mod && !alt) {
      e.preventDefault();
      startEdit(selection.anchor.r, selection.anchor.c, key);
    }
  };

  const handleCellPointerDown = useCallback((r: number, c: number, e: React.PointerEvent) => {
    setFilterCol(null);
    if (e.shiftKey) {
      setSelection((prev) => ({ ...prev, focus: { r, c } }));
    } else {
      draggingRef.current = true;
      setSelection({ anchor: { r, c }, focus: { r, c } });
    }
    setEditing(null);
  }, []);

  const handleCellPointerEnter = useCallback((r: number, c: number) => {
    if (draggingRef.current) {
      setSelection((prev) => ({ ...prev, focus: { r, c } }));
    }
  }, []);

  const handleSelectRow = useCallback(
    (r: number) => {
      setSelection({ anchor: { r, c: 0 }, focus: { r, c: colCount - 1 } });
    },
    [colCount],
  );

  // Virtual window calculations
  const totalHeight = visibleRowEntries.length * ROW_HEIGHT;
  const overscan = 10;
  const startVisIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - overscan);
  const endVisIdx = Math.min(
    visibleRowEntries.length,
    Math.ceil((scrollTop + viewportH) / ROW_HEIGHT) + overscan,
  );
  const windowEntries = visibleRowEntries.slice(startVisIdx, endVisIdx);

  const uniqueValuesForFilterCol = useMemo(() => {
    if (filterCol === null) return [];
    const set = new Set<string>();
    const startR = freezeHeader ? 1 : 0;
    for (let r = startR; r < evaluatedRows.length; r++) {
      set.add(evaluatedRows[r]?.[filterCol] ?? '');
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [filterCol, evaluatedRows, freezeHeader]);

  const anchorRaw = rows[selection.anchor.r]?.[selection.anchor.c] ?? '';
  const anchorRefStr = `${colLabel(selection.anchor.c)}${selection.anchor.r + 1}`;
  const totalGridWidth = 44 + colWidths.reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Excel Ribbon Tabs + Controls */}
      <div className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/90 px-3 pt-1.5 pb-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1">
            {(['home', 'insert', 'data'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setRibbonTab(t)}
                className={`px-3 py-1 rounded-md capitalize font-medium transition ${
                  ribbonTab === t
                    ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={onExportXlsx}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition"
            >
              <Download className="w-3.5 h-3.5" /> .xlsx
            </button>
            <button
              onClick={onExportCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 font-medium transition"
            >
              .csv
            </button>
          </div>
        </div>

        {/* Contextual Ribbon Controls & Dropdowns */}
        <div className="flex flex-wrap items-center gap-1 text-xs relative">
          {ribbonTab === 'home' && (
            <>
              <button onClick={handleUndo} disabled={undoStack.length === 0} title="Undo (Ctrl+Z)" className="p-1.5 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800 disabled:opacity-35"><Undo2 className="w-3.5 h-3.5" /></button>
              <button onClick={handleRedo} disabled={redoStack.length === 0} title="Redo (Ctrl+Y)" className="p-1.5 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800 disabled:opacity-35"><Redo2 className="w-3.5 h-3.5" /></button>
              <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700 mx-1" />
              <button onClick={copySelectionToClipboard} title="Copy (Ctrl+C)" className="p-1.5 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800"><Copy className="w-3.5 h-3.5" /></button>
              <button onClick={() => copySelectionToClipboard().then(clearSelection)} title="Cut (Ctrl+X)" className="p-1.5 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800"><Scissors className="w-3.5 h-3.5" /></button>
              <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700 mx-1" />
              <button onClick={() => applyStyleToSelection((c) => ({ ...c, bold: !c?.bold }))} title="Bold (Ctrl+B)" className="p-1.5 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800"><Bold className="w-3.5 h-3.5" /></button>
              <button onClick={() => applyStyleToSelection((c) => ({ ...c, italic: !c?.italic }))} title="Italic (Ctrl+I)" className="p-1.5 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800"><Italic className="w-3.5 h-3.5" /></button>
              <button onClick={() => applyStyleToSelection({ align: 'left' })} title="Align Left" className="p-1.5 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800"><AlignLeft className="w-3.5 h-3.5" /></button>
              <button onClick={() => applyStyleToSelection({ align: 'center' })} title="Align Center" className="p-1.5 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800"><AlignCenter className="w-3.5 h-3.5" /></button>
              <button onClick={() => applyStyleToSelection({ align: 'right' })} title="Align Right" className="p-1.5 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800"><AlignRight className="w-3.5 h-3.5" /></button>

              {/* Fill Color Control Dropdown */}
              <div className="relative">
                <button
                  onClick={() => { setFillMenuOpen((v) => !v); setFmtMenuOpen(false); }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
                  title="Cell Fill Color"
                >
                  <PaintBucket className="w-3.5 h-3.5 text-amber-500" />
                  <ChevronDown className="w-3 h-3 opacity-60" />
                </button>
                {fillMenuOpen && (
                  <div className="absolute left-0 top-full mt-1 z-30 surface-3d rounded-xl p-2 flex gap-1.5">
                    {[
                      { label: 'None', color: undefined },
                      { label: 'Indigo', color: 'rgba(99,102,241,0.16)' },
                      { label: 'Emerald', color: 'rgba(16,185,129,0.16)' },
                      { label: 'Amber', color: 'rgba(245,158,11,0.18)' },
                      { label: 'Rose', color: 'rgba(244,63,94,0.16)' },
                    ].map((sw) => (
                      <button
                        key={sw.label}
                        title={sw.label}
                        onClick={() => {
                          applyStyleToSelection({ bg: sw.color });
                          setFillMenuOpen(false);
                        }}
                        className="w-6 h-6 rounded-md border border-zinc-300 dark:border-zinc-700"
                        style={{ backgroundColor: sw.color ?? 'transparent' }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Number Format Control Dropdown */}
              <div className="relative">
                <button
                  onClick={() => { setFmtMenuOpen((v) => !v); setFillMenuOpen(false); }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
                >
                  Format <ChevronDown className="w-3 h-3 opacity-60" />
                </button>
                {fmtMenuOpen && (
                  <div className="absolute left-0 top-full mt-1 z-30 surface-3d rounded-xl py-1 w-36 text-xs">
                    {(
                      [
                        ['general', 'General'],
                        ['currency', 'Currency ($12.00)'],
                        ['percent', 'Percent (12.0%)'],
                        ['fixed2', '2 Decimals (12.00)'],
                      ] as const
                    ).map(([fmt, lbl]) => (
                      <button
                        key={fmt}
                        onClick={() => {
                          applyStyleToSelection({ numFmt: fmt });
                          setFmtMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-indigo-500/10"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={insertAutoSum}
                title="AutoSum (Alt+=)"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-indigo-500 font-medium"
              >
                <Sigma className="w-3.5 h-3.5" /> AutoSum
              </button>
            </>
          )}

          {ribbonTab === 'insert' && (
            <>
              <button
                onClick={() =>
                  mutateSheets((prev) =>
                    prev.map((s, idx) =>
                      idx !== activeIdx
                        ? s
                        : {
                            ...s,
                            rows: [
                              ...s.rows.slice(0, selection.anchor.r),
                              Array(colCount).fill(''),
                              ...s.rows.slice(selection.anchor.r),
                            ],
                          },
                    ),
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
              >
                <Rows3 className="w-3.5 h-3.5 text-emerald-500" /> Insert Row
              </button>
              <button
                onClick={() =>
                  mutateSheets((prev) =>
                    prev.map((s, idx) =>
                      idx !== activeIdx
                        ? s
                        : {
                            ...s,
                            rows: s.rows.map((row) => [
                              ...row.slice(0, selection.anchor.c),
                              '',
                              ...row.slice(selection.anchor.c),
                            ]),
                          },
                    ),
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
              >
                <Columns3 className="w-3.5 h-3.5 text-sky-500" /> Insert Column
              </button>
              <button
                onClick={() =>
                  mutateSheets((prev) =>
                    prev.map((s, idx) =>
                      idx !== activeIdx || s.rows.length <= 2
                        ? s
                        : { ...s, rows: s.rows.filter((_, r) => r !== selection.anchor.r) },
                    ),
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-rose-500/10 text-rose-500"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Row
              </button>
            </>
          )}

          {ribbonTab === 'data' && (
            <>
              <button onClick={() => sortColumn(selection.anchor.c, 'asc')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800">
                <ArrowDownAZ className="w-3.5 h-3.5 text-indigo-400" /> Sort A→Z
              </button>
              <button onClick={() => sortColumn(selection.anchor.c, 'desc')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800">
                <ArrowUpZA className="w-3.5 h-3.5 text-indigo-400" /> Sort Z→A
              </button>
              <button onClick={() => setFilterCol(selection.anchor.c)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-zinc-200/70 dark:hover:bg-zinc-800">
                <Filter className="w-3.5 h-3.5 text-amber-400" /> Column Filter (Alt+↓)
              </button>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 cursor-pointer">
                <input type="checkbox" checked={freezeHeader} onChange={(e) => setFreezeHeader(e.target.checked)} className="accent-indigo-500" />
                <span>Freeze Row 1 as Header</span>
              </label>
              {Object.keys(hiddenValuesByCol).length > 0 && (
                <button onClick={() => setHiddenValuesByCol({})} className="px-2 py-1 text-rose-400 hover:underline">
                  Clear All Filters
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Formula Bar */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs">
        <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 font-mono font-semibold min-w-[48px] text-center">
          {anchorRefStr}
        </span>
        <span className="text-zinc-400 italic font-serif px-1">fx</span>
        <input
          value={editing ? editDraft : anchorRaw}
          onChange={(e) => {
            if (editing) setEditDraft(e.target.value);
            else setCellValue(selection.anchor.r, selection.anchor.c, e.target.value);
          }}
          placeholder="Value or formula (=SUM(D2:D5), =AVERAGE(B1:B10), =A1*B1)"
          className="flex-1 bg-transparent outline-none font-mono text-xs"
        />
        <span className="hidden md:inline text-[11px] text-zinc-400">
          Shift+Click / Ctrl+Shift+Arrows / Alt+↓ Filter
        </span>
      </div>

      {/* Virtualized Sheet Viewport */}
      <div
        ref={gridScrollRef}
        tabIndex={0}
        onKeyDown={handleGridKeyDown}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className="flex-1 overflow-auto outline-none relative bg-white dark:bg-zinc-950"
        style={{ zoom: zoom / 100 }}
      >
        <div style={{ width: totalGridWidth }}>
          {/* Sticky Column Headers A, B, C + Alt+Down Dropdown */}
          <div className="sticky top-0 z-20 flex border-b border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() =>
                setSelection({
                  anchor: { r: 0, c: 0 },
                  focus: { r: rows.length - 1, c: colCount - 1 },
                })
              }
              title="Select All (Ctrl+A)"
              className="w-11 h-7 shrink-0 border-r border-zinc-200 dark:border-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-800"
            />
            {colWidths.map((w, cIdx) => {
              const colSel = cIdx >= selBounds.c1 && cIdx <= selBounds.c2;
              const isFiltered = (hiddenValuesByCol[cIdx]?.size ?? 0) > 0;
              return (
                <div
                  key={cIdx}
                  style={{ width: w }}
                  className={`h-7 shrink-0 border-r border-zinc-200 dark:border-zinc-800 flex items-center justify-between px-2 text-[11px] font-semibold select-none relative ${
                    colSel ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' : 'text-zinc-500'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSelection({ anchor: { r: 0, c: cIdx }, focus: { r: rows.length - 1, c: cIdx } })
                    }
                    className="flex-1 text-center"
                  >
                    {colLabel(cIdx)}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFilterCol(filterCol === cIdx ? null : cIdx);
                      setFilterSearch('');
                    }}
                    title="Column Dropdown (Alt+↓)"
                    className={`p-0.5 rounded hover:bg-zinc-300/60 dark:hover:bg-zinc-700 ${
                      isFiltered ? 'text-indigo-500' : 'opacity-60'
                    }`}
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>

                  {/* Column AutoFilter Dropdown Popover */}
                  {filterCol === cIdx && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute left-0 top-full mt-1 z-40 w-56 surface-3d rounded-xl p-2.5 text-xs text-zinc-700 dark:text-zinc-200 space-y-2 shadow-2xl"
                    >
                      <div className="flex gap-1">
                        <button
                          onClick={() => sortColumn(cIdx, 'asc')}
                          className="flex-1 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-indigo-500/10 text-[11px]"
                        >
                          Sort A→Z
                        </button>
                        <button
                          onClick={() => sortColumn(cIdx, 'desc')}
                          className="flex-1 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-indigo-500/10 text-[11px]"
                        >
                          Sort Z→A
                        </button>
                      </div>
                      <input
                        value={filterSearch}
                        onChange={(e) => setFilterSearch(e.target.value)}
                        placeholder="Filter values..."
                        className="w-full px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 outline-none text-[11px]"
                      />
                      <div className="max-h-36 overflow-y-auto space-y-1">
                        {uniqueValuesForFilterCol
                          .filter((v) => v.toLowerCase().includes(filterSearch.toLowerCase()))
                          .slice(0, 80)
                          .map((val) => {
                            const hidden = hiddenValuesByCol[cIdx]?.has(val) ?? false;
                            return (
                              <label key={val} className="flex items-center gap-2 cursor-pointer px-1 py-0.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800">
                                <input
                                  type="checkbox"
                                  checked={!hidden}
                                  onChange={() => {
                                    setHiddenValuesByCol((prev) => {
                                      const cur = new Set(prev[cIdx] ?? []);
                                      if (cur.has(val)) cur.delete(val);
                                      else cur.add(val);
                                      return { ...prev, [cIdx]: cur };
                                    });
                                  }}
                                  className="accent-indigo-500"
                                />
                                <span className="truncate">{val || '(Blank)'}</span>
                              </label>
                            );
                          })}
                      </div>
                      <div className="flex justify-between pt-1 border-t border-zinc-200 dark:border-zinc-800 text-[11px]">
                        <button
                          onClick={() =>
                            setHiddenValuesByCol((p) => {
                              const c = { ...p };
                              delete c[cIdx];
                              return c;
                            })
                          }
                          className="text-indigo-500 hover:underline"
                        >
                          Select All
                        </button>
                        <button onClick={() => setFilterCol(null)} className="text-zinc-400 hover:text-zinc-200">
                          Close
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Virtual Spacer Container */}
          <div style={{ height: totalHeight, position: 'relative' }}>
            <div style={{ transform: `translateY(${startVisIdx * ROW_HEIGHT}px)` }}>
              {windowEntries.map(({ origIdx, row, evalRow }) => (
                <SheetRow
                  key={origIdx}
                  rIdx={origIdx}
                  row={row}
                  evalRow={evalRow}
                  colWidths={colWidths}
                  selBounds={selBounds}
                  anchor={selection.anchor}
                  editing={editing}
                  editDraft={editDraft}
                  findQuery={findQuery}
                  styles={styles}
                  sheetIdx={activeIdx}
                  onCellPointerDown={handleCellPointerDown}
                  onCellPointerEnter={handleCellPointerEnter}
                  onCellDoubleClick={(r, c) => startEdit(r, c)}
                  onSelectRow={handleSelectRow}
                  onEditDraftChange={setEditDraft}
                  onCommitEdit={commitEdit}
                  onCancelEdit={() => setEditing(null)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Sheet Tabs + Excel Live Range Aggregations */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs">
        <div className="flex items-center gap-1 overflow-x-auto">
          {sheets.map((s, idx) => (
            <button
              key={s.name + idx}
              onClick={() => {
                onChangeActiveIdx(idx);
                setSelection({ anchor: { r: 0, c: 0 }, focus: { r: 0, c: 0 } });
              }}
              className={`px-3 py-1 rounded-lg font-medium transition ${
                idx === activeIdx
                  ? 'bg-white dark:bg-zinc-800 text-indigo-500 shadow-xs border border-zinc-200 dark:border-zinc-700'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {s.name}
            </button>
          ))}
          <button
            onClick={() => {
              const name = `Sheet${sheets.length + 1}`;
              const blank = Array.from({ length: 100 }, () => Array(14).fill(''));
              mutateSheets((prev) => [...prev, { name, rows: blank }]);
              onChangeActiveIdx(sheets.length);
            }}
            className="p-1 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500"
            title="New Sheet"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Excel Live Selection Stats */}
        {rangeStats.area > 1 && (
          <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
            <span>Count: <strong className="text-zinc-800 dark:text-zinc-200">{rangeStats.count}</strong></span>
            {rangeStats.numCount > 0 && (
              <>
                <span>Avg: <strong className="text-indigo-500">{rangeStats.avg}</strong></span>
                <span>Min: <strong>{rangeStats.min}</strong></span>
                <span>Max: <strong>{rangeStats.max}</strong></span>
                <span>Sum: <strong className="text-emerald-500">{rangeStats.sum}</strong></span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
