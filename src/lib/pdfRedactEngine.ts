export interface RedactionBox {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  matchedText?: string;
  source: 'auto' | 'manual';
}

export interface PageRedactionScan {
  pageNumber: number;
  pageIndex: number;
  boxes: RedactionBox[];
  isScanned: boolean;
  textCharCount: number;
}

export interface PdfRedactionScan {
  totalPages: number;
  totalMatches: number;
  scannedPages: number[];
  pages: PageRedactionScan[];
}

interface TextItemLike {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
}

interface PdfJsViewportLike {
  width: number;
  height: number;
  scale: number;
  convertToViewportPoint: (x: number, y: number) => [number, number] | number[];
}

interface PdfJsPageLike {
  getViewport: (opts: { scale: number }) => PdfJsViewportLike;
  getTextContent: () => Promise<{ items: TextItemLike[] }>;
}

export interface PdfJsLike {
  getDocument: (src: { data: Uint8Array; isEvalSupported?: boolean }) => {
    promise: Promise<{
      numPages: number;
      getPage: (num: number) => Promise<PdfJsPageLike>;
    }>;
  };
}

let measureCtx: CanvasRenderingContext2D | null = null;

function charWeight(ch: string): number {
  if ('iIl1.,:;|!`\'" '.includes(ch)) return 0.45;
  if ('WMmw@%&'.includes(ch)) return 1.3;
  if (ch >= 'A' && ch <= 'Z') return 1.08;
  return 0.92;
}

function measureCharSpanRatio(
  fullStr: string,
  startIdx: number,
  endIdx: number,
  fontHeightPx: number,
): [number, number] {
  if (fullStr.length === 0) return [0, 1];
  const s = Math.max(0, Math.min(fullStr.length, startIdx));
  const e = Math.max(s, Math.min(fullStr.length, endIdx));
  if (s === 0 && e === fullStr.length) return [0, 1];

  if (typeof document !== 'undefined') {
    if (!measureCtx) {
      const c = document.createElement('canvas');
      measureCtx = c.getContext('2d');
    }
    if (measureCtx) {
      measureCtx.font = `${Math.max(8, Math.round(fontHeightPx))}px sans-serif`;
      const totalW = measureCtx.measureText(fullStr).width;
      if (totalW > 0) {
        const wStart = measureCtx.measureText(fullStr.slice(0, s)).width;
        const wEnd = measureCtx.measureText(fullStr.slice(0, e)).width;
        return [Math.max(0, wStart / totalW), Math.min(1, wEnd / totalW)];
      }
    }
  }

  let total = 0;
  let before = 0;
  let upto = 0;
  for (let i = 0; i < fullStr.length; i++) {
    const w = charWeight(fullStr[i]);
    if (i < s) before += w;
    if (i < e) upto += w;
    total += w;
  }
  if (total <= 0) return [s / fullStr.length, e / fullStr.length];
  return [before / total, upto / total];
}

interface PositionedItem {
  str: string;
  xStart: number;
  xEnd: number;
  w: number;
  yBase: number;
  fontHPx: number;
  boxTop: number;
  boxH: number;
}

