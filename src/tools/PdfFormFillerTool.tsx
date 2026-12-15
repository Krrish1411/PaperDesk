import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFOptionList,
  PDFRadioGroup,
  PDFTextField,
} from 'pdf-lib';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Info,
  Lock,
  Upload,
} from 'lucide-react';
import { CustomSelect } from '../components/CustomSelect';
import { PdfSinglePagePreview } from '../components/PdfPagePreviews';
import { publishOutput } from '../lib/publishOutput';
import { notifyToast } from '../context/ToastContext';

export type AcroFieldKind = 'text' | 'checkbox' | 'dropdown' | 'optionlist' | 'radio';

export interface AcroFieldDescriptor {
  name: string;
  kind: AcroFieldKind;
  multiline?: boolean;
  readOnly?: boolean;
  options?: string[];
  value: string | boolean;
}

export async function inspectPdfFormFields(pdfBytes: Uint8Array): Promise<{
  pageCount: number;
  fields: AcroFieldDescriptor[];
}> {
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const rawFields = form.getFields();
  const fields: AcroFieldDescriptor[] = [];

  for (const field of rawFields) {
    const name = field.getName();
    const readOnly = field.isReadOnly();
    if (field instanceof PDFTextField) {
      let text = '';
      try {
        text = field.getText() ?? '';
      } catch {
        text = '';
      }
      fields.push({
        name,
        kind: 'text',
        multiline: field.isMultiline(),
        readOnly,
        value: text,
      });
    } else if (field instanceof PDFCheckBox) {
      let checked = false;
      try {
        checked = field.isChecked();
      } catch {
        checked = false;
      }
      fields.push({ name, kind: 'checkbox', readOnly, value: checked });
    } else if (field instanceof PDFDropdown) {
      const options = field.getOptions();
      let selected = '';
      try {
        selected = field.getSelected()[0] ?? '';
      } catch {
        selected = '';
      }
      fields.push({ name, kind: 'dropdown', options, readOnly, value: selected });
    } else if (field instanceof PDFOptionList) {
      const options = field.getOptions();
      let selected = '';
      try {
        selected = field.getSelected()[0] ?? '';
      } catch {
        selected = '';
      }
      fields.push({ name, kind: 'optionlist', options, readOnly, value: selected });
    } else if (field instanceof PDFRadioGroup) {
      const options = field.getOptions();
      let selected = '';
      try {
        selected = field.getSelected() ?? '';
      } catch {
        selected = '';
      }
      fields.push({ name, kind: 'radio', options, readOnly, value: selected });
    }
  }

  return { pageCount: doc.getPageCount(), fields };
}

export async function fillPdfAcroFormBytes(
  pdfBytes: Uint8Array,
  values: Record<string, string | boolean>,
  flatten = false
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const form = doc.getForm();

  for (const field of form.getFields()) {
    const name = field.getName();
    if (!(name in values)) continue;
    const val = values[name];
    try {
      if (field instanceof PDFTextField) {
        field.setText(String(val ?? ''));
      } else if (field instanceof PDFCheckBox) {
        if (Boolean(val)) field.check();
        else field.uncheck();
      } else if (field instanceof PDFDropdown) {
        const strVal = String(val ?? '');
        if (strVal) field.select(strVal);
        else field.clear();
      } else if (field instanceof PDFOptionList) {
        const strVal = String(val ?? '');
        if (strVal) field.select(strVal);
        else field.clear();
      } else if (field instanceof PDFRadioGroup) {
        const strVal = String(val ?? '');
        if (strVal) field.select(strVal);
        else field.clear();
      }
    } catch {
      // Skip unsupported/locked widget values safely without crashing export
    }
  }

  if (flatten) {
    form.flatten();
  }
  return await doc.save();
}

interface PdfFormFillerToolProps {
  initialFile?: File | null;
}

