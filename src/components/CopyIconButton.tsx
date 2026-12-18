import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CopyIconButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  ariaLabel?: string;
  onCopied?: () => void;
}

export function CopyIconButton({
  text,
  label,
  copiedLabel,
  className = '',
  ariaLabel,
  onCopied,
}: CopyIconButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    let ok = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'true');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }

    setCopied(true);
    onCopied?.();
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 1800);
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={ariaLabel ?? (label || 'Copy to clipboard')}
      className={`btn-paper copy-icon-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-[border-color,box-shadow,color] duration-150 ${
        copied
          ? 'border-emerald-500/60 ring-2 ring-emerald-500/20 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
          : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink)]'
      } ${className}`}
    >
      <span className="relative w-3.5 h-3.5 shrink-0 inline-flex items-center justify-center">
        <Copy
          className={`w-3.5 h-3.5 absolute inset-0 transition-[opacity,filter,transform] duration-[160ms] ease-out ${
            copied ? 'opacity-0 blur-[2px] scale-90' : 'opacity-100 blur-0 scale-100'
          }`}
        />
        <Check
          className={`w-3.5 h-3.5 absolute inset-0 text-emerald-600 dark:text-emerald-400 transition-[opacity,filter,transform] duration-[160ms] ease-out ${
            copied ? 'opacity-100 blur-0 scale-100' : 'opacity-0 blur-[2px] scale-90'
          }`}
        />
      </span>
      {(label || copiedLabel) && (
        <span>{copied && copiedLabel ? copiedLabel : label}</span>
      )}
    </button>
  );
}
