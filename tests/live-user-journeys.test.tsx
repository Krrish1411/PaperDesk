// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import App from '../src/App';
import { FileTrayProvider } from '../src/context/FileTrayContext';
import { ToastProvider } from '../src/context/ToastContext';
import { TOOL_COLLECTIONS_KEY } from '../src/hooks/useToolCollections';

// Prevent pdfjs worker from trying to fetch http: URLs under Node's ESM loader in jsdom
vi.mock('../src/lib/pdfWorker', () => ({
  getPdfJs: vi.fn(async () => ({
    getDocument: () => ({
      promise: Promise.resolve({
        numPages: 1,
        getPage: async () => ({
          getViewport: ({ scale = 1 }: { scale?: number }) => ({ width: 400 * scale, height: 520 * scale }),
          render: () => ({ promise: Promise.resolve() }),
          getTextContent: async () => ({ items: [] }),
        }),
      }),
    }),
  })),
}));

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Minimal browser API shims for jsdom
beforeAll(() => {
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }
  if (!('IntersectionObserver' in window)) {
    class MockIO {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    (window as unknown as { IntersectionObserver: typeof MockIO }).IntersectionObserver = MockIO;
  }
  if (!('ResizeObserver' in window)) {
    class MockRO {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    (window as unknown as { ResizeObserver: typeof MockRO }).ResizeObserver = MockRO;
  }
  window.scrollTo = vi.fn();
  if (!URL.createObjectURL) {
    URL.createObjectURL = vi.fn(() => 'blob:mock-url');
  }
  if (!URL.revokeObjectURL) {
    URL.revokeObjectURL = vi.fn();
  }
  // Safe 2D canvas stub for tools that draw previews on mount (e.g., SignaturePad / FormPhotoKb)
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => ({
      fillRect: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      scale: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      fillText: vi.fn(),
      measureText: () => ({ width: 50 }),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        data: new Uint8ClampedArray(Math.max(4, w * h * 4)),
        width: w,
        height: h,
      }),
      putImageData: vi.fn(),
      createImageData: (w: number, h: number) => ({
        data: new Uint8ClampedArray(Math.max(4, w * h * 4)),
        width: w,
        height: h,
      }),
    }),
  });
  HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/png;base64,iVBORw0KGgo=');
});

let container: HTMLDivElement;
let root: Root;

async function mountApp(initialHash = '#page=home') {
  window.history.replaceState(null, '', initialHash);
  await act(async () => {
    root.render(
      <ToastProvider>
        <FileTrayProvider>
          <App />
        </FileTrayProvider>
      </ToastProvider>,
    );
  });
  await flush();
}

async function navigateHash(hash: string) {
  window.history.pushState(null, '', hash);
  await act(async () => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await flush(60);
}

async function flush(ms = 40) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

async function waitFor(fn: () => boolean, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (fn()) return;
    await flush(30);
  }
  throw new Error('Timed out waiting for condition in live user journey test');
}

