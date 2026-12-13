import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PDFDocument, PDFName, PDFString } from 'pdf-lib';
import { ALL_TOOLS } from '../src/tools/registry';
import { inspectPdfSignatureBytes } from '../src/lib/pdfCryptoGuard';
import PdfVerifySignTool from '../src/tools/PdfVerifySignTool';
import { WorkflowsPage } from '../src/components/WorkflowsPage';

describe('Phase 1.1 PDF Signature Inspector & Visual Stamp Honesty', () => {
  it('never claims cryptographic signature verification or Signature Valid stamps in UI, catalog, or workflows', () => {
    const tool = ALL_TOOLS.find((t) => t.id === 'pdf-verify-sign');
    expect(tool).toBeDefined();
    const metaText = `${tool!.name} ${tool!.description} ${tool!.details}`.toLowerCase();
    expect(metaText).not.toContain('verify embedded pdf digital signatures');
    expect(metaText).not.toContain('verified pdf seal');
    expect(metaText).not.toContain('verification seals');

    const toolHtml = renderToStaticMarkup(React.createElement(PdfVerifySignTool));
    expect(toolHtml).not.toContain('Verified PDF');
    expect(toolHtml).not.toContain('Signature Valid');
    expect(toolHtml).not.toContain('verification seals');

    const wfHtml = renderToStaticMarkup(React.createElement(WorkflowsPage, { onOpenTool: () => {} }));
    expect(wfHtml).not.toContain('Verified &amp; Signed Contract PDF');
    expect(wfHtml).not.toContain('Sign &amp; Verify PDF');
    expect(wfHtml).not.toContain('verified signature seal');

    const src = fs.readFileSync('src/tools/PdfVerifySignTool.tsx', 'utf8');
    expect(src).not.toContain('Signature Valid');
    expect(src).not.toContain('Signature Verified (Intact)');
    expect(src).not.toContain('PaperDesk Seal Verified');
    expect(src).not.toContain('DIGITALLY SIGNED & VERIFIED');
    expect(src).not.toContain('Intact (Unmodified)');
    expect(src).not.toContain('has not been modified since signing');
    expect(src).toContain('Signature present, not verified');
  });

  it('reports "Signature present, not verified" for a PDF containing an embedded /Sig dictionary', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([400, 400]);
    const sigDict = doc.context.obj({
      Type: PDFName.of('Sig'),
      SubFilter: PDFName.of('adbe.pkcs7.detached'),
      Name: PDFString.of('Jane Signer'),
      ByteRange: [0, 10, 20, 30],
    });
    doc.catalog.set(PDFName.of('TestSig'), doc.context.register(sigDict));
    const bytes = new Uint8Array(await doc.save({ useObjectStreams: false }));

    const report = await inspectPdfSignatureBytes(bytes, 'signed.pdf');
    expect(report.hasAcroSig).toBe(true);
    expect(report.subFilter).toBe('adbe.pkcs7.detached');
    expect(report.signerName).toBe('Jane Signer');
    expect(report.statusLabel).toBe('Signature present, not verified');
  });

  it('reports "No digital signature found" for an unsigned PDF', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([400, 400]);
    const bytes = new Uint8Array(await doc.save());

    const report = await inspectPdfSignatureBytes(bytes, 'plain.pdf');
    expect(report.hasAcroSig).toBe(false);
    expect(report.statusLabel).toBe('No digital signature found');
  });
});
