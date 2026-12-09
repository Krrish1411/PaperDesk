import { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Search, Upload } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';

const SAMPLE_CSV = `name,department,salary,city,status
Alice Johnson,Engineering,118000,San Francisco,Active
Bob Patel,Design,96000,Austin,Active
Cara Lin,Marketing,84000,New York,Active
David Kim,Engineering,124000,Seattle,On Leave
Eva Gomez,Finance,92000,Chicago,Active`;

function parseCsvRows(raw: string): { headers: string[]; rows: string[][] } {
  const lines = raw.trim().split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0) return { headers: [], rows: [] };
  const splitLine = (line: string) => {
    const cells: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cells.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  };
  const headers = splitLine(lines[0]);
  const rows = lines.slice(1).map(splitLine);
  return { headers, rows };
}

export default function CsvStudioTool({ initialFile }: { initialFile?: File | null }) {
  const [rawCsv, setRawCsv] = useState(SAMPLE_CSV);
  const [tab, setTab] = useState<'table' | 'profile' | 'json'>('table');
  const [query, setQuery] = useState('');
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortAsc, setSortAsc] = useState(true);

  if (initialFile && rawCsv === SAMPLE_CSV) {
    initialFile.text().then((t) => t && setRawCsv(t)).catch(() => {});
  }

  const { headers, rows } = useMemo(() => parseCsvRows(rawCsv), [rawCsv]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = q ? rows.filter((r) => r.some((c) => c.toLowerCase().includes(q))) : [...rows];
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
  }, [rows, query, sortCol, sortAsc]);

  const jsonOutput = useMemo(() => {
    const arr = rows.map((r) => Object.fromEntries(headers.map((h, i) => [h || `col_${i + 1}`, r[i] ?? ''])));
    return JSON.stringify(arr, null, 2);
  }, [headers, rows]);

  const profile = useMemo(() => {
    return headers.map((h, idx) => {
      const vals = rows.map((r) => r[idx] ?? '');
      const nonEmpty = vals.filter((v) => v !== '');
      const nums = nonEmpty.map(Number).filter((n) => Number.isFinite(n));
      const isNum = nonEmpty.length > 0 && nums.length === nonEmpty.length;
      return {
        name: h || `col_${idx + 1}`,
        type: isNum ? 'Number' : 'Text',
        missing: vals.length - nonEmpty.length,
        unique: new Set(nonEmpty).size,
        min: isNum ? Math.min(...nums) : null,
        max: isNum ? Math.max(...nums) : null,
      };
    });
  }, [headers, rows]);

  const exportXlsx = async () => {
    const XLSX = await import('xlsx');
    const ws = XLSX.utils.aoa_to_sheet([headers, ...filteredRows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    triggerDownload(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'data-export.xlsx');
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Top Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--edge)]">
        <div className="flex flex-wrap items-center gap-2">
          <label className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] cursor-pointer inline-flex items-center gap-1.5 font-semibold">
            <Upload className="w-3.5 h-3.5" /> Load CSV / JSON
            <input
              type="file"
              accept=".csv,.tsv,.txt,.json"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const txt = await f.text();
                if (f.name.endsWith('.json')) {
                  try {
                    const arr = JSON.parse(txt) as Record<string, unknown>[];
                    if (Array.isArray(arr) && arr.length > 0) {
                      const keys = Object.keys(arr[0]);
                      setRawCsv([keys.join(','), ...arr.map((o) => keys.map((k) => String(o[k] ?? '')).join(','))].join('\n'));
                      return;
                    }
                  } catch {
                    // fallback raw
                  }
                }
                setRawCsv(txt);
              }}
            />
          </label>
          <span className="font-mono opacity-70">{rows.length} rows × {headers.length} columns</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {([['table', 'Table Explorer'], ['profile', 'Column Profiler'], ['json', 'CSV ↔ JSON']] as const).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-xl font-semibold border ${
                tab === id ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'
              }`}
            >
              {lbl}
            </button>
          ))}
          <button type="button" onClick={() => triggerDownload(new Blob([rawCsv], { type: 'text/csv' }), 'data.csv')} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={() => triggerDownload(new Blob([jsonOutput], { type: 'application/json' }), 'data.json')} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button type="button" onClick={exportXlsx} className="btn-primary px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> Excel (.xlsx)
          </button>
        </div>
      </div>

      {tab === 'table' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 max-w-sm px-3 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)]">
            <Search className="w-3.5 h-3.5 opacity-60" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter rows..." className="w-full bg-transparent outline-none" />
          </div>
          <div className="rounded-2xl border border-[var(--edge)] overflow-auto max-h-[60vh] bg-[var(--surface)]">
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 bg-[var(--paper-2)] border-b border-[var(--edge)]">
                <tr>
                  <th className="py-2 px-3 opacity-50 font-mono w-10">#</th>
                  {headers.map((h, i) => (
                    <th key={i} className="py-2 px-3 font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          if (sortCol === i) setSortAsc((a) => !a);
                          else { setSortCol(i); setSortAsc(true); }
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
                {filteredRows.slice(0, 500).map((row, ri) => (
                  <tr key={ri} className="border-b border-[var(--edge)] hover:bg-black/5 dark:hover:bg-white/5">
                    <td className="py-1.5 px-3 font-mono opacity-45">{ri + 1}</td>
                    {headers.map((_, ci) => (
                      <td key={ci} className="py-1.5 px-3 font-mono">
                        {row[ci] ? row[ci] : <span className="opacity-35 italic">null</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {profile.map((col) => (
            <div key={col.name} className="p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm">{col.name}</span>
                <span className="px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--edge)] font-mono text-[10px]">{col.type}</span>
              </div>
              <div className="flex justify-between opacity-75"><span>Unique values</span><span className="font-mono font-bold">{col.unique}</span></div>
              <div className="flex justify-between opacity-75"><span>Missing cells</span><span className="font-mono font-bold">{col.missing}</span></div>
              {col.min !== null && (
                <div className="flex justify-between opacity-75"><span>Range</span><span className="font-mono font-bold">{col.min} – {col.max}</span></div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'json' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <span className="font-bold opacity-75">CSV Input (Editable)</span>
            <textarea rows={14} value={rawCsv} onChange={(e) => setRawCsv(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 font-mono" />
          </div>
          <div className="space-y-1.5">
            <span className="font-bold opacity-75">JSON Output</span>
            <textarea rows={14} readOnly value={jsonOutput} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
          </div>
        </div>
      )}
    </div>
  );
}