function setInputValue(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    input instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function uploadFiles(input: HTMLInputElement, files: File[]) {
  Object.defineProperty(input, 'files', {
    value: files,
    configurable: true,
  });
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('Live User Journeys (Interactive Full-App DOM Flows)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('paperdesk_seen_intro', '1');
    document.body.style.overflow = '';
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    document.body.style.overflow = '';
  });

  it('1. Mobile upper bar, full-height sidebar drawer scroll lock, and bottom navigation bar work cleanly', async () => {
    await mountApp('#page=home');

    // Open mobile sidebar drawer via upper header hamburger button
    const openMenuBtn = document.querySelector('button[aria-label="Open menu"]') as HTMLButtonElement;
    expect(openMenuBtn).toBeTruthy();

    await act(async () => {
      openMenuBtn.click();
    });

    const drawer = document.querySelector('[role="dialog"][aria-label="Navigation menu"]');
    expect(drawer).toBeTruthy();
    expect(drawer?.textContent).toContain('PaperDesk');
    expect(document.body.style.overflow).toBe('hidden');

    // Close drawer via Close button and verify body scroll lock restores
    const closeMenuBtn = document.querySelector('button[aria-label="Close navigation menu"]') as HTMLButtonElement;
    expect(closeMenuBtn).toBeTruthy();
    await act(async () => {
      closeMenuBtn.click();
    });
    expect(document.querySelector('[role="dialog"][aria-label="Navigation menu"]')).toBeNull();
    expect(document.body.style.overflow).toBe('');

    // Verify MobileBottomNav tabs: Home, Tools, Search, Tray
    const bottomNav = document.querySelector('nav[aria-label="Mobile navigation"]');
    expect(bottomNav).toBeTruthy();
    const navButtons = Array.from(bottomNav!.querySelectorAll('button'));
    expect(navButtons.map((b) => b.textContent?.trim())).toEqual(['Home', 'Tools', 'Search', 'Tray']);

    // Tap Tools tab
    await act(async () => {
      navButtons[1].click();
    });
    expect(window.location.hash).toBe('#page=tools');

    // Tap Search tab -> opens CommandPalette search input
    await act(async () => {
      navButtons[2].click();
    });
    const searchInput = document.querySelector('input[placeholder*="Search"]') as HTMLInputElement;
    expect(searchInput).toBeTruthy();

    // Tap Tray tab -> toggles File Tray
    await act(async () => {
      navButtons[3].click();
    });
    expect(navButtons[3].getAttribute('aria-expanded')).toBe('true');
  });

  it('2. Custom Collections: create collection, save active tool into it, and persist', async () => {
    await mountApp('#page=tools');

    const colInput = document.querySelector('input[placeholder="New collection name..."]') as HTMLInputElement;
    expect(colInput).toBeTruthy();
    await act(async () => {
      setInputValue(colInput, 'Daily Office');
    });

    const createBtn = Array.from(document.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'New',
    );
    expect(createBtn).toBeTruthy();
    await act(async () => {
      createBtn!.click();
    });

    expect(document.body.textContent).toContain('Daily Office');

    // Open GST Invoice tool and save it into "Daily Office"
    await navigateHash('#tool=gst-invoice');
    await waitFor(() => document.body.textContent?.includes('GSTIN') ?? false);

    const saveBtn = Array.from(document.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Save' || b.textContent?.includes('Saved'),
    );
    expect(saveBtn).toBeTruthy();
    await act(async () => {
      saveBtn!.click();
    });

    const collectionOption = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Daily Office'),
    );
    expect(collectionOption).toBeTruthy();
    await act(async () => {
      collectionOption!.click();
    });

    const saved = JSON.parse(localStorage.getItem(TOOL_COLLECTIONS_KEY) || '[]') as Array<{
      name: string;
      toolIds: string[];
    }>;
    const daily = saved.find((c) => c.name === 'Daily Office');
    expect(daily).toBeTruthy();
    expect(daily?.toolIds).toContain('gst-invoice');
  });

  it('3. Indian GST Tax Invoice Builder switches CGST+SGST -> IGST live via CustomSelect', async () => {
    await mountApp('#tool=gst-invoice');
    await waitFor(() => Boolean(document.querySelector('button[aria-label="Place of Supply"]')));

    expect(document.querySelectorAll('select').length).toBe(0);

    // Default seller (27-MH) & buyer (27-MH) => Intra-state CGST + SGST
    expect(document.body.textContent).toContain('CGST');
    expect(document.body.textContent).toContain('SGST');

    // Change Place of Supply to 29 - Karnataka via CustomSelect
    const posBtn = document.querySelector('button[aria-label="Place of Supply"]') as HTMLButtonElement;
    expect(posBtn).toBeTruthy();
    await act(async () => {
      posBtn.click();
    });

    const karnatakaOpt = Array.from(document.querySelectorAll('[role="option"]')).find((el) =>
      el.textContent?.includes('Karnataka'),
    ) as HTMLElement;
    expect(karnatakaOpt).toBeTruthy();
    await act(async () => {
      karnatakaOpt.click();
    });

    expect(document.body.textContent).toContain('IGST');
  });

  it('4. Form Photo & Signature Exact KB updates preset range & ink enhancer via CustomSelect', async () => {
    await mountApp('#tool=form-photo-kb');
    await waitFor(() => Boolean(document.querySelector('button[aria-label="Exam or Portal Preset"]')));
    expect(document.querySelectorAll('select').length).toBe(0);

    const presetBtn = document.querySelector('button[aria-label="Exam or Portal Preset"]') as HTMLButtonElement;
    expect(presetBtn).toBeTruthy();
    await act(async () => {
      presetBtn.click();
    });

    const sscSigOpt = Array.from(document.querySelectorAll('[role="option"]')).find((el) =>
      el.textContent?.includes('SSC Signature'),
    ) as HTMLElement;
    expect(sscSigOpt).toBeTruthy();
    await act(async () => {
      sscSigOpt.click();
    });

    const numberInputs = Array.from(document.querySelectorAll('input[type="number"]')) as HTMLInputElement[];
    const values = numberInputs.map((i) => i.value);
    expect(values).toContain('10');
    expect(values).toContain('20');
    expect(values).toContain('472');
    expect(values).toContain('236');
  });

  it('5. PDF Sign shows honest non-DSC disclosure and blocks export without PDF', async () => {
    await mountApp('#tool=pdf-sign');
    await waitFor(() => document.body.textContent?.includes('Not a Cryptographic DSC') ?? false);

    expect(document.body.textContent).toContain('Visual e-Signature (Not a Cryptographic DSC)');
    expect(document.body.textContent).toContain('never adds a fake');

    const exportBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Export Signed PDF'),
    ) as HTMLButtonElement | undefined;
    if (exportBtn) {
      expect(exportBtn.disabled).toBe(true);
    }
  });

  it('6. Bulk File Renamer previews live Before -> After renames with collision safety', async () => {
    await mountApp('#tool=bulk-rename');
    await waitFor(() => document.body.textContent?.includes('Prefix') ?? false);

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeTruthy();

    const files = [
      new File(['a'], 'invoice 1.pdf', { type: 'application/pdf' }),
      new File(['b'], 'invoice 2.pdf', { type: 'application/pdf' }),
      new File(['c'], 'invoice 2.pdf', { type: 'application/pdf' }),
    ];

    await act(async () => {
      uploadFiles(fileInput, files);
    });

    const prefixInput = document.querySelector('input[placeholder*="FY26"]') as HTMLInputElement;
    expect(prefixInput).toBeTruthy();
    await act(async () => {
      setInputValue(prefixInput, 'FY26_');
    });

    expect(document.body.textContent).toContain('FY26_invoice 1.pdf');
    expect(document.body.textContent).toContain('FY26_invoice 2.pdf');
    expect(document.body.textContent).toContain('FY26_invoice 2 (2).pdf');
    expect(document.body.textContent).toContain('deduped');
  });

  it('7. PDF Form Filler reads a real AcroForm PDF and renders detected fields interactively', async () => {
    await mountApp('#tool=pdf-form-filler');
    await waitFor(() => Boolean(document.querySelector('input[type="file"][accept*=".pdf"]')));

    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([400, 300]);
    const form = pdfDoc.getForm();
    const nameField = form.createTextField('applicant_name');
    nameField.setText('');
    nameField.addToPage(page, { x: 40, y: 200, width: 200, height: 24 });
    const agreeBox = form.createCheckBox('accept_terms');
    agreeBox.addToPage(page, { x: 40, y: 150, width: 16, height: 16 });
    const pdfBytes = await pdfDoc.save();

    const pdfFile = new File([new Uint8Array(pdfBytes)], 'kyc_form.pdf', { type: 'application/pdf' });
    Object.defineProperty(pdfFile, 'arrayBuffer', {
      value: async () => pdfBytes.buffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength),
    });

    const fileInput = document.querySelector('input[type="file"][accept*=".pdf"]') as HTMLInputElement;
    expect(fileInput).toBeTruthy();
    await act(async () => {
      uploadFiles(fileInput, [pdfFile]);
    });

    await waitFor(() => document.body.textContent?.includes('applicant_name') ?? false);
    expect(document.body.textContent).toContain('accept_terms');
  });

  it('8. Unified layout tools mount cleanly with zero native <select> elements and zero crashes', async () => {
    const toolIds = [
      'pdf-compress',
      'pdf-crop',
      'pdf-rotate-reorder',
      'csv-chart',
      'image-ocr',
      'zip-archive',
      'doc-scanner',
      'searchable-pdf',
    ];

    await mountApp('#page=home');
    for (const id of toolIds) {
      await navigateHash(`#tool=${id}`);
      expect(document.body.textContent).not.toContain('Tool encountered an error');
      expect(document.querySelectorAll('select').length).toBe(0);
    }
  });
});
