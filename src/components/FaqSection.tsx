import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { FaqItem } from '../data/seed';

interface FaqSectionProps {
  items: FaqItem[];
}

export function FaqSection({ items }: FaqSectionProps) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  const toggle = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="faqs"
      className="relative w-full bg-[var(--paper)] overflow-x-clip scroll-mt-16"
    >
      <div className="max-w-[1360px] mx-auto px-safe py-20 sm:py-24 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          <div className="lg:col-span-4 space-y-3">
            <h2
              className="section-wdth-heading font-display font-extrabold text-[var(--ink)] tracking-[-0.03em] leading-[0.95]"
              style={{
                fontSize: 'clamp(2.2rem, 4.6vw, 3.8rem)',
                fontVariationSettings: "'wdth' 96",
              }}
            >
              FAQs
            </h2>
            <p className="text-sm sm:text-base text-[var(--ink-muted)] max-w-[34ch] leading-relaxed">
              Short answers covering studies, internship experience, tools and availability.
            </p>
          </div>

          <div className="lg:col-span-8 border-t border-[var(--rule-strong)] divide-y divide-[var(--rule)] border-b">
            {items.map((item) => {
              const isOpen = openId === item.id;
              const panelId = `faq-panel-${item.id}`;
              const triggerId = `faq-trigger-${item.id}`;

              return (
                <div key={item.id}>
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggle(item.id)}
                    className="w-full py-5 sm:py-6 flex items-center justify-between gap-6 text-left cursor-pointer group"
                  >
                    <span className="font-display font-bold text-lg sm:text-xl text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors leading-snug">
                      {item.question}
                    </span>
                    <span className="shrink-0 w-9 h-9 border border-[var(--rule-strong)] inline-flex items-center justify-center text-[var(--ink)] group-hover:border-[var(--accent)] group-hover:text-[var(--accent)] transition-colors">
                      {isOpen ? (
                        <Minus className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    data-open={isOpen ? 'true' : 'false'}
                    className="accordion-panel"
                  >
                    <div className="accordion-inner">
                      <p className="pb-6 pr-8 sm:pr-14 text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed max-w-[66ch]">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
