import { Moon, Sun } from 'lucide-react';

interface ThemeToggleProps {
  isDark: boolean;
  onToggle: () => void;
}

export function ThemeToggle({ isDark, onToggle }: ThemeToggleProps) {
  const label = isDark ? 'Switch to light' : 'Switch to dark';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className="tactile-btn inline-flex items-center gap-1.5 sm:gap-2 h-10 px-2.5 sm:px-3.5 text-[11px] min-[400px]:text-xs sm:text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer bg-transparent"
    >
      {isDark ? (
        <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
      ) : (
        <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
      )}
      <span>{label}</span>
    </button>
  );
}
