import { useEffect, useState } from 'react';
import {
  ArrowRight,
  GitBranch,
  Layers,
  Lock,
  Play,
  Plus,
  ScanText,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ALL_TOOLS } from '../tools/registry';
import { ToolDefinition } from '../types/tool';
import { getAssembleClass, getAssembleStyle } from '../utils/motion';
import type { WorkflowDef } from '../lib/workflowRunner';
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
      { label: '3. Inspect Signature / Visual Sign', toolId: 'pdf-verify-sign' },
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
}: {
  onOpenTool: (tool: ToolDefinition) => void;
  onStartWorkflow?: (wf: WorkflowDef, file: File | null) => void;
}) {
  const findTool = (id: string) => ALL_TOOLS.find((t) => t.id === id);
  const [customPipelines, setCustomPipelines] = useState<WorkflowItem[]>(loadCustomPipelines);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [pipelineName, setPipelineName] = useState('');
  const [selectedStepId, setSelectedStepId] = useState('pdf-merge');
  const [draftSteps, setDraftSteps] = useState<string[]>(['exif-stripper', 'image-compress-resize']);
  const fullHeadline = 'Zero-Upload Workflows';
  const [typedLen, setTypedLen] = useState(0);

  useEffect(() => {
    setTypedLen(0);
    const id = setInterval(() => {
      setTypedLen((n) => {
        if (n >= fullHeadline.length) {
          clearInterval(id);
          return n;
        }
        return n + 1;
      });
    }, 28);
    return () => clearInterval(id);
  }, []);

  const persist = (next: WorkflowItem[]) => {
    setCustomPipelines(next);
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const addDraftStep = () => {
    if (!selectedStepId || draftSteps.length >= 6) return;
    setDraftSteps((prev) => [...prev, selectedStepId]);
  };

  const savePipeline = () => {
    const title = pipelineName.trim();
    if (!title || draftSteps.length === 0) return;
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
  };

  const deleteCustom = (id?: string) => {
    if (!id) return;
    persist(customPipelines.filter((p) => p.id !== id));
  };

  return (
    <div className="w-full space-y-8 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-indigo-600 dark:text-indigo-400">
            <GitBranch className="w-4 h-4" />
            Chained Browser Pipelines
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.04em]">
            <span className="editorial-highlight">{fullHeadline.slice(0, Math.min(typedLen, 11))}</span>
            {typedLen > 11 ? fullHeadline.slice(11, typedLen) : ''}
            {typedLen < fullHeadline.length && <span className="inline-block w-0.5 h-8 bg-[var(--brand-accent)] align-middle ml-1 animate-pulse" />}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl">
            Multi-step document, spreadsheet, and privacy pipelines executed completely in browser memory — or build your own custom chain.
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

      {builderOpen && (
        <div className="card-paper rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-tight">Build Custom Tool Pipeline</h2>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3">
            <input
              value={pipelineName}
              onChange={(e) => setPipelineName(e.target.value)}
              placeholder="Pipeline name (e.g., Clean PDF + Watermark + ZIP)"
              className="surface-paper rounded-xl px-3.5 py-2 text-xs outline-none"
            />
            <button
              type="button"
              onClick={savePipeline}
              disabled={!pipelineName.trim() || draftSteps.length === 0}
              className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-45"
            >
              Save Pipeline
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CustomSelect
              value={selectedStepId}
              onChange={setSelectedStepId}
              searchable
              searchPlaceholder="Search 190+ tools…"
              aria-label="Choose pipeline step tool"
              className="w-full sm:w-72"
              options={ALL_TOOLS.map((t) => ({
                value: t.id,
                label: t.name,
                description: t.description,
              }))}
            />
            <button
              type="button"
              onClick={addDraftStep}
              className="btn-paper px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--surface)] inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Step
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {draftSteps.map((stepId, idx) => (
              <span
                key={`${stepId}-${idx}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-xs font-semibold"
              >
                <span>
                  {idx + 1}. {findTool(stepId)?.name ?? stepId}
                </span>
                <button
                  type="button"
                  onClick={() => setDraftSteps((prev) => prev.filter((_, i) => i !== idx))}
                  className="opacity-55 hover:opacity-100"
                  title="Remove step"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {customPipelines.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider opacity-60">Your Saved Pipelines</h2>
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
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">{wf.subtitle}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteCustom(wf.id)}
                    title="Delete custom pipeline"
                    className="p-1.5 rounded-lg opacity-55 hover:opacity-100 hover:bg-red-500/10 hover:text-red-500 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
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
                        className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 hover:bg-indigo-500/5 text-xs font-semibold transition"
                      >
                        <span>{step.label}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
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
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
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
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-indigo-500 hover:bg-indigo-500/5 text-xs font-semibold transition"
                  >
                    <span>{step.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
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
            <div className="text-zinc-500">
              Every pipeline hands files directly from step to step in browser memory — no uploads, accounts, or size caps.
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 text-zinc-500">
          <span className="inline-flex items-center gap-1"><ScanText className="w-3.5 h-3.5" /> Local OCR</span>
          <span className="inline-flex items-center gap-1"><Lock className="w-3.5 h-3.5" /> Web Crypto</span>
        </div>
      </div>
    </div>
  );
}
