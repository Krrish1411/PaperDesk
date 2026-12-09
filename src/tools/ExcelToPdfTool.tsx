import { useEffect, useState } from 'react';
import { Download, FileOutput, LayoutGrid, Loader2, TableProperties, Upload } from 'lucide-react';
import {
  ExcelToPdfEngine,
  PdfOrientation,
  PdfTheme,
  SheetData,
  convertSheetsToPdf,
} from '../lib/excelToPdfEngine';

export default function ExcelToPdfTool({ initialFile }: { initialFile?: File | null }) {
  const [fileName, setFileName] = useState('');
  const [sheets, setSheets] = useState<SheetData[]>([]);
  const [activeSheet, setActiveSheet] = useState(0);
  const [engine, setEngine] = useState<ExcelToPdfEngine>('vector');
  const [orientation, setOrientation] = useState<PdfOrientation>('landscape');
  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [theme, setTheme] = useState<PdfTheme>('striped');
  const [includeGridHeaders, setIncludeGridHeaders] = useState(true);
  const [converting, setConverting] = useState(false);

  const handleFile = async (file: File) => {
    const buf = await file.arrayBuffer();
    const XLSX = await import('xlsx');
    const wb = XLSX.read(buf, { type: 'array' });
    const parsed: SheetData[] = wb.SheetNames.map((name) => {
      const aoa = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[name], { header: 1, defval: '' });
      return {
        name,
        rows: aoa.map((r) => r.map((c) => String(c ?? ''))),
      };
    });
    setFileName(file.name);
    setSheets(parsed);
    setActiveSheet(0);
  };

  useEffect(() => {
    if (initialFile && /\.(xlsx|xls|csv)$/i.test(initialFile.name)) {
      handleFile(initialFile);
    }
  }, [initialFile]);

  const handleExport = async () => {
    if (sheets.length === 0) return;
    setConverting(true);
    try {
      const base = fileName.replace(/\.(xlsx|xls|csv)$/i, '') || 'spreadsheet';
      await convertSheetsToPdf(sheets, base, {
        engine,
        orientation,
        pageSize,
        theme,
        includeSheetTitle: true,
        includeGridHeaders,
      });
    } finally {
      setConverting(false);
    }
  };

  const previewSheet = sheets[activeSheet];

  return (
    <div className="space-y-5">
      {/* Dual Engine Selector */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <button
          onClick={() => setEngine('vector')}
          className={`text-left p-3.5 rounded-xl border transition ${
            engine === 'vector'
              ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/40'
              : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center gap-2 font-medium text-sm mb-1">
            <TableProperties className={`w-4 h-4 ${engine === 'vector' ? 'text-indigo-400' : 'text-zinc-400'}`} />
            Engine A: Vector Table PDF
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Searchable selectable text, automatic column wrapping, multi-page headers (`jsPDF AutoTable`).
          </p>
        </button>

        <button
          onClick={() => setEngine('visual')}
          className={`text-left p-3.5 rounded-xl border transition ${
            engine === 'visual'
              ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/40'
              : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center gap-2 font-medium text-sm mb-1">
            <LayoutGrid className={`w-4 h-4 ${engine === 'visual' ? 'text-indigo-400' : 'text-zinc-400'}`} />
            Engine B: Visual Grid Sheet
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Preserves classic Excel grid appearance with A/B/C column headers and row numbers.
          </p>
        </button>
      </div>

      {/* Layout Options */}
      <div className="flex flex-wrap items-center gap-4 text-xs bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
        <label className="flex items-center gap-2">
          <span className="text-zinc-500">Orientation:</span>
          <select
            value={orientation}
            onChange={(e) => setOrientation(e.target.value as PdfOrientation)}
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1"
          >
            <option value="landscape">Landscape (Recommended)</option>
            <option value="portrait">Portrait</option>
          </select>
        </label>

        <label className="flex items-center gap-2">
          <span className="text-zinc-500">Paper:</span>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(e.target.value as 'a4' | 'letter')}
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1"
          >
            <option value="a4">A4</option>
            <option value="letter">Letter</option>
          </select>
        </label>

        <label className="flex items-center gap-2">
          <span className="text-zinc-500">Style:</span>
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value as PdfTheme)}
            className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1"
          >
            <option value="striped">Zebra Striped</option>
            <option value="grid">Full Grid</option>
            <option value="plain">Minimal Plain</option>
          </select>
        </label>

        {engine === 'visual' && (
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeGridHeaders}
              onChange={(e) => setIncludeGridHeaders(e.target.checked)}
              className="rounded accent-indigo-500"
            />
            <span>Show A/B/C & 1/2/3 grid headers</span>
          </label>
        )}
      </div>

      {/* Dropzone */}
      <label
        className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-8 cursor-pointer transition bg-zinc-50/50 dark:bg-zinc-900/20"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f);
        }}
      >
        <Upload className="w-7 h-7 text-emerald-400 mb-2" />
        <p className="text-sm font-medium">
          {fileName || 'Drop an Excel (.xlsx / .xls) or CSV file here'}
        </p>
        <p className="text-xs text-zinc-500 mt-1">All sheets converted locally in browser RAM</p>
        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
      </label>

      {sheets.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {sheets.map((s, idx) => (
                <button
                  key={s.name + idx}
                  onClick={() => setActiveSheet(idx)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                    idx === activeSheet
                      ? 'bg-indigo-600 text-white'
                      : 'border border-zinc-200 dark:border-zinc-800 text-zinc-500'
                  }`}
                >
                  {s.name} ({s.rows.length} rows)
                </button>
              ))}
            </div>

            <button
              disabled={converting}
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium transition"
            >
              {converting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileOutput className="w-4 h-4" />
              )}
              {converting ? 'Rendering PDF...' : 'Export PDF'}
              <Download className="w-3.5 h-3.5 opacity-80" />
            </button>
          </div>

          {previewSheet && (
            <div className="max-h-72 overflow-auto border border-zinc-200 dark:border-zinc-800 rounded-xl">
              <table className="w-full text-xs border-collapse">
                <tbody>
                  {previewSheet.rows.slice(0, 60).map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className={
                        rIdx === 0
                          ? 'bg-indigo-500/10 font-semibold'
                          : 'border-t border-zinc-200 dark:border-zinc-800/80'
                      }
                    >
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="px-2.5 py-1.5 border-r border-zinc-200 dark:border-zinc-800/70 max-w-[200px] truncate"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
