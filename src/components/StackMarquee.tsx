import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

interface StackMarqueeProps {
  items: string[];
  surface?: 'paper' | 'band';
}

/**
 * Single-row continuous marquee whose speed and direction respond to scroll velocity.
 * Zero skill bars, zero percentages. Falls back to static wrapped text for reduced motion.
 */
export function StackMarquee({ items, surface = 'band' }: StackMarqueeProps) {
  const sectionBg = surface === 'band' ? 'bg-[var(--band)] band-ledger' : 'bg-[var(--paper)]';
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const groupRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const track = trackRef.current;
    const group = groupRef.current;
    if (!track || !group) return;

    let offset = 0;
    let direction = -1; // -1 moves left by default
    let velocityBoost = 0;
    let singleWidth = group.getBoundingClientRect().width || 1200;

    const ro = new ResizeObserver(() => {
      singleWidth = group.getBoundingClientRect().width || singleWidth;
    });
    ro.observe(group);

    const velocityTrigger = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        const v = self.getVelocity();
        if (Math.abs(v) > 25) {
          direction = v > 0 ? -1 : 1;
          velocityBoost = Math.min(280, Math.abs(v) * 0.14);
        }
      },
    });

    const tick = (_time: number, deltaMs: number) => {
      const dt = Math.min(0.05, deltaMs / 1000);
      if (!pausedRef.current) {
        const baseSpeed = 48;
        const speed = baseSpeed + velocityBoost;
        offset += direction * speed * dt;
        if (offset <= -singleWidth) offset += singleWidth;
        if (offset > 0) offset -= singleWidth;
        track.style.transform = `translate3d(${offset.toFixed(1)}px, 0, 0)`;
      }
      velocityBoost *= Math.pow(0.04, dt);
    };

    gsap.ticker.add(tick);

    return () => {
      gsap.ticker.remove(tick);
      velocityTrigger.kill();
      ro.disconnect();
    };
  }, [reducedMotion, items.length]);

  return (
    <section
      id="stack"
      ref={sectionRef}
      className={`relative w-full ${sectionBg} overflow-x-clip scroll-mt-16`}
    >
      <div className="max-w-[1360px] mx-auto px-safe pt-20 sm:pt-24 pb-8 sm:pb-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <h2
            className="section-wdth-heading font-display font-extrabold text-[var(--ink)] tracking-[-0.03em] leading-[0.95]"
            style={{
              fontSize: 'clamp(2.2rem, 4.8vw, 4rem)',
              fontVariationSettings: "'wdth' 96",
            }}
          >
            Stack
          </h2>
          <p className="text-sm text-[var(--ink-muted)]">
            Languages, frameworks, databases and tools I ship with.
          </p>
        </div>
      </div>

      <div
        className="w-full border-t border-b border-[var(--rule-strong)] py-7 sm:py-9 overflow-hidden"
        onMouseEnter={() => {
          pausedRef.current = true;
        }}
        onMouseLeave={() => {
          pausedRef.current = false;
        }}
      >
        {reducedMotion ? (
          <div className="max-w-[1360px] mx-auto px-safe flex flex-wrap gap-x-4 gap-y-2 text-lg sm:text-xl font-medium text-[var(--ink)]">
            {items.map((item, idx) => (
              <span key={item} className="inline-flex items-center gap-4">
                <span>{item}</span>
                {idx < items.length - 1 && (
                  <span aria-hidden="true" className="text-[var(--accent)]">
                    ·
                  </span>
                )}
              </span>
            ))}
          </div>
        ) : (
          <div ref={trackRef} className="stack-marquee-track select-none">
            <div ref={groupRef} className="flex items-center shrink-0">
              {items.map((item) => (
                <span
                  key={`a-${item}`}
                  className="inline-flex items-center font-display font-bold text-2xl sm:text-3xl lg:text-4xl tracking-[-0.02em] text-[var(--ink)] whitespace-nowrap"
                >
                  <span className="px-4 sm:px-6">{item}</span>
                  <span aria-hidden="true" className="text-[var(--accent)]">
                    ·
                  </span>
                </span>
              ))}
            </div>
            <div aria-hidden="true" className="flex items-center shrink-0">
              {items.map((item) => (
                <span
                  key={`b-${item}`}
                  className="inline-flex items-center font-display font-bold text-2xl sm:text-3xl lg:text-4xl tracking-[-0.02em] text-[var(--ink)] whitespace-nowrap"
                >
                  <span className="px-4 sm:px-6">{item}</span>
                  <span aria-hidden="true" className="text-[var(--accent)]">
                    ·
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="pb-16 sm:pb-20" />
    </section>
  );
}
