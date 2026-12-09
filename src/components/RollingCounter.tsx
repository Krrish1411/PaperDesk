import { useEffect, useState } from 'react';

export function RollingCounter({ value }: { value: number }) {
  const digits = String(value).split('');
  const [started, setStarted] = useState(false);

  useEffect(() => {
    setStarted(false);
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setStarted(true));
    });
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className="inline-flex items-baseline">
      <span className="inline-flex items-center font-mono tabular-nums" aria-label={String(value)}>
        {digits.map((ch, idx) => {
          const target = Number(ch);
          if (!Number.isFinite(target)) return <span key={idx}>{ch}</span>;
          // Roll downward through a full 0..9 cycle + target digit like an odometer/bike-chain
          const steps = 10 + target;
          return (
            <span
              key={idx}
              className="relative inline-block overflow-hidden h-[1.05em] leading-[1.05em] align-bottom"
            >
              <span
                className="flex flex-col will-change-transform"
                style={{
                  transform: started ? `translateY(-${steps * 1.05}em)` : 'translateY(0em)',
                  transition: `transform ${850 + idx * 180}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                }}
              >
                {Array.from({ length: 20 }, (_, n) => (
                  <span key={n} className="block h-[1.05em] leading-[1.05em]">
                    {n % 10}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
