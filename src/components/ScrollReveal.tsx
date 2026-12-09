import { useEffect, useRef, useState } from 'react';

interface ScrollRevealProps {
  children: React.ReactNode;
  direction?: 'up' | 'left' | 'right';
  delayMs?: number;
  className?: string;
}

/**
 * Scroll-linked reveal wrapper: smoothly slides/fades content IN when entering
 * the viewport and gently fades/slides OUT when scrolled out.
 */
export function ScrollReveal({
  children,
  direction = 'up',
  delayMs = 0,
  className = '',
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -30px 0px' },
    );

    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-state={visible ? 'visible' : 'hidden'}
      data-dir={direction}
      style={{ transitionDelay: visible ? `${delayMs}ms` : '0ms' }}
      className={`scroll-reveal ${className}`}
    >
      {children}
    </div>
  );
}
