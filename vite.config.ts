import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {
  THEME_PALETTE,
  THEME_STORAGE_KEY,
  buildThemeCssVarsBlock,
} from './src/lib/theme.ts';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'inject-theme-palette',
        transformIndexHtml: {
          order: 'pre',
          handler(html) {
            const css = `:root {\n  ${buildThemeCssVarsBlock(THEME_PALETTE.light)}\n}\n.dark {\n  ${buildThemeCssVarsBlock(THEME_PALETTE.dark)}\n}`;
            const prePaint = `(function () {
        try {
          var saved = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
          var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
          var isDark = saved === 'dark' || (saved !== 'light' && prefersDark);
          var meta = document.getElementById('theme-color-meta');
          if (isDark) {
            document.documentElement.classList.add('dark');
            if (meta) meta.setAttribute('content', ${JSON.stringify(THEME_PALETTE.dark.bg)});
          } else {
            document.documentElement.classList.remove('dark');
            if (meta) meta.setAttribute('content', ${JSON.stringify(THEME_PALETTE.light.bg)});
          }
        } catch (e) {}
      })();`;
            return html
              .replace(
                '<meta name="theme-color" content="#FAFAF8" id="theme-color-meta" />',
                `<meta name="theme-color" content="${THEME_PALETTE.light.bg}" id="theme-color-meta" />`
              )
              .replace('__THEME_TOKENS__', css)
              .replace('/*__THEME_TOKENS__*/', css)
              .replace('/*__THEME_PREPAINT__*/', prePaint);
          },
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
