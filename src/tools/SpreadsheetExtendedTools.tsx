import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Upload } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { runCsvSql } from '../lib/csvSqlEngine';
import { neutralizeCsvRows } from '../lib/csvSafe';
import { CustomSelect } from '../components/CustomSelect';
import {
  ToolDropzone,
  ToolSectionCard,
  ToolSplitLayout,
  ToolStageLayout,
} from '../components/ToolWorkspace';

export type SheetExtMode =
  | 'csv-xlsx'
  | 'json-yaml-xml'
  | 'csv-cleaner'
  | 'csv-merge-split'
  | 'csv-chart'
  | 'sql-csv'
  | 'md-table'
  | 'html-table'
  | 'json-diff'
  | 'mock-data';

export default function SpreadsheetExtendedTools({
  mode,
  initialFile,
}: {
  mode: SheetExtMode;
  initialFile?: File | null;
}) {
  const [textA, setTextA] = useState('name,dept,salary\nAlice,Eng,120000\nBob,Design,98000\nCara,Eng,135000\nBob,Design,98000');
  const [textB, setTextB] = useState('{"name":"PaperDesk","version":2,"features":["OCR","Excel"]}');
  const [jsonB, setJsonB] = useState('{"name":"PaperDesk","version":3,"offline":true}');
  const [sqlQuery, setSqlQuery] = useState('SELECT dept, COUNT(*) AS staff, SUM(salary) AS payroll FROM data GROUP BY dept');
  const [mockRows, setMockRows] = useState(25);
  const [splitSize, setSplitSize] = useState(50);
  const [chartType, setChartType] = useState<'bar' | 'line' | 'pie'>('bar');
  const [xColIdx, setXColIdx] = useState(0);
  const [yColIdx, setYColIdx] = useState(-1);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const chartSvgRef = useRef<SVGSVGElement | null>(null);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const copyOut = (val: string) => {
    navigator.clipboard.writeText(val).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  useEffect(() => {
    if (!initialFile) return;
    const name = initialFile.name.toLowerCase();
    if (mode === 'csv-xlsx') {
      if (name.endsWith('.csv')) void toXlsx(initialFile);
      else if (/\.(xlsx|xls)$/i.test(name)) void toCsv(initialFile);
    } else if (mode === 'json-yaml-xml' || mode === 'json-diff') {
      if (name.endsWith('.json')) {
        initialFile.text().then(setTextB).catch(() => {});
      } else if (/\.(yaml|yml|xml)$/i.test(name)) {
        initialFile.text().then(setTextA).catch(() => {});
      }
    } else if (/\.(csv|tsv|txt)$/i.test(name)) {
      initialFile.text().then(setTextA).catch(() => {});
    } else if (/\.(xlsx|xls)$/i.test(name)) {
      (async () => {
        try {
          const XLSX = await import('xlsx');
          const wb = XLSX.read(await initialFile.arrayBuffer(), { type: 'array' });
          setTextA(XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]));
        } catch {
          // ignore unreadable workbook
        }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile, mode]);

  const toXlsx = async (file: File) => {
    setErrMsg('');
    try {
      const XLSX = await import('xlsx');
      const text = await file.text();
      const wb = XLSX.read(text, { type: 'string' });
      const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
      triggerDownload(
        new Blob([new Uint8Array(out)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        file.name.replace(/\.\w+$/, '.xlsx'),
      );
      setMsg(`Converted ${file.name} → XLSX`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to convert CSV to XLSX.');
    }
  };

  const toCsv = async (file: File) => {
    setErrMsg('');
    try {
      const XLSX = await import('xlsx');
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const csv = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]);
      triggerDownload(new Blob([csv], { type: 'text/csv' }), file.name.replace(/\.\w+$/, '.csv'));
      setMsg(`Converted ${file.name} → CSV`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to convert Excel file to CSV.');
    }
  };

  const sqlResult = useMemo(() => {
    if (mode !== 'sql-csv') return null;
    try {
      const res = runCsvSql(textA, sqlQuery);
      return [res.headers, ...res.rows];
    } catch {
      return [['Error parsing query']];
    }
  }, [mode, textA, sqlQuery]);

  if (mode === 'csv-xlsx') {
    return (
      <div className="space-y-4 text-xs">
        <ToolSplitLayout
          ratio="6-6"
          stickyPreview={false}
          controls={
            <ToolDropzone
              accept=".csv"
              icon={<Upload className="w-6 h-6 text-[var(--brand-accent)]" />}
              title="CSV → Excel (.xlsx)"
              subtitle="Select or drop a .csv file to download cleanly formatted .xlsx"
              onFiles={(list) => list[0] && void toXlsx(list[0])}
            />
          }
          preview={
            <ToolDropzone
              accept=".xlsx,.xls"
              icon={<Upload className="w-6 h-6 text-emerald-500" />}
              title="Excel (.xlsx) → CSV"
              subtitle="Select or drop an .xlsx/.xls workbook to export the first sheet as .csv"
              onFiles={(list) => list[0] && void toCsv(list[0])}
            />
          }
        />
        {errMsg && <p className="text-rose-500 font-semibold">{errMsg}</p>}
        {msg && <p className="text-emerald-500 font-semibold">{msg}</p>}
      </div>
    );
  }

  if (mode === 'json-yaml-xml') {
    const toYaml = async () => {
      try {
        const { dump } = await import('js-yaml');
        const obj = JSON.parse(textB);
        setTextA(dump(obj, { indent: 2 }));
        setErrMsg('');
      } catch { setErrMsg('Invalid JSON'); }
    };
    const yamlToJson = async () => {
      try {
        const { load } = await import('js-yaml');
        setTextB(JSON.stringify(load(textA), null, 2));
        setErrMsg('');
      } catch { setErrMsg('Invalid YAML'); }
    };
    const toXml = async () => {
      try {
        const { XMLBuilder } = await import('fast-xml-parser');
        const builder = new XMLBuilder({ format: true, ignoreAttributes: false });
        setTextA(builder.build({ root: JSON.parse(textB) }));
        setErrMsg('');
      } catch { setErrMsg('Invalid JSON'); }
    };
    return (
      <ToolSplitLayout
        ratio="6-6"
        stickyPreview={false}
        topBar={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={toYaml} className="btn-primary px-3.5 py-1.5 rounded-xl font-bold">JSON → YAML</button>
            <button type="button" onClick={yamlToJson} className="btn-paper px-3.5 py-1.5 rounded-xl bg-[var(--surface)] font-semibold">YAML → JSON</button>
            <button type="button" onClick={toXml} className="btn-paper px-3.5 py-1.5 rounded-xl bg-[var(--surface)] font-semibold">JSON → XML</button>
            {errMsg && <span className="text-rose-500 font-semibold ml-auto">{errMsg}</span>}
          </div>
        }
        controls={
          <ToolSectionCard title="JSON Input">
            <textarea rows={12} value={textB} onChange={(e) => setTextB(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
          </ToolSectionCard>
        }
        preview={
          <ToolSectionCard title="YAML / XML Output">
            <textarea rows={12} value={textA} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
          </ToolSectionCard>
        }
      />
    );
  }

  if (mode === 'csv-cleaner') {
    const clean = async () => {
      const Papa = (await import('papaparse')).default;
      const parsed = Papa.parse<string[]>(textA.trim(), { skipEmptyLines: 'greedy' });
      const seen = new Set<string>();
      const cleanedRows: string[][] = [];
      for (const row of parsed.data) {
        const trimmed = row.map((cell) => String(cell ?? '').trim());
        if (trimmed.every((c) => c === '')) continue;
        const key = JSON.stringify(trimmed);
        if (!seen.has(key)) {
          seen.add(key);
          cleanedRows.push(trimmed);
        }
      }
      setTextA(Papa.unparse(neutralizeCsvRows(cleanedRows)));
      setMsg(`Cleaned to ${cleanedRows.length} unique rows (RFC 4180 quote-safe).`);
    };
    return (
      <ToolSectionCard
        title="CSV Cleaner & Deduplicator"
        subtitle="Trims whitespace, drops blank rows, and removes exact duplicates safely"
        actions={
          <>
            <button type="button" onClick={clean} className="btn-primary px-4 py-1.5 rounded-xl font-bold">Deduplicate &amp; Trim CSV</button>
            <button type="button" onClick={() => triggerDownload(new Blob([textA], { type: 'text/csv' }), 'cleaned.csv')} className="btn-paper px-4 py-1.5 rounded-xl bg-[var(--paper-2)] font-semibold">Download CSV</button>
          </>
        }
      >
        <textarea rows={11} value={textA} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono text-xs" />
        {msg && <p className="text-emerald-500 font-semibold text-xs">{msg}</p>}
      </ToolSectionCard>
    );
  }

  if (mode === 'csv-merge-split') {
    const splitZip = async () => {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      const lines = textA.trim().split('\n');
      const header = lines[0];
      const body = lines.slice(1);
      for (let i = 0, part = 1; i < body.length; i += splitSize, part++) {
        zip.file(`part_${part}.csv`, [header, ...body.slice(i, i + splitSize)].join('\n'));
      }
      triggerDownload(await zip.generateAsync({ type: 'blob' }), 'split_csvs.zip');
      setMsg('Split CSV chunks packed into ZIP.');
    };
    return (
      <ToolSectionCard
        title="Split CSV into Chunks"
        subtitle="Preserves header row in every exported part file"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="opacity-70 text-xs">Rows per file:</span>
            <input type="number" min={1} value={splitSize} onChange={(e) => setSplitSize(Math.max(1, Number(e.target.value)))} className="w-20 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-2.5 py-1.5 text-xs" />
            <button type="button" onClick={splitZip} className="btn-primary px-4 py-1.5 rounded-xl font-bold text-xs">Split &amp; Download ZIP</button>
          </div>
        }
      >
        <textarea rows={10} value={textA} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono text-xs" />
        {msg && <p className="text-emerald-500 font-semibold text-xs">{msg}</p>}
      </ToolSectionCard>
    );
  }

  if (mode === 'csv-chart') {
    const rawLines = textA.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
    const splitCsvLine = (line: string) => {
      const cells: string[] = [];
      let cur = '';
      let inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
          else inQ = !inQ;
        } else if (ch === ',' && !inQ) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };
    const headers = rawLines.length > 0 ? splitCsvLine(rawLines[0]) : ['Label', 'Value'];
    const safeX = Math.min(Math.max(0, xColIdx), Math.max(0, headers.length - 1));
    const safeY = yColIdx >= 0 && yColIdx < headers.length ? yColIdx : Math.max(0, headers.length - 1);
    const pts = rawLines.slice(1).map((l) => {
      const cols = splitCsvLine(l);
      return {
        label: cols[safeX] ?? '',
        val: parseFloat((cols[safeY] ?? '').replace(/[^0-9.-]/g, '')) || 0,
      };
    });
    const maxV = Math.max(1, ...pts.map((p) => Math.abs(p.val)));
    const totalV = pts.reduce((s, p) => s + Math.max(0, p.val), 0) || 1;
    const CHART_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6', '#ef4444', '#14b8a6'];

    const downloadChartSvg = () => {
      if (!chartSvgRef.current) return;
      const svgStr = new XMLSerializer().serializeToString(chartSvgRef.current);
      triggerDownload(new Blob([svgStr], { type: 'image/svg+xml' }), `chart_${chartType}.svg`);
    };
    const downloadChartPng = () => {
      if (!chartSvgRef.current) return;
      const svgStr = new XMLSerializer().serializeToString(chartSvgRef.current);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 960;
        c.height = 560;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => b && triggerDownload(b, `chart_${chartType}.png`), 'image/png');
      };
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
    };

    const hovered = hoveredIdx !== null ? pts[hoveredIdx] : null;

    return (
      <ToolSplitLayout
        ratio="5-7"
        controls={
          <ToolSectionCard title="Chart Data & Axes">
            <div className="flex flex-wrap gap-1.5">
              {(['bar', 'line', 'pie'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setChartType(t)}
                  className={`px-3 py-1.5 rounded-xl font-semibold capitalize ${chartType === t ? 'btn-primary' : 'btn-paper bg-[var(--paper-2)]'}`}
                >
                  {t} Chart
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="opacity-65 block mb-1">Label Column (X)</span>
                <CustomSelect
                  size="sm"
                  value={String(safeX)}
                  onChange={(v) => setXColIdx(Number(v))}
                  aria-label="Label Column"
                  className="w-full"
                  options={headers.map((h, i) => ({ value: String(i), label: h || `Col ${i + 1}` }))}
                />
              </div>
              <div>
                <span className="opacity-65 block mb-1">Value Column (Y)</span>
                <CustomSelect
                  size="sm"
                  value={String(safeY)}
                  onChange={(v) => setYColIdx(Number(v))}
                  aria-label="Value Column"
                  className="w-full"
                  options={headers.map((h, i) => ({ value: String(i), label: h || `Col ${i + 1}` }))}
                />
              </div>
            </div>
            <textarea rows={9} value={textA} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
          </ToolSectionCard>
        }
        preview={
          <ToolSectionCard
            muted
            title="Live Interactive Chart"
            subtitle={
              hovered
                ? `${hovered.label}: ${hovered.val.toLocaleString()} (${((Math.max(0, hovered.val) / totalV) * 100).toFixed(1)}%)`
                : `${pts.length} data point(s) · Hover chart to inspect values`
            }
            actions={
              <>
                <button type="button" onClick={downloadChartPng} className="btn-primary px-3 py-1.5 rounded-xl font-semibold inline-flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" /> PNG
                </button>
                <button type="button" onClick={downloadChartSvg} className="btn-paper px-3 py-1.5 rounded-xl bg-[var(--surface)] font-semibold inline-flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" /> SVG
                </button>
              </>
            }
          >
            <svg
              ref={chartSvgRef}
              viewBox="0 0 480 260"
              xmlns="http://www.w3.org/2000/svg"
              className="w-full h-72 rounded-2xl border border-[var(--edge)] bg-white dark:bg-zinc-950 p-2"
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {chartType !== 'pie' && (
                <>
                  {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                    const y = 215 - frac * 175;
                    return (
                      <g key={frac}>
                        <line x1="52" y1={y} x2="460" y2={y} stroke="#94a3b8" strokeOpacity="0.22" strokeDasharray="3 3" />
                        <text x="46" y={y + 3} fontSize="9" textAnchor="end" fill="#64748b">
                          {Math.round(maxV * frac).toLocaleString()}
                        </text>
                      </g>
                    );
                  })}
                </>
              )}

              {chartType === 'bar' &&
                pts.map((p, i) => {
                  const bw = 400 / Math.max(1, pts.length);
                  const h = (Math.max(0, p.val) / maxV) * 175;
                  const active = hoveredIdx === i;
                  return (
                    <g key={i} onMouseEnter={() => setHoveredIdx(i)} className="cursor-pointer">
                      <rect
                        x={56 + i * bw + 4}
                        y={215 - h}
                        width={Math.max(8, bw - 8)}
                        height={h}
                        rx={4}
                        fill={CHART_COLORS[i % CHART_COLORS.length]}
                        opacity={hoveredIdx === null || active ? 1 : 0.45}
                      />
                      <text x={56 + i * bw + bw / 2} y={232} fontSize="9" textAnchor="middle" fill="#64748b">
                        {p.label.slice(0, 9)}
                      </text>
                    </g>
                  );
                })}

              {chartType === 'line' && pts.length > 0 && (
                <>
                  {pts.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#6366f1"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={pts.map((p, i) => `${60 + (i / (pts.length - 1)) * 390},${215 - (Math.max(0, p.val) / maxV) * 175}`).join(' ')}
                    />
                  )}
                  {pts.map((p, i) => {
                    const cx = pts.length > 1 ? 60 + (i / (pts.length - 1)) * 390 : 255;
                    const cy = 215 - (Math.max(0, p.val) / maxV) * 175;
                    return (
                      <g key={i} onMouseEnter={() => setHoveredIdx(i)} className="cursor-pointer">
                        <circle cx={cx} cy={cy} r={hoveredIdx === i ? 6 : 4} fill={CHART_COLORS[i % CHART_COLORS.length]} stroke="#ffffff" strokeWidth="1.5" />
                        <text x={cx} y={232} fontSize="9" textAnchor="middle" fill="#64748b">{p.label.slice(0, 9)}</text>
                      </g>
                    );
                  })}
                </>
              )}

              {chartType === 'pie' && (() => {
                let angle = -Math.PI / 2;
                const cx = 170;
                const cy = 130;
                const r = 92;
                return (
                  <>
                    {pts.map((p, i) => {
                      const share = Math.max(0, p.val) / totalV;
                      const sweep = share * Math.PI * 2;
                      const x1 = cx + r * Math.cos(angle);
                      const y1 = cy + r * Math.sin(angle);
                      const endAngle = angle + sweep;
                      const x2 = cx + r * Math.cos(endAngle);
                      const y2 = cy + r * Math.sin(endAngle);
                      const largeArc = sweep > Math.PI ? 1 : 0;
                      const d = sweep >= Math.PI * 1.999
                        ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
                        : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
                      angle = endAngle;
                      return (
                        <path
                          key={i}
                          d={d}
                          fill={CHART_COLORS[i % CHART_COLORS.length]}
                          opacity={hoveredIdx === null || hoveredIdx === i ? 1 : 0.45}
                          onMouseEnter={() => setHoveredIdx(i)}
                          className="cursor-pointer"
                        />
                      );
                    })}
                    <circle cx={cx} cy={cy} r={42} fill="#ffffff" className="dark:fill-zinc-950" />
                    <text x={cx} y={cy + 4} textAnchor="middle" fontSize="10" fontWeight="bold" fill="#64748b">
                      {totalV.toLocaleString()}
                    </text>
                    {pts.slice(0, 8).map((p, i) => (
                      <g key={i} transform={`translate(292, ${36 + i * 24})`} onMouseEnter={() => setHoveredIdx(i)} className="cursor-pointer">
                        <rect width="10" height="10" rx="2" fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        <text x="16" y="9" fontSize="10" fill="#64748b">
                          {p.label.slice(0, 12)} ({((Math.max(0, p.val) / totalV) * 100).toFixed(0)}%)
                        </text>
                      </g>
                    ))}
                  </>
                );
              })()}
            </svg>
          </ToolSectionCard>
        }
      />
    );
  }

  if (mode === 'sql-csv') {
    const exportSqlCsv = () => {
      if (!sqlResult) return;
      const csv = sqlResult.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      triggerDownload(new Blob([csv], { type: 'text/csv' }), 'sql_result.csv');
    };
    return (
      <ToolStageLayout
        topBar={
          <div className="flex flex-wrap gap-2">
            <input value={sqlQuery} onChange={(e) => setSqlQuery(e.target.value)} className="flex-1 min-w-[220px] rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-2 font-mono text-xs sm:text-sm" />
            <button type="button" onClick={exportSqlCsv} className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
        }
        stage={
          sqlResult && (
            <div className="overflow-x-auto rounded-xl border border-[var(--edge)] bg-[var(--surface)]">
              <table className="w-full text-xs">
                <tbody>
                  {sqlResult.map((r, ri) => (
                    <tr key={ri} className={ri === 0 ? 'bg-[var(--brand-accent)]/12 font-bold' : 'border-t border-[var(--edge)]'}>
                      {r.map((c, ci) => <td key={ci} className="px-3 py-2 whitespace-nowrap">{c}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        controls={
          <div className="space-y-1.5">
            <span className="font-bold opacity-75 block">Source CSV Table (`data`)</span>
            <textarea rows={6} value={textA} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono text-xs" />
          </div>
        }
      />
    );
  }

  if (mode === 'md-table') {
    const rows = textA.trim().split('\n').map((l) => l.split(/,|\t/));
    const md = rows.length
      ? [
          '| ' + rows[0].join(' | ') + ' |',
          '| ' + rows[0].map(() => '---').join(' | ') + ' |',
          ...rows.slice(1).map((r) => '| ' + r.join(' | ') + ' |'),
        ].join('\n')
      : '';
    return (
      <ToolSplitLayout
        ratio="6-6"
        stickyPreview={false}
        controls={
          <ToolSectionCard title="CSV or Excel Tab-Separated Input">
            <textarea rows={10} value={textA} onChange={(e) => setTextA(e.target.value)} placeholder="Paste CSV or Tab-separated Excel cells..." className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
          </ToolSectionCard>
        }
        preview={
          <ToolSectionCard
            title="Markdown Table Output"
            actions={
              <button type="button" onClick={() => copyOut(md)} className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold">
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy Markdown'}
              </button>
            }
          >
            <textarea readOnly rows={10} value={md} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
          </ToolSectionCard>
        }
      />
    );
  }

  if (mode === 'html-table') {
    const extract = () => {
      const doc = new DOMParser().parseFromString(textB, 'text/html');
      const rows = Array.from(doc.querySelectorAll('tr')).map((tr) =>
        Array.from(tr.querySelectorAll('th,td')).map((td) => td.textContent?.trim() ?? ''),
      );
      setTextA(rows.map((r) => r.join(',')).join('\n'));
    };
    return (
      <ToolSplitLayout
        ratio="6-6"
        stickyPreview={false}
        controls={
          <ToolSectionCard
            title="HTML Table Markup"
            actions={<button type="button" onClick={extract} className="btn-primary px-3.5 py-1.5 rounded-xl font-bold">Extract &lt;table&gt; to CSV</button>}
          >
            <textarea rows={10} value={textB} onChange={(e) => setTextB(e.target.value)} placeholder="<table><tr><th>Name</th></tr><tr><td>PaperDesk</td></tr></table>" className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
          </ToolSectionCard>
        }
        preview={
          <ToolSectionCard
            title="Extracted CSV"
            actions={
              <button type="button" onClick={() => copyOut(textA)} className="btn-paper inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--paper-2)] font-semibold">
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy CSV'}
              </button>
            }
          >
            <textarea readOnly rows={10} value={textA} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
          </ToolSectionCard>
        }
      />
    );
  }

  if (mode === 'json-diff') {
    let diffLines: string[] = [];
    try {
      const a = JSON.parse(textB) as Record<string, unknown>;
      const b = JSON.parse(jsonB) as Record<string, unknown>;
      const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)]));
      diffLines = keys.map((k) =>
        JSON.stringify(a[k]) === JSON.stringify(b[k])
          ? `  ${k}: ${JSON.stringify(a[k])}`
          : `~ ${k}: ${JSON.stringify(a[k])}  ->  ${JSON.stringify(b[k])}`,
      );
    } catch {
      diffLines = ['Provide valid JSON objects in both boxes'];
    }
    return (
      <ToolStageLayout
        stage={
          <pre className="p-3.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-mono text-xs overflow-x-auto">{diffLines.join('\n')}</pre>
        }
        controls={
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1.5 block">
              <span className="font-bold opacity-75 block">JSON A (Original)</span>
              <textarea rows={7} value={textB} onChange={(e) => setTextB(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
            </label>
            <label className="space-y-1.5 block">
              <span className="font-bold opacity-75 block">JSON B (Updated)</span>
              <textarea rows={7} value={jsonB} onChange={(e) => setJsonB(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono" />
            </label>
          </div>
        }
      />
    );
  }

  // Mock Data Generator
  const genMock = () => {
    const first = ['Aarav', 'Maya', 'Liam', 'Noah', 'Zara', 'Elena', 'Rohan'];
    const roles = ['Engineer', 'Designer', 'Analyst', 'Manager'];
    const rows = ['id,name,email,role'];
    for (let i = 1; i <= mockRows; i++) {
      const n = first[i % first.length];
      rows.push(`${i},${n} User,${n.toLowerCase()}${i}@example.com,${roles[i % roles.length]}`);
    }
    setTextA(rows.join('\n'));
  };
  return (
    <ToolSectionCard
      title="Mock CSV Data Generator"
      subtitle="Generate clean sample user datasets for testing spreadsheets or SQL"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <span className="opacity-70 text-xs">Rows:</span>
          <input type="number" min={1} max={5000} value={mockRows} onChange={(e) => setMockRows(Math.max(1, Math.min(5000, Number(e.target.value))))} className="w-20 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-2.5 py-1.5 text-xs" />
          <button type="button" onClick={genMock} className="btn-primary px-3.5 py-1.5 rounded-xl font-bold text-xs">Generate CSV</button>
          <button type="button" onClick={() => triggerDownload(new Blob([textA], { type: 'text/csv' }), 'mock_data.csv')} className="btn-paper inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--paper-2)] font-semibold text-xs"><Download className="w-3.5 h-3.5" /> Download</button>
        </div>
      }
    >
      <textarea readOnly rows={11} value={textA} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 font-mono text-xs" />
    </ToolSectionCard>
  );
}
