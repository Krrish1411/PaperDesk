import { useEffect, useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  FileSpreadsheet,
  Play,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
} from 'lucide-react';
import { CopyIconButton } from '../components/CopyIconButton';
import { CustomSelect } from '../components/CustomSelect';
import { ToolDropzone, ToolSectionCard, ToolSplitLayout } from '../components/ToolWorkspace';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { neutralizeCsvRows } from '../lib/csvSafe';
import {
  parseCsvTable,
  runMultiTableSql,
  sanitizeTableName,
  type SqlQueryResult,
  type SqlTableData,
} from '../lib/csvSqlEngine';
import { publishOutput } from '../lib/publishOutput';

const SAMPLE_EMPLOYEES_CSV = `id,name,department,salary,city,status
1,Alice Johnson,Engineering,118000,"San Francisco, CA",Active
2,Bob Patel,Design,96000,"Austin, TX",Active
3,Cara Lin,Marketing,84000,"New York, NY",Active
4,David Kim,Engineering,124000,"Seattle, WA",On Leave
5,Eva Gomez,Finance,92000,"Chicago, IL",Active
6,Farhan Ali,Engineering,132000,"Bengaluru, IN",Active`;

const SAMPLE_DEPARTMENTS_CSV = `department,lead,budget
Engineering,Vikram Rao,950000
Design,Maya Nair,420000
Marketing,Rohan Shah,380000
Finance,Ananya Iyer,510000`;

interface LoadedTableRecord {
  name: string;
  sourceFile: string;
  rawCsv: string;
  data: SqlTableData;
}

const DEFAULT_SQL = `SELECT e.department, d.lead, COUNT(*) AS staff, SUM(e.salary) AS total_salary, AVG(e.salary) AS avg_salary
FROM employees e
LEFT JOIN departments d ON e.department = d.department
GROUP BY e.department, d.lead
ORDER BY total_salary DESC`;

const PAGE_SIZE = 100;

function medianOf(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const val = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return Number(val.toFixed(2));
}

function tableToCsv(headers: string[], rows: string[][], safe = true): string {
  const safeRows = safe ? neutralizeCsvRows(rows) : rows;
  const safeHeaders = safe ? neutralizeCsvRows([headers])[0] ?? headers : headers;
  return Papa.unparse({ fields: safeHeaders, data: safeRows });
}

