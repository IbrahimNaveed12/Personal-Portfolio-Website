import { useEffect, useRef, useState } from 'react';

interface MarkerHighlightProps {
  children: string;
  /** 'scroll' wipes once when scrolled into view; 'manual' waits for `active` prop (used in Hero). */
  triggerMode?: 'scroll' | 'manual';
  active?: boolean;
  className?: string;
}

/**
 * Editorial marker highlight: solid var(--accent) block wiping left-to-right over 600ms,
 * with a clip-path-synced var(--accent-ink) overlay layer so text contrast switches
 * at the exact wipe edge and screen readers read the word only once.
 */
export function MarkerHighlight({
  children,
  triggerMode = 'scroll',
  active = false,
  className = '',
}: MarkerHighlightProps) {
  const hostRef = useRef<HTMLSpanElement | null>(null);
  const [filled, setFilled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });

  // Respect live reduced-motion changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      setFilled(true);
      return;
    }
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setFilled(true);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Manual trigger mode (Hero wait for intro finish or 300ms delay)
  useEffect(() => {
    if (triggerMode !== 'manual') return;
    if (active) {
      setFilled(true);
    } else if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setFilled(false);
    }
  }, [triggerMode, active]);

  // Scroll-into-view one-shot trigger for section headings
  useEffect(() => {
    if (triggerMode !== 'scroll') return;
    if (filled) return;
    const el = hostRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setFilled(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setFilled(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    io.observe(el);
    return () => io.disconnect();
  }, [triggerMode, filled]);

  return (
    <span
      ref={hostRef}
      className={`relative inline-block max-w-full align-baseline ${className}`.trim()}
    >
      <span className="relative z-[1]">{children}</span>
      <span
        aria-hidden="true"
        className="marker-highlight-fill pointer-events-none select-none absolute -inset-x-[0.07em] -inset-y-[0.02em] px-[0.07em] py-[0.02em] bg-[var(--accent)] text-[var(--accent-ink)] z-[2]"
        style={{
          clipPath: filled ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)',
        }}
      >
        {children}
      </span>
    </span>
  );
}
