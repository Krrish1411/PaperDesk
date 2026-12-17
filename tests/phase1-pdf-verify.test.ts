import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PDFDocument, PDFName, PDFString } from 'pdf-lib';
import * as asn1js from 'asn1js';
import * as pkijs from 'pkijs';
import { ALL_TOOLS } from '../src/tools/registry';
import { inspectPdfSignatureBytes } from '../src/lib/pdfCryptoGuard';
import { ensurePkiCryptoEngine, verifyPdfPkcs7Signatures } from '../src/lib/pdfCryptoVerify';
import PdfVerifySignTool from '../src/tools/PdfVerifySignTool';
import { WorkflowsPage } from '../src/components/WorkflowsPage';

async function createRealSignedPdf(): Promise<{ pdfBytes: Uint8Array; rootCertPem: string }> {
  ensurePkiCryptoEngine();
  const algorithm = {
    name: 'RSASSA-PKCS1-v1_5',
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: 'SHA-256',
  };
  const caKeys = await crypto.subtle.generateKey(algorithm, true, ['sign', 'verify']);
  const signerKeys = await crypto.subtle.generateKey(algorithm, true, ['sign', 'verify']);
  const now = new Date();

  const caCert = new pkijs.Certificate();
  caCert.version = 2;
  caCert.serialNumber = new asn1js.Integer({ value: 1001 });
  caCert.issuer.typesAndValues.push(
    new pkijs.AttributeTypeAndValue({ type: '2.5.4.3', value: new asn1js.Utf8String({ value: 'PaperDesk Test CA' }) }),
  );
  caCert.subject.typesAndValues.push(
    new pkijs.AttributeTypeAndValue({ type: '2.5.4.3', value: new asn1js.Utf8String({ value: 'PaperDesk Test CA' }) }),
  );
  caCert.notBefore.value = new Date(now.getTime() - 60_000);
  caCert.notAfter.value = new Date(now.getTime() + 86_400_000);
  caCert.extensions = [
    new pkijs.Extension({
      extnID: '2.5.29.19',
      critical: true,
      extnValue: new pkijs.BasicConstraints({ cA: true }).toSchema().toBER(false),
    }),
  ];
  await caCert.subjectPublicKeyInfo.importKey(caKeys.publicKey);
  await caCert.sign(caKeys.privateKey, 'SHA-256');

  const cert = new pkijs.Certificate();
  cert.version = 2;
  cert.serialNumber = new asn1js.Integer({ value: 123456 });
  cert.issuer.typesAndValues.push(
    new pkijs.AttributeTypeAndValue({ type: '2.5.4.3', value: new asn1js.Utf8String({ value: 'PaperDesk Test CA' }) }),
  );
  cert.subject.typesAndValues.push(
    new pkijs.AttributeTypeAndValue({ type: '2.5.4.3', value: new asn1js.Utf8String({ value: 'PaperDesk Test Signer' }) }),
    new pkijs.AttributeTypeAndValue({ type: '2.5.4.10', value: new asn1js.Utf8String({ value: 'PaperDesk Org' }) }),
  );
  cert.notBefore.value = new Date(now.getTime() - 60_000);
  cert.notAfter.value = new Date(now.getTime() + 86_400_000);
  cert.extensions = [
    new pkijs.Extension({
      extnID: '2.5.29.19',
      critical: true,
      extnValue: new pkijs.BasicConstraints({ cA: false }).toSchema().toBER(false),
    }),
  ];
  await cert.subjectPublicKeyInfo.importKey(signerKeys.publicKey);
  await cert.sign(caKeys.privateKey, 'SHA-256');

  const caCertDer = new Uint8Array(caCert.toSchema().toBER(false));
  const certB64 = Buffer.from(caCertDer).toString('base64').match(/.{1,64}/g)!.join('\n');
  const rootCertPem = `-----BEGIN CERTIFICATE-----\n${certB64}\n-----END CERTIFICATE-----\n`;

  const doc = await PDFDocument.create();
  doc.addPage([400, 400]);
  const placeholderHex = '0'.repeat(8192);
  const sigDict = doc.context.obj({
    Type: PDFName.of('Sig'),
    Filter: PDFName.of('Adobe.PPKLite'),
    SubFilter: PDFName.of('adbe.pkcs7.detached'),
    Name: PDFString.of('PaperDesk Test Signer'),
    ByteRange: [0, 9999999, 9999999, 9999999],
  });
  const { PDFHexString } = await import('pdf-lib');
  sigDict.set(PDFName.of('Contents'), PDFHexString.of(placeholderHex));
  doc.catalog.set(PDFName.of('TestSig'), doc.context.register(sigDict));

  const rawPdfStr = new TextDecoder('latin1').decode(new Uint8Array(await doc.save({ useObjectStreams: false })));
  const contentsKeyIdx = rawPdfStr.indexOf('/Contents <');
  const hexStart = rawPdfStr.indexOf('<', contentsKeyIdx);
  const hexEnd = rawPdfStr.indexOf('>', hexStart) + 1;
  const brMatch = rawPdfStr.match(/\/ByteRange\s*\[\s*0\s+9999999\s+9999999\s+9999999\s*\]/);
  if (!brMatch) {
    throw new Error('Could not find ByteRange placeholder in generated PDF');
  }
  const brTemplate = brMatch[0];
  const b0 = 0;
  const b1 = hexStart;
  const b2 = hexEnd;
  const b3 = rawPdfStr.length - hexEnd;
  const realBr = `/ByteRange [ ${b0} ${b1} ${b2} ${b3} ]`;
  const paddedBr = realBr.padEnd(brTemplate.length, ' ');
  const patchedStr = rawPdfStr.replace(brTemplate, paddedBr);
  const patchedBytes = new Uint8Array(patchedStr.length);
  for (let i = 0; i < patchedStr.length; i++) patchedBytes[i] = patchedStr.charCodeAt(i) & 0xff;

  const signedContent = new Uint8Array(b1 + b3);
  signedContent.set(patchedBytes.subarray(b0, b0 + b1), 0);
  signedContent.set(patchedBytes.subarray(b2, b2 + b3), b1);

  const cmsSigned = new pkijs.SignedData({
    encapContentInfo: new pkijs.EncapsulatedContentInfo({
      eContentType: pkijs.ContentInfo.DATA,
    }),
    signerInfos: [
      new pkijs.SignerInfo({
        sid: new pkijs.IssuerAndSerialNumber({
          issuer: cert.issuer,
          serialNumber: cert.serialNumber,
        }),
      }),
    ],
    certificates: [cert],
  });
  await cmsSigned.sign(signerKeys.privateKey, 0, 'SHA-256', signedContent.buffer);

  const cms = new pkijs.ContentInfo({
    contentType: pkijs.ContentInfo.SIGNED_DATA,
    content: cmsSigned.toSchema(true),
  });
  const der = new Uint8Array(cms.toSchema().toBER(false));
  const derHex = Array.from(der).map((b) => b.toString(16).padStart(2, '0')).join('');
  if (derHex.length > placeholderHex.length) {
    throw new Error('Test CMS DER exceeded placeholder hex length');
  }
  const fullHex = derHex.padEnd(placeholderHex.length, '0');
  const finalBytes = new Uint8Array(patchedBytes);
  for (let i = 0; i < fullHex.length; i++) {
    finalBytes[hexStart + 1 + i] = fullHex.charCodeAt(i);
  }

  return { pdfBytes: finalBytes, rootCertPem };
}

