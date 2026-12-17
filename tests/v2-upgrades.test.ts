import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { InlineNextStepBar } from '../src/components/InlineNextStepBar';
import { decodeWorkflowShareHash, encodeWorkflowShareHash } from '../src/components/WorkflowsPage';
import { parseCsvTable, runCsvSql, runMultiTableSql } from '../src/lib/csvSqlEngine';
import { formatStorageSize, getJsHeapTelemetry, getStorageTelemetry } from '../src/lib/memoryTelemetry';
import { ALL_TOOLS } from '../src/tools/registry';
import { decodeBase64Url } from '../src/tools/DataDevTools';

describe('PaperDesk v2 Master Upgrades (Phases A–F)', () => {
  it('1. manifest.webmanifest configures PWA share_target with POST + multipart/form-data and sw-share.js exists', () => {
    const manifestPath = path.resolve(process.cwd(), 'public/manifest.webmanifest');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      share_target?: {
        action?: string;
        method?: string;
        enctype?: string;
        params?: { files?: Array<{ name: string; accept: string[] }> };
      };
    };

    expect(manifest.share_target).toBeDefined();
    expect(manifest.share_target?.method).toBe('POST');
    expect(manifest.share_target?.enctype).toBe('multipart/form-data');
    expect(manifest.share_target?.params?.files?.length).toBeGreaterThan(0);
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/sw-share.js'))).toBe(true);
  });

  it('2. csvSqlEngine handles quoted commas, AND/OR, LEFT JOIN, GROUP BY, HAVING, ORDER BY, LIMIT', () => {
    const users = `id,name,city\n1,"Aarav, IN",Mumbai\n2,"Priya, UK",London\n3,"Rohan, IN",Delhi`;
    const invoices = `inv,uid,amount,status\nI1,1,1200,Paid\nI2,1,800,Paid\nI3,2,500,Pending`;

    const single = runCsvSql(
      users,
      `SELECT name, city FROM users WHERE (city = 'Mumbai' OR city = 'Delhi') AND name LIKE '%IN%' ORDER BY name ASC LIMIT 2`,
    );
    expect(single.rows).toEqual([
      ['Aarav, IN', 'Mumbai'],
      ['Rohan, IN', 'Delhi'],
    ]);

    const joined = runMultiTableSql(
      { users: parseCsvTable(users), invoices: parseCsvTable(invoices) },
      `SELECT u.name, COUNT(*) AS cnt, SUM(i.amount) AS total
       FROM users u
       LEFT JOIN invoices i ON u.id = i.uid
       GROUP BY u.name
       HAVING SUM(i.amount) >= 500
       ORDER BY total DESC
       LIMIT 2`,
    );
    expect(joined.rows).toEqual([
      ['Aarav, IN', '2', '2000'],
      ['Priya, UK', '1', '500'],
    ]);
  });

  it('3. decodeBase64Url decodes unpadded UTF-8 Hindi & Unicode JWT payloads accurately', () => {
    const payload = { sub: '1234', name: 'आरव शर्मा — PaperDesk ₹', iat: 1700000000 };
    const utf8Bytes = new TextEncoder().encode(JSON.stringify(payload));
    let bin = '';
    for (let i = 0; i < utf8Bytes.length; i++) bin += String.fromCharCode(utf8Bytes[i]);
    const unpaddedBase64Url = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');

    const decoded = JSON.parse(decodeBase64Url(unpaddedBase64Url));
    expect(decoded).toEqual(payload);
  });

  it('4. InlineNextStepBar renders max 3 compatible tools ONLY when latestOutput.toolId matches activeTool.id', () => {
    const pdfMerge = ALL_TOOLS.find((t) => t.id === 'pdf-merge')!;
    const pdfSplit = ALL_TOOLS.find((t) => t.id === 'pdf-split')!;
    const dummyPdf = new File([new Uint8Array([37, 80, 68, 70])], 'merged.pdf', {
      type: 'application/pdf',
    });

    const matchHtml = renderToStaticMarkup(
      React.createElement(InlineNextStepBar, {
        activeTool: pdfMerge,
        onOpenTool: () => {},
        latestOutputOverride: { id: 'out-1', toolId: 'pdf-merge', file: dummyPdf },
      }),
    );
    expect(matchHtml).toContain('merged.pdf');
    expect(matchHtml).toContain('Send to ');
    const sendButtons = matchHtml.match(/Send to /g) ?? [];
    expect(sendButtons.length).toBeGreaterThan(0);
    expect(sendButtons.length).toBeLessThanOrEqual(3);

    const mismatchHtml = renderToStaticMarkup(
      React.createElement(InlineNextStepBar, {
        activeTool: pdfSplit,
        onOpenTool: () => {},
        latestOutputOverride: { id: 'out-1', toolId: 'pdf-merge', file: dummyPdf },
      }),
    );
    expect(mismatchHtml).toBe('');
  });

  it('5. memoryTelemetry handles missing performance.memory gracefully without throwing', async () => {
    const heap = getJsHeapTelemetry();
    if (heap !== null) {
      expect(heap.usedBytes).toBeGreaterThanOrEqual(0);
      expect(heap.limitBytes).toBeGreaterThanOrEqual(0);
    } else {
      expect(heap).toBeNull();
    }

    const storage = await getStorageTelemetry();
    expect(storage.usageBytes).toBeGreaterThanOrEqual(0);
    expect(storage.trayItemCount).toBeGreaterThanOrEqual(0);
    expect(formatStorageSize(1024 * 1024 * 12.5)).toBe('12.5 MB');
  });

  it('6. WorkflowsPage URL hash workflow encoder/decoder round-trips valid custom pipelines', () => {
    const encoded = encodeWorkflowShareHash({
      title: 'Clean PDF Pack',
      steps: ['pdf-merge', 'pdf-sign', 'file-encrypt'],
    });
    expect(encoded.startsWith('#workflow=')).toBe(true);
    const decoded = decodeWorkflowShareHash(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.title).toBe('Clean PDF Pack');
    expect(decoded?.steps.map((s) => s.toolId)).toEqual(['pdf-merge', 'pdf-sign', 'file-encrypt']);
  });
});
