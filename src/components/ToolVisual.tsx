import { Scissors } from 'lucide-react';
import { ToolDefinition } from '../types/tool';
import { DynamicIcon } from './DynamicIcon';

interface ToolVisualProps {
  tool: ToolDefinition;
  catColor: string;
}

/**
 * Lightweight, theme-aware mini-illustrations for Featured Tool cards
 * matching warm editorial paper & dark charcoal surfaces cleanly.
 */
export function ToolVisual({ tool, catColor }: ToolVisualProps) {
  const accent = `color-mix(in srgb, ${catColor} 78%, var(--surface))`;

  switch (tool.id) {
    case 'audio-waveform':
    case 'binaural-beats':
    case 'audio-trim':
    case 'audio-convert':
      if (tool.id === 'audio-trim') {
        return (
          <div className="w-full h-full flex items-center justify-center">
            <div
              style={{ backgroundColor: accent }}
              className="w-14 h-14 rounded-2xl border border-black/15 shadow-sm flex items-center justify-center text-zinc-900 group-hover:scale-105 transition-transform"
            >
              <Scissors className="w-6 h-6" />
            </div>
          </div>
        );
      }
      return (
        <div className="w-full h-full flex items-center justify-center gap-1.5 px-6">
          {[16, 30, 22, 42, 54, 34, 62, 46, 26, 50, 36, 20, 32, 18].map((h, i) => (
            <span
              key={i}
              style={{
                height: `${h}%`,
                backgroundColor: i >= 4 && i <= 8 ? catColor : 'currentColor',
                opacity: i >= 4 && i <= 8 ? 0.95 : 0.35,
              }}
              className="w-1.5 rounded-full transition-all duration-300 group-hover:scale-y-110"
            />
          ))}
        </div>
      );

    case 'video-to-gif':
    case 'video-trim':
    case 'video-compress':
    case 'video-convert':
    case 'gif-frames':
      if (tool.id === 'video-compress') {
        return (
          <div className="w-full h-full flex items-center justify-center gap-2 px-4">
            <span className="px-2 py-1 rounded-lg border border-[var(--edge-strong)] bg-[var(--paper)] font-mono text-[10px]">24 MB</span>
            <span className="text-xs font-bold opacity-60">→</span>
            <span style={{ backgroundColor: accent }} className="px-2 py-1 rounded-lg border border-black/15 font-mono text-[10px] font-bold text-zinc-900">4.2 MB</span>
          </div>
        );
      }
      if (tool.id === 'video-convert') {
        return (
          <div className="w-full h-full flex items-center justify-center">
            <div style={{ backgroundColor: accent }} className="w-14 h-14 rounded-2xl border border-black/15 shadow-sm flex items-center justify-center text-zinc-900 group-hover:scale-105 transition-transform">
              <DynamicIcon name={tool.icon} className="w-6 h-6" />
            </div>
          </div>
        );
      }
      return (
        <div className="w-full h-full flex items-center justify-center gap-1.5 px-5">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              style={{
                backgroundColor: idx === 2 ? accent : 'var(--paper)',
              }}
              className="w-10 h-11 rounded-md border border-[var(--edge-strong)] shadow-xs transition-transform group-hover:-translate-y-0.5"
            />
          ))}
        </div>
      );

    case 'image-compress-resize':
    case 'social-resizer':
      return (
        <div className="w-full h-full flex items-end justify-center gap-2 pb-4 px-5">
          <div
            style={{ backgroundColor: accent }}
            className="w-12 h-12 rounded-lg border border-black/15 flex items-end p-1 text-[8px] font-mono font-bold text-zinc-900"
          >
            1:1
          </div>
          <div className="w-8 h-14 rounded-lg border border-[var(--edge-strong)] bg-[var(--paper)] flex items-end p-1 text-[8px] font-mono opacity-80">
            9:16
          </div>
          <div className="w-14 h-9 rounded-lg border border-[var(--edge-strong)] bg-[var(--paper)] flex items-end p-1 text-[8px] font-mono opacity-80">
            16:9
          </div>
        </div>
      );

    case 'image-crop-rotate':
      return (
        <div className="w-full h-full flex items-center justify-center px-5">
          <div className="relative w-16 h-12 rounded-lg border-2 border-dashed border-[var(--edge-strong)] flex items-center justify-center">
            <div style={{ backgroundColor: accent }} className="w-10 h-7 rounded border border-black/15 text-[9px] font-mono font-bold text-zinc-900 flex items-center justify-center">
              16:10
            </div>
          </div>
        </div>
      );

    case 'word-counter':
    case 'lorem-ipsum':
    case 'typing-test':
      return (
        <div className="w-full h-full flex flex-col items-center justify-center text-center px-4">
          <div className="text-3xl font-extrabold tracking-[-0.04em] leading-none">
            1,248
          </div>
          <div className="text-[10px] font-mono opacity-65 mt-1.5">
            words · 5 min read
          </div>
        </div>
      );

    case 'office-studio':
    case 'xlsx-viewer':
    case 'csv-xlsx-convert':
      return (
        <div className="w-full h-full flex items-center justify-center px-5">
          <div className="w-full max-w-[190px] rounded-lg border border-[var(--edge-strong)] bg-[var(--paper)] overflow-hidden text-[9px] font-mono shadow-xs">
            <div style={{ backgroundColor: accent }} className="grid grid-cols-3 border-b border-black/10 text-zinc-900 font-bold px-2 py-1">
              <span>Item</span>
              <span>Qty</span>
              <span>Total</span>
            </div>
            <div className="grid grid-cols-3 px-2 py-1 border-b border-[var(--edge)] opacity-75">
              <span>Q1</span>
              <span>12</span>
              <span>$480</span>
            </div>
            <div className="grid grid-cols-3 px-2 py-1 opacity-75">
              <span>Q2</span>
              <span>18</span>
              <span>$720</span>
            </div>
          </div>
        </div>
      );

    case 'pdf-to-excel':
    case 'excel-to-pdf':
      return (
        <div className="w-full h-full flex items-center justify-center gap-2.5 px-4">
          <div className="px-2.5 py-3 rounded-lg border border-[var(--edge-strong)] bg-[var(--paper)] font-mono text-[10px] font-bold">
            {tool.id === 'pdf-to-excel' ? 'PDF' : 'XLSX'}
          </div>
          <span className="text-xs font-bold opacity-60">→</span>
          <div
            style={{ backgroundColor: accent }}
            className="px-2.5 py-3 rounded-lg border border-black/15 font-mono text-[10px] font-bold text-zinc-900"
          >
            {tool.id === 'pdf-to-excel' ? 'XLSX' : 'PDF'}
          </div>
        </div>
      );

    case 'pdf-split':
    case 'pdf-merge':
    case 'pdf-rotate-reorder':
      return (
        <div className="w-full h-full flex items-center justify-center gap-2 px-5">
          <div className="w-9 h-12 rounded-md border border-[var(--edge-strong)] bg-[var(--paper)] p-1.5 space-y-1 shadow-xs -rotate-3">
            <div className="h-1 w-5 rounded bg-current opacity-30" />
            <div className="h-1 w-4 rounded bg-current opacity-20" />
          </div>
          <div
            style={{ backgroundColor: accent }}
            className="w-9 h-12 rounded-md border border-black/15 p-1.5 space-y-1 shadow-xs rotate-3"
          >
            <div className="h-1 w-5 rounded bg-zinc-900/45" />
            <div className="h-1 w-4 rounded bg-zinc-900/30" />
          </div>
        </div>
      );

    case 'pdf-sign':
      return (
        <div className="w-full h-full flex items-center justify-center px-6">
          <div className="w-full max-w-[170px] rounded-lg border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2.5 space-y-1.5 shadow-xs">
            <div className="h-1 w-16 rounded bg-current opacity-20" />
            <svg viewBox="0 0 120 28" className="w-full h-6" fill="none">
              <path
                d="M4 20 C 18 4, 24 24, 38 14 C 48 6, 54 22, 68 12 C 80 4, 88 20, 114 14"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      );

    case 'sql-on-csv':
    case 'sql-formatter':
    case 'json-formatter':
    case 'jwt-decoder':
      return (
        <div className="w-full h-full flex items-center justify-center px-5">
          <div className="w-full max-w-[195px] rounded-lg border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 font-mono text-[10px] leading-relaxed shadow-xs">
            {tool.id === 'json-formatter' ? (
              <>
                <span className="opacity-50">{'{ '}</span>
                <span className="font-bold" style={{ color: 'var(--brand-accent)' }}>&quot;local&quot;</span>
                <span className="opacity-50">: </span>
                <span>true</span>
                <span className="opacity-50">{' }'}</span>
              </>
            ) : tool.id === 'jwt-decoder' ? (
              <div className="truncate font-semibold">
                <span className="text-rose-500">eyJ</span>.
                <span className="text-purple-500">payload</span>.
                <span className="text-cyan-500">sig</span>
              </div>
            ) : (
              <div className="truncate">
                <span className="font-bold" style={{ color: 'var(--brand-accent)' }}>SELECT</span> * FROM data
              </div>
            )}
          </div>
        </div>
      );

    case 'csv-chart':
      return (
        <div className="w-full h-full flex items-end justify-center gap-2 pb-4 px-6">
          {[32, 58, 44, 76, 50].map((h, i) => (
            <span
              key={i}
              style={{
                height: `${h}%`,
                backgroundColor: i === 3 ? catColor : 'currentColor',
                opacity: i === 3 ? 0.95 : 0.25,
              }}
              className="w-3.5 rounded-t-md"
            />
          ))}
        </div>
      );

    case 'qr-generator':
    case 'qr-scanner':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div className="p-2 rounded-xl border border-[var(--edge-strong)] bg-white text-zinc-900 grid grid-cols-3 gap-1 shadow-xs">
            {[1, 1, 0, 1, 0, 1, 0, 1, 1].map((fill, idx) => (
              <span
                key={idx}
                className={`w-2.5 h-2.5 rounded-[2px] ${fill ? 'bg-zinc-900' : 'bg-zinc-200'}`}
              />
            ))}
          </div>
        </div>
      );

    case 'markdown-editor':
    case 'docx-converter':
      return (
        <div className="w-full h-full flex items-center justify-center px-5">
          <div className="w-full max-w-[180px] rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] p-3 space-y-1.5 shadow-xs">
            <div className="flex items-center justify-between">
              <span style={{ backgroundColor: accent }} className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold text-zinc-900">
                {tool.id === 'docx-converter' ? 'DOCX' : '# MD'}
              </span>
              <span className="text-[9px] font-mono opacity-50">Aa</span>
            </div>
            <div className="h-1.5 w-3/4 rounded bg-current opacity-30" />
            <div className="h-1.5 w-1/2 rounded bg-current opacity-20" />
          </div>
        </div>
      );

    case 'regex-tester':
    case 'url-encoder':
      return (
        <div className="w-full h-full flex items-center justify-center px-5">
          <div className="w-full max-w-[190px] rounded-lg border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2.5 font-mono text-[10px] truncate shadow-xs">
            {tool.id === 'regex-tester' ? (
              <span>/<span style={{ color: 'var(--brand-accent)' }} className="font-bold">[a-z0-9]+</span>/gi</span>
            ) : (
              <span>https%3A%2F%2Fdesk</span>
            )}
          </div>
        </div>
      );

    case 'zip-archive':
    case 'password-strength':
    case 'password-generator':
    case 'passphrase-generator':
    case 'file-encrypt':
      return (
        <div className="w-full h-full flex items-center justify-center px-5">
          {tool.id === 'password-strength' || tool.id === 'password-generator' ? (
            <div className="w-full max-w-[175px] rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] p-2.5 space-y-2 shadow-xs">
              <div className="font-mono text-[10px] tracking-widest font-bold">
                {tool.id === 'password-generator' ? 'kR9#mP!2xQ' : '••••••••••••'}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {[1, 1, 1, 1].map((_, i) => (
                  <span key={i} style={{ backgroundColor: accent }} className="h-1.5 rounded-full border border-black/15" />
                ))}
              </div>
            </div>
          ) : tool.id === 'passphrase-generator' ? (
            <div className="w-full max-w-[185px] rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2.5 font-mono text-[10px] font-bold text-center truncate shadow-xs">
              Amber-River-Desk-42
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div style={{ backgroundColor: accent }} className="px-3 py-2 rounded-xl border border-black/15 font-mono text-[11px] font-extrabold text-zinc-900 shadow-xs">
                {tool.id === 'zip-archive' ? '.ZIP' : 'AES-256'}
              </div>
            </div>
          )}
        </div>
      );

    case 'uuid-generator':
      return (
        <div className="w-full h-full flex items-center justify-center px-4">
          <div className="rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 font-mono text-[9.5px] font-semibold shadow-xs">
            9f8c2a1e-4b7d-4e92
          </div>
        </div>
      );

    case 'svg-optimizer':
      return (
        <div className="w-full h-full flex items-center justify-center px-5">
          <div className="flex items-center gap-2 font-mono text-[10px]">
            <span className="px-2 py-1 rounded-lg border border-[var(--edge-strong)] bg-[var(--paper)]">&lt;svg&gt;</span>
            <span className="opacity-55 font-bold">→</span>
            <span style={{ backgroundColor: accent }} className="px-2 py-1 rounded-lg border border-black/15 font-bold text-zinc-900">-48%</span>
          </div>
        </div>
      );

    case 'loan-emi':
    case 'compound-sip':
    case 'scientific-calc':
    case 'finance-unit-calc':
      return (
        <div className="w-full h-full flex items-center justify-center px-5">
          <div className="w-full max-w-[175px] rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] p-2.5 text-right shadow-xs">
            <div className="text-[9px] font-mono opacity-55">
              {tool.id === 'scientific-calc' ? 'sin(45°) + π' : 'RESULT'}
            </div>
            <div className="text-lg font-extrabold tracking-tight font-mono">
              {tool.id === 'scientific-calc' ? '3.8487' : '10,482.50'}
            </div>
          </div>
        </div>
      );

    case 'percentage-calc':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div style={{ backgroundColor: accent }} className="w-14 h-14 rounded-2xl border border-black/15 shadow-sm flex items-center justify-center text-zinc-900 font-mono text-2xl font-extrabold">
            %
          </div>
        </div>
      );

    default:
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div
            style={{ backgroundColor: accent }}
            className="w-14 h-14 rounded-2xl border border-black/15 shadow-sm flex items-center justify-center text-zinc-900 -rotate-6 group-hover:rotate-0 transition-transform duration-200"
          >
            <DynamicIcon name={tool.icon} className="w-6 h-6" />
          </div>
        </div>
      );
  }
}
