import * as asn1js from 'asn1js';
import * as pkijs from 'pkijs';

export type CryptoOverallStatus =
  | 'intact-trusted'
  | 'intact-untrusted'
  | 'modified-after-sign'
  | 'tampered'
  | 'unsigned';

export interface CertMetadata {
  commonName: string;
  organization: string;
  email: string;
  issuerCn: string;
  issuerOrg: string;
  serialNumber: string;
  validFrom: string;
  validTo: string;
  isExpiredNow: boolean;
  signatureAlgorithm: string;
  digestAlgorithm: string;
}

export interface PdfSignatureVerificationItem {
  index: number;
  subFilter: string;
  signerTag: string;
  reason: string;
  location: string;
  signDateTag: string;
  byteRange: [number, number, number, number];
  coversEntireFile: boolean;
  trailingBytes: number;
  signatureMathValid: boolean;
  chainVerified: boolean;
  chainStatusMessage: string;
  cert: CertMetadata | null;
  errorMessage: string;
}

export interface PdfCryptoReport {
  fileName: string;
  fileSize: number;
  sha256: string;
  overallStatus: CryptoOverallStatus;
  headline: string;
  integritySummary: string;
  mathSummary: string;
  trustSummary: string;
  hasCustomCa: boolean;
  signatures: PdfSignatureVerificationItem[];
}

const OID_NAMES: Record<string, string> = {
  '1.2.840.113549.1.1.5': 'SHA-1 with RSA',
  '1.2.840.113549.1.1.11': 'SHA-256 with RSA',
  '1.2.840.113549.1.1.12': 'SHA-384 with RSA',
  '1.2.840.113549.1.1.13': 'SHA-512 with RSA',
  '1.2.840.113549.1.1.10': 'RSA-PSS',
  '1.2.840.10045.4.3.2': 'ECDSA with SHA-256',
  '1.2.840.10045.4.3.3': 'ECDSA with SHA-384',
  '1.2.840.10045.4.3.4': 'ECDSA with SHA-512',
  '2.16.840.1.101.3.4.2.1': 'SHA-256',
  '2.16.840.1.101.3.4.2.2': 'SHA-384',
  '2.16.840.1.101.3.4.2.3': 'SHA-512',
  '1.3.14.3.2.26': 'SHA-1',
};

let pkiEngineReady = false;

export function ensurePkiCryptoEngine(): void {
  if (pkiEngineReady) return;
  const webCrypto = globalThis.crypto;
  if (!webCrypto || !webCrypto.subtle) {
    throw new Error('Web Crypto SubtleCrypto is unavailable in this environment.');
  }
  const engine = new pkijs.CryptoEngine({
    name: 'paperdesk-webcrypto',
    crypto: webCrypto,
    subtle: webCrypto.subtle,
  });
  pkijs.setEngine('paperdesk-webcrypto', webCrypto, engine);
  pkiEngineReady = true;
}

function formatOid(oid?: string): string {
  if (!oid) return 'Unknown';
  return OID_NAMES[oid] ?? oid;
}

function readDnValue(
  tvs: pkijs.AttributeTypeAndValue[],
  targetOid: string,
): string {
  const match = tvs.find((tv) => tv.type === targetOid);
  if (!match) return '';
  const val = match.value as unknown as { valueBlock?: { value?: string } };
  return typeof val?.valueBlock?.value === 'string' ? val.valueBlock.value : '';
}

function hexFromArrayBuffer(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(':')
    .toUpperCase();
}

function extractCertMetadata(
  cert: pkijs.Certificate | null | undefined,
  digestOid?: string,
): CertMetadata | null {
  if (!cert) return null;
  const now = Date.now();
  const validFromDate = cert.notBefore?.value;
  const validToDate = cert.notAfter?.value;
  const serialBuf = cert.serialNumber?.valueBlock?.valueHexView;

  return {
    commonName: readDnValue(cert.subject.typesAndValues, '2.5.4.3'),
    organization: readDnValue(cert.subject.typesAndValues, '2.5.4.10'),
    email: readDnValue(cert.subject.typesAndValues, '1.2.840.113549.1.9.1'),
    issuerCn: readDnValue(cert.issuer.typesAndValues, '2.5.4.3'),
    issuerOrg: readDnValue(cert.issuer.typesAndValues, '2.5.4.10'),
    serialNumber: serialBuf
      ? hexFromArrayBuffer(new Uint8Array(serialBuf).buffer)
      : '',
    validFrom: validFromDate ? validFromDate.toISOString() : '',
    validTo: validToDate ? validToDate.toISOString() : '',
    isExpiredNow: validToDate ? validToDate.getTime() < now : false,
    signatureAlgorithm: formatOid(cert.signatureAlgorithm?.algorithmId),
    digestAlgorithm: formatOid(digestOid),
  };
}

