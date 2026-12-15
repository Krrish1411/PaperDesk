import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as pdfGuard from '../src/lib/pdfCryptoGuard';

describe('Phase 1.2 PDF Password Protect (AES-256 via qpdf)', () => {
  it('protects a 10 MB PDF into a real AES-256 PDF (not HTML) that only opens with the password', async () => {
    const src = fs.readFileSync('src/tools/PdfExtendedTools.tsx', 'utf8');
    expect(src).not.toContain('_protected.html');
    expect(src).not.toContain('String.fromCharCode(...');

    const protectFn = (pdfGuard as Record<string, unknown>).protectPdfBytesWithQpdf as
      | ((bytes: Uint8Array, userPw: string, ownerPw?: string) => Promise<Uint8Array>)
      | undefined;
    expect(protectFn, 'protectPdfBytesWithQpdf must be exported from pdfCryptoGuard').toBeTypeOf('function');

    // Create a ~10 MB incompressible PDF with selectable text
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    doc.addPage([595, 842]).drawText('PaperDesk 10MB Confidential', { x: 40, y: 760, size: 14, font });
    const rand = new Uint8Array(10 * 1024 * 1024);
    for (let off = 0; off < rand.length; off += 65536) {
      crypto.getRandomValues(rand.subarray(off, Math.min(rand.length, off + 65536)));
    }
    await doc.attach(rand, 'payload.bin', { mimeType: 'application/octet-stream' });
    const rawBytes = new Uint8Array(await doc.save());
    expect(rawBytes.length).toBeGreaterThanOrEqual(10 * 1024 * 1024);

    const password = 'MySecret!2026';
    const protectedBytes = await protectFn!(rawBytes, password);

    // Must be a valid PDF header, not HTML
    expect(new TextDecoder('ascii').decode(protectedBytes.slice(0, 5))).toBe('%PDF-');
    expect(protectedBytes.length).toBeGreaterThanOrEqual(10 * 1024 * 1024);

    // Must contain AES-256 /V 5 /R 6 encryption marker
    const tail = new TextDecoder('latin1').decode(protectedBytes.slice(-4096));
    const head = new TextDecoder('latin1').decode(protectedBytes.slice(0, 8192));
    expect(/\/Encrypt\b/.test(tail) || /\/Encrypt\b/.test(head)).toBe(true);
    expect(/\/V\s+5\b/.test(tail) || /\/V\s+5\b/.test(head)).toBe(true);

    // Must NOT open with pdf-lib ignoreEncryption=false
    await expect(PDFDocument.load(protectedBytes, { ignoreEncryption: false })).rejects.toThrow();

    // Must fail unlock without password or with wrong password, and succeed with right password
    const unlockFn = (pdfGuard as Record<string, unknown>).unlockPdfBytesWithQpdf as
      | ((bytes: Uint8Array, pw: string) => Promise<Uint8Array>)
      | undefined;
    expect(unlockFn).toBeTypeOf('function');
    await expect(unlockFn!(protectedBytes, '')).rejects.toThrow();
    await expect(unlockFn!(protectedBytes, 'WrongPass')).rejects.toThrow();
    const unlocked = await unlockFn!(protectedBytes, password);
    const reloaded = await PDFDocument.load(unlocked, { ignoreEncryption: false });
    expect(reloaded.getPageCount()).toBe(1);

    // Also handles leading-dash passwords safely
    const smallDoc = await PDFDocument.create();
    smallDoc.addPage([200, 200]).drawText('Dash check');
    const smallRaw = new Uint8Array(await smallDoc.save());
    const dashEnc = await protectFn!(smallRaw, '-dashPass!2026');
    const dashDec = await unlockFn!(dashEnc, '-dashPass!2026');
    expect((await PDFDocument.load(dashDec)).getPageCount()).toBe(1);
  }, 15000);
});
