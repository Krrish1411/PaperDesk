import { getPdfJs } from './pdfWorker';
import { publishOutput } from './publishOutput';

export type PdfToExcelEngine = 'auto' | 'native' | 'ocr';

export interface ExtractedPageSheet {
  pageNumber: number;
  engineUsed: 'native' | 'ocr';
  rows: string[][];
}

export interface PdfToExcelProgress {
  page: number;
  totalPages: number;
  stage: string;
}

interface PositionedToken {
  text: string;
  x: number;
  y: number;
  width: number;
}

/**
 * Clusters positioned text tokens into a 2D table (rows x columns) by
 * grouping similar Y baselines and aligning X-coordinates into column buckets.
 */
function clusterTokensIntoTable(tokens: PositionedToken[], yTolerance = 6): string[][] {
  if (tokens.length === 0) return [];

  // Sort top-to-bottom (higher Y in PDF coords is higher on page, or lower Y in image coords)
  // Expect caller to normalize Y so smaller Y = higher on page.
  const sorted = [...tokens].sort((a, b) => a.y - b.y || a.x - b.x);

  const rowGroups: PositionedToken[][] = [];
  for (const tok of sorted) {
    const lastGroup = rowGroups[rowGroups.length - 1];
    if (lastGroup && Math.abs(lastGroup[0].y - tok.y) <= yTolerance) {
      lastGroup.push(tok);
    } else {
      rowGroups.push([tok]);
    }
  }

  // Merge adjacent words in same row that are closer than a space threshold into single cell phrases
  const mergedRows: PositionedToken[][] = rowGroups.map((row) => {
    const byX = [...row].sort((a, b) => a.x - b.x);
    const cells: PositionedToken[] = [];
    for (const item of byX) {
      const prev = cells[cells.length - 1];
      if (prev && item.x - (prev.x + prev.width) < 12) {
        prev.text = `${prev.text} ${item.text}`.trim();
        prev.width = item.x + item.width - prev.x;
      } else {
        cells.push({ ...item });
      }
    }
    return cells;
  });

  // Discover global column X anchors across all rows
  const allXs = mergedRows.flatMap((r) => r.map((c) => c.x)).sort((a, b) => a - b);
  const colAnchors: number[] = [];
  for (const x of allXs) {
    const last = colAnchors[colAnchors.length - 1];
    if (last === undefined || x - last > 24) {
      colAnchors.push(x);
    }
  }

  if (colAnchors.length === 0) return [];

  return mergedRows.map((row) => {
    const line = new Array<string>(colAnchors.length).fill('');
    for (const cell of row) {
      let bestCol = 0;
      let bestDist = Infinity;
      for (let i = 0; i < colAnchors.length; i++) {
        const dist = Math.abs(cell.x - colAnchors[i]);
        if (dist < bestDist) {
          bestDist = dist;
          bestCol = i;
        }
      }
      line[bestCol] = line[bestCol] ? `${line[bestCol]} ${cell.text}` : cell.text;
    }
    return line;
  });
}

/**
 * Dual-Engine PDF -> Excel extractor:
 * - Engine A ('native'): PDF.js coordinate table clustering
 * - Engine B ('ocr'): High-DPI canvas + Tesseract.js OCR word-box table reconstruction
 * - 'auto': Tries Engine A per page; falls back to Engine B if page looks scanned (< 15 chars)
 */
