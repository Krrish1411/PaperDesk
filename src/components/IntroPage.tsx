import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Cpu,
  FileSpreadsheet,
  GitBranch,
  HardDrive,
  Lock,
  MonitorPlay,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { getAssembleClass, getAssembleStyle } from '../utils/motion';
import { BrandLogo } from './BrandLogo';
import { BuyMeCoffeeButton } from './BuyMeCoffeeButton';
import { ScrollReveal } from './ScrollReveal';

let hasPlayedIntroAssemble = false;
const INTRO_LINE_1 = 'One clean browser workspace for every ';
const INTRO_LINE_2 = 'document, sheet & utility.';

interface IntroPageProps {
  liveCount: number;
  onStartBrowsing: () => void;
  onOpenOfficeStudio: () => void;
  onGoToHome: () => void;
  onGoToWorkflows: () => void;
}

export function IntroPage({
  liveCount,
  onStartBrowsing,
  onOpenOfficeStudio,
  onGoToHome,
  onGoToWorkflows,
}: IntroPageProps) {
  const pillars = [
    {
      title: 'PDF & Document Desk',
      desc: 'Merge, visually split page-by-page, draw signatures, crop margins, redact text, and convert scanned tables to Excel with local OCR.',
      tint: 'var(--cat-coral)',
      icon: Lock,
      actionLabel: 'Browse PDF Tools',
      onClick: onStartBrowsing,
    },
    {
      title: 'Office Studio (Alpha)',
      desc: 'Open Excel sheets, CSVs, Word docs, and PDFs right inside your browser tab with familiar Excel selection, formulas, and shortcuts.',
      tint: 'var(--cat-blue)',
      icon: MonitorPlay,
      actionLabel: 'Open Studio (Alpha)',
      onClick: onOpenOfficeStudio,
    },
    {
      title: 'Spreadsheets, Code & Utilities',
      desc: 'Run SQL queries on CSV files, format JSON/SQL/YAML, generate QR codes & barcodes, inspect MIME bytes, and compute instant finance math.',
      tint: 'var(--cat-acid)',
      icon: FileSpreadsheet,
      actionLabel: 'Go to Workbench',
      onClick: onGoToHome,
    },
    {
      title: 'Chained Local Workflows',
      desc: 'Combine tools into repeatable custom pipelines — clean data, compress assets, pack ZIP archives, and finish multi-step tasks faster.',
      tint: 'var(--cat-mint)',
      icon: GitBranch,
      actionLabel: 'Build a Workflow',
      onClick: onGoToWorkflows,
    },
  ];

  const stats = [
    { label: 'Live Browser Tools', value: `${liveCount}`, icon: Cpu },
    { label: 'Server Uploads', value: '0 Bytes', icon: ShieldCheck },
    { label: 'Works After Load', value: 'Offline Ready', icon: WifiOff },
    { label: 'Account / Paywall', value: 'Never Needed', icon: HardDrive },
  ];

  const [forceAssemble] = useState(() => !hasPlayedIntroAssemble);
  const fullLen = INTRO_LINE_1.length + INTRO_LINE_2.length;
  const [typedCount, setTypedCount] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      hasPlayedIntroAssemble = true;
    }, 1000);
    const speedMs = hasPlayedIntroAssemble ? 11 : 20;
    const typer = setInterval(() => {
      setTypedCount((prev) => {
        if (prev >= fullLen) {
          clearInterval(typer);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => {
      clearTimeout(t);
      clearInterval(typer);
    };
  }, [fullLen]);

  const introTypedDone = typedCount >= fullLen;
  const introLine1 = INTRO_LINE_1.slice(0, Math.min(typedCount, INTRO_LINE_1.length));
  const introLine2 =
    typedCount > INTRO_LINE_1.length
      ? INTRO_LINE_2.slice(0, typedCount - INTRO_LINE_1.length)
      : '';

  return (
    <div className="space-y-12 max-w-6xl mx-auto pb-10">
      {/* Hero Banner */}
      <section
        style={getAssembleStyle('intro-hero-card', 10, 120, forceAssemble)}
        className={`${getAssembleClass('intro-hero-card', forceAssemble)} card-paper p-7 sm:p-10 space-y-6 relative overflow-hidden`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-3">
            <div
              style={getAssembleStyle('intro-logo', 40, 140, forceAssemble)}
              className={`${getAssembleClass('intro-logo', forceAssemble)} p-1.5 rounded-2xl border border-[var(--edge)] bg-[var(--paper)] shadow-xs`}
            >
              <BrandLogo size={42} />
            </div>
            <div>
              <div
                style={getAssembleStyle('intro-brand-row', 90, 140, forceAssemble)}
                className={`${getAssembleClass('intro-brand-row', forceAssemble)} inline-flex items-center gap-2`}
              >
                <span className="text-lg font-extrabold tracking-tight">PaperDesk</span>
                <span
                  style={{ backgroundColor: 'color-mix(in srgb, var(--cat-mint) 50%, var(--surface))' }}
                  className="px-2.5 py-0.5 rounded-full border border-[var(--edge)] text-[10px] font-bold uppercase tracking-wider text-zinc-900"
                >
                  Local-First Cockpit
                </span>
              </div>
              <p
                style={getAssembleStyle('intro-tagline', 140, 140, forceAssemble)}
                className={`${getAssembleClass('intro-tagline', forceAssemble)} font-hand text-xl opacity-75 leading-none mt-1`}
              >
                like your physical desk — only faster and zero-cloud
              </p>
            </div>
          </div>

          <span
            style={getAssembleStyle('intro-author-chip', 120, 160, forceAssemble)}
            className={`${getAssembleClass('intro-author-chip', forceAssemble)} text-xs font-mono opacity-60 hidden sm:inline-flex items-center gap-1.5`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
            Crafted by Krish Patel
          </span>
        </div>

        <div className="space-y-4 max-w-3xl">
          <h1
            style={getAssembleStyle('intro-h1', 150, 160, forceAssemble)}
            className={`${getAssembleClass('intro-h1', forceAssemble)} text-3xl sm:text-5xl font-extrabold tracking-[-0.04em] leading-[1.12] min-h-[104px] sm:min-h-[118px]`}
          >
            <span>{introLine1}</span>
            {introLine2.length > 0 && (
              <span className="editorial-highlight">{introLine2}</span>
            )}
            {!introTypedDone && (
              <span className="inline-block w-[3px] h-[0.9em] bg-[var(--brand-accent)] ml-1 align-middle animate-caret" />
            )}
          </h1>
          <p
            style={getAssembleStyle('intro-desc', 210, 160, forceAssemble)}
            className={`${getAssembleClass('intro-desc', forceAssemble)} text-sm sm:text-base opacity-75 leading-relaxed`}
          >
            Built with the same anti-bloat philosophy behind LifeLog, KhataGhar, and Aegis Vault: instead of uploading private PDFs, bank CSVs, or photos across ten ad-filled websites, PaperDesk keeps everything running locally inside your browser tab.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onGoToHome}
            style={getAssembleStyle('intro-cta-1', 260, 140, forceAssemble)}
            className={`${getAssembleClass('intro-cta-1', forceAssemble)} btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold`}
          >
            Enter Quick Desk <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onStartBrowsing}
            style={getAssembleStyle('intro-cta-2', 310, 140, forceAssemble)}
            className={`${getAssembleClass('intro-cta-2', forceAssemble)} btn-paper inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--surface)] text-xs sm:text-sm font-semibold`}
          >
            Explore All {liveCount} Tools
          </button>
          <button
            type="button"
            onClick={onOpenOfficeStudio}
            style={getAssembleStyle('intro-cta-3', 360, 140, forceAssemble)}
            className={`${getAssembleClass('intro-cta-3', forceAssemble)} btn-paper inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--surface)] text-xs sm:text-sm font-semibold`}
          >
            Try Office Studio (Alpha)
          </button>
        </div>
      </section>

      {/* Proof Telemetry Row */}
      <ScrollReveal direction="up">
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {stats.map((st, idx) => {
            const Icon = st.icon;
            return (
              <div
                key={st.label}
                style={getAssembleStyle(`intro-stat-${idx}`, 120, 260, forceAssemble)}
                className={`${getAssembleClass(`intro-stat-${idx}`, forceAssemble)} card-paper p-4 flex items-center gap-3`}
              >
                <div
                  style={{ backgroundColor: 'color-mix(in srgb, var(--cat-yellow) 55%, var(--surface))' }}
                  className="w-10 h-10 rounded-xl cat-tile text-zinc-900 flex items-center justify-center shrink-0"
                >
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-base sm:text-lg font-extrabold tracking-tight truncate">{st.value}</div>
                  <div className="text-[11px] opacity-65 truncate">{st.label}</div>
                </div>
              </div>
            );
          })}
        </section>
      </ScrollReveal>

      {/* Why PaperDesk Contrast (SaaS Upload Websites vs Local Cockpit) */}
      <ScrollReveal direction="up">
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div
            style={getAssembleStyle('intro-vs-saas', 160, 220, forceAssemble)}
            className={`${getAssembleClass('intro-vs-saas', forceAssemble)} surface-paper rounded-2xl p-6 space-y-3 opacity-85`}
          >
            <div className="text-xs font-bold uppercase tracking-wider opacity-55">Typical Online Converter Sites</div>
            <h2 className="text-lg font-bold">Slow upload queues, limits &amp; tracking</h2>
            <ul className="space-y-2 text-xs opacity-80 list-disc ml-4 leading-relaxed">
              <li>Uploads confidential bank statements &amp; contracts to unknown remote servers</li>
              <li>Locks simple merges or exports behind file limits, timers, and sign-up walls</li>
              <li>Forces you across dozens of cluttered ad pages for basic tasks</li>
            </ul>
          </div>

          <div
            style={{
              ...getAssembleStyle('intro-vs-paperdesk', 210, 220, forceAssemble),
              backgroundColor: 'color-mix(in srgb, var(--cat-mint) 18%, var(--surface))',
            }}
            className={`${getAssembleClass('intro-vs-paperdesk', forceAssemble)} card-paper p-6 space-y-3`}
          >
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              PaperDesk Architecture
            </div>
            <h2 className="text-lg font-bold">Instant browser RAM, zero uploads</h2>
            <ul className="space-y-2 text-xs opacity-85 list-disc ml-4 leading-relaxed">
              <li>Reads files locally in browser memory and saves results directly to Downloads</li>
              <li>Offline-ready static build with Service Worker caching for flight/offline use</li>
              <li>Open architecture with customizable themes, shortcuts, and custom workflows</li>
            </ul>
          </div>
        </section>
      </ScrollReveal>

      {/* Core Pillars Bento */}
      <ScrollReveal direction="up">
        <section className="space-y-4">
          <div
            style={getAssembleStyle('intro-pillars-hdr', 160, 180, forceAssemble)}
            className={getAssembleClass('intro-pillars-hdr', forceAssemble)}
          >
            <p className="text-xs font-bold uppercase tracking-wider opacity-50">What&apos;s Inside</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] mt-1">
              Four focused workbenches in one tab
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pillars.map((p, idx) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.title}
                  style={getAssembleStyle(`intro-pillar-${idx}`, 140, 280, forceAssemble)}
                  className={`${getAssembleClass(`intro-pillar-${idx}`, forceAssemble)} card-paper p-6 flex flex-col justify-between gap-4`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      style={{ backgroundColor: `color-mix(in srgb, ${p.tint} 55%, var(--surface))` }}
                      className="w-10 h-10 rounded-xl cat-tile text-zinc-900 flex items-center justify-center shrink-0"
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold tracking-tight">{p.title}</h3>
                      <p className="text-xs opacity-75 leading-relaxed">{p.desc}</p>
                    </div>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={p.onClick}
                      className="btn-paper inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--surface)] text-xs font-semibold text-[var(--brand-accent)]"
                    >
                      {p.actionLabel} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </ScrollReveal>

      {/* Creator & Support Signoff */}
      <ScrollReveal direction="up">
        <section
          style={getAssembleStyle('intro-signoff', 180, 220, forceAssemble)}
          className={`${getAssembleClass('intro-signoff', forceAssemble)} surface-paper rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4`}
        >
          <div className="space-y-1">
            <div className="text-sm font-bold">Crafted by Krish Patel</div>
            <p className="text-xs opacity-70">
              Explore more local-first tools at{' '}
              <a
                href="https://krrish1411.github.io/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-dotted hover:opacity-100 font-semibold"
              >
                krrish1411.github.io
              </a>{' '}
              or support PaperDesk&apos;s ongoing Office Studio updates.
            </p>
          </div>
          <BuyMeCoffeeButton />
        </section>
      </ScrollReveal>
    </div>
  );
}
