export type ExcelToPdfEngine = 'vector' | 'visual';
export type PdfOrientation = 'portrait' | 'landscape';
export type PdfTheme = 'striped' | 'grid' | 'plain';

export interface SheetData {
  name: string;
  rows: string[][];
}

export interface ExcelToPdfOptions {
  engine: ExcelToPdfEngine;
  orientation: PdfOrientation;
  pageSize: 'a4' | 'letter';
  theme: PdfTheme;
  includeSheetTitle: boolean;
  includeGridHeaders: boolean;
}

/**
 * Dual-Engine Excel -> PDF Converter:
 * - Engine A ('vector'): jsPDF + jspdf-autotable -> searchable text, sharp vector lines, multi-page tables
 * - Engine B ('visual'): High-DPI HTML5 Canvas Grid Renderer -> preserves exact visual sheet appearance with A/B/C headers & row numbers
 */
export async function convertSheetsToPdf(
  sheets: SheetData[],
  outputBaseName: string,
  options: ExcelToPdfOptions,
): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const { ensureUnicodePdfFont } = await import('./pdfUnicodeFont');
  const doc = new jsPDF({
    orientation: options.orientation,
    unit: 'pt',
    format: options.pageSize,
  });

  if (options.engine === 'vector') {
    const autoTable = (await import('jspdf-autotable')).default;
    const pdfFont = await ensureUnicodePdfFont(doc);

    sheets.forEach((sheet, idx) => {
      if (idx > 0) doc.addPage();
      const rows = sheet.rows.length > 0 ? sheet.rows : [['(Empty Sheet)']];
      const maxCols = Math.max(...rows.map((r) => r.length), 1);
      const normalized = rows.map((r) => {
        const copy = [...r];
        while (copy.length < maxCols) copy.push('');
        return copy;
      });

      const head = normalized.length > 1 ? [normalized[0]] : undefined;
      const body = normalized.length > 1 ? normalized.slice(1) : normalized;

      let startY = 36;
      if (options.includeSheetTitle) {
        doc.setFont(pdfFont, 'bold');
        doc.setFontSize(12);
        doc.setTextColor(30, 41, 59);
        doc.text(sheet.name, 32, 28);
        startY = 44;
      }

      autoTable(doc, {
        head,
        body,
        startY,
        theme: options.theme,
        margin: { top: 32, right: 28, bottom: 32, left: 28 },
        styles: {
          font: pdfFont,
          fontSize: maxCols > 8 ? 7 : 8.5,
          cellPadding: 4,
          overflow: 'linebreak',
        },
        headStyles: {
          font: pdfFont,
          fillColor: [79, 70, 229],
          textColor: 255,
          fontStyle: 'bold',
        },
      });
    });

    const blob = doc.output('blob');
    const { publishOutput } = await import('./publishOutput');
    publishOutput(blob, `${outputBaseName}.pdf`);
    return blob;
  }

  // Engine B: Visual Canvas Grid Sheet Renderer
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 24;
  let firstPdfPage = true;

  for (const sheet of sheets) {
    const rows = sheet.rows.length > 0 ? sheet.rows : [['(Empty Sheet)']];
    const maxCols = Math.max(...rows.map((r) => r.length), 1);

    const scale = 2;
    const rowHeaderW = options.includeGridHeaders ? 44 : 0;
    const colHeaderH = options.includeGridHeaders ? 26 : 0;
    const cellH = 26;
    const titleH = options.includeSheetTitle ? 34 : 0;

    // Auto-calculate column widths capped nicely
    const colWidths = Array.from({ length: maxCols }, (_, colIdx) => {
      let maxLen = 4;
      for (const r of rows.slice(0, 120)) {
        const len = String(r[colIdx] ?? '').length;
        if (len > maxLen) maxLen = len;
      }
      return Math.min(220, Math.max(70, maxLen * 7.5 + 18));
    });

    const totalW = rowHeaderW + colWidths.reduce((a, b) => a + b, 0);
    const rowsPerPage = Math.max(10, Math.floor((pageH - margin * 2 - titleH - colHeaderH) / (cellH * 0.72)));

    for (let startRow = 0; startRow < rows.length; startRow += rowsPerPage) {
      if (!firstPdfPage) doc.addPage();
      firstPdfPage = false;

      const chunk = rows.slice(startRow, startRow + rowsPerPage);
      const canvasH = titleH + colHeaderH + chunk.length * cellH + 2;
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(totalW * scale);
      canvas.height = Math.ceil(canvasH * scale);

      const ctx = canvas.getContext('2d')!;
      ctx.scale(scale, scale);

      // White sheet background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, totalW, canvasH);

      let y = 0;
      if (options.includeSheetTitle) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.fillText(
          `${sheet.name}${rows.length > rowsPerPage ? ` (Rows ${startRow + 1}–${startRow + chunk.length})` : ''}`,
          6,
          22,
        );
        y += titleH;
      }

      // Column headers A, B, C...
      if (options.includeGridHeaders) {
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(0, y, totalW, colHeaderH);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.strokeRect(0, y, totalW, colHeaderH);

        let x = rowHeaderW;
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        for (let c = 0; c < maxCols; c++) {
          ctx.strokeRect(x, y, colWidths[c], colHeaderH);
          ctx.fillText(columnLabel(c), x + colWidths[c] / 2, y + 17);
          x += colWidths[c];
        }
        ctx.textAlign = 'left';
        y += colHeaderH;
      }

      // Data rows
      chunk.forEach((row, rIdx) => {
        const globalRow = startRow + rIdx;
        const isHeaderRow = globalRow === 0;
        const isZebra = options.theme === 'striped' && rIdx % 2 === 1;

        if (options.includeGridHeaders) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(0, y, rowHeaderW, cellH);
          ctx.strokeStyle = '#cbd5e1';
          ctx.strokeRect(0, y, rowHeaderW, cellH);
          ctx.fillStyle = '#64748b';
          ctx.font = '11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(globalRow + 1), rowHeaderW / 2, y + 17);
          ctx.textAlign = 'left';
        }

        let x = rowHeaderW;
        for (let c = 0; c < maxCols; c++) {
          const w = colWidths[c];
          ctx.fillStyle = isHeaderRow ? '#eef2ff' : isZebra ? '#f8fafc' : '#ffffff';
          ctx.fillRect(x, y, w, cellH);

          if (options.theme !== 'plain') {
            ctx.strokeStyle = '#e2e8f0';
            ctx.strokeRect(x, y, w, cellH);
          }

          const val = String(row[c] ?? '');
          if (val) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(x + 4, y + 2, w - 8, cellH - 4);
            ctx.clip();
            ctx.fillStyle = isHeaderRow ? '#1e1b4b' : '#0f172a';
            ctx.font = isHeaderRow ? 'bold 11.5px system-ui, sans-serif' : '11.5px system-ui, sans-serif';
            ctx.fillText(val, x + 7, y + 17);
            ctx.restore();
          }
          x += w;
        }
        y += cellH;
      });

      const imgData = canvas.toDataURL('image/png');
      const availW = pageW - margin * 2;
      const availH = pageH - margin * 2;
      const ratio = Math.min(availW / totalW, availH / canvasH);
      doc.addImage(imgData, 'PNG', margin, margin, totalW * ratio, canvasH * ratio);
    }
  }

  const blob = doc.output('blob');
  const { publishOutput } = await import('./publishOutput');
  publishOutput(blob, `${outputBaseName}.pdf`);
  return blob;
}

function columnLabel(index: number): string {
  let label = '';
  let n = index;
  while (n >= 0) {
    label = String.fromCharCode((n % 26) + 65) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}