describe('Phase B Cryptographic PDF Signature Verifier & Stamp Honesty', () => {
  it('never claims Visual Signature Stamps are cryptographic signatures', () => {
    const tool = ALL_TOOLS.find((t) => t.id === 'pdf-verify-sign');
    expect(tool).toBeDefined();

    const toolHtml = renderToStaticMarkup(React.createElement(PdfVerifySignTool));
    expect(toolHtml).not.toContain('Verified PDF');
    expect(toolHtml).not.toContain('Signature Valid');
    expect(toolHtml).not.toContain('verification seals');

    const wfHtml = renderToStaticMarkup(React.createElement(WorkflowsPage, { onOpenTool: () => {} }));
    expect(wfHtml).not.toContain('Verified & Signed Contract PDF');
    expect(wfHtml).not.toContain('verified signature seal');

    const src = fs.readFileSync('src/tools/PdfVerifySignTool.tsx', 'utf8');
    expect(src).not.toContain('PaperDesk Seal Verified');
    expect(src).not.toContain('DIGITALLY SIGNED & VERIFIED');
    expect(src).toContain('does <strong>not</strong> create a cryptographic PKCS#7 digital signature');
  });

  it('verifies a real PKCS#7/CMS signed PDF, supports custom Root CA trust, and detects tampered or trailing bytes', async () => {
    const { pdfBytes, rootCertPem } = await createRealSignedPdf();

    // 1. Valid CMS signature without custom Root CA -> intact-untrusted
    const untrustedReport = await verifyPdfPkcs7Signatures(pdfBytes, 'signed.pdf');
    expect(untrustedReport.overallStatus).toBe('intact-untrusted');
    expect(untrustedReport.headline).toBe('Cryptographically Intact (Root CA Not Verified)');
    expect(untrustedReport.signatures).toHaveLength(1);
    expect(untrustedReport.signatures[0].signatureMathValid).toBe(true);
    expect(untrustedReport.signatures[0].coversEntireFile).toBe(true);
    expect(untrustedReport.signatures[0].cert?.commonName).toBe('PaperDesk Test Signer');

    // 2. Valid CMS signature with uploaded Root CA -> intact-trusted
    const { parseCertificatesFromBytes } = await import('../src/lib/pdfCryptoVerify');
    const trustedCerts = parseCertificatesFromBytes([
      { name: 'ca.pem', bytes: new TextEncoder().encode(rootCertPem) },
    ]);
    const trustedReport = await verifyPdfPkcs7Signatures(pdfBytes, 'signed.pdf', trustedCerts);
    expect(trustedReport.overallStatus).toBe('intact-trusted');
    expect(trustedReport.signatures[0].chainVerified).toBe(true);

    // 3. Tampered signed byte inside ByteRange -> tampered
    const tampered = new Uint8Array(pdfBytes);
    tampered[12] = tampered[12] ^ 0xff;
    const tamperedReport = await verifyPdfPkcs7Signatures(tampered, 'tampered.pdf');
    expect(tamperedReport.overallStatus).toBe('tampered');
    expect(tamperedReport.signatures[0].signatureMathValid).toBe(false);

    // 4. Appended trailing bytes outside ByteRange -> modified-after-sign
    const appended = new Uint8Array(pdfBytes.length + 24);
    appended.set(pdfBytes, 0);
    appended.set(new TextEncoder().encode('\n% unsigned edit'), pdfBytes.length);
    const modifiedReport = await verifyPdfPkcs7Signatures(appended, 'modified.pdf');
    expect(modifiedReport.overallStatus).toBe('modified-after-sign');
    expect(modifiedReport.signatures[0].signatureMathValid).toBe(true);
    expect(modifiedReport.signatures[0].coversEntireFile).toBe(false);
  });

  it('reports unsigned for plain PDFs in both guard and crypto verifier', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([400, 400]);
    const bytes = new Uint8Array(await doc.save());

    const guard = await inspectPdfSignatureBytes(bytes, 'plain.pdf');
    expect(guard.hasAcroSig).toBe(false);
    expect(guard.statusLabel).toBe('No digital signature found');

    const crypto = await verifyPdfPkcs7Signatures(bytes, 'plain.pdf');
    expect(crypto.overallStatus).toBe('unsigned');
    expect(crypto.signatures).toHaveLength(0);
  });
});
