import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ALL_TOOLS } from '../src/tools/registry';
import { ToolErrorBoundary } from '../src/components/ToolErrorBoundary';

// Direct imports of all 26 lazy tool engine modules routed by ToolRouter.tsx
import OfficeStudio from '../src/tools/OfficeStudio';
import PdfToExcelTool from '../src/tools/PdfToExcelTool';
import ExcelToPdfTool from '../src/tools/ExcelToPdfTool';
import PdfMergeSplitTool from '../src/tools/PdfMergeSplitTool';
import PdfSignTool from '../src/tools/PdfSignTool';
import PdfProTools from '../src/tools/PdfProTools';
import PdfExtendedTools from '../src/tools/PdfExtendedTools';
import SpreadsheetExtendedTools from '../src/tools/SpreadsheetExtendedTools';
import ImageTools from '../src/tools/ImageTools';
import PhotoEditorTool from '../src/tools/PhotoEditorTool';
import ImageDesignTools from '../src/tools/ImageDesignTools';
import ImageOcrZipTools from '../src/tools/ImageOcrZipTools';
import JsonFormatterTool from '../src/tools/JsonFormatterTool';
import QrGeneratorTool from '../src/tools/QrGeneratorTool';
import QuickCalcTool from '../src/tools/QuickCalcTool';
import CalculatorsSuite from '../src/tools/CalculatorsSuite';
import HashUuidTool from '../src/tools/HashUuidTool';
import PasswordGeneratorTool from '../src/tools/PasswordGeneratorTool';
import UuidGeneratorTool from '../src/tools/UuidGeneratorTool';
import DataDevTools from '../src/tools/DataDevTools';
import DevExtendedTools from '../src/tools/DevExtendedTools';
import DocTextTools from '../src/tools/DocTextTools';
import DocExtendedTools from '../src/tools/DocExtendedTools';
import SecurityExtendedTools from '../src/tools/SecurityExtendedTools';
import MediaStudioTools from '../src/tools/MediaStudioTools';
import ProExpansionTools from '../src/tools/ProExpansionTools';
import HighUtilityTools from '../src/tools/HighUtilityTools';
import ExtractorFontTools from '../src/tools/ExtractorFontTools';
import ParameterizedEngines from '../src/tools/ParameterizedEngines';
import SocialDesignTools from '../src/tools/SocialDesignTools';
import BusinessUtilityTools from '../src/tools/BusinessUtilityTools';
import VideoEditorTool from '../src/tools/VideoEditorTool';
import InvoiceStudioTool from '../src/tools/InvoiceStudioTool';
import UtilitiesStudioTools from '../src/tools/UtilitiesStudioTools';
import DesignStudioTools from '../src/tools/DesignStudioTools';
import ScreenshotStudioTool from '../src/tools/ScreenshotStudioTool';
import CsvStudioTool from '../src/tools/CsvStudioTool';
import PdfStudioTool from '../src/tools/PdfStudioTool';
import DevStudioTools from '../src/tools/DevStudioTools';
import PdfVerifySignTool from '../src/tools/PdfVerifySignTool';
import GstInvoiceTool from '../src/tools/GstInvoiceTool';
import FormPhotoKbTool from '../src/tools/FormPhotoKbTool';
import PdfFormFillerTool from '../src/tools/PdfFormFillerTool';
import DocScannerTool from '../src/tools/DocScannerTool';
import SearchablePdfTool from '../src/tools/SearchablePdfTool';
import BulkRenamerTool from '../src/tools/BulkRenamerTool';
import UniversalConverterTool from '../src/tools/UniversalConverterTool';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const MODULES: Record<string, React.ComponentType<any>> = {
  OfficeStudio,
  PdfToExcelTool,
  ExcelToPdfTool,
  PdfMergeSplitTool,
  PdfSignTool,
  PdfProTools,
  PdfExtendedTools,
  SpreadsheetExtendedTools,
  ImageTools,
  PhotoEditorTool,
  ImageDesignTools,
  ImageOcrZipTools,
  JsonFormatterTool,
  QrGeneratorTool,
  QuickCalcTool,
  CalculatorsSuite,
  HashUuidTool,
  PasswordGeneratorTool,
  UuidGeneratorTool,
  DataDevTools,
  DevExtendedTools,
  DocTextTools,
  DocExtendedTools,
  SecurityExtendedTools,
  MediaStudioTools,
  ProExpansionTools,
  HighUtilityTools,
  ExtractorFontTools,
  ParameterizedEngines,
  SocialDesignTools,
  BusinessUtilityTools,
  VideoEditorTool,
  InvoiceStudioTool,
  UtilitiesStudioTools,
  DesignStudioTools,
  ScreenshotStudioTool,
  CsvStudioTool,
  PdfStudioTool,
  DevStudioTools,
  PdfVerifySignTool,
  GstInvoiceTool,
  FormPhotoKbTool,
  PdfFormFillerTool,
  DocScannerTool,
  SearchablePdfTool,
  BulkRenamerTool,
  UniversalConverterTool,
};

const savedGlobals: Record<string, unknown> = {};

