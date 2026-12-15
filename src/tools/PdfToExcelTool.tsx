import { useEffect, useState } from 'react';
import { Cpu, Download, FileSpreadsheet, Loader2, ScanText, Upload } from 'lucide-react';
import {
  ExtractedPageSheet,
  PdfToExcelEngine,
  extractPdfToSheets,
  exportSheetsToDownload,
} from '../lib/pdfToExcelEngine';
import { CustomSelect } from '../components/CustomSelect';

export default function PdfToExcelTool({ initialFile }: { initialFile?: File | null }) {
  const [file, setFile] = useState<File | null>(initialFile ?? null);

  useEffect(() => {
    if (initialFile && initialFile.name.toLowerCase().endsWith('.pdf')) {
      setFile(initialFile);
      handleExtract(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);
  const [engine, setEngine] = useState<PdfToExcelEngine>('auto');
  const [ocrLang, setOcrLang] = useState('eng');
  const [highContrastOcr, setHighContrastOcr] = useState(true);
  const [combinePages, setCombinePages] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [pages, setPages] = useState<ExtractedPageSheet[]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [error, setError] = useState('');

  const handleExtract = async (targetFile?: File) => {
    const f = targetFile ?? file;
    if (!f) return;
    setProcessing(true);
    setError('');
    setPages([]);
    try {
      const buf = await f.arrayBuffer();
      const extracted = await extractPdfToSheets(
        buf,
        engine,
        { ocrLang, highContrastOcr },
        (p) => setProgressText(`Page ${p.page}/${p.totalPages} — ${p.stage}`),
      );
      setPages(extracted);
      setActivePageIdx(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse PDF');
    } finally {
      setProcessing(false);
      setProgressText('');
    }
  };

  const currentPage = pages[activePageIdx];

  return (
    <div className="space-y-5">
      {/* Engine Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          {
            id: 'auto' as const,
            title: 'Auto Dual Engine',
            desc: 'Uses fast native coordinate parser; automatically triggers OCR on scanned pages.',
            icon: Cpu,
          },
          {
            id: 'native' as const,
            title: 'Engine A: Native Coords',
            desc: 'Instant PDF.js vector text & XY column clustering for digital PDFs.',
            icon: FileSpreadsheet,
          },
          {
            id: 'ocr' as const,
            title: 'Engine B: Tesseract OCR',
            desc: 'Renders pages at high-DPI and runs in-browser OCR for scanned images.',
            icon: ScanText,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = engine === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setEngine(item.id)}
              className={`text-left p-3.5 rounded-xl border transition ${
                active
                  ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/40'
                  : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center gap-2 font-medium text-sm mb-1">
                <Icon className={`w-4 h-4 ${active ? 'text-indigo-400' : 'text-zinc-400'}`} />
                {item.title}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{item.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Options + Dropzone */}
      <div className="flex flex-wrap items-center gap-4 text-xs bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3">
        <div className="flex items-center gap-2">
          <span className="text-zinc-500">OCR Language:</span>
          <CustomSelect
            size="sm"
            value={ocrLang}
            onChange={setOcrLang}
            aria-label="OCR Language"
            options={[
              { value: 'eng', label: 'English (eng)' },
              { value: 'hin', label: 'Hindi (hin)' },
              { value: 'spa', label: 'Spanish (spa)' },
              { value: 'fra', label: 'French (fra)' },
              { value: 'deu', label: 'German (deu)' },
            ]}
          />
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={highContrastOcr}
            onChange={(e) => setHighContrastOcr(e.target.checked)}
            className="rounded accent-indigo-500"
          />
          <span>High-contrast OCR boost (for faint scans)</span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={combinePages}
            onChange={(e) => setCombinePages(e.target.checked)}
            className="rounded accent-indigo-500"
          />
          <span>Combine all pages into 1 sheet</span>
        </label>
      </div>

      <label
        className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 rounded-2xl p-8 cursor-pointer transition bg-zinc-50/50 dark:bg-zinc-900/20"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) {
            setFile(f);
            handleExtract(f);
          }
        }}
      >
        <Upload className="w-7 h-7 text-indigo-400 mb-2" />
        <p className="text-sm font-medium">
          {file ? file.name : 'Drop a PDF file here or click to select'}
        </p>
        <p className="text-xs text-zinc-500 mt-1">
          Runs 100% inside your browser — financial statements & scans never leave your device
        </p>
        <input
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              setFile(f);
              handleExtract(f);
            }
          }}
        />
      </label>

      {file && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            disabled={processing}
            onClick={() => handleExtract()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium transition"
          >
            {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Cpu className="w-4 h-4" />}
            {processing ? 'Extracting...' : 'Re-run Extraction'}
          </button>

          {pages.length > 0 && (
            <>
              <button
                onClick={() => exportSheetsToDownload(pages, file.name, 'xlsx', combinePages)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition"
              >
                <Download className="w-4 h-4" />
                Download Excel (.xlsx)
              </button>
              <button
                onClick={() => exportSheetsToDownload(pages, file.name, 'csv', true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm font-medium transition"
              >
                <Download className="w-4 h-4" />
                Download CSV
              </button>
            </>
          )}
        </div>
      )}

      {progressText && (
        <div className="flex items-center gap-2 text-xs text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 rounded-xl px-3.5 py-2.5">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>{progressText}</span>
        </div>
      )}

      {error && (
        <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3.5 py-2.5">
          {error}
        </div>
      )}

      {/* Live Preview Table */}
      {pages.length > 0 && currentPage && (
        <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {pages.map((p, idx) => (
                <button
                  key={p.pageNumber}
                  onClick={() => setActivePageIdx(idx)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    idx === activePageIdx
                      ? 'bg-indigo-600 text-white'
                      : 'text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-800'
                  }`}
                >
                  Page {p.pageNumber}{' '}
                  <span className="opacity-75 text-[10px]">
                    ({p.engineUsed === 'ocr' ? 'OCR' : 'Native'})
                  </span>
                </button>
              ))}
            </div>
            <span className="text-xs text-zinc-500 shrink-0 ml-2">
              {currentPage.rows.length} rows detected
            </span>
          </div>

          <div className="max-h-80 overflow-auto">
            <table className="w-full text-xs border-collapse">
              <tbody>
                {currentPage.rows.slice(0, 100).map((row, rIdx) => (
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
                        className="px-2.5 py-1.5 border-r border-zinc-200 dark:border-zinc-800/70 max-w-[240px] truncate"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
