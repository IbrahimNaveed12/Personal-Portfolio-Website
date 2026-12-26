export interface ThemePalette {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  rule: string;
  ruleStrong: string;
  accent: string;
  accentHover: string;
  accentInk: string;
  canvasMuted: string;
  headGlow: string;
  headLine: string;
  activeShadow: string;
}

export const THEME_STORAGE_KEY = 'ibrahim-theme';

/**
 * Single source of truth for the black, white, and gold portfolio palette.
 * Used by index.html (via Vite transformIndexHtml), index.css (synced),
 * App.tsx (theme-color meta + CSS vars), and CharacterField.tsx (canvas colors).
 */
export const THEME_PALETTE: Record<'light' | 'dark', ThemePalette> = {
  light: {
    bg: '#FAFAF8',
    surface: '#EEEEEC',
    ink: '#0A0A0A',
    muted: '#55554F',
    rule: 'rgba(10, 10, 10, 0.12)',
    ruleStrong: 'rgba(10, 10, 10, 0.24)',
    accent: '#80610B',
    accentHover: '#694F08',
    accentInk: '#FAFAF8',
    canvasMuted: 'rgba(10, 10, 10, 0.18)',
    headGlow: 'rgba(128, 97, 11, 0.12)',
    headLine: 'rgba(128, 97, 11, 0.32)',
    activeShadow: '0 8px 20px -10px rgba(10, 10, 10, 0.18)',
  },
  dark: {
    bg: '#0A0A0A',
    surface: '#141414',
    ink: '#F5F5F3',
    muted: '#A3A3A0',
    rule: 'rgba(245, 245, 243, 0.12)',
    ruleStrong: 'rgba(245, 245, 243, 0.24)',
    accent: '#D4AF37',
    accentHover: '#E2C156',
    accentInk: '#0A0A0A',
    canvasMuted: 'rgba(245, 245, 243, 0.12)',
    headGlow: 'rgba(212, 175, 55, 0.14)',
    headLine: 'rgba(212, 175, 55, 0.36)',
    activeShadow: '0 10px 24px -10px rgba(212, 175, 55, 0.28)',
  },
};

export function getThemePalette(isDark: boolean): ThemePalette {
  return isDark ? THEME_PALETTE.dark : THEME_PALETTE.light;
}

export function buildThemeCssVarsBlock(palette: ThemePalette): string {
  return [
    `--paper: ${palette.bg};`,
    `--band: ${palette.surface};`,
    `--ink: ${palette.ink};`,
    `--ink-muted: ${palette.muted};`,
    `--rule: ${palette.rule};`,
    `--rule-strong: ${palette.ruleStrong};`,
    `--accent: ${palette.accent};`,
    `--accent-hover: ${palette.accentHover};`,
    `--accent-ink: ${palette.accentInk};`,
    `--highlight: ${palette.accent};`,
    `--highlight-ink: ${palette.accentInk};`,
    `--canvas-ink: ${palette.ink};`,
    `--canvas-muted: ${palette.canvasMuted};`,
    `--canvas-accent: ${palette.accent};`,
    `--canvas-highlight: ${palette.accent};`,
    `--active-shadow: ${palette.activeShadow};`,
  ].join('\n  ');
}

export function applyThemeToDocument(isDark: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const palette = getThemePalette(isDark);
  root.classList.toggle('dark', isDark);

  const meta = document.getElementById('theme-color-meta');
  if (meta) {
    meta.setAttribute('content', palette.bg);
  }
}
