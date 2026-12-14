import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { runCsvSql } from '../lib/csvSqlEngine';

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

export default function SpreadsheetExtendedTools({ mode }: { mode: SheetExtMode }) {
  const [textA, setTextA] = useState('name,dept,salary\nAlice,Eng,120000\nBob,Design,98000\nCara,Eng,135000\nBob,Design,98000');
  const [textB, setTextB] = useState('{"name":"PaperDesk","version":2,"features":["OCR","Excel"]}');
  const [sqlQuery, setSqlQuery] = useState('SELECT dept, COUNT(*) AS staff, SUM(salary) AS payroll FROM data GROUP BY dept');
  const [mockRows, setMockRows] = useState(25);
  const [splitSize, setSplitSize] = useState(50);
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [msg, setMsg] = useState('');

  // Quick SQL query over CSV rows (SELECT, WHERE, GROUP BY, ORDER BY, LIMIT)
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
    const toXlsx = async (file: File) => {
      const XLSX = await import('xlsx');
      const text = await file.text();
      const wb = XLSX.read(text, { type: 'string' });
      const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
      triggerDownload(
        new Blob([new Uint8Array(out)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        file.name.replace(/\.\w+$/, '.xlsx'),
      );
      setMsg('Converted CSV → XLSX');
    };
    const toCsv = async (file: File) => {
      const XLSX = await import('xlsx');
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const csv = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]);
      triggerDownload(new Blob([csv], { type: 'text/csv' }), file.name.replace(/\.\w+$/, '.csv'));
      setMsg('Converted XLSX → CSV');
    };
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2">
          <div className="font-semibold">CSV → Excel (.xlsx)</div>
          <input type="file" accept=".csv" onChange={(e) => e.target.files?.[0] && toXlsx(e.target.files[0])} />
        </div>
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2">
          <div className="font-semibold">Excel (.xlsx) → CSV</div>
          <input type="file" accept=".xlsx,.xls" onChange={(e) => e.target.files?.[0] && toCsv(e.target.files[0])} />
        </div>
        {msg && <p className="text-emerald-500">{msg}</p>}
      </div>
    );
  }

  if (mode === 'json-yaml-xml') {
    const toYaml = async () => {
      try {
        const { dump } = await import('js-yaml');
        const obj = JSON.parse(textB);
        setTextA(dump(obj, { indent: 2 }));
        setMsg('');
      } catch { setMsg('Invalid JSON'); }
    };
    const yamlToJson = async () => {
      try {
        const { load } = await import('js-yaml');
        setTextB(JSON.stringify(load(textA), null, 2));
        setMsg('');
      } catch { setMsg('Invalid YAML'); }
    };
    const toXml = async () => {
      try {
        const { XMLBuilder } = await import('fast-xml-parser');
        const builder = new XMLBuilder({ format: true, ignoreAttributes: false });
        setTextA(builder.build({ root: JSON.parse(textB) }));
        setMsg('');
      } catch { setMsg('Invalid JSON'); }
    };
    return (
      <div className="space-y-3 text-xs">
        <div className="flex flex-wrap gap-2">
          <button onClick={toYaml} className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-medium">JSON → YAML</button>
          <button onClick={yamlToJson} className="px-3.5 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 font-medium">YAML → JSON</button>
          <button onClick={toXml} className="px-3.5 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 font-medium">JSON → XML</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={10} value={textB} onChange={(e) => setTextB(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
          <textarea rows={10} value={textA} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        </div>
        {msg && <p className="text-rose-400">{msg}</p>}
      </div>
    );
  }

  if (mode === 'csv-cleaner') {
    const clean = () => {
      const seen = new Set<string>();
      const cleaned = textA
        .split('\n')
        .map((l) => l.split(',').map((c) => c.trim()).join(','))
        .filter((l) => l.replace(/,/g, '').trim() !== '')
        .filter((l) => (seen.has(l) ? false : (seen.add(l), true)));
      setTextA(cleaned.join('\n'));
      setMsg(`Cleaned to ${cleaned.length} unique rows.`);
    };
    return (
      <div className="space-y-3 text-xs">
        <div className="flex gap-2">
          <button onClick={clean} className="px-4 py-1.5 rounded-xl bg-indigo-600 text-white font-medium">Deduplicate &amp; Trim CSV</button>
          <button onClick={() => triggerDownload(new Blob([textA], { type: 'text/csv' }), 'cleaned.csv')} className="px-4 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700">Download CSV</button>
        </div>
        <textarea rows={10} value={textA} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        {msg && <p className="text-emerald-500">{msg}</p>}
      </div>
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
      <div className="space-y-3 text-xs">
        <div className="flex items-center gap-3">
          <span>Rows per file:</span>
          <input type="number" min={1} value={splitSize} onChange={(e) => setSplitSize(Math.max(1, Number(e.target.value)))} className="w-24 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5" />
          <button onClick={splitZip} className="px-4 py-1.5 rounded-xl bg-indigo-600 text-white font-medium">Split &amp; Download ZIP</button>
        </div>
        <textarea rows={9} value={textA} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        {msg && <p className="text-emerald-500">{msg}</p>}
      </div>
    );
  }

  if (mode === 'csv-chart') {
    const pts = textA.trim().split('\n').slice(1).map((l) => {
      const cols = l.split(',');
      return { label: cols[0] ?? '', val: parseFloat(cols[cols.length - 1]) || 0 };
    });
    const maxV = Math.max(1, ...pts.map((p) => p.val));
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="space-y-2">
          <div className="flex gap-2">
            <button onClick={() => setChartType('bar')} className={`px-3 py-1 rounded-lg ${chartType === 'bar' ? 'bg-indigo-600 text-white' : 'border border-zinc-300 dark:border-zinc-700'}`}>Bar Chart</button>
            <button onClick={() => setChartType('line')} className={`px-3 py-1 rounded-lg ${chartType === 'line' ? 'bg-indigo-600 text-white' : 'border border-zinc-300 dark:border-zinc-700'}`}>Line Chart</button>
          </div>
          <textarea rows={9} value={textA} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        </div>
        <svg viewBox="0 0 360 200" className="w-full h-56 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3">
          {chartType === 'bar'
            ? pts.map((p, i) => {
                const bw = 280 / Math.max(1, pts.length);
                const h = (p.val / maxV) * 140;
                return (
                  <g key={i}>
                    <rect x={40 + i * bw + 4} y={165 - h} width={Math.max(8, bw - 8)} height={h} rx={4} fill="#6366f1" />
                    <text x={40 + i * bw + bw / 2} y={182} fontSize="9" textAnchor="middle" fill="#94a3b8">{p.label.slice(0, 6)}</text>
                  </g>
                );
              })
            : pts.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="3"
                  points={pts.map((p, i) => `${40 + (i / (pts.length - 1)) * 280},${165 - (p.val / maxV) * 140}`).join(' ')}
                />
              )}
        </svg>
      </div>
    );
  }

  if (mode === 'sql-csv') {
    return (
      <div className="space-y-3 text-xs">
        <input value={sqlQuery} onChange={(e) => setSqlQuery(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-sm" />
        <textarea rows={5} value={textA} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        {sqlResult && (
          <table className="w-full border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
            <tbody>
              {sqlResult.map((r, ri) => (
                <tr key={ri} className={ri === 0 ? 'bg-indigo-500/10 font-bold' : 'border-t border-zinc-200 dark:border-zinc-800'}>
                  {r.map((c, ci) => <td key={ci} className="px-3 py-1.5">{c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <textarea rows={9} value={textA} onChange={(e) => setTextA(e.target.value)} placeholder="Paste CSV or Tab-separated Excel cells..." className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        <textarea readOnly rows={9} value={md} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
      </div>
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
      <div className="space-y-3 text-xs">
        <button onClick={extract} className="px-4 py-1.5 rounded-xl bg-indigo-600 text-white font-medium">Extract &lt;table&gt; to CSV</button>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={9} value={textB} onChange={(e) => setTextB(e.target.value)} placeholder="<table><tr><th>Name</th></tr><tr><td>PaperDesk</td></tr></table>" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
          <textarea readOnly rows={9} value={textA} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        </div>
      </div>
    );
  }

  if (mode === 'json-diff') {
    let diffLines: string[] = [];
    try {
      const a = JSON.parse(textB) as Record<string, unknown>;
      const b = JSON.parse(textA.startsWith('{') ? textA : '{"name":"PaperDesk","version":3,"offline":true}') as Record<string, unknown>;
      const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)]));
      diffLines = keys.map((k) =>
        JSON.stringify(a[k]) === JSON.stringify(b[k])
          ? `  ${k}: ${JSON.stringify(a[k])}`
          : `~ ${k}: ${JSON.stringify(a[k])}  ->  ${JSON.stringify(b[k])}`,
      );
    } catch {
      diffLines = ['Provide valid JSON in both boxes'];
    }
    return (
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={6} value={textB} onChange={(e) => setTextB(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
          <textarea rows={6} value={textA.startsWith('{') ? textA : '{"name":"PaperDesk","version":3,"offline":true}'} onChange={(e) => setTextA(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
        </div>
        <pre className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 font-mono">{diffLines.join('\n')}</pre>
      </div>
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
    <div className="space-y-3 text-xs">
      <div className="flex items-center gap-3">
        <span>Rows:</span>
        <input type="number" min={1} max={5000} value={mockRows} onChange={(e) => setMockRows(Number(e.target.value))} className="w-24 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5" />
        <button onClick={genMock} className="px-4 py-1.5 rounded-xl bg-indigo-600 text-white font-medium">Generate CSV</button>
        <button onClick={() => triggerDownload(new Blob([textA], { type: 'text/csv' }), 'mock_data.csv')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700"><Download className="w-3.5 h-3.5" /> Download</button>
      </div>
      <textarea readOnly rows={10} value={textA} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 font-mono" />
    </div>
  );
}
