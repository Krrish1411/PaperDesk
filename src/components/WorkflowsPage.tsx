import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  GitBranch,
  Layers,
  Lock,
  Play,
  Plus,
  ScanText,
  Share2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ALL_TOOLS } from '../tools/registry';
import { ToolDefinition } from '../types/tool';
import { getAssembleClass, getAssembleStyle } from '../utils/motion';
import type { WorkflowDef } from '../lib/workflowRunner';
import { getNextToolsFor, getToolContract } from '../lib/toolContracts';
import { notifyToast } from '../context/ToastContext';
import { CustomSelect } from './CustomSelect';

type WorkflowItem = WorkflowDef;

const CUSTOM_KEY = 'paperdesk_custom_workflows_v1';

export const WORKFLOWS: WorkflowItem[] = [
  {
    title: 'Scanned Bank / Invoice → Clean Excel → Vector PDF',
    subtitle: 'Extract tables from scanned PDFs with OCR, clean/formula-check in Excel, and publish a crisp report.',
    tileBg: 'bg-rose-200 text-zinc-900',
    steps: [
      { label: '1. PDF → Excel (OCR)', toolId: 'pdf-to-excel' },
      { label: '2. Edit & Formulas in Office Studio (Alpha)', toolId: 'office-studio' },
      { label: '3. Export via Excel → PDF', toolId: 'excel-to-pdf' },
    ],
  },
  {
    title: 'Contract Sign-Off & Encrypted Sharing',
    subtitle: 'Combine appendices, draw your signature + diagonal watermark, and lock with AES-256 before emailing.',
    tileBg: 'bg-sky-200 text-zinc-900',
    steps: [
      { label: '1. Merge PDFs', toolId: 'pdf-merge' },
      { label: '2. Sign & Watermark', toolId: 'pdf-sign' },
      { label: '3. AES-256 Encrypt File', toolId: 'file-encrypt' },
    ],
  },
  {
    title: 'Privacy-Safe Photo Bundle',
    subtitle: 'Wipe GPS/camera EXIF metadata, shrink to lightweight WebP, and pack into a single downloadable ZIP.',
    tileBg: 'bg-amber-200 text-zinc-900',
    steps: [
      { label: '1. Strip EXIF & GPS', toolId: 'exif-stripper' },
      { label: '2. Resize & Compress WebP', toolId: 'image-compress-resize' },
      { label: '3. Pack into ZIP', toolId: 'zip-archive' },
    ],
  },
  {
    title: 'Developer API & Security Scrubbing',
    subtitle: 'Mask PII from logs, decode production JWTs offline, format SQL queries, and convert cURL to fetch().',
    tileBg: 'bg-emerald-200 text-zinc-900',
    steps: [
      { label: '1. PII Text Redactor', toolId: 'text-redactor' },
      { label: '2. JWT Decoder', toolId: 'jwt-decoder' },
      { label: '3. cURL → Fetch Converter', toolId: 'curl-converter' },
    ],
  },
  {
    title: 'Signed & Annotated Contract PDF',
    subtitle: 'Merge PDFs, annotate or redact pages in PDF Studio, and inspect signatures or add a visual signature stamp.',
    tileBg: 'bg-violet-200 text-zinc-900',
    steps: [
      { label: '1. Merge PDFs', toolId: 'pdf-merge' },
      { label: '2. Edit & Redact in PDF Studio', toolId: 'pdf-studio' },
      { label: '3. Verify PKCS#7 Signature / Visual Sign', toolId: 'pdf-verify-sign' },
    ],
  },
  {
    title: 'Social Media Launch Kit',
    subtitle: 'Color-grade in Photo Editor, frame with safe-area guides in Social Studio, and format IG/LinkedIn captions.',
    tileBg: 'bg-pink-200 text-zinc-900',
    steps: [
      { label: '1. Photo Editor', toolId: 'photo-editor' },
      { label: '2. Social Image Studio', toolId: 'social-resizer' },
      { label: '3. Caption Formatter', toolId: 'caption-formatter' },
    ],
  },
  {
    title: 'Freelance Billing & Receipt Pack',
    subtitle: 'Extract your transparent paper signature, send a 3-column PDF invoice, and issue a paid receipt.',
    tileBg: 'bg-orange-200 text-zinc-900',
    steps: [
      { label: '1. Signature Extractor', toolId: 'signature-extractor' },
      { label: '2. Invoice Studio', toolId: 'invoice-gen' },
      { label: '3. Receipt Generator', toolId: 'receipt-gen' },
    ],
  },
  {
    title: 'Media & Video Publishing',
    subtitle: 'Trim and color-grade video in Video Editor, inspect audio levels, and export looping GIFs.',
    tileBg: 'bg-teal-200 text-zinc-900',
    steps: [
      { label: '1. Lightweight Video Editor', toolId: 'video-editor' },
      { label: '2. Audio Inspector', toolId: 'audio-inspector' },
      { label: '3. Video to GIF', toolId: 'video-to-gif' },
    ],
  },
];