function extractPdfTagNear(raw: string, startPos: number, tag: string): string {
  const window = raw.slice(Math.max(0, startPos - 900), Math.min(raw.length, startPos + 1200));
  const m = window.match(new RegExp(`/${tag}\\s*\\(([^)]{1,180})\\)`));
  return m ? m[1].replace(/\\([()\\])/g, '$1') : '';
}

function extractSubFilterNear(raw: string, startPos: number): string {
  const window = raw.slice(Math.max(0, startPos - 900), Math.min(raw.length, startPos + 1200));
  const m = window.match(/\/SubFilter\s*\/([A-Za-z0-9._-]+)/);
  return m ? m[1] : '';
}

function parseHexContents(sliceBytes: Uint8Array): Uint8Array | null {
  const text = new TextDecoder('latin1').decode(sliceBytes);
  const start = text.indexOf('<');
  const end = text.lastIndexOf('>');
  if (start === -1 || end <= start) return null;
  const hex = text.slice(start + 1, end).replace(/\s+/g, '');
  if (hex.length < 4) return null;
  const len = Math.floor(hex.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

export function parseCertificatesFromBytes(inputs: Array<{ name: string; bytes: Uint8Array }>): pkijs.Certificate[] {
  const certs: pkijs.Certificate[] = [];

  for (const item of inputs) {
    const text = new TextDecoder('latin1').decode(item.bytes);
    const pemBlocks = Array.from(
      text.matchAll(/-----BEGIN CERTIFICATE-----\s*([\s\S]*?)\s*-----END CERTIFICATE-----/g),
    );

    if (pemBlocks.length > 0) {
      for (const blk of pemBlocks) {
        const cleanB64 = blk[1].replace(/\s+/g, '');
        const bin = atob(cleanB64);
        const der = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        const asn1 = asn1js.fromBER(der.buffer);
        if (asn1.offset !== -1) {
          certs.push(new pkijs.Certificate({ schema: asn1.result }));
        }
      }
    } else {
      const der = new Uint8Array(item.bytes);
      const asn1 = asn1js.fromBER(der.buffer);
      if (asn1.offset !== -1) {
        certs.push(new pkijs.Certificate({ schema: asn1.result }));
      }
    }
  }

  return certs;
}

export async function verifyPdfPkcs7Signatures(
  bytes: Uint8Array,
  fileName: string,
  trustedCaCerts: pkijs.Certificate[] = [],
): Promise<PdfCryptoReport> {
  ensurePkiCryptoEngine();

  const safeCopy = new Uint8Array(bytes);
  const digest = await crypto.subtle.digest('SHA-256', safeCopy);
  const sha256 = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const raw = new TextDecoder('latin1').decode(bytes);
  const brMatches = Array.from(
    raw.matchAll(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g),
  );

  const signatures: PdfSignatureVerificationItem[] = [];
  const hasCustomCa = trustedCaCerts.length > 0;

  for (let idx = 0; idx < brMatches.length; idx++) {
    const match = brMatches[idx];
    const b0 = Number(match[1]);
    const b1 = Number(match[2]);
    const b2 = Number(match[3]);
    const b3 = Number(match[4]);
    const brPos = match.index ?? 0;

    const subFilter = extractSubFilterNear(raw, brPos);
    const signerTag = extractPdfTagNear(raw, brPos, 'Name');
    const reason = extractPdfTagNear(raw, brPos, 'Reason');
    const location = extractPdfTagNear(raw, brPos, 'Location');
    const signDateTag = extractPdfTagNear(raw, brPos, 'M');

    const byteRangeValidBounds =
      b0 >= 0 &&
      b1 >= 0 &&
      b2 >= b0 + b1 &&
      b3 >= 0 &&
      b2 + b3 <= bytes.length;

    const trailingBytes = byteRangeValidBounds ? Math.max(0, bytes.length - (b2 + b3)) : bytes.length;
    const coversEntireFile = byteRangeValidBounds && trailingBytes <= 2;

    if (!byteRangeValidBounds) {
      signatures.push({
        index: idx + 1,
        subFilter,
        signerTag,
        reason,
        location,
        signDateTag,
        byteRange: [b0, b1, b2, b3],
        coversEntireFile: false,
        trailingBytes,
        signatureMathValid: false,
        chainVerified: false,
        chainStatusMessage: 'Invalid ByteRange bounds',
        cert: null,
        errorMessage: 'ByteRange offsets exceed document bounds.',
      });
      continue;
    }

    const contentsSlice = bytes.subarray(b0 + b1, b2);
    const derBytes = parseHexContents(contentsSlice);
    if (!derBytes) {
      signatures.push({
        index: idx + 1,
        subFilter,
        signerTag,
        reason,
        location,
        signDateTag,
        byteRange: [b0, b1, b2, b3],
        coversEntireFile,
        trailingBytes,
        signatureMathValid: false,
        chainVerified: false,
        chainStatusMessage: 'Missing or malformed PKCS#7 /Contents payload',
        cert: null,
        errorMessage: 'Could not decode hex CMS /Contents block.',
      });
      continue;
    }

    const signedBytes = new Uint8Array(b1 + b3);
    signedBytes.set(bytes.subarray(b0, b0 + b1), 0);
    signedBytes.set(bytes.subarray(b2, b2 + b3), b1);

    try {
      const derCopy = new Uint8Array(derBytes);
      const asn1 = asn1js.fromBER(derCopy.buffer);
      if (asn1.offset === -1) {
        throw new Error('ASN.1 BER parsing failed for CMS SignedData.');
      }

      const cmsContentInfo = new pkijs.ContentInfo({ schema: asn1.result });
      if (cmsContentInfo.contentType !== pkijs.ContentInfo.SIGNED_DATA) {
        throw new Error(`Unsupported CMS contentType: ${cmsContentInfo.contentType}`);
      }

      const signedData = new pkijs.SignedData({ schema: cmsContentInfo.content });
      const signerInfo = signedData.signerInfos[0];
      const digestOid = signerInfo?.digestAlgorithm?.algorithmId;

      let mathValid = false;
      let resolvedCert: pkijs.Certificate | null | undefined = null;
      let verifyErrorMsg = '';

      try {
        const res = await signedData.verify({
          signer: 0,
          data: signedBytes.buffer,
          checkChain: false,
          extendedMode: true,
        });
        mathValid = Boolean(res.signatureVerified);
        resolvedCert = res.signerCertificate ?? null;
      } catch (err) {
        if (err && typeof err === 'object' && 'signatureVerified' in err) {
          const verr = err as pkijs.SignedDataVerifyError;
          mathValid = Boolean(verr.signatureVerified);
          resolvedCert = verr.signerCertificate ?? null;
          verifyErrorMsg = verr.message || 'Signature verification failed.';
        } else {
          verifyErrorMsg = err instanceof Error ? err.message : 'Signature verification failed.';
        }
      }

      if (!resolvedCert && Array.isArray(signedData.certificates)) {
        const firstCert = signedData.certificates.find(
          (c): c is pkijs.Certificate => c instanceof pkijs.Certificate,
        );
        resolvedCert = firstCert ?? null;
      }

      let chainVerified = false;
      let chainStatusMessage = hasCustomCa
        ? 'Certificate did not chain to the uploaded Root/CA.'
        : 'Root CA Not Verified (no trust store in browser — upload a Root/CA .pem/.cer to check chain)';

      if (mathValid && hasCustomCa) {
        try {
          const chainRes = await signedData.verify({
            signer: 0,
            data: signedBytes.buffer,
            checkChain: true,
            trustedCerts: trustedCaCerts,
            extendedMode: true,
          });
          chainVerified = Boolean(chainRes.signerCertificateVerified);
          chainStatusMessage = chainVerified
            ? 'Verified against uploaded Root/CA trust certificate.'
            : chainRes.message || 'Signer certificate is not trusted by uploaded CA.';
        } catch (err) {
          chainVerified = false;
          chainStatusMessage =
            err instanceof Error ? err.message : 'Certificate chain validation failed.';
        }
      }

      signatures.push({
        index: idx + 1,
        subFilter,
        signerTag,
        reason,
        location,
        signDateTag,
        byteRange: [b0, b1, b2, b3],
        coversEntireFile,
        trailingBytes,
        signatureMathValid: mathValid,
        chainVerified,
        chainStatusMessage,
        cert: extractCertMetadata(resolvedCert, digestOid),
        errorMessage: mathValid ? '' : verifyErrorMsg || 'Cryptographic digest or signature mismatch.',
      });
    } catch (err) {
      signatures.push({
        index: idx + 1,
        subFilter,
        signerTag,
        reason,
        location,
        signDateTag,
        byteRange: [b0, b1, b2, b3],
        coversEntireFile,
        trailingBytes,
        signatureMathValid: false,
        chainVerified: false,
        chainStatusMessage: 'Could not parse CMS/PKCS#7 certificate',
        cert: null,
        errorMessage: err instanceof Error ? err.message : 'CMS decode failure.',
      });
    }
  }

  if (signatures.length === 0) {
    return {
      fileName,
      fileSize: bytes.length,
      sha256,
      overallStatus: 'unsigned',
      headline: 'No Cryptographic Signature Found',
      integritySummary: 'No PDF /ByteRange signature dictionaries exist in this file.',
      mathSummary: 'No CMS / PKCS#7 signature present to verify.',
      trustSummary: 'Unsigned document.',
      hasCustomCa,
      signatures: [],
    };
  }

  const anyTampered = signatures.some((s) => !s.signatureMathValid);
  const latest = signatures[signatures.length - 1];
  const anyTrailingOutsideLatest = !latest.coversEntireFile;
  const allChainsTrusted = hasCustomCa && signatures.every((s) => s.signatureMathValid && s.chainVerified);

  let overallStatus: CryptoOverallStatus;
  let headline: string;
  let integritySummary: string;
  let mathSummary: string;
  let trustSummary: string;

  if (anyTampered) {
    overallStatus = 'tampered';
    headline = 'TAMPERED — Cryptographic Hash Mismatch';
    integritySummary = 'Bytes inside a signed ByteRange do not match the CMS digest.';
    mathSummary = 'PKCS#7 / CMS cryptographic verification FAILED.';
    trustSummary = 'Do not trust this signature; document was altered after signing.';
  } else if (anyTrailingOutsideLatest) {
    overallStatus = 'modified-after-sign';
    headline = 'Signature Valid, Document Modified After Signing';
    integritySummary = `${latest.trailingBytes} bytes exist outside the latest ByteRange.`;
    mathSummary = 'Original signed revision hash & signature math passed.';
    trustSummary = allChainsTrusted
      ? 'Original signer certificate chains to uploaded CA, but trailing edits exist.'
      : latest.chainStatusMessage;
  } else if (allChainsTrusted) {
    overallStatus = 'intact-trusted';
    headline = 'Cryptographically Intact & Verified Against Uploaded CA';
    integritySummary = 'ByteRange spans 100% of the PDF with zero unsigned trailing bytes.';
    mathSummary = 'CMS / PKCS#7 signature & digest verified cleanly via Web Crypto.';
    trustSummary = 'Signer X.509 certificate chains to your uploaded Root/CA.';
  } else {
    overallStatus = 'intact-untrusted';
    headline = 'Cryptographically Intact (Root CA Not Verified)';
    integritySummary = 'ByteRange spans 100% of the PDF with zero unsigned trailing bytes.';
    mathSummary = 'CMS / PKCS#7 signature & digest verified cleanly via Web Crypto.';
    trustSummary = hasCustomCa
      ? latest.chainStatusMessage
      : 'Cryptographic integrity verified; upload a Root/CA .pem/.cer to verify trust chain.';
  }

  return {
    fileName,
    fileSize: bytes.length,
    sha256,
    overallStatus,
    headline,
    integritySummary,
    mathSummary,
    trustSummary,
    hasCustomCa,
    signatures,
  };
}