export async function extractPdfToSheets(
  buffer: ArrayBuffer,
  engine: PdfToExcelEngine,
  options: { ocrLang?: string; highContrastOcr?: boolean } = {},
  onProgress?: (p: PdfToExcelProgress) => void,
): Promise<ExtractedPageSheet[]> {
  const pdfjs = await getPdfJs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const totalPages = doc.numPages;
  const results: ExtractedPageSheet[] = [];

  let tesseractWorker: Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>> | null =
    null;

  const getOcrWorker = async () => {
    if (!tesseractWorker) {
      const { createLocalOcrWorker } = await import('./tesseractLocal');
      tesseractWorker = await createLocalOcrWorker(options.ocrLang || 'eng');
    }
    return tesseractWorker;
  };

  try {
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1 });
      let useOcr = engine === 'ocr';
      let nativeTokens: PositionedToken[] = [];

      if (engine !== 'ocr') {
        onProgress?.({ page: pageNum, totalPages, stage: 'Engine A: Parsing PDF coordinates...' });
        const content = await page.getTextContent();
        nativeTokens = content.items
          .filter((item): item is typeof item & { str: string; transform: number[]; width: number } =>
            'str' in item && item.str.trim().length > 0,
          )
          .map((item) => ({
            text: item.str.trim(),
            x: item.transform[4],
            // Flip PDF bottom-left origin to top-down coordinates
            y: viewport.height - item.transform[5],
            width: item.width || item.str.length * 5,
          }));

        const totalChars = nativeTokens.reduce((acc, t) => acc + t.text.length, 0);
        if (engine === 'auto' && totalChars < 15) {
          useOcr = true;
        }
      }

      if (!useOcr) {
        results.push({
          pageNumber: pageNum,
          engineUsed: 'native',
          rows: clusterTokensIntoTable(nativeTokens, 6),
        });
      } else {
        onProgress?.({ page: pageNum, totalPages, stage: 'Engine B (OCR): Rendering & scanning page...' });
        const ocrViewport = page.getViewport({ scale: 2.2 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(ocrViewport.width);
        canvas.height = Math.floor(ocrViewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D context unavailable');

        await page.render({ canvasContext: ctx, viewport: ocrViewport }).promise;

        if (options.highContrastOcr) {
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            const val = lum > 165 ? 255 : lum < 95 ? 0 : lum;
            d[i] = d[i + 1] = d[i + 2] = val;
          }
          ctx.putImageData(imgData, 0, 0);
        }

        const worker = await getOcrWorker();
        const { data } = await worker.recognize(canvas, {}, { blocks: true });

        const ocrTokens: PositionedToken[] = [];
        for (const block of data.blocks ?? []) {
          for (const para of block.paragraphs) {
            for (const line of para.lines) {
              for (const word of line.words) {
                const txt = word.text.trim();
                if (!txt) continue;
                ocrTokens.push({
                  text: txt,
                  x: word.bbox.x0,
                  y: word.bbox.y0,
                  width: Math.max(4, word.bbox.x1 - word.bbox.x0),
                });
              }
            }
          }
        }

        // Fallback if blocks weren't populated: split plain text lines
        let rows = clusterTokensIntoTable(ocrTokens, 12);
        if (rows.length === 0 && data.text.trim()) {
          rows = data.text
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
            .map((l) => l.split(/\s{2,}|\t/));
        }

        results.push({
          pageNumber: pageNum,
          engineUsed: 'ocr',
          rows,
        });
      }
    }
  } finally {
    if (tesseractWorker) {
      await tesseractWorker.terminate();
    }
  }

  return results;
}

export async function exportSheetsToDownload(
  pages: ExtractedPageSheet[],
  fileName: string,
  format: 'xlsx' | 'csv',
  combinePages: boolean,
) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  if (combinePages || format === 'csv') {
    const merged: string[][] = [];
    for (const p of pages) {
      if (pages.length > 1) {
        merged.push([`--- Page ${p.pageNumber} (${p.engineUsed.toUpperCase()}) ---`]);
      }
      merged.push(...p.rows);
    }
    const ws = XLSX.utils.aoa_to_sheet(merged);
    XLSX.utils.book_append_sheet(wb, ws, 'Extracted');
  } else {
    pages.forEach((p) => {
      const ws = XLSX.utils.aoa_to_sheet(p.rows.length ? p.rows : [['(Empty Page)']]);
      XLSX.utils.book_append_sheet(wb, ws, `Page_${p.pageNumber}`);
    });
  }

  const baseName = fileName.replace(/\.pdf$/i, '') || 'extracted';
  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `${baseName}.csv`);
  } else {
    const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    publishOutput(
      new Blob([new Uint8Array(out)], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      `${baseName}.xlsx`,
    );
  }
}

export function triggerDownload(blob: Blob, filename: string) {
  publishOutput(blob, filename);
}