export interface SharedWorkflowPayload {
  title: string;
  steps: string[];
}

export function encodeWorkflowShareHash(payload: SharedWorkflowPayload): string {
  const json = JSON.stringify({
    title: payload.title.slice(0, 100),
    steps: payload.steps.slice(0, 6),
  });
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64url = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return `#workflow=${b64url}`;
}

export function decodeWorkflowShareHash(hashOrEncoded: string): WorkflowItem | null {
  try {
    const raw = hashOrEncoded.startsWith('#workflow=')
      ? hashOrEncoded.slice('#workflow='.length)
      : hashOrEncoded;
    if (!raw) return null;
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<SharedWorkflowPayload>;

    if (!parsed || typeof parsed.title !== 'string' || !Array.isArray(parsed.steps)) {
      return null;
    }
    const cleanTitle = parsed.title.trim().slice(0, 100);
    if (!cleanTitle || parsed.steps.length < 2 || parsed.steps.length > 6) {
      return null;
    }
    const validTools: ToolDefinition[] = [];
    for (const id of parsed.steps) {
      const found = ALL_TOOLS.find((t) => t.id === id && t.implemented !== false);
      if (!found) return null;
      validTools.push(found);
    }

    return {
      id: `shared-${Date.now()}`,
      title: cleanTitle,
      subtitle: `${validTools.length}-step shared local pipeline imported from URL hash.`,
      tileBg: 'bg-indigo-200 text-zinc-900',
      steps: validTools.map((t, i) => ({
        label: `${i + 1}. ${t.name}`,
        toolId: t.id,
      })),
    };
  } catch {
    return null;
  }
}

function checkTransitionCompatibility(fromId: string, toId: string): { compatible: boolean; label: string } {
  const fromTool = ALL_TOOLS.find((t) => t.id === fromId);
  const toTool = ALL_TOOLS.find((t) => t.id === toId);
  if (!fromTool || !toTool) return { compatible: false, label: 'Unknown step' };

  const a = getToolContract(fromTool);
  const b = getToolContract(toTool);
  if (b.accepts.includes('none')) {
    return { compatible: false, label: 'Manual handoff' };
  }
  const producesReal = a.produces.filter((k) => k !== 'none');
  if (producesReal.length === 0) {
    return { compatible: false, label: 'Manual handoff' };
  }
  const directMatch =
    b.accepts.includes('any-file') ||
    producesReal.includes('any-file') ||
    producesReal.some((k) => b.accepts.includes(k));
  return directMatch
    ? { compatible: true, label: 'Compatible' }
    : { compatible: false, label: 'Manual handoff' };
}

