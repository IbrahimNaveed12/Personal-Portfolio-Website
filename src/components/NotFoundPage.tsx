import { ArrowLeft } from 'lucide-react';

interface NotFoundPageProps {
  onGoHome: () => void;
}

export function NotFoundPage({ onGoHome }: NotFoundPageProps) {
  return (
    <main className="min-h-[100svh] bg-[var(--paper)] text-[var(--ink)] flex items-center justify-center px-safe py-16">
      <div className="max-w-lg w-full border border-[var(--rule-strong)] bg-[var(--band)] p-8 sm:p-10 space-y-6">
        <p className="text-xs sm:text-sm font-code text-[var(--accent)]">404</p>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-[-0.03em] leading-[1.02]">
          Page not found
        </h1>
        <p className="text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed">
          The page you tried to open does not exist or has moved. Return to the main portfolio to
          view projects, experience, education and certifications.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="tactile-btn inline-flex items-center gap-2 h-11 px-5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Back to portfolio</span>
        </button>
      </div>
    </main>
  );
}
