export async function checkPdfEncrypted(file: File): Promise<boolean> {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { PDFDocument } = await import('pdf-lib');
    await PDFDocument.load(bytes, { ignoreEncryption: false });
    return false;
  } catch (e) {
    const msg = e instanceof Error ? e.message.toLowerCase() : '';
    if (msg.includes('encrypt') || msg.includes('password')) return true;
    // Also check raw /Encrypt dictionary in trailer
    try {
      const head = new TextDecoder('latin1').decode(new Uint8Array(await file.arrayBuffer()));
      return /\/Encrypt\s+\d+\s+\d+\s+R\b/.test(head);
    } catch {
      return false;
    }
  }
}

export async function unlockPdfFileWithQpdf(file: File, password: string): Promise<File> {
  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const { default: createQpdf } = await import('@neslinesli93/qpdf-wasm');
  const qpdf = await createQpdf({ locateFile: () => './qpdf/qpdf.wasm' });
  const fs = qpdf.FS as typeof qpdf.FS & {
    writeFile: (path: string, data: Uint8Array) => void;
    unlink: (path: string) => void;
  };
  fs.writeFile('/input.pdf', rawBytes);
  const args = password
    ? [`--password=${password}`, '--decrypt', '/input.pdf', '/output.pdf']
    : ['--decrypt', '/input.pdf', '/output.pdf'];
  const code = qpdf.callMain(args);
  if (code !== 0) {
    try { fs.unlink('/input.pdf'); } catch { /* ignore */ }
    throw new Error('Incorrect password or unsupported PDF encryption.');
  }
  const outBytes = fs.readFile('/output.pdf');
  try { fs.unlink('/input.pdf'); } catch { /* ignore */ }
  try { fs.unlink('/output.pdf'); } catch { /* ignore */ }

  return new File(
    [new Uint8Array(outBytes)],
    file.name.replace(/\.pdf$/i, '') + '-unlocked.pdf',
    { type: 'application/pdf' },
  );
}

export function extractPkcs7Strings(rawPdfLatin1: string): string[] {
  const m = rawPdfLatin1.match(/\/Contents\s*<([0-9a-fA-F\s]+)>/);
  if (!m) return [];
  const hex = m[1].replace(/\s+/g, '');
  const bytes = new Uint8Array(Math.min(hex.length / 2, 16384));
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  const ascii = new TextDecoder('latin1').decode(bytes);
  const matches = ascii.match(/[A-Za-z0-9][A-Za-z0-9 .,_@:/()-]{3,80}/g) ?? [];
  return Array.from(new Set(matches)).slice(0, 14);
}
