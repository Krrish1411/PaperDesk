import { useEffect, useId, useState } from 'react';

export interface NumericSliderProps {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  /** Fires on slider release (pointerUp/keyUp) or number input Enter/blur. */
  onCommit?: (value: number) => void;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
  /** Optional accessible label when label is omitted or customized. */
  ariaLabel?: string;
}

function clampAndSnap(raw: number, min: number, max: number, step: number): number {
  if (!Number.isFinite(raw)) return min;
  const clamped = Math.min(max, Math.max(min, raw));
  const decimals = (String(step).split('.')[1] ?? '').length;
  const snapped = Math.round((clamped - min) / step) * step + min;
  return Number(Math.min(max, Math.max(min, snapped)).toFixed(decimals));
}

export function NumericSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
  onCommit,
  disabled = false,
  className = '',
  compact = false,
  ariaLabel,
}: NumericSliderProps) {
  const inputId = useId();
  const [draft, setDraft] = useState<string>(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  const commitDraft = (rawStr: string) => {
    const parsed = Number(rawStr);
    if (rawStr.trim() === '' || Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const next = clampAndSnap(parsed, min, max, step);
    setDraft(String(next));
    if (next !== value) onChange(next);
    onCommit?.(next);
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <label htmlFor={inputId} className="font-medium text-[var(--ink-2)] truncate">
            {label}
          </label>
          <div className="inline-flex items-center gap-1 shrink-0">
            <input
              id={inputId}
              type="number"
              inputMode="decimal"
              min={min}
              max={max}
              step={step}
              disabled={disabled}
              aria-label={ariaLabel ?? label}
              value={draft}
              onFocus={() => setFocused(true)}
              onChange={(e) => {
                const raw = e.target.value;
                setDraft(raw);
                const parsed = Number(raw);
                if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= min && parsed <= max) {
                  onChange(parsed);
                }
              }}
              onBlur={() => {
                setFocused(false);
                commitDraft(draft);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                } else if (e.key === 'ArrowUp' && e.shiftKey) {
                  e.preventDefault();
                  const next = clampAndSnap(value + step * 10, min, max, step);
                  setDraft(String(next));
                  onChange(next);
                  onCommit?.(next);
                } else if (e.key === 'ArrowDown' && e.shiftKey) {
                  e.preventDefault();
                  const next = clampAndSnap(value - step * 10, min, max, step);
                  setDraft(String(next));
                  onChange(next);
                  onCommit?.(next);
                }
              }}
              className={`rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] text-[var(--ink)] font-mono text-right outline-none focus:border-[var(--brand-accent)] transition-colors disabled:opacity-50 ${
                compact ? 'w-16 px-1.5 py-0.5 text-[11px]' : 'w-20 px-2 py-1 text-xs'
              }`}
            />
            {unit && (
              <span className="text-[11px] font-mono text-[var(--ink-3)] select-none min-w-[1.25rem]">
                {unit}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          aria-label={ariaLabel ?? label ?? 'Slider'}
          value={value}
          onChange={(e) => {
            const next = Number(e.target.value);
            setDraft(String(next));
            onChange(next);
          }}
          onPointerUp={(e) => onCommit?.(Number(e.currentTarget.value))}
          onKeyUp={(e) => {
            if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') {
              onCommit?.(Number(e.currentTarget.value));
            }
          }}
          className="w-full accent-[var(--brand-accent)] cursor-pointer disabled:opacity-50"
        />
        {!label && (
          <div className="inline-flex items-center gap-1 shrink-0">
            <input
              id={inputId}
              type="number"
              inputMode="decimal"
              min={min}
              max={max}
              step={step}
              disabled={disabled}
              aria-label={ariaLabel ?? 'Numeric value'}
              value={draft}
              onFocus={() => setFocused(true)}
              onChange={(e) => {
                const raw = e.target.value;
                setDraft(raw);
                const parsed = Number(raw);
                if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= min && parsed <= max) {
                  onChange(parsed);
                }
              }}
              onBlur={() => {
                setFocused(false);
                commitDraft(draft);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                } else if (e.key === 'ArrowUp' && e.shiftKey) {
                  e.preventDefault();
                  const next = clampAndSnap(value + step * 10, min, max, step);
                  setDraft(String(next));
                  onChange(next);
                  onCommit?.(next);
                } else if (e.key === 'ArrowDown' && e.shiftKey) {
                  e.preventDefault();
                  const next = clampAndSnap(value - step * 10, min, max, step);
                  setDraft(String(next));
                  onChange(next);
                  onCommit?.(next);
                }
              }}
              className="w-16 rounded-lg border border-[var(--edge-strong)] bg-[var(--surface)] text-[var(--ink)] font-mono text-[11px] text-right px-1.5 py-0.5 outline-none focus:border-[var(--brand-accent)]"
            />
            {unit && <span className="text-[11px] font-mono text-[var(--ink-3)]">{unit}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