export default function CsvStudioTool({
  initialFile,
  initialTab = 'sql',
}: {
  initialFile?: File | null;
  initialTab?: 'sql' | 'table' | 'profile' | 'export';
}) {
  const [tables, setTables] = useState<Record<string, LoadedTableRecord>>(() => ({
    employees: {
      name: 'employees',
      sourceFile: 'employees.csv (sample)',
      rawCsv: SAMPLE_EMPLOYEES_CSV,
      data: parseCsvTable(SAMPLE_EMPLOYEES_CSV),
    },
    departments: {
      name: 'departments',
      sourceFile: 'departments.csv (sample)',
      rawCsv: SAMPLE_DEPARTMENTS_CSV,
      data: parseCsvTable(SAMPLE_DEPARTMENTS_CSV),
    },
  }));
  const [activeTableName, setActiveTableName] = useState<string>('employees');
  const [tab, setTab] = useState<'sql' | 'table' | 'profile' | 'export'>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // SQL state
  const [sqlText, setSqlText] = useState(DEFAULT_SQL);
  const [sqlError, setSqlError] = useState<string | null>(null);
  const [sqlResult, setSqlResult] = useState<SqlQueryResult | null>(() => {
    try {
      return runMultiTableSql(
        {
          employees: parseCsvTable(SAMPLE_EMPLOYEES_CSV),
          departments: parseCsvTable(SAMPLE_DEPARTMENTS_CSV),
        },
        DEFAULT_SQL,
      );
    } catch {
      return null;
    }
  });
  const [sqlPage, setSqlPage] = useState(0);

  // Explorer state
  const [filterQuery, setFilterQuery] = useState('');
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [explorerPage, setExplorerPage] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadedInitialRef = useRef<File | null>(null);

  const loadFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setLoadError(null);
    const nextAdditions: Record<string, LoadedTableRecord> = {};
    let firstLoadedName = '';

    for (const file of files) {
      try {
        const lower = file.name.toLowerCase();
        const baseTblName = sanitizeTableName(file.name);
        let targetName = baseTblName;
        let suffix = 2;
        while (nextAdditions[targetName]) {
          targetName = `${baseTblName}_${suffix++}`;
        }

        if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
          const XLSX = await import('xlsx');
          const buf = await file.arrayBuffer();
          const wb = XLSX.read(buf, { type: 'array' });
          for (const sheetName of wb.SheetNames) {
            const sheet = wb.Sheets[sheetName];
            const csv = XLSX.utils.sheet_to_csv(sheet);
            const data = parseCsvTable(csv);
            if (data.headers.length === 0) continue;
            const sheetKey =
              wb.SheetNames.length === 1
                ? targetName
                : sanitizeTableName(`${targetName}_${sheetName}`);
            nextAdditions[sheetKey] = {
              name: sheetKey,
              sourceFile: `${file.name} (${sheetName})`,
              rawCsv: csv,
              data,
            };
            if (!firstLoadedName) firstLoadedName = sheetKey;
          }
          continue;
        }

        const txt = await file.text();
        let rawCsv = txt;
        if (lower.endsWith('.json')) {
          const parsed = JSON.parse(txt) as unknown;
          const arr = Array.isArray(parsed)
            ? parsed
            : typeof parsed === 'object' && parsed !== null
            ? [parsed]
            : [];
          if (arr.length > 0) {
            rawCsv = Papa.unparse(arr as Record<string, unknown>[]);
          }
        }

        const data = parseCsvTable(rawCsv);
        if (data.headers.length === 0) {
          throw new Error(`No columns detected in ${file.name}.`);
        }
        nextAdditions[targetName] = {
          name: targetName,
          sourceFile: file.name,
          rawCsv,
          data,
        };
        if (!firstLoadedName) firstLoadedName = targetName;
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : `Failed to load ${file.name}`);
      }
    }

    if (firstLoadedName) {
      setTables((prev) => {
        const merged = { ...prev, ...nextAdditions };
        const firstTbl = nextAdditions[firstLoadedName];
        if (firstTbl) {
          const quickSql = `SELECT * FROM ${firstLoadedName} LIMIT 100`;
          setSqlText(quickSql);
          setActiveTableName(firstLoadedName);
          setSqlPage(0);
          setExplorerPage(0);
          try {
            const tableMap = Object.fromEntries(Object.entries(merged).map(([k, v]) => [k, v.data]));
            setSqlResult(runMultiTableSql(tableMap, quickSql));
            setSqlError(null);
          } catch (e) {
            setSqlError(e instanceof Error ? e.message : 'SQL execution failed.');
          }
        }
        return merged;
      });
    }
  };

  useEffect(() => {
    if (!initialFile || loadedInitialRef.current === initialFile) return;
    loadedInitialRef.current = initialFile;
    void loadFiles([initialFile]);
  }, [initialFile]);

  const activeRecord = tables[activeTableName] ?? Object.values(tables)[0];
  const headers = activeRecord?.data.headers ?? [];
  const rowObjects = activeRecord?.data.rows ?? [];
  const rows = useMemo(
    () => rowObjects.map((rec) => headers.map((h) => rec[h] ?? '')),
    [rowObjects, headers],
  );

  const tableMapForSql = useMemo(
    () => Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.data])),
    [tables],
  );

  const runQuery = (overrideSql?: string) => {
    const queryToRun = overrideSql ?? sqlText;
    try {
      const res = runMultiTableSql(tableMapForSql, queryToRun);
      setSqlResult(res);
      setSqlError(null);
      setSqlPage(0);
    } catch (err) {
      setSqlError(err instanceof Error ? err.message : 'Invalid SQL query.');
    }
  };

  const updateActiveCsv = (newCsv: string) => {
    if (!activeRecord) return;
    const updatedData = parseCsvTable(newCsv);
    setTables((prev) => ({
      ...prev,
      [activeRecord.name]: {
        ...activeRecord,
        rawCsv: newCsv,
        data: updatedData,
      },
    }));
  };

  const removeTable = (name: string) => {
    const keys = Object.keys(tables).filter((k) => k !== name);
    if (keys.length === 0) return;
    setTables((prev) => {
      const copy = { ...prev };
      delete copy[name];
      return copy;
    });
    if (activeTableName === name) {
      setActiveTableName(keys[0]);
    }
  };

  const filteredRows = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    const list = q ? rows.filter((r) => r.some((c) => c.toLowerCase().includes(q))) : [...rows];
    if (sortCol !== null) {
      list.sort((a, b) => {
        const av = a[sortCol] ?? '';
        const bv = b[sortCol] ?? '';
        const an = Number(av);
        const bn = Number(bv);
        const cmp =
          av !== '' && bv !== '' && Number.isFinite(an) && Number.isFinite(bn)
            ? an - bn
            : av.localeCompare(bv);
        return sortAsc ? cmp : -cmp;
      });
    }
    return list;
  }, [rows, filterQuery, sortCol, sortAsc]);

  const jsonOutput = useMemo(() => {
    if (tab === 'export' && sqlResult) {
      const arr = sqlResult.rows.map((r) =>
        Object.fromEntries(sqlResult.headers.map((h, i) => [h || `col_${i + 1}`, r[i] ?? ''])),
      );
      return JSON.stringify(arr, null, 2);
    }
    const arr = rows.map((r) => Object.fromEntries(headers.map((h, i) => [h || `col_${i + 1}`, r[i] ?? ''])));
    return JSON.stringify(arr, null, 2);
  }, [tab, sqlResult, headers, rows]);

  const profile = useMemo(() => {
    return headers.map((h, idx) => {
      const vals = rows.map((r) => r[idx] ?? '');
      const nonEmpty = vals.filter((v) => v !== '');
      const nums = nonEmpty.map(Number).filter((n) => Number.isFinite(n));
      const isNum = nonEmpty.length > 0 && nums.length === nonEmpty.length;
      const missing = vals.length - nonEmpty.length;
      const missingPct = vals.length > 0 ? Math.round((missing / vals.length) * 100) : 0;
      const avg = isNum ? Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2)) : null;
      return {
        name: h || `col_${idx + 1}`,
        type: isNum ? 'Number' : 'Text',
        missing,
        missingPct,
        unique: new Set(nonEmpty).size,
        min: isNum ? Math.min(...nums) : null,
        max: isNum ? Math.max(...nums) : null,
        avg,
        median: isNum ? medianOf(nums) : null,
      };
    });
  }, [headers, rows]);

  const exportCsvSafe = (targetHeaders: string[], targetRows: string[][], filename: string) => {
    const csv = tableToCsv(targetHeaders, targetRows, true);
    publishOutput(new Blob([csv], { type: 'text/csv;charset=utf-8' }), filename, 'csv-studio');
  };

  const exportJsonOut = (targetHeaders: string[], targetRows: string[][], filename: string) => {
    const arr = targetRows.map((r) =>
      Object.fromEntries(targetHeaders.map((h, i) => [h || `col_${i + 1}`, r[i] ?? ''])),
    );
    publishOutput(new Blob([JSON.stringify(arr, null, 2)], { type: 'application/json' }), filename, 'csv-studio');
  };

  const exportXlsxOut = async (targetHeaders: string[], targetRows: string[][], filename: string) => {
    const XLSX = await import('xlsx');
    const ws = XLSX.utils.aoa_to_sheet([targetHeaders, ...targetRows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'QueryResult');
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    publishOutput(
      new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      filename,
      'csv-studio',
    );
  };

  const samplePresets = useMemo(() => {
    const tblNames = Object.keys(tables);
    const main = activeRecord?.name || tblNames[0] || 'employees';
    const firstCol = activeRecord?.data.headers[0] || '*';
    const secondCol = activeRecord?.data.headers[1] || firstCol;
    const items: Array<{ label: string; sql: string }> = [
      { label: `SELECT * (${main})`, sql: `SELECT * FROM ${main} LIMIT 100` },
      {
        label: `GROUP BY ${secondCol}`,
        sql: `SELECT ${secondCol}, COUNT(*) AS count\nFROM ${main}\nGROUP BY ${secondCol}\nORDER BY count DESC`,
      },
      {
        label: `DISTINCT ${secondCol}`,
        sql: `SELECT DISTINCT ${secondCol} FROM ${main} ORDER BY ${secondCol} ASC`,
      },
    ];
    if (tables.employees && tables.departments) {
      items.unshift({
        label: 'JOIN employees + departments',
        sql: DEFAULT_SQL,
      });
    }
    return items;
  }, [tables, activeRecord]);

  const sqlTotalPages = sqlResult ? Math.max(1, Math.ceil(sqlResult.rows.length / PAGE_SIZE)) : 1;
  const sqlPageRows = sqlResult
    ? sqlResult.rows.slice(sqlPage * PAGE_SIZE, (sqlPage + 1) * PAGE_SIZE)
    : [];

  const explorerTotalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const explorerPageRows = filteredRows.slice(explorerPage * PAGE_SIZE, (explorerPage + 1) * PAGE_SIZE);

  const tableOptions = Object.values(tables).map((t) => ({
    value: t.name,
    label: `${t.name} (${t.data.rows.length}×${t.data.headers.length})`,
  }));

  const { containerRef: tabContainerRef, registerItem: registerTabItem, pillStyle: tabPillStyle } =
    useSlidingPill(tab, Object.keys(tables).length);

  return (
    <div className="space-y-4 text-xs">
      {/* Studio Tab Bar + Active Table Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--edge)]">
        <div
          ref={tabContainerRef}
          className="relative inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]"
        >
          <div
            aria-hidden="true"
            style={tabPillStyle}
            className="sliding-pill rounded-lg bg-[var(--brand-accent)]/15 border border-[var(--brand-accent)]/60"
          />
          {([
            ['sql', 'SQL Studio'],
            ['table', 'Table Explorer'],
            ['profile', 'Column Profiler'],
            ['export', 'JSON / Export'],
          ] as const).map(([id, lbl]) => (
            <button
              key={id}
              ref={registerTabItem(id)}
              type="button"
              onClick={() => setTab(id)}
              className={`relative z-10 px-3 py-1.5 rounded-lg font-bold transition-colors ${
                tab === id
                  ? 'text-[var(--brand-accent)]'
                  : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-[var(--ink-3)]">Active Table:</span>
          <div className="w-48">
            <CustomSelect
              value={activeRecord?.name ?? ''}
              options={tableOptions}
              onChange={(val) => {
                setActiveTableName(val);
                setExplorerPage(0);
                setSortCol(null);
              }}
              size="sm"
              aria-label="Active SQL table"
            />
          </div>
          <label className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] cursor-pointer inline-flex items-center gap-1.5 font-semibold border border-[var(--edge)]">
            <Plus className="w-3.5 h-3.5" /> Add Table(s)
            <input
              type="file"
              multiple
              accept=".csv,.tsv,.txt,.json,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const list = e.target.files ? Array.from(e.target.files) : [];
                if (list.length > 0) void loadFiles(list);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-600 dark:text-rose-400 font-semibold">
          {loadError}
        </div>
      )}

      {tab === 'sql' && (
        <ToolSplitLayout
          ratio="4-8"
          stickyPreview={false}
          controls={
            <div className="space-y-4">
              <ToolSectionCard
                title="Tables & Columns"
                subtitle="Drop multiple CSV, TSV, JSON, or Excel files to query & JOIN."
              >
                <ToolDropzone
                  compact
                  multiple
                  accept=".csv,.tsv,.txt,.json,.xlsx,.xls"
                  title="Drop CSV, JSON or Excel files"
                  subtitle="Each file registers as an instant SQL table (100% local)."
                  onFiles={(files) => void loadFiles(files)}
                />
                <div className="space-y-2 pt-1 max-h-64 overflow-y-auto pr-0.5">
                  {Object.values(tables).map((tbl) => (
                    <div
                      key={tbl.name}
                      className={`rounded-xl border p-2.5 space-y-1.5 transition ${
                        tbl.name === activeRecord?.name
                          ? 'border-[var(--brand-accent)]/60 bg-[var(--brand-accent)]/5'
                          : 'border-[var(--edge)] bg-[var(--paper-2)]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTableName(tbl.name);
                            setSqlText((prev) => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${tbl.name}`);
                          }}
                          className="font-mono font-bold text-[12px] inline-flex items-center gap-1.5 hover:text-[var(--brand-accent)] truncate"
                        >
                          <Database className="w-3.5 h-3.5 shrink-0 text-[var(--brand-accent)]" />
                          <span>{tbl.name}</span>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono text-[10px] text-[var(--ink-3)]">
                            {tbl.data.rows.length} rows
                          </span>
                          {Object.keys(tables).length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeTable(tbl.name)}
                              aria-label={`Remove table ${tbl.name}`}
                              className="p-1 rounded-lg hover:bg-rose-500/15 text-[var(--ink-3)] hover:text-rose-500"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {tbl.data.headers.slice(0, 12).map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() =>
                              setSqlText((prev) => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${col}`)
                            }
                            className="px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--edge)] font-mono text-[10px] hover:border-[var(--brand-accent)]"
                          >
                            {col}
                          </button>
                        ))}
                        {tbl.data.headers.length > 12 && (
                          <span className="text-[10px] text-[var(--ink-3)] px-1">
                            +{tbl.data.headers.length - 12} more
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </ToolSectionCard>

              <ToolSectionCard title="Quick SQL Presets" muted>
                <div className="flex flex-wrap gap-1.5">
                  {samplePresets.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setSqlText(p.sql);
                        runQuery(p.sql);
                      }}
                      className="px-2.5 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--brand-accent)] font-semibold text-[11px] inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3 text-[var(--brand-accent)]" />
                      {p.label}
                    </button>
                  ))}
                </div>
              </ToolSectionCard>
            </div>
          }
          preview={
            <div className="space-y-4">
              <ToolSectionCard
                title="SQL Query Editor"
                subtitle="Supports SELECT, INNER/LEFT JOIN, WHERE (AND/OR/IN/LIKE/IS NULL), GROUP BY, HAVING, ORDER BY, LIMIT. Press Ctrl+Enter to run."
                actions={
                  <div className="flex items-center gap-1.5">
                    <CopyIconButton text={sqlText} label="Copy SQL" copiedLabel="Copied" />
                    <button
                      type="button"
                      onClick={() => runQuery()}
                      className="btn-primary px-3.5 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" /> Run SQL
                    </button>
                  </div>
                }
              >
                <textarea
                  rows={5}
                  value={sqlText}
                  onChange={(e) => setSqlText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      runQuery();
                    }
                  }}
                  spellCheck={false}
                  aria-label="SQL Query Editor"
                  className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono text-xs leading-relaxed outline-none focus:border-[var(--brand-accent)]"
                />
                {sqlError && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-600 dark:text-rose-400 font-semibold">
                    {sqlError}
                  </div>
                )}
              </ToolSectionCard>

              <ToolSectionCard
                title="Query Results"
                subtitle={
                  sqlResult
                    ? `${sqlResult.rowCount} rows × ${sqlResult.headers.length} columns · executed in ${sqlResult.durationMs} ms`
                    : 'Run a query to inspect results'
                }
                actions={
                  sqlResult && sqlResult.headers.length > 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => exportCsvSafe(sqlResult.headers, sqlResult.rows, 'sql-result.csv')}
                        className="btn-paper px-2.5 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-semibold inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" /> CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => exportJsonOut(sqlResult.headers, sqlResult.rows, 'sql-result.json')}
                        className="btn-paper px-2.5 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-semibold inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" /> JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => void exportXlsxOut(sqlResult.headers, sqlResult.rows, 'sql-result.xlsx')}
                        className="btn-primary px-2.5 py-1.5 rounded-xl font-bold inline-flex items-center gap-1"
                      >
                        <FileSpreadsheet className="w-3 h-3" /> Excel
                      </button>
                    </>
                  ) : undefined
                }
              >
                {sqlResult && sqlResult.headers.length > 0 ? (
                  <div className="space-y-2">
                    <div className="rounded-xl border border-[var(--edge)] overflow-auto max-h-[50vh] bg-[var(--surface)]">
                      <table className="w-full border-collapse text-left">
                        <thead className="sticky top-0 bg-[var(--paper-2)] border-b border-[var(--edge)]">
                          <tr>
                            <th className="py-2 px-3 opacity-50 font-mono w-10">#</th>
                            {sqlResult.headers.map((h, i) => (
                              <th key={`${h}-${i}`} className="py-2 px-3 font-bold whitespace-nowrap">
                                <span>{h}</span>
                                <span className="ml-1.5 text-[9px] font-mono px-1 py-0.5 rounded bg-[var(--surface)] border border-[var(--edge)] text-[var(--ink-3)]">
                                  {sqlResult.columnTypes[i] ?? 'text'}
                                </span>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {sqlPageRows.map((row, ri) => (
                            <tr key={ri} className="border-b border-[var(--edge)] hover:bg-black/5 dark:hover:bg-white/5">
                              <td className="py-1.5 px-3 font-mono opacity-45">{sqlPage * PAGE_SIZE + ri + 1}</td>
                              {sqlResult.headers.map((_, ci) => (
                                <td key={ci} className="py-1.5 px-3 font-mono whitespace-nowrap">
                                  {row[ci] ? row[ci] : <span className="opacity-35 italic">null</span>}
                                </td>
                              ))}
                            </tr>
                          ))}
                          {sqlPageRows.length === 0 && (
                            <tr>
                              <td colSpan={sqlResult.headers.length + 1} className="py-8 text-center text-[var(--ink-3)]">
                                Query matched 0 rows.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    {sqlTotalPages > 1 && (
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-[var(--ink-3)] font-mono">
                          Page {sqlPage + 1} of {sqlTotalPages}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={sqlPage === 0}
                            onClick={() => setSqlPage((p) => Math.max(0, p - 1))}
                            className="px-2.5 py-1 rounded-lg border border-[var(--edge)] bg-[var(--surface)] disabled:opacity-40 inline-flex items-center gap-1"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" /> Prev
                          </button>
                          <button
                            type="button"
                            disabled={sqlPage + 1 >= sqlTotalPages}
                            onClick={() => setSqlPage((p) => Math.min(sqlTotalPages - 1, p + 1))}
                            className="px-2.5 py-1 rounded-lg border border-[var(--edge)] bg-[var(--surface)] disabled:opacity-40 inline-flex items-center gap-1"
                          >
                            Next <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[var(--ink-3)] py-6 text-center">No result set yet.</p>
                )}
              </ToolSectionCard>
            </div>
          }
        />
      )}

      {tab === 'table' && (
        <ToolSectionCard
          title={`Table Explorer — ${activeRecord?.name ?? 'table'}`}
          subtitle={`${filteredRows.length} matching rows (${rows.length} total) × ${headers.length} columns`}
          actions={
            <>
              <button
                type="button"
                onClick={() => exportCsvSafe(headers, filteredRows, `${activeRecord?.name || 'data'}.csv`)}
                className="btn-paper px-3 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-semibold inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Safe CSV
              </button>
              <button
                type="button"
                onClick={() => void exportXlsxOut(headers, filteredRows, `${activeRecord?.name || 'data'}.xlsx`)}
                className="btn-primary px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1"
              >
                <Table2 className="w-3.5 h-3.5" /> Excel (.xlsx)
              </button>
            </>
          }
        >
          <div className="flex items-center gap-2 max-w-sm px-3 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
            <Search className="w-3.5 h-3.5 opacity-60" />
            <input
              value={filterQuery}
              onChange={(e) => {
                setFilterQuery(e.target.value);
                setExplorerPage(0);
              }}
              placeholder="Filter rows across all columns..."
              className="w-full bg-transparent outline-none"
            />
          </div>
          <div className="rounded-xl border border-[var(--edge)] overflow-auto max-h-[60vh] bg-[var(--surface)]">
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 bg-[var(--paper-2)] border-b border-[var(--edge)]">
                <tr>
                  <th className="py-2 px-3 opacity-50 font-mono w-10">#</th>
                  {headers.map((h, i) => (
                    <th key={i} className="py-2 px-3 font-bold whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          if (sortCol === i) setSortAsc((a) => !a);
                          else {
                            setSortCol(i);
                            setSortAsc(true);
                          }
                        }}
                        className="inline-flex items-center gap-1 hover:text-[var(--brand-accent)]"
                      >
                        <span>{h || `Col ${i + 1}`}</span>
                        <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {explorerPageRows.map((row, ri) => (
                  <tr key={ri} className="border-b border-[var(--edge)] hover:bg-black/5 dark:hover:bg-white/5">
                    <td className="py-1.5 px-3 font-mono opacity-45">{explorerPage * PAGE_SIZE + ri + 1}</td>
                    {headers.map((_, ci) => (
                      <td key={ci} className="py-1.5 px-3 font-mono whitespace-nowrap">
                        {row[ci] ? row[ci] : <span className="opacity-35 italic">null</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {explorerTotalPages > 1 && (
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[var(--ink-3)] font-mono">
                Page {explorerPage + 1} of {explorerTotalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={explorerPage === 0}
                  onClick={() => setExplorerPage((p) => Math.max(0, p - 1))}
                  className="px-2.5 py-1 rounded-lg border border-[var(--edge)] bg-[var(--surface)] disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={explorerPage + 1 >= explorerTotalPages}
                  onClick={() => setExplorerPage((p) => Math.min(explorerTotalPages - 1, p + 1))}
                  className="px-2.5 py-1 rounded-lg border border-[var(--edge)] bg-[var(--surface)] disabled:opacity-40 inline-flex items-center gap-1"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </ToolSectionCard>
      )}

      {tab === 'profile' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {profile.map((col) => (
            <div key={col.name} className="p-4 rounded-2xl border border-[var(--edge)] bg-[var(--surface)] space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm truncate">{col.name}</span>
                <span className="px-2 py-0.5 rounded bg-[var(--paper-2)] border border-[var(--edge)] font-mono text-[10px]">
                  {col.type}
                </span>
              </div>
              <div className="flex justify-between opacity-75">
                <span>Unique values</span>
                <span className="font-mono font-bold">{col.unique}</span>
              </div>
              <div className="flex justify-between opacity-75">
                <span>Missing cells</span>
                <span className="font-mono font-bold">
                  {col.missing} ({col.missingPct}%)
                </span>
              </div>
              {col.min !== null && (
                <>
                  <div className="flex justify-between opacity-75">
                    <span>Min – Max</span>
                    <span className="font-mono font-bold">
                      {col.min} – {col.max}
                    </span>
                  </div>
                  <div className="flex justify-between opacity-75">
                    <span>Mean / Median</span>
                    <span className="font-mono font-bold">
                      {col.avg} / {col.median}
                    </span>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'export' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ToolSectionCard
            title={`CSV Source (${activeRecord?.name ?? 'table'})`}
            subtitle="Edit raw CSV and query it immediately in SQL Studio."
            actions={
              <div className="flex items-center gap-1.5">
                <CopyIconButton text={activeRecord?.rawCsv ?? ''} label="Copy CSV" copiedLabel="Copied" />
                <button
                  type="button"
                  onClick={() => exportCsvSafe(headers, rows, `${activeRecord?.name || 'data'}-safe.csv`)}
                  className="btn-paper px-3 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-semibold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Safe CSV
                </button>
              </div>
            }
          >
            <textarea
              rows={14}
              value={activeRecord?.rawCsv ?? ''}
              onChange={(e) => updateActiveCsv(e.target.value)}
              className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono text-xs"
            />
          </ToolSectionCard>

          <ToolSectionCard
            title={sqlResult ? 'Last SQL Result (JSON)' : 'Table JSON'}
            subtitle="Safe downloads route through File Tray & Send-to."
            actions={
              <>
                <CopyIconButton text={jsonOutput} label="Copy JSON" copiedLabel="Copied" />
                <button
                  type="button"
                  onClick={() =>
                    exportJsonOut(
                      sqlResult?.headers ?? headers,
                      sqlResult?.rows ?? rows,
                      `${activeRecord?.name || 'data'}.json`,
                    )
                  }
                  className="btn-paper px-3 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-semibold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> JSON
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void exportXlsxOut(
                      sqlResult?.headers ?? headers,
                      sqlResult?.rows ?? rows,
                      `${activeRecord?.name || 'data'}.xlsx`,
                    )
                  }
                  className="btn-primary px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Excel (.xlsx)
                </button>
              </>
            }
          >
            <textarea
              rows={14}
              readOnly
              value={jsonOutput}
              className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono text-xs"
            />
          </ToolSectionCard>
        </div>
      )}
    </div>
  );
}