function loadCustomPipelines(): WorkflowItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function WorkflowsPage({
  onOpenTool,
  onStartWorkflow,
  sharedWorkflow,
  onClearSharedWorkflow,
}: {
  onOpenTool: (tool: ToolDefinition) => void;
  onStartWorkflow?: (wf: WorkflowDef, file: File | null) => void;
  sharedWorkflow?: WorkflowDef | null;
  onClearSharedWorkflow?: () => void;
}) {
  const findTool = (id: string) => ALL_TOOLS.find((t) => t.id === id);
  const [customPipelines, setCustomPipelines] = useState<WorkflowItem[]>(loadCustomPipelines);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [pipelineName, setPipelineName] = useState('');
  const [selectedStepId, setSelectedStepId] = useState('pdf-sign');
  const [draftSteps, setDraftSteps] = useState<string[]>(['pdf-merge', 'pdf-sign']);
  const [localSharedWf, setLocalSharedWf] = useState<WorkflowItem | null>(() => {
    if (sharedWorkflow) return sharedWorkflow;
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#workflow=')) {
      return decodeWorkflowShareHash(window.location.hash);
    }
    return null;
  });

  useEffect(() => {
    if (sharedWorkflow) setLocalSharedWf(sharedWorkflow);
  }, [sharedWorkflow]);

  const persist = (next: WorkflowItem[]) => {
    setCustomPipelines(next);
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const compatibleNextIds = useMemo(() => {
    const lastId = draftSteps[draftSteps.length - 1];
    const lastTool = lastId ? findTool(lastId) : undefined;
    if (!lastTool) return new Set<string>();
    const next = getNextToolsFor(lastTool, ALL_TOOLS, 8);
    return new Set([...next.primary, ...next.more].map((t) => t.id));
  }, [draftSteps]);

  const stepSelectOptions = useMemo(() => {
    const live = ALL_TOOLS.filter((t) => t.implemented !== false);
    const compatible: ToolDefinition[] = [];
    const others: ToolDefinition[] = [];
    for (const t of live) {
      if (compatibleNextIds.has(t.id)) compatible.push(t);
      else others.push(t);
    }
    return [...compatible, ...others].map((t) => ({
      value: t.id,
      label: t.name,
      description: compatibleNextIds.has(t.id) ? `Recommended next · ${t.description}` : t.description,
    }));
  }, [compatibleNextIds]);

  const addDraftStep = () => {
    if (!selectedStepId || draftSteps.length >= 6) return;
    setDraftSteps((prev) => [...prev, selectedStepId]);
  };

  const moveDraftStep = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftSteps.length) return;
    setDraftSteps((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const copyShareUrl = async (title: string, steps: string[]) => {
    if (steps.length < 2) return;
    const hash = encodeWorkflowShareHash({ title: title || 'Custom Pipeline', steps });
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}${hash}`
        : hash;
    try {
      await navigator.clipboard.writeText(fullUrl);
      notifyToast('Copied shareable workflow link!', { tone: 'success' });
    } catch {
      notifyToast(`Share hash ready: ${hash}`, { tone: 'info' });
    }
  };

  const savePipeline = () => {
    const title = pipelineName.trim();
    if (!title || draftSteps.length < 2) return;
    const item: WorkflowItem = {
      id: `${Date.now()}`,
      title,
      subtitle: `${draftSteps.length}-step custom local pipeline saved in this browser.`,
      tileBg: 'bg-indigo-200 text-zinc-900',
      steps: draftSteps.map((id, i) => ({
        label: `${i + 1}. ${findTool(id)?.name ?? id}`,
        toolId: id,
      })),
    };
    persist([item, ...customPipelines]);
    setPipelineName('');
    setBuilderOpen(false);
    notifyToast(`Saved pipeline "${title}"`, { tone: 'success' });
  };

  const saveAndRunShared = (runImmediately: boolean) => {
    if (!localSharedWf) return;
    const saved: WorkflowItem = {
      ...localSharedWf,
      id: `${Date.now()}`,
    };
    persist([saved, ...customPipelines]);
    setLocalSharedWf(null);
    onClearSharedWorkflow?.();
    notifyToast(`Imported workflow "${saved.title}"`, { tone: 'success' });
    if (runImmediately && onStartWorkflow) {
      onStartWorkflow(saved, null);
    }
  };

  const deleteCustom = (id?: string) => {
    if (!id) return;
    persist(customPipelines.filter((p) => p.id !== id));
  };

  return (
    <div className="w-full space-y-8 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[var(--brand-accent)]">
            <GitBranch className="w-4 h-4" />
            Chained Browser Pipelines
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.04em]">
            <span className="editorial-highlight">Zero-Upload</span> Workflows
          </h1>
          <p className="text-sm text-[var(--ink-2)] max-w-2xl">
            Multi-step document, spreadsheet, and privacy pipelines executed completely in browser memory — or build & share your own custom chain.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setBuilderOpen((v) => !v)}
          className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          {builderOpen ? 'Close Builder' : 'New Custom Pipeline'}
        </button>
      </div>

      {localSharedWf && (
        <div className="card-paper rounded-2xl border-2 border-[var(--brand-accent)]/50 bg-[var(--paper-2)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--brand-accent)]">
              Shared Custom Workflow Link Detected
            </div>
            <h2 className="text-base font-extrabold truncate">{localSharedWf.title}</h2>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--ink-2)]">
              {localSharedWf.steps.map((s, idx) => (
                <span key={`${s.toolId}-${idx}`} className="inline-flex items-center gap-1">
                  <span className="px-2 py-0.5 rounded-lg bg-[var(--surface)] border border-[var(--edge)] font-semibold">
                    {s.label}
                  </span>
                  {idx < localSharedWf.steps.length - 1 && <ArrowRight className="w-3 h-3 opacity-60" />}
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => saveAndRunShared(true)}
              className="btn-primary px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" /> Save &amp; Run Shared Workflow
            </button>
            <button
              type="button"
              onClick={() => saveAndRunShared(false)}
              className="btn-paper px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--surface)]"
            >
              Save Only
            </button>
            <button
              type="button"
              onClick={() => {
                setLocalSharedWf(null);
                onClearSharedWorkflow?.();
              }}
              className="px-2.5 py-2 rounded-xl text-xs text-[var(--ink-3)] hover:text-[var(--ink)]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {builderOpen && (
        <div className="card-paper rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-tight">Visual Custom Workflow Builder</h2>
              <p className="text-xs text-[var(--ink-3)] mt-0.5">
                Chain 2 to 6 tools. Contract compatibility shows automatic vs manual handoffs.
              </p>
            </div>
            <button
              type="button"
              disabled={draftSteps.length < 2}
              onClick={() => void copyShareUrl(pipelineName.trim() || 'Custom Pipeline', draftSteps)}
              className="btn-paper px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface)] inline-flex items-center gap-1.5 disabled:opacity-45"
            >
              <Share2 className="w-3.5 h-3.5" /> Copy Share Link
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3">
            <input
              value={pipelineName}
              onChange={(e) => setPipelineName(e.target.value)}
              placeholder="Pipeline name (e.g., Clean PDF + Watermark + ZIP)"
              className="surface-paper rounded-xl px-3.5 py-2 text-xs outline-none border border-[var(--edge)] focus:border-[var(--brand-accent)]"
            />
            <button
              type="button"
              onClick={savePipeline}
              disabled={!pipelineName.trim() || draftSteps.length < 2}
              className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-45"
            >
              Save Pipeline ({draftSteps.length}/6 steps)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CustomSelect
              value={selectedStepId}
              onChange={setSelectedStepId}
              searchable
              searchPlaceholder="Search tools (compatible first)…"
              aria-label="Choose pipeline step tool"
              className="w-full sm:w-80"
              options={stepSelectOptions}
            />
            <button
              type="button"
              onClick={addDraftStep}
              disabled={draftSteps.length >= 6}
              className="btn-paper px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--surface)] inline-flex items-center gap-1 disabled:opacity-45"
            >
              <Plus className="w-3.5 h-3.5" /> Add Step
            </button>
          </div>

          <div className="space-y-2">
            {draftSteps.map((stepId, idx) => {
              const compat =
                idx < draftSteps.length - 1
                  ? checkTransitionCompatibility(stepId, draftSteps[idx + 1])
                  : null;
              return (
                <div key={`${stepId}-${idx}`} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-xs font-semibold">
                    <span>
                      {idx + 1}. {findTool(stepId)?.name ?? stepId}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveDraftStep(idx, -1)}
                        aria-label={`Move step ${idx + 1} up`}
                        className="p-1 rounded-lg hover:bg-[var(--paper-2)] disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draftSteps.length - 1}
                        onClick={() => moveDraftStep(idx, 1)}
                        aria-label={`Move step ${idx + 1} down`}
                        className="p-1 rounded-lg hover:bg-[var(--paper-2)] disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={draftSteps.length <= 2}
                        onClick={() => setDraftSteps((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove step ${idx + 1}`}
                        className="p-1 rounded-lg text-[var(--ink-3)] hover:text-rose-500 disabled:opacity-30"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                  {compat && (
                    <div className="flex items-center gap-1.5 pl-4 text-[11px]">
                      <ArrowDown className="w-3 h-3 text-[var(--ink-3)]" />
                      {compat.compatible ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> {compat.label}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                          <AlertTriangle className="w-3 h-3" /> {compat.label}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {customPipelines.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--ink-3)]">Your Saved Pipelines</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {customPipelines.map((wf) => (
              <div
                key={wf.id}
                style={getAssembleStyle(`wf-custom-${wf.id}`, 40, 220)}
                className={`${getAssembleClass(`wf-custom-${wf.id}`)} card-paper rounded-2xl p-6 space-y-4`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-xl cat-tile ${wf.tileBg} flex items-center justify-center shrink-0`}>
                      <Layers className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold">{wf.title}</h3>
                      <p className="text-xs text-[var(--ink-3)] mt-1 leading-relaxed">{wf.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void copyShareUrl(
                          wf.title,
                          wf.steps.map((s) => s.toolId),
                        )
                      }
                      title="Copy Share Link"
                      aria-label={`Copy Share Link for ${wf.title}`}
                      className="p-1.5 rounded-lg text-[var(--ink-3)] hover:text-[var(--brand-accent)] hover:bg-[var(--paper-2)] transition"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCustom(wf.id)}
                      title="Delete custom pipeline"
                      className="p-1.5 rounded-lg text-[var(--ink-3)] hover:text-rose-500 hover:bg-rose-500/10 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="space-y-2 pt-1">
                  {onStartWorkflow && (
                    <div className="flex flex-wrap gap-2 mb-2">
                      <label className="btn-primary flex-1 min-w-[170px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer">
                        <Play className="w-3.5 h-3.5" />
                        <span>Choose File &amp; Run ({wf.steps.length} steps)</span>
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0] ?? null;
                            onStartWorkflow(wf, f);
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => onStartWorkflow(wf, null)}
                        className="btn-paper px-3 py-2.5 rounded-xl text-xs font-semibold bg-[var(--surface)]"
                      >
                        Start Step 1
                      </button>
                    </div>
                  )}
                  {wf.steps.map((step, i) => {
                    const tool = findTool(step.toolId);
                    if (!tool) return null;
                    return (
                      <button
                        key={`${step.toolId}-${i}`}
                        type="button"
                        onClick={() => onOpenTool(tool)}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[var(--edge)] hover:border-[var(--brand-accent)] hover:bg-[var(--brand-accent)]/5 text-xs font-semibold transition"
                      >
                        <span>{step.label}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {WORKFLOWS.map((wf) => (
          <div
            key={wf.title}
            style={getAssembleStyle(`wf-${wf.title}`, 60, 280)}
            className={`${getAssembleClass(`wf-${wf.title}`)} card-paper rounded-2xl p-6 space-y-4`}
          >
            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl cat-tile ${wf.tileBg} flex items-center justify-center shrink-0`}>
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold">{wf.title}</h3>
                <p className="text-xs text-[var(--ink-3)] mt-1 leading-relaxed">
                  {wf.subtitle}
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              {onStartWorkflow && (
                <div className="flex flex-wrap gap-2 mb-2">
                  <label className="btn-primary flex-1 min-w-[170px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer">
                    <Play className="w-3.5 h-3.5" />
                    <span>Choose File &amp; Run ({wf.steps.length} steps)</span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        onStartWorkflow(wf, f);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => onStartWorkflow(wf, null)}
                    className="btn-paper px-3 py-2.5 rounded-xl text-xs font-semibold bg-[var(--surface)]"
                  >
                    Start Step 1
                  </button>
                </div>
              )}
              {wf.steps.map((step) => {
                const tool = findTool(step.toolId);
                if (!tool) return null;
                return (
                  <button
                    key={step.toolId}
                    type="button"
                    onClick={() => onOpenTool(tool)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[var(--edge)] hover:border-[var(--brand-accent)] hover:bg-[var(--brand-accent)]/5 text-xs font-semibold transition"
                  >
                    <span>{step.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="surface-paper rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
          <div>
            <div className="font-bold">100% Local Browser Execution</div>
            <div className="text-[var(--ink-3)]">
              Every pipeline hands files directly from step to step in browser memory — no uploads, accounts, or size caps.
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 text-[var(--ink-3)]">
          <span className="inline-flex items-center gap-1"><ScanText className="w-3.5 h-3.5" /> Local OCR</span>
          <span className="inline-flex items-center gap-1"><Lock className="w-3.5 h-3.5" /> Web Crypto</span>
        </div>
      </div>
    </div>
  );
}
