function resolveQpdfWasmLocation(): string {
  const isNodeEnv =
    typeof process !== 'undefined' &&
    Boolean(process.versions?.node) &&
    !import.meta.url.startsWith('http');
  if (isNodeEnv) {
    return 'node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm';
  }
  if (import.meta.url.includes('/assets/')) {
    return new URL(/* @vite-ignore */ '../qpdf/qpdf.wasm', import.meta.url).href;
  }
  return new URL('/qpdf/qpdf.wasm', window.location.origin).href;
}

async function createQpdfInstance() {
  const { default: createQpdf } = await import('@neslinesli93/qpdf-wasm');
  return createQpdf({ locateFile: resolveQpdfWasmLocation });
}

type QpdfFs = {
  writeFile: (path: string, data: Uint8Array) => void;
  readFile: (path: string) => Uint8Array;
  unlink: (path: string) => void;
};

export async function runQpdfBytes(
  inputBytes: Uint8Array,
  buildArgs: (inPath: string, outPath: string) => string[],
  errorMessage: string,
): Promise<Uint8Array> {
  const qpdf = await createQpdfInstance();
  const fs = qpdf.FS as unknown as QpdfFs;
  const inPath = '/input.pdf';
  const outPath = '/output.pdf';
  fs.writeFile(inPath, inputBytes);
  try {
    const code = qpdf.callMain(buildArgs(inPath, outPath));
    // qpdf returns 0 on success and 3 on success with non-fatal warnings
    if (code !== 0 && code !== 3) {
      throw new Error(errorMessage);
    }
    return new Uint8Array(fs.readFile(outPath));
  } finally {
    try { fs.unlink(inPath); } catch { /* ignore */ }
    try { fs.unlink(outPath); } catch { /* ignore */ }
  }
}

export async function checkPdfEncrypted(file: File): Promise<boolean> {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { PDFDocument } = await import('pdf-lib');
    await PDFDocument.load(bytes, { ignoreEncryption: false });
    return false;
  } catch (e) {
    const msg = e instanceof Error ? e.message.toLowerCase() : '';
    if (msg.includes('encrypt') || msg.includes('password')) return true;
    try {
      const head = new TextDecoder('latin1').decode(new Uint8Array(await file.arrayBuffer()));
      return /\/Encrypt\s+\d+\s+\d+\s+R\b/.test(head);
    } catch {
      return false;
    }
  }
}

export async function protectPdfBytesWithQpdf(
  rawBytes: Uint8Array,
  userPassword: string,
  ownerPassword?: string,
): Promise<Uint8Array> {
  if (!userPassword) {
    throw new Error('Please enter a password to encrypt this PDF.');
  }
  const owner = ownerPassword || userPassword;
  return runQpdfBytes(
    rawBytes,
    (inPath, outPath) => [
      '--encrypt',
      `--user-password=${userPassword}`,
      `--owner-password=${owner}`,
      '--bits=256',
      '--',
      inPath,
      outPath,
    ],
    'Failed to encrypt PDF with AES-256.',
  );
}

export async function protectPdfFileWithQpdf(
  file: File,
  userPassword: string,
  ownerPassword?: string,
): Promise<File> {
  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const outBytes = await protectPdfBytesWithQpdf(rawBytes, userPassword, ownerPassword);
  return new File(
    [new Uint8Array(outBytes)],
    file.name.replace(/\.pdf$/i, '') + '_protected.pdf',
    { type: 'application/pdf' },
  );
}

export async function unlockPdfBytesWithQpdf(
  rawBytes: Uint8Array,
  password: string,
): Promise<Uint8Array> {
  return runQpdfBytes(
    rawBytes,
    (inPath, outPath) =>
      password
        ? [`--password=${password}`, '--decrypt', inPath, outPath]
        : ['--decrypt', inPath, outPath],
    'Incorrect password or unsupported PDF encryption.',
  );
}

export async function unlockPdfFileWithQpdf(file: File, password: string): Promise<File> {
  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const outBytes = await unlockPdfBytesWithQpdf(rawBytes, password);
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