function installSafeDomStubs() {
  const g = globalThis as Record<string, unknown>;
  for (const k of ['window', 'document', 'localStorage']) {
    savedGlobals[k] = g[k];
  }

  const memStore = new Map<string, string>();
  const storageStub = {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => memStore.set(k, String(v)),
    removeItem: (k: string) => memStore.delete(k),
    clear: () => memStore.clear(),
  };

  const canvasStub = {
    width: 300,
    height: 150,
    getContext: () => ({
      fillRect: () => {},
      clearRect: () => {},
      drawImage: () => {},
      save: () => {},
      restore: () => {},
      translate: () => {},
      scale: () => {},
      rotate: () => {},
      beginPath: () => {},
      arc: () => {},
      clip: () => {},
      fillText: () => {},
      measureText: () => ({ width: 20 }),
      createLinearGradient: () => ({ addColorStop: () => {} }),
      getImageData: () => ({ data: new Uint8ClampedArray(16) }),
      putImageData: () => {},
    }),
    toDataURL: () => 'data:image/png;base64,',
    toBlob: () => {},
  };

  if (typeof g.localStorage === 'undefined') {
    g.localStorage = storageStub;
  }
  if (typeof g.document === 'undefined') {
    g.document = {
      createElement: (tag: string) => (tag === 'canvas' ? canvasStub : { style: {} }),
      documentElement: { dataset: {}, style: { setProperty: () => {} }, classList: { add: () => {}, remove: () => {} } },
    };
  }
  if (typeof g.window === 'undefined') {
    g.window = {
      localStorage: g.localStorage,
      crypto: g.crypto,
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
      addEventListener: () => {},
      removeEventListener: () => {},
      devicePixelRatio: 1,
      location: { href: 'http://localhost/', hash: '' },
    };
  }
  if (typeof g.navigator === 'undefined') {
    Object.defineProperty(g, 'navigator', {
      value: { userAgent: 'Vitest-Audit', language: 'en-US', languages: ['en-US'], hardwareConcurrency: 4, onLine: true },
      configurable: true,
    });
  }
}

function restoreDomStubs() {
  const g = globalThis as Record<string, unknown>;
  for (const [k, v] of Object.entries(savedGlobals)) {
    if (v === undefined) {
      delete g[k];
    } else {
      g[k] = v;
    }
  }
}

/**
 * Parses ToolRouter.tsx switch cases so every core tool ID stays 100% synced
 * with the production router mapping without manual duplication.
 */
function parseRouterMappings(): Record<string, { comp: string; props: Record<string, string> }> {
  const src = fs.readFileSync(path.resolve('src/components/ToolRouter.tsx'), 'utf8');
  const map: Record<string, { comp: string; props: Record<string, string> }> = {};
  let pendingCases: string[] = [];

  for (const rawLine of src.split('\n')) {
    const line = rawLine.trim();
    const caseMatch = line.match(/^case\s+'([^']+)':/);
    if (caseMatch) {
      pendingCases.push(caseMatch[1]);
      continue;
    }
    const retMatch = line.match(/^return\s+<([A-Za-z0-9_]+)([^>]*)\/>;/);
    if (retMatch && pendingCases.length > 0) {
      const comp = retMatch[1];
      const attrStr = retMatch[2];
      const props: Record<string, string> = {};
      for (const m of attrStr.matchAll(/(\w+)="([^"]+)"/g)) {
        props[m[1]] = m[2];
      }
      for (const id of pendingCases) {
        map[id] = { comp, props };
      }
      pendingCases = [];
    }
  }
  return map;
}

describe('Exhaustive 191-Tool Mount & Output Audit', () => {
  beforeAll(() => {
    installSafeDomStubs();
  });

  afterAll(() => {
    restoreDomStubs();
  });

  it('mounts and renders non-empty interactive UI for every single one of the 191 tools with zero crashes', () => {
    const routerMap = parseRouterMappings();
    let mountedCount = 0;

    for (const tool of ALL_TOOLS) {
      let html = '';
      if (tool.engine) {
        html = renderToStaticMarkup(React.createElement(ParameterizedEngines, { config: tool.engine }));
      } else {
        const route = routerMap[tool.id];
        const fallbackComp = tool.id === 'pwa-offline-check' ? 'SecurityExtendedTools' : route?.comp;
        const fallbackProps = tool.id === 'pwa-offline-check' ? { mode: 'storage' } : route?.props ?? {};
        expect(fallbackComp, `Missing ToolRouter mapping for ${tool.id}`).toBeDefined();
        const Comp = MODULES[fallbackComp!];
        expect(Comp, `Missing module export for ${fallbackComp}`).toBeDefined();
        html = renderToStaticMarkup(React.createElement(Comp, fallbackProps));
      }

      expect(html.length, `${tool.id} rendered empty HTML`).toBeGreaterThan(40);
      expect(html, `${tool.id} leaked stale LocalBox copy`).not.toContain('LocalBox');
      expect(html, `${tool.id} hit unexpected error fallback`).not.toContain('encountered an issue');

      const hasInteractiveControl = /<(button|input|textarea|select|canvas|svg|table)\b/i.test(html);
      expect(hasInteractiveControl, `${tool.id} rendered no interactive UI elements`).toBe(true);
      mountedCount++;
    }

    expect(mountedCount).toBe(ALL_TOOLS.length);
    expect(mountedCount).toBeGreaterThanOrEqual(191);
  });

  it('verifies ToolErrorBoundary isolates runtime throws inside the tool frame', () => {
    function BrokenTool(): React.ReactNode {
      throw new Error('Simulated tool failure');
    }
    const derived = ToolErrorBoundary.getDerivedStateFromError(new Error('Simulated tool failure'));
    expect(derived.hasError).toBe(true);
    expect(derived.message).toContain('Simulated tool failure');

    // Render recovery UI directly via ErrorBoundary state check
    const boundary = new ToolErrorBoundary({
      toolKey: 'broken-test',
      toolName: 'Test Tool',
      children: React.createElement(BrokenTool),
    });
    boundary.state = derived;
    const recoveryHtml = renderToStaticMarkup(boundary.render() as React.ReactElement);
    expect(recoveryHtml).toContain('Test Tool encountered an issue');
    expect(recoveryHtml).toContain('Try Again');
  });
});
