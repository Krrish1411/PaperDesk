import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface PillRect {
  left: number;
  top: number;
  width: number;
  height: number;
  ready: boolean;
}

export function useSlidingPill(activeKey: string, triggerKey?: string | number | boolean) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Map<string, HTMLElement | null>>(new Map());
  const [rect, setRect] = useState<PillRect>({ left: 0, top: 0, width: 0, height: 0, ready: false });
  const [reducedMotion, setReducedMotion] = useState(false);

  const registerItem = useCallback((key: string) => {
    return (el: HTMLElement | null) => {
      if (el) {
        itemRefs.current.set(key, el);
      } else {
        itemRefs.current.delete(key);
      }
    };
  }, []);

  const measure = useCallback(() => {
    const container = containerRef.current;
    const activeEl = itemRefs.current.get(activeKey);
    if (!container || !activeEl) {
      setRect((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    let left: number;
    let top: number;
    const width = activeEl.offsetWidth;
    const height = activeEl.offsetHeight;

    if (activeEl.offsetParent === container) {
      left = activeEl.offsetLeft;
      top = activeEl.offsetTop;
    } else {
      const cRect = container.getBoundingClientRect();
      const aRect = activeEl.getBoundingClientRect();
      left = aRect.left - cRect.left + container.scrollLeft;
      top = aRect.top - cRect.top + container.scrollTop;
    }

    setRect((prev) => {
      if (
        prev.ready &&
        Math.abs(prev.left - left) < 0.5 &&
        Math.abs(prev.top - top) < 0.5 &&
        Math.abs(prev.width - width) < 0.5 &&
        Math.abs(prev.height - height) < 0.5
      ) {
        return prev;
      }
      return { left, top, width, height, ready: width > 0 && height > 0 };
    });
  }, [activeKey]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useIsomorphicLayoutEffect(() => {
    measure();
  }, [measure, triggerKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const container = containerRef.current;
    const activeEl = itemRefs.current.get(activeKey);
    const onResize = () => measure();
    window.addEventListener('resize', onResize);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measure());
      if (container) ro.observe(container);
      if (activeEl) ro.observe(activeEl);
    }

    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, [activeKey, measure, triggerKey]);

  const pillStyle: CSSProperties = {
    position: 'absolute',
    left: 0,
    top: 0,
    transform: `translate3d(${rect.left}px, ${rect.top}px, 0)`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    opacity: rect.ready ? 1 : 0,
    pointerEvents: 'none',
    transition: reducedMotion
      ? 'none'
      : 'transform 200ms cubic-bezier(0.77, 0, 0.175, 1), width 200ms cubic-bezier(0.77, 0, 0.175, 1), height 200ms cubic-bezier(0.77, 0, 0.175, 1), opacity 120ms ease',
  };

  return { containerRef, registerItem, pillStyle, remeasure: measure };
}
