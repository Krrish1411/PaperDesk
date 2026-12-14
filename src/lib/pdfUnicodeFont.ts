import type { jsPDF } from 'jspdf';

let cachedRegularB64: string | null = null;
let cachedBoldB64: string | null = null;
let inflightLoad: Promise<{ regular: string; bold: string }> | null = null;

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function fetchFontBytes(filename: string): Promise<Uint8Array> {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';
  const url = `${base.replace(/\/$/, '')}/fonts/${filename}`;
  try {
    const res = await fetch(url);
    if (res.ok) {
      return new Uint8Array(await res.arrayBuffer());
    }
  } catch {
    // Node/Vitest environment fallback below
  }
  // Vitest / Node fallback reads directly from public/fonts/
  const fs = await import('node:fs');
  const path = await import('node:path');
  const filePath = path.join(process.cwd(), 'public', 'fonts', filename);
  return new Uint8Array(fs.readFileSync(filePath));
}

async function loadNotoSansBase64(): Promise<{ regular: string; bold: string }> {
  if (cachedRegularB64 && cachedBoldB64) {
    return { regular: cachedRegularB64, bold: cachedBoldB64 };
  }
  if (!inflightLoad) {
    inflightLoad = (async () => {
      const [regBytes, boldBytes] = await Promise.all([
        fetchFontBytes('NotoSans-Regular.ttf'),
        fetchFontBytes('NotoSans-Bold.ttf'),
      ]);
      cachedRegularB64 = uint8ToBase64(regBytes);
      cachedBoldB64 = uint8ToBase64(boldBytes);
      return { regular: cachedRegularB64, bold: cachedBoldB64 };
    })();
  }
  return inflightLoad;
}

/**
 * Registers self-hosted Noto Sans (Regular + Bold) with full ₹ (U+20B9) support
 * on a jsPDF instance and selects it. Falls back to 'helvetica' only if font
 * loading fails.
 */
export async function ensureUnicodePdfFont(doc: jsPDF): Promise<'NotoSans' | 'helvetica'> {
  try {
    const { regular, bold } = await loadNotoSansBase64();
    doc.addFileToVFS('NotoSans-Regular.ttf', regular);
    doc.addFont('NotoSans-Regular.ttf', 'NotoSans', 'normal');
    doc.addFileToVFS('NotoSans-Bold.ttf', bold);
    doc.addFont('NotoSans-Bold.ttf', 'NotoSans', 'bold');
    doc.setFont('NotoSans', 'normal');
    return 'NotoSans';
  } catch {
    doc.setFont('helvetica', 'normal');
    return 'helvetica';
  }
}