export function PdfFormFillerTool({ initialFile }: PdfFormFillerToolProps) {
  const [file, setFile] = useState<File | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [previewPage, setPreviewPage] = useState(1);
  const [fields, setFields] = useState<AcroFieldDescriptor[]>([]);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [flatten, setFlatten] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadPdf = useCallback(async (f: File) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const inspected = await inspectPdfFormFields(bytes);
      setFile(f);
      setPdfBytes(bytes);
      setPageCount(inspected.pageCount);
      setPreviewPage(1);
      setFields(inspected.fields);
      const initialVals: Record<string, string | boolean> = {};
      for (const field of inspected.fields) {
        initialVals[field.name] = field.value;
      }
      setValues(initialVals);
    } catch (e) {
      setErrorMsg(
        e instanceof Error
          ? `Could not read PDF form: ${e.message}`
          : 'Could not read this PDF. It may be encrypted or use proprietary XFA forms.'
      );
      setFields([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialFile && (initialFile.type === 'application/pdf' || initialFile.name.toLowerCase().endsWith('.pdf'))) {
      loadPdf(initialFile);
    }
  }, [initialFile, loadPdf]);

  const handleSave = async () => {
    if (!pdfBytes || !file) return;
    setSaving(true);
    try {
      const out = await fillPdfAcroFormBytes(pdfBytes, values, flatten);
      const base = file.name.replace(/\.pdf$/i, '');
      const suffix = flatten ? '_filled_locked.pdf' : '_filled.pdf';
      publishOutput(
        new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
        `${base}${suffix}`,
        'pdf-form-filler'
      );
    } catch (e) {
      notifyToast('Export failed', {
        description: e instanceof Error ? e.message : 'Unable to save filled PDF.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) loadPdf(f);
        }}
        className="rounded-2xl border-2 border-dashed border-[var(--edge-strong)] hover:border-[var(--brand-accent)] bg-[var(--surface)] p-6 text-center cursor-pointer transition-colors"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) loadPdf(f);
          }}
        />
        <Upload className="w-7 h-7 mx-auto mb-2 text-[var(--brand-accent)]" />
        <p className="text-sm font-semibold">
          {file ? `${file.name} (${pageCount} page${pageCount === 1 ? '' : 's'})` : 'Drop a Fillable PDF Form (AcroForm)'}
        </p>
        <p className="text-xs opacity-60 mt-1">
          Detects text inputs, checkboxes, dropdowns, and radio buttons locally — zero server uploads.
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>{errorMsg}</div>
        </div>
      )}

      {loading && (
        <div className="rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-6 text-center text-xs opacity-70">
          Inspecting PDF AcroForm fields…
        </div>
      )}

      {file && !loading && !errorMsg && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Fields Column */}
          <div className="lg:col-span-7 rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--edge)]">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--brand-accent)]" />
                <h3 className="text-xs font-bold uppercase tracking-wider">
                  Detected Form Fields ({fields.length})
                </h3>
              </div>

              {fields.length > 0 && (
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flatten}
                    onChange={(e) => setFlatten(e.target.checked)}
                    className="rounded accent-[var(--brand-accent)]"
                  />
                  <Lock className="w-3.5 h-3.5 opacity-65" />
                  Flatten fields (lock values)
                </label>
              )}
            </div>

            {fields.length === 0 ? (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-xs space-y-2 text-amber-900 dark:text-amber-200">
                <div className="font-bold flex items-center gap-1.5">
                  <Info className="w-4 h-4 shrink-0" />
                  No interactive AcroForm fields found in this PDF
                </div>
                <p className="opacity-85 leading-relaxed">
                  This PDF is either a flat scanned form or uses legacy Adobe XFA dynamic forms. To type onto a flat PDF or add your signature, use <strong>Sign PDF</strong> or <strong>PDF Studio</strong> instead.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                  {fields.map((field) => {
                    const currentVal = values[field.name];
                    return (
                      <div
                        key={field.name}
                        className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold truncate">{field.name}</label>
                          <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--edge)] opacity-70">
                            {field.kind}
                          </span>
                        </div>

                        {field.kind === 'text' &&
                          (field.multiline ? (
                            <textarea
                              rows={3}
                              disabled={field.readOnly}
                              value={String(currentVal ?? '')}
                              onChange={(e) =>
                                setValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] text-xs resize-y"
                            />
                          ) : (
                            <input
                              type="text"
                              disabled={field.readOnly}
                              value={String(currentVal ?? '')}
                              onChange={(e) =>
                                setValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] text-xs"
                            />
                          ))}

                        {field.kind === 'checkbox' && (
                          <label className="inline-flex items-center gap-2 text-xs cursor-pointer pt-0.5">
                            <input
                              type="checkbox"
                              disabled={field.readOnly}
                              checked={Boolean(currentVal)}
                              onChange={(e) =>
                                setValues((prev) => ({ ...prev, [field.name]: e.target.checked }))
                              }
                              className="rounded accent-[var(--brand-accent)]"
                            />
                            <span>{Boolean(currentVal) ? 'Checked' : 'Unchecked'}</span>
                          </label>
                        )}

                        {(field.kind === 'dropdown' ||
                          field.kind === 'optionlist' ||
                          field.kind === 'radio') && (
                          <CustomSelect
                            disabled={field.readOnly}
                            value={String(currentVal ?? '')}
                            onChange={(val) =>
                              setValues((prev) => ({ ...prev, [field.name]: val }))
                            }
                            placeholder="Select an option…"
                            options={[
                              { value: '', label: '— Clear selection —' },
                              ...(field.options || []).map((opt) => ({
                                value: opt,
                                label: opt,
                              })),
                            ]}
                            className="w-full"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[var(--brand-accent)] text-white text-sm font-bold hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  {saving
                    ? 'Saving Filled PDF…'
                    : flatten
                    ? 'Download Filled & Locked PDF'
                    : 'Download Filled PDF'}
                </button>
              </>
            )}
          </div>

          {/* Live PDF Preview Column */}
          <div className="lg:col-span-5 rounded-2xl border border-[var(--edge)] bg-[var(--surface)] p-4 space-y-3 text-center">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider opacity-65">
                Document Reference
              </span>
              {pageCount > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={previewPage <= 1}
                    onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                    className="p-1 rounded-lg border border-[var(--edge)] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-mono">
                    {previewPage} / {pageCount}
                  </span>
                  <button
                    type="button"
                    disabled={previewPage >= pageCount}
                    onClick={() => setPreviewPage((p) => Math.min(pageCount, p + 1))}
                    className="p-1 rounded-lg border border-[var(--edge)] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
            <div className="flex justify-center">
              <PdfSinglePagePreview file={file} pageNumber={previewPage} scale={0.75} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PdfFormFillerTool;

