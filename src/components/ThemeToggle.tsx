import { Moon, Sun } from 'lucide-react';

interface ThemeToggleProps {
  isDark: boolean;
  onToggle: () => void;
}

export function ThemeToggle({ isDark, onToggle }: ThemeToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to day theme' : 'Switch to night theme'}
      title={isDark ? 'Switch to day theme' : 'Switch to night theme'}
      className="tactile-btn inline-flex items-center gap-2 h-10 px-3.5 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer bg-transparent"
    >
      {isDark ? (
        <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
      )}
      <span>{isDark ? 'Day' : 'Night'}</span>
    </button>
  );
}