function findBoxesInTextItems(
  items: TextItemLike[],
  vp: PdfJsViewportLike,
  needle: string,
): { boxes: RedactionBox[]; matchCount: number; textCharCount: number } {
  const positioned: PositionedItem[] = [];
  let textCharCount = 0;

  for (const raw of items) {
    if (typeof raw.str !== 'string' || raw.str.length === 0) continue;
    textCharCount += raw.str.replace(/\s+/g, '').length;
    if (!Array.isArray(raw.transform) || raw.transform.length < 6) continue;

    const tx = raw.transform[4];
    const ty = raw.transform[5];
    const [x0, y0] = vp.convertToViewportPoint(tx, ty);
    const fontSizePdf =
      Math.hypot(raw.transform[2], raw.transform[3]) ||
      Math.hypot(raw.transform[0], raw.transform[1]) ||
      raw.height ||
      12;
    const fontHPx = Math.max(6, fontSizePdf * vp.scale);

    let xStart = x0;
    let xEnd = x0;
    if (typeof raw.width === 'number' && raw.width > 0) {
      const [xe] = vp.convertToViewportPoint(tx + raw.width, ty);
      xStart = Math.min(x0, xe);
      xEnd = Math.max(x0, xe);
    }
    const w = Math.max(2, xEnd - xStart > 0.5 ? xEnd - xStart : raw.str.length * fontHPx * 0.52);
    xEnd = xStart + w;

    positioned.push({
      str: raw.str,
      xStart,
      xEnd,
      w,
      yBase: y0,
      fontHPx,
      boxTop: y0 - fontHPx * 0.86,
      boxH: fontHPx * 1.15,
    });
  }

  const trimmedNeedle = needle.trim();
  if (!trimmedNeedle || positioned.length === 0) {
    return { boxes: [], matchCount: 0, textCharCount };
  }

  // Group into visual text lines by baseline Y
  const sorted = [...positioned].sort((a, b) => a.yBase - b.yBase || a.xStart - b.xStart);
  const lines: { avgY: number; items: PositionedItem[] }[] = [];
  for (const item of sorted) {
    const tol = Math.max(4, item.fontHPx * 0.45);
    const line = lines.find((l) => Math.abs(l.avgY - item.yBase) <= tol);
    if (line) {
      line.avgY = (line.avgY * line.items.length + item.yBase) / (line.items.length + 1);
      line.items.push(item);
    } else {
      lines.push({ avgY: item.yBase, items: [item] });
    }
  }

  const needleLower = trimmedNeedle.toLowerCase();
  const boxes: RedactionBox[] = [];
  let matchCount = 0;

  for (const line of lines) {
    line.items.sort((a, b) => a.xStart - b.xStart);
    let lineText = '';
    const segments: { item: PositionedItem; startChar: number; endChar: number }[] = [];

    for (let idx = 0; idx < line.items.length; idx++) {
      const curr = line.items[idx];
      if (idx > 0) {
        const prev = line.items[idx - 1];
        const gap = curr.xStart - prev.xEnd;
        const spaceThreshold = Math.max(2, curr.fontHPx * 0.16);
        if (gap > spaceThreshold && !lineText.endsWith(' ') && !curr.str.startsWith(' ')) {
          lineText += ' ';
        }
      }
      const startChar = lineText.length;
      lineText += curr.str;
      const endChar = lineText.length;
      segments.push({ item: curr, startChar, endChar });
    }

    const lineLower = lineText.toLowerCase();
    let searchPos = 0;
    while (searchPos <= lineLower.length - needleLower.length) {
      const hitIdx = lineLower.indexOf(needleLower, searchPos);
      if (hitIdx === -1) break;
      const hitEnd = hitIdx + needleLower.length;
      searchPos = hitEnd;
      matchCount++;

      const partRects: { x: number; y: number; w: number; h: number }[] = [];
      for (const seg of segments) {
        if (seg.endChar <= hitIdx || seg.startChar >= hitEnd) continue;
        const localStart = Math.max(0, hitIdx - seg.startChar);
        const localEnd = Math.min(seg.item.str.length, hitEnd - seg.startChar);
        if (localEnd <= localStart) continue;

        const [f0, f1] = measureCharSpanRatio(seg.item.str, localStart, localEnd, seg.item.fontHPx);
        const rx = seg.item.xStart + f0 * seg.item.w;
        const rw = Math.max(2, (f1 - f0) * seg.item.w);
        partRects.push({ x: rx, y: seg.item.boxTop, w: rw, h: seg.item.boxH });
      }

      // Merge contiguous rectangles belonging to the same matched phrase
      const merged: { x: number; y: number; w: number; h: number }[] = [];
      for (const r of partRects.sort((a, b) => a.x - b.x)) {
        const prev = merged[merged.length - 1];
        if (prev && r.x - (prev.x + prev.w) <= Math.max(8, prev.h * 0.8)) {
          const minX = Math.min(prev.x, r.x);
          const maxX = Math.max(prev.x + prev.w, r.x + r.w);
          const minY = Math.min(prev.y, r.y);
          const maxY = Math.max(prev.y + prev.h, r.y + r.h);
          prev.x = minX;
          prev.y = minY;
          prev.w = maxX - minX;
          prev.h = maxY - minY;
        } else {
          merged.push({ ...r });
        }
      }

      for (const r of merged) {
        const padX = 1.5;
        const padY = 1;
        const x = Math.max(0, r.x - padX);
        const y = Math.max(0, r.y - padY);
        const w = Math.min(vp.width - x, r.w + padX * 2);
        const h = Math.min(vp.height - y, r.h + padY * 2);
        boxes.push({
          xPct: (x / vp.width) * 100,
          yPct: (y / vp.height) * 100,
          wPct: (w / vp.width) * 100,
          hPct: (h / vp.height) * 100,
          matchedText: lineText.slice(hitIdx, hitEnd),
          source: 'auto',
        });
      }
    }
  }

  return { boxes, matchCount, textCharCount };
}

export async function scanPdfRedactions(
  pdfBytes: Uint8Array,
  query: string,
  pdfjs: PdfJsLike,
): Promise<PdfRedactionScan> {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(pdfBytes), isEvalSupported: false }).promise;
  const totalPages = doc.numPages;
  const pages: PageRedactionScan[] = [];
  const scannedPages: number[] = [];
  let totalMatches = 0;

  for (let p = 1; p <= totalPages; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const textContent = await page.getTextContent();
    const { boxes, matchCount, textCharCount } = findBoxesInTextItems(textContent.items, vp, query);
    const isScanned = textCharCount < 10;
    if (isScanned) scannedPages.push(p);
    totalMatches += matchCount;
    pages.push({
      pageNumber: p,
      pageIndex: p - 1,
      boxes,
      isScanned,
      textCharCount,
    });
  }

  return {
    totalPages,
    totalMatches,
    scannedPages,
    pages,
  };
}

export async function applyPdfRedactions(
  pdfBytes: Uint8Array,
  options: {
    redactedPageIndices: number[];
    renderRedactedPagePng: (pageIndex: number) => Promise<{ pngBytes: Uint8Array; width: number; height: number }>;
  },
): Promise<Uint8Array> {
  const { PDFDocument } = await import('pdf-lib');
  const src = await PDFDocument.load(pdfBytes);
  const out = await PDFDocument.create();
  const redactSet = new Set(options.redactedPageIndices);

  for (let i = 0; i < src.getPageCount(); i++) {
    if (redactSet.has(i)) {
      const rendered = await options.renderRedactedPagePng(i);
      const img = await out.embedPng(rendered.pngBytes);
      const page = out.addPage([rendered.width, rendered.height]);
      page.drawImage(img, { x: 0, y: 0, width: rendered.width, height: rendered.height });
    } else {
      const [copied] = await out.copyPages(src, [i]);
      out.addPage(copied);
    }
  }

  return new Uint8Array(await out.save());
}
