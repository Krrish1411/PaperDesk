import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronLeft,
  ChevronRight,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Italic,
  List,
  ListOrdered,
  Printer,
  RotateCw,
  Search,
  Strikethrough,
  Table,
  TableProperties,
  Underline,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type * as XLSX from 'xlsx';
import { getPdfJs } from '../lib/pdfWorker';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { applyEditsToWorkbookBytes, loadWorkbookWithPreservation } from '../lib/excelPreserveEngine';
import { escapeHtmlText, sanitizeHtml } from '../lib/sanitize';
import { ExcelSheetEngine, SheetTab } from './office/ExcelSheetEngine';
import { CustomSelect } from '../components/CustomSelect';

type StudioMode = 'empty' | 'sheet' | 'doc' | 'pdf';

export default function OfficeStudio({ initialFile }: { initialFile?: File | null }) {
  const [mode, setMode] = useState<StudioMode>('empty');
  const [fileName, setFileName] = useState('Untitled');
  const [zoom, setZoom] = useState(100);
  const [showFind, setShowFind] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState('Ready — 100% Local Processing');
  const [docBlock, setDocBlock] = useState('P');
  const [docFontSize, setDocFontSize] = useState('3');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- SHEET STATE ---
  const [sheets, setSheets] = useState<SheetTab[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [sheetWarning, setSheetWarning] = useState<string | null>(null);
  const workbookRef = useRef<XLSX.WorkBook | null>(null);
  const initialSheetsRef = useRef<SheetTab[]>([]);

  // --- DOC STATE ---
  const docEditorRef = useRef<HTMLDivElement>(null);
  const [docHtml, setDocHtml] = useState('<p>Start typing your document...</p>');
  const [docStats, setDocStats] = useState({ words: 4, chars: 31 });

  // --- PDF STATE ---
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);
  const pdfDocRef = useRef<Awaited<ReturnType<Awaited<ReturnType<typeof getPdfJs>>['getDocument']>['promise']> | null>(null);
  const pdfRenderTaskRef = useRef<{ cancel: () => void } | null>(null);
  const pdfBytesRef = useRef<ArrayBuffer | null>(null);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfTotalPages, setPdfTotalPages] = useState(1);
  const [pdfRotation, setPdfRotation] = useState(0);

  const renderPdfPage = useCallback(async (pageNum: number, zoomPct: number, rot: number) => {
    const doc = pdfDocRef.current;
    const canvas = pdfCanvasRef.current;
    if (!doc || !canvas) return;
    if (pdfRenderTaskRef.current) {
      try {
        pdfRenderTaskRef.current.cancel();
      } catch {
        // ignore cancel error
      }
    }
    const page = await doc.getPage(pageNum);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const viewport = page.getViewport({ scale: (zoomPct / 100) * 1.25 * dpr, rotation: rot });
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
    canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const task = page.render({ canvasContext: ctx, viewport });
    pdfRenderTaskRef.current = task;
    try {
      await task.promise;
    } catch {
      // ignore cancelled render tasks
    }
  }, []);

  useEffect(() => {
    if (mode === 'pdf') {
      renderPdfPage(pdfPage, zoom, pdfRotation);
    }
  }, [mode, pdfPage, zoom, pdfRotation, renderPdfPage]);

  const openFile = useCallback(async (file: File) => {
    const lower = file.name.toLowerCase();
    setFileName(file.name);
    setStatusMsg(`Loading ${file.name}...`);

    try {
      if (lower.endsWith('.pdf')) {
        const buf = await file.arrayBuffer();
        pdfBytesRef.current = buf;
        const pdfjs = await getPdfJs();
        const doc = await pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise;
        pdfDocRef.current = doc;
        setPdfTotalPages(doc.numPages);
        setPdfPage(1);
        setPdfRotation(0);
        setZoom(100);
        setMode('pdf');
        setStatusMsg(`Opened PDF (${doc.numPages} pages)`);
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
        const buf = await file.arrayBuffer();
        const { workbook, sheets: parsedSheets, warning } = loadWorkbookWithPreservation(new Uint8Array(buf));
        workbookRef.current = workbook;
        initialSheetsRef.current = parsedSheets.map((s) => ({
          name: s.name,
          rows: s.rows.map((r) => [...r]),
        }));
        setSheetWarning(warning);
        setSheets(parsedSheets);
        setActiveSheetIdx(0);
        setMode('sheet');
        setStatusMsg(`Opened Spreadsheet (${parsedSheets.length} sheet${parsedSheets.length > 1 ? 's' : ''})`);
      } else if (lower.endsWith('.docx')) {
        const buf = await file.arrayBuffer();
        const mammoth = await import('mammoth');
        const result = await mammoth.convertToHtml({ arrayBuffer: buf });
        setDocHtml(sanitizeHtml(result.value || '<p>(Empty Document)</p>'));
        setMode('doc');
        setStatusMsg('Opened Word Document (.docx)');
      } else if (lower.endsWith('.md')) {
        const text = await file.text();
        const { marked } = await import('marked');
        const rawHtml = marked.parse(text, { async: false }) as string;
        setDocHtml(sanitizeHtml(rawHtml || '<p>(Empty Document)</p>'));
        setMode('doc');
        setStatusMsg(`Opened ${file.name}`);
      } else {
        const text = await file.text();
        const escaped = text
          .split('\n')
          .map((line) => `<p>${escapeHtmlText(line) || '<br/>'}</p>`)
          .join('');
        setDocHtml(sanitizeHtml(escaped));
        setMode('doc');
        setStatusMsg(`Opened ${file.name}`);
      }
    } catch (err) {
      setStatusMsg(`Error opening file: ${err instanceof Error ? err.message : 'Unsupported format'}`);
    }
  }, []);

  useEffect(() => {
    if (initialFile) {
      openFile(initialFile);
    }
  }, [initialFile, openFile]);

  const createBlankSheet = () => {
    const grid = Array.from({ length: 120 }, (_, r) =>
      Array.from({ length: 16 }, (_, c) => {
        if (r === 0 && c === 0) return 'Category';
        if (r === 0 && c === 1) return 'Item';
        if (r === 0 && c === 2) return 'Units';
        if (r === 0 && c === 3) return 'Unit Price';
        if (r === 0 && c === 4) return 'Total';
        if (r === 1 && c === 0) return 'Cloud';
        if (r === 1 && c === 1) return 'Storage Pack';
        if (r === 1 && c === 2) return '5';
        if (r === 1 && c === 3) return '24';
        if (r === 1 && c === 4) return '=C2*D2';
        if (r === 2 && c === 0) return 'Design';
        if (r === 2 && c === 1) return 'Icon System';
        if (r === 2 && c === 2) return '3';
        if (r === 2 && c === 3) return '45';
        if (r === 2 && c === 4) return '=C3*D3';
        if (r === 3 && c === 0) return 'Office';
        if (r === 3 && c === 1) return 'OCR Engine';
        if (r === 3 && c === 2) return '2';
        if (r === 3 && c === 3) return '60';
        if (r === 3 && c === 4) return '=C4*D4';
        if (r === 4 && c === 3) return 'Grand Total';
        if (r === 4 && c === 4) return '=SUM(E2:E4)';
        return '';
      }),
    );
    workbookRef.current = null;
    initialSheetsRef.current = [];
    setSheetWarning(null);
    setSheets([{ name: 'Budget', rows: grid }]);
    setActiveSheetIdx(0);
    setFileName('Workbook.xlsx');
    setMode('sheet');
    setStatusMsg('120-row virtualized workbook ready');
  };

  const createBlankDoc = () => {
    setFileName('Document.html');
    setDocHtml(
      '<h1>Project Proposal</h1><p>Write cleanly with full Microsoft Word shortcuts: <b>Ctrl+B</b> Bold, <i>Ctrl+I</i> Italic, <u>Ctrl+U</u> Underline, <b>Ctrl+S</b> Save, <b>Ctrl+P</b> Print/PDF.</p>',
    );
    setMode('doc');
    setStatusMsg('New Document ready');
  };

  const exportSheet = useCallback(
    async (format: 'xlsx' | 'csv') => {
      if (sheets.length === 0) return;
      const base = fileName.replace(/\.(xlsx|xls|csv)$/i, '') || 'Workbook';
      if (format === 'csv') {
        const XLSX = await import('xlsx');
        const bytes = applyEditsToWorkbookBytes(workbookRef.current, initialSheetsRef.current, sheets);
        const wb = XLSX.read(bytes, { type: 'array' });
        const csv = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]);
        triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `${base}.csv`);
        setStatusMsg(`Exported ${base}.csv`);
      } else {
        const bytes = applyEditsToWorkbookBytes(workbookRef.current, initialSheetsRef.current, sheets);
        triggerDownload(
          new Blob([new Uint8Array(bytes)], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          }),
          `${base}.xlsx`,
        );
        setStatusMsg(`Saved ${base}.xlsx (formulas & types preserved)`);
      }
    },
    [sheets, fileName],
  );

  const handleSave = useCallback(async () => {
    if (mode === 'sheet') {
      await exportSheet('xlsx');
    } else if (mode === 'doc') {
      const html = sanitizeHtml(docEditorRef.current?.innerHTML ?? docHtml);
      const full = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtmlText(fileName)}</title><style>body{font-family:Inter,system-ui,sans-serif;max-width:800px;margin:40px auto;line-height:1.6;padding:0 24px;color:#111;}</style></head><body>${html}</body></html>`;
      triggerDownload(new Blob([full], { type: 'text/html' }), fileName.replace(/\.\w+$/, '') + '.html');
      setStatusMsg('Exported Document (.html)');
    } else if (mode === 'pdf' && pdfBytesRef.current) {
      triggerDownload(new Blob([pdfBytesRef.current], { type: 'application/pdf' }), fileName);
      setStatusMsg(`Downloaded ${fileName}`);
    }
  }, [mode, exportSheet, fileName, docHtml]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
      } else if (key === 's') {
        e.preventDefault();
        handleSave();
      } else if (key === 'p') {
        e.preventDefault();
        window.print();
      } else if (key === 'f') {
        e.preventDefault();
        setShowFind((v) => !v);
      } else if (key === '=' || key === '+') {
        e.preventDefault();
        setZoom((z) => Math.min(200, z + 15));
      } else if (key === '-') {
        e.preventDefault();
        setZoom((z) => Math.max(50, z - 15));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleSave]);

  const execDocCmd = (cmd: string, value?: string) => {
    document.execCommand(cmd, false, value);
    docEditorRef.current?.focus();
  };

  const insertDocTable = () => {
    execDocCmd(
      'insertHTML',
      '<table style="width:100%;border-collapse:collapse;margin:12px 0;"><tr><th style="border:1px solid #cbd5e1;padding:6px;background:#f8fafc;">Header 1</th><th style="border:1px solid #cbd5e1;padding:6px;background:#f8fafc;">Header 2</th></tr><tr><td style="border:1px solid #cbd5e1;padding:6px;">Cell 1</td><td style="border:1px solid #cbd5e1;padding:6px;">Cell 2</td></tr></table><p></p>',
    );
  };

  const updateDocStats = () => {
    const text = docEditorRef.current?.innerText ?? '';
    const trimmed = text.trim();
    setDocStats({
      words: trimmed ? trimmed.split(/\s+/).length : 0,
      chars: text.length,
    });
  };

  const findCount = useMemo(() => {
    if (!findQuery.trim()) return 0;
    const q = findQuery.toLowerCase();
    if (mode === 'sheet' && sheets[activeSheetIdx]) {
      let c = 0;
      sheets[activeSheetIdx].rows.forEach((r) =>
        r.forEach((cell) => {
          if (cell.toLowerCase().includes(q)) c++;
        }),
      );
      return c;
    }
    if (mode === 'doc' && docEditorRef.current) {
      return docEditorRef.current.innerText.toLowerCase().split(q).length - 1;
    }
    return 0;
  }, [findQuery, mode, sheets, activeSheetIdx]);

  return (
    <div
      className="flex flex-col h-[80vh] min-h-[580px] rounded-2xl surface-3d overflow-hidden"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const f = e.dataTransfer.files?.[0];
        if (f) openFile(f);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.xlsx,.xls,.csv,.docx,.md,.txt"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) openFile(f);
        }}
      />

      {/* Primary Studio Bar */}
      {mode === 'sheet' && sheetWarning && (
        <div className="px-3.5 py-1.5 text-[11px] bg-amber-50 dark:bg-amber-950/30 border-b border-amber-300/60 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
          <span>{sheetWarning}</span>
          <button type="button" onClick={() => setSheetWarning(null)} className="text-[10px] underline shrink-0">
            Dismiss
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            title="Office Studio is in Alpha development — Excel & Word feature parity is actively expanding"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-300/80 text-zinc-900 border border-black/15"
          >
            Alpha Development
          </span>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-xs"
            title="Open File (Ctrl+O)"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Open
          </button>
          <button
            onClick={createBlankSheet}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
          >
            <TableProperties className="w-3.5 h-3.5 text-emerald-500" />
            New Excel Sheet
          </button>
          <button
            onClick={createBlankDoc}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-sky-500" />
            New Word Doc
          </button>

          {mode !== 'empty' && (
            <>
              <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700 mx-1" />
              <button onClick={handleSave} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-zinc-200/70 dark:hover:bg-zinc-800" title="Save (Ctrl+S)">
                <Download className="w-3.5 h-3.5" /> Save
              </button>
              <button onClick={() => window.print()} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-zinc-200/70 dark:hover:bg-zinc-800" title="Print / PDF (Ctrl+P)">
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <button onClick={() => setShowFind((v) => !v)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-zinc-200/70 dark:hover:bg-zinc-800" title="Find (Ctrl+F)">
                <Search className="w-3.5 h-3.5" /> Find
              </button>
            </>
          )}
        </div>

        {/* Contextual Word Ribbon */}
        {mode === 'doc' && (
          <div className="flex flex-wrap items-center gap-1 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-2 py-1 text-xs">
            <CustomSelect
              size="sm"
              preserveSelection
              aria-label="Text style"
              value={docBlock}
              onChange={(val) => {
                setDocBlock(val);
                execDocCmd('formatBlock', val);
              }}
              className="min-w-[104px]"
              options={[
                { value: 'P', label: 'Normal' },
                { value: 'H1', label: 'Heading 1' },
                { value: 'H2', label: 'Heading 2' },
                { value: 'H3', label: 'Heading 3' },
              ]}
            />
            <CustomSelect
              size="sm"
              preserveSelection
              aria-label="Font size"
              value={docFontSize}
              onChange={(val) => {
                setDocFontSize(val);
                execDocCmd('fontSize', val);
              }}
              className="min-w-[72px]"
              options={[
                { value: '2', label: '13px' },
                { value: '3', label: '16px' },
                { value: '4', label: '18px' },
                { value: '5', label: '24px' },
              ]}
            />
            <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-800 mx-0.5" />
            <button onClick={() => execDocCmd('bold')} title="Bold (Ctrl+B)" className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><Bold className="w-3.5 h-3.5" /></button>
            <button onClick={() => execDocCmd('italic')} title="Italic (Ctrl+I)" className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><Italic className="w-3.5 h-3.5" /></button>
            <button onClick={() => execDocCmd('underline')} title="Underline (Ctrl+U)" className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><Underline className="w-3.5 h-3.5" /></button>
            <button onClick={() => execDocCmd('strikeThrough')} title="Strikethrough" className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><Strikethrough className="w-3.5 h-3.5" /></button>
            <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-800 mx-0.5" />
            <button onClick={() => execDocCmd('justifyLeft')} className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><AlignLeft className="w-3.5 h-3.5" /></button>
            <button onClick={() => execDocCmd('justifyCenter')} className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><AlignCenter className="w-3.5 h-3.5" /></button>
            <button onClick={() => execDocCmd('justifyRight')} className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><AlignRight className="w-3.5 h-3.5" /></button>
            <button onClick={() => execDocCmd('insertUnorderedList')} className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><List className="w-3.5 h-3.5" /></button>
            <button onClick={() => execDocCmd('insertOrderedList')} className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><ListOrdered className="w-3.5 h-3.5" /></button>
            <button onClick={insertDocTable} title="Insert Table" className="p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"><Table className="w-3.5 h-3.5 text-indigo-400" /></button>
          </div>
        )}

        {/* PDF Controls */}
        {mode === 'pdf' && (
          <div className="flex items-center gap-1.5 text-xs">
            <button disabled={pdfPage <= 1} onClick={() => setPdfPage((p) => Math.max(1, p - 1))} className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 disabled:opacity-40"><ChevronLeft className="w-3.5 h-3.5" /></button>
            <input
              type="number"
              min={1}
              max={pdfTotalPages}
              value={pdfPage}
              onChange={(e) => setPdfPage(Math.max(1, Math.min(pdfTotalPages, Number(e.target.value) || 1)))}
              className="w-12 text-center py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono text-xs"
            />
            <span className="text-zinc-500">/ {pdfTotalPages}</span>
            <button disabled={pdfPage >= pdfTotalPages} onClick={() => setPdfPage((p) => Math.min(pdfTotalPages, p + 1))} className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 disabled:opacity-40"><ChevronRight className="w-3.5 h-3.5" /></button>
            <button onClick={() => setPdfRotation((r) => (r + 90) % 360)} className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800" title="Rotate 90°"><RotateCw className="w-3.5 h-3.5" /></button>
          </div>
        )}

        {/* Zoom */}
        <div className="flex items-center gap-1 text-xs text-zinc-500">
          <button onClick={() => setZoom((z) => Math.max(50, z - 15))} className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800"><ZoomOut className="w-3.5 h-3.5" /></button>
          <span className="w-10 text-center font-mono">{zoom}%</span>
          <button onClick={() => setZoom((z) => Math.min(200, z + 15))} className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800"><ZoomIn className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      {showFind && (
        <div className="flex items-center gap-2 px-3.5 py-1.5 border-b border-zinc-200 dark:border-zinc-800 bg-indigo-500/5 text-xs">
          <Search className="w-3.5 h-3.5 text-indigo-500" />
          <input autoFocus value={findQuery} onChange={(e) => setFindQuery(e.target.value)} placeholder="Find in file..." className="flex-1 bg-transparent outline-none" />
          {findQuery && <span className="text-zinc-500 font-mono">{findCount} matches</span>}
          <button onClick={() => { setShowFind(false); setFindQuery(''); }}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Workspace Area */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-zinc-100/80 dark:bg-zinc-950/60">
        {mode === 'empty' && (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center">
            <div className="w-16 h-16 rounded-2xl icon-3d bg-indigo-200 text-zinc-900 flex items-center justify-center mb-5">
              <FileText className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold mb-1.5">Desktop-Class Browser Office</h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-lg mb-6">
              Virtualized 60fps Spreadsheet grid with Microsoft Excel selection, AutoFilter dropdowns &amp; formulas — plus Word (<code>.docx</code>) and PDF viewing.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-sm transition">
                <FolderOpen className="w-4 h-4" /> Open Local File (Ctrl+O)
              </button>
              <button onClick={createBlankSheet} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl card-3d text-sm font-medium">
                <FileSpreadsheet className="w-4 h-4 text-emerald-500" /> Launch Excel Sheet
              </button>
              <button onClick={createBlankDoc} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl card-3d text-sm font-medium">
                <FileText className="w-4 h-4 text-sky-500" /> Launch Word Doc
              </button>
            </div>
          </div>
        )}

        {mode === 'sheet' && (
          <ExcelSheetEngine
            sheets={sheets}
            activeIdx={activeSheetIdx}
            zoom={zoom}
            findQuery={findQuery}
            onChangeSheets={(next) => setSheets(next)}
            onChangeActiveIdx={setActiveSheetIdx}
            onStatusChange={setStatusMsg}
            onExportXlsx={() => exportSheet('xlsx')}
            onExportCsv={() => exportSheet('csv')}
          />
        )}

        {mode === 'doc' && (
          <div className="flex-1 overflow-auto p-6 sm:p-10 flex justify-center">
            <div
              ref={docEditorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={updateDocStats}
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(docHtml) }}
              style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
              className="w-full max-w-[790px] min-h-[680px] bg-white text-zinc-900 rounded-lg shadow-xl border border-zinc-200 p-10 sm:p-14 outline-none leading-relaxed text-[15px]"
            />
          </div>
        )}

        {mode === 'pdf' && (
          <div className="flex-1 overflow-auto p-6 flex justify-center items-start">
            <canvas ref={pdfCanvasRef} className="shadow-2xl rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white" />
          </div>
        )}
      </div>

      {/* Bottom Status Bar */}
      <div className="flex items-center justify-between px-3.5 py-1.5 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-[11px] text-zinc-500">
        <div className="flex items-center gap-3 truncate">
          <span className="font-semibold text-zinc-700 dark:text-zinc-200 truncate">{fileName}</span>
          <span className="truncate">{statusMsg}</span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {mode === 'doc' && (
            <span>{docStats.words} words · {docStats.chars} chars</span>
          )}
          <span className="text-amber-600 dark:text-amber-400 font-semibold">Alpha</span>
          <span className="text-emerald-500 font-medium">● Zero Uploads</span>
        </div>
      </div>
    </div>
  );
}
