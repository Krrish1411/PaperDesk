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

export interface PdfSigInspection {
  fileName: string;
  fileSize: number;
  pageCount: number;
  sha256: string;
  hasAcroSig: boolean;
  byteRangeCoversFile: boolean | null;
  subFilter: string;
  signerName: string;
  reason: string;
  location: string;
  signDate: string;
  paperDeskSeal: string;
  certStrings: string[];
  statusLabel: string;
}

function extractPdfTag(raw: string, tag: string): string {
  const m = raw.match(new RegExp(`/${tag}\\s*\\(([^)]{1,140})\\)`));
  return m ? m[1].replace(/\\([()\\])/g, '$1') : '';
}

export async function inspectPdfSignatureBytes(
  bytes: Uint8Array,
  fileName: string,
): Promise<PdfSigInspection> {
  const safeBytes = new Uint8Array(bytes);
  const digest = await crypto.subtle.digest('SHA-256', safeBytes);
  const sha256 = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const raw = new TextDecoder('latin1').decode(bytes);
  const hasAcroSig =
    /\/Type\s*\/Sig\b/.test(raw) || /\/SubFilter\s*\/(adbe\.pkcs7|ETSI\.CAdES)/.test(raw);
  const subMatch = raw.match(/\/SubFilter\s*\/([A-Za-z0-9._-]+)/);
  const brMatch = raw.match(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/);
  let byteRangeCoversFile: boolean | null = null;
  if (brMatch) {
    const endOffset = Number(brMatch[3]) + Number(brMatch[4]);
    byteRangeCoversFile = Math.abs(endOffset - bytes.length) <= 4;
  }

  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const subject = doc.getSubject() ?? '';
  const keywords = doc.getKeywords() ?? '';
  const sealMatch = `${subject} ${keywords}`.match(/PaperDesk-SHA256:([a-f0-9]{16,64})/i);
  const paperDeskSeal = sealMatch ? sealMatch[1] : '';

  const statusLabel = hasAcroSig
    ? 'Signature present, not verified'
    : paperDeskSeal
      ? 'Visual stamp metadata only (not cryptographically signed)'
      : 'No digital signature found';

  return {
    fileName,
    fileSize: bytes.length,
    pageCount: doc.getPageCount(),
    sha256,
    hasAcroSig,
    byteRangeCoversFile,
    subFilter: subMatch ? subMatch[1] : '',
    signerName: extractPdfTag(raw, 'Name') || doc.getAuthor() || '',
    reason: extractPdfTag(raw, 'Reason'),
    location: extractPdfTag(raw, 'Location'),
    signDate: extractPdfTag(raw, 'M'),
    paperDeskSeal,
    certStrings: extractPkcs7Strings(raw),
    statusLabel,
  };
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
