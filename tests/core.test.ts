import { describe, expect, it } from 'vitest';
import { PDFDocument, degrees } from 'pdf-lib';
import * as XLSX from 'xlsx';
import * as yaml from 'js-yaml';
import { XMLBuilder, XMLParser } from 'fast-xml-parser';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { format as formatSql } from 'sql-formatter';
import { diffLines } from 'diff';
import { marked } from 'marked';
import TurndownService from 'turndown';
import { runCsvSql } from '../src/lib/csvSqlEngine';
import { ALL_TOOLS } from '../src/tools/registry';

describe('PaperDesk Deep Engine Audit', () => {
  it('registers all 185+ tools with unique IDs and valid categories', () => {
    expect(ALL_TOOLS.length).toBeGreaterThanOrEqual(180);
    const ids = new Set(ALL_TOOLS.map((t) => t.id));
    expect(ids.size).toBe(ALL_TOOLS.length);
    for (const tool of ALL_TOOLS) {
      expect(tool.implemented).toBe(true);
      expect(tool.name.length).toBeGreaterThan(2);
    }
  });

  it('creates, merges, splits, and rotates real PDFs with pdf-lib', async () => {
    const docA = await PDFDocument.create();
    const p1 = docA.addPage([400, 600]);
    p1.drawText('Page 1');
    const p2 = docA.addPage([400, 600]);
    p2.drawText('Page 2');
    const bytesA = await docA.save();

    const docB = await PDFDocument.create();
    docB.addPage([400, 600]).drawText('Page 3');
    const bytesB = await docB.save();

    // Merge A + B
    const merged = await PDFDocument.create();
    for (const b of [bytesA, bytesB]) {
      const src = await PDFDocument.load(b);
      const copied = await merged.copyPages(src, src.getPageIndices());
      copied.forEach((p) => merged.addPage(p));
    }
    expect(merged.getPageCount()).toBe(3);

    // Split page 2 & rotate 90deg
    const split = await PDFDocument.create();
    const [picked] = await split.copyPages(merged, [1]);
    picked.setRotation(degrees(90));
    split.addPage(picked);
    const savedSplit = await split.save();
    const reloaded = await PDFDocument.load(savedSplit);
    expect(reloaded.getPageCount()).toBe(1);
    expect(reloaded.getPages()[0].getRotation().angle).toBe(90);
  });

  it('reads and writes multi-sheet Excel workbooks cleanly via SheetJS', () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['Item', 'Qty', 'Price'],
      ['Pen', 3, 10],
      ['Book', 2, 25],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Orders');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    const parsed = XLSX.read(buf, { type: 'array' });
    expect(parsed.SheetNames).toEqual(['Orders']);
    const rows = XLSX.utils.sheet_to_json<string[]>(parsed.Sheets['Orders'], { header: 1 });
    expect(rows.length).toBe(3);
    expect(rows[2][0]).toBe('Book');
  });

  it('executes SQL SELECT, WHERE, GROUP BY, SUM, ORDER BY, LIMIT on CSV', () => {
    const csv = `name,dept,salary\nAlice,Eng,120\nBob,Design,90\nCara,Eng,140\nDan,Design,110`;
    const grouped = runCsvSql(csv, 'SELECT dept, COUNT(*) AS staff, SUM(salary) AS total FROM data GROUP BY dept ORDER BY total DESC');
    expect(grouped.headers).toEqual(['dept', 'staff', 'total']);
    expect(grouped.rows[0]).toEqual(['Eng', '2', '260']);
    expect(grouped.rows[1]).toEqual(['Design', '2', '200']);

    const filtered = runCsvSql(csv, 'SELECT name, salary FROM data WHERE salary > 100 ORDER BY salary DESC LIMIT 2');
    expect(filtered.rows).toEqual([
      ['Cara', '140'],
      ['Alice', '120'],
    ]);
  });

  it('round-trips JSON <-> YAML <-> XML and formats SQL', () => {
    const obj = { app: 'PaperDesk', offline: true, count: 185 };
    const yml = yaml.dump(obj);
    expect(yaml.load(yml)).toEqual(obj);

    const xmlStr = new XMLBuilder({ ignoreAttributes: false }).build({ root: obj });
    const parsedXml = new XMLParser().parse(xmlStr);
    expect(parsedXml.root.app).toBe('PaperDesk');

    const sql = formatSql('select id from users where active=1', { language: 'postgresql', keywordCase: 'upper' });
    expect(sql).toContain('SELECT');
    expect(sql).toContain('FROM');
  });

  it('encodes real binary GIF bytes via gifenc', () => {
    const gif = GIFEncoder();
    const rgba = new Uint8Array(4 * 4 * 4).fill(255);
    const pal = quantize(rgba, 16);
    const idx = applyPalette(rgba, pal);
    gif.writeFrame(idx, 4, 4, { palette: pal, delay: 100 });
    gif.finish();
    const bytes = gif.bytes();
    // GIF89a header signature
    expect(String.fromCharCode(bytes[0], bytes[1], bytes[2])).toBe('GIF');
  });

  it('renders Markdown to HTML and HTML back to Markdown + line diff', () => {
    const html = marked.parse('# Title\n\n**Bold**', { async: false }) as string;
    expect(html).toContain('<h1>Title</h1>');
    const md = new TurndownService({ headingStyle: 'atx' }).turndown('<h2>Hello</h2><p><b>World</b></p>');
    expect(md).toContain('## Hello');
    expect(md).toContain('**World**');

    const diff = diffLines('a\nb\n', 'a\nc\n');
    expect(diff.some((d) => d.removed && d.value.includes('b'))).toBe(true);
    expect(diff.some((d) => d.added && d.value.includes('c'))).toBe(true);
  });

  it('encrypts and decrypts payloads with Web Crypto AES-256-GCM', async () => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const plain = new TextEncoder().encode('Secret PaperDesk Payload');
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
    expect(new TextDecoder().decode(decrypted)).toBe('Secret PaperDesk Payload');
  });
});
