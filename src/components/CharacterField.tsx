import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { buildNameGrid, type GlyphCell } from '../lib/characterShapes';

import { getThemePalette } from '../lib/theme';

interface Particle extends GlyphCell {
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  driftDir: number;
}

interface CharacterFieldProps {
  isDark: boolean;
  paused?: boolean;
  onPrintComplete?: () => void;
  scrollProgressRef?: React.MutableRefObject<number>;
  skipTrigger?: number;
}

const SESSION_KEY = 'ibrahim-print-played';
const PRINT_DURATION_MS = 1350;

function getThemeColors(isDark: boolean) {
  const palette = getThemePalette(isDark);
  return {
    ink: palette.ink,
    accent: palette.accent,
    highlight: palette.accent,
    muted: palette.canvasMuted,
    head: palette.accent,
    headGlow: palette.headGlow,
    headLine: palette.headLine,
  };
}

export function CharacterField({
  isDark,
  paused = false,
  onPrintComplete,
  scrollProgressRef,
  skipTrigger = 0,
}: CharacterFieldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);

  const stateRef = useRef<{
    particles: Particle[];
    atlas: Map<string, HTMLCanvasElement>;
    cols: number;
    rows: number;
    cellW: number;
    cellH: number;
    width: number;
    height: number;
    dpr: number;
    maxRow: number;
    minRow: number;
    printProgress: number;
    printActive: boolean;
    printStartTime: number;
    pointerX: number;
    pointerY: number;
    pointerActive: boolean;
    lastPointerTime: number;
    inView: boolean;
    tabVisible: boolean;
    paused: boolean;
    reducedMotion: boolean;
    rafId: number | null;
    lastFrameTime: number;
    lastScrollProgress: number;
    isDark: boolean;
    completedNotified: boolean;
  }>({
    particles: [],
    atlas: new Map(),
    cols: 0,
    rows: 0,
    cellW: 12,
    cellH: 18,
    width: 0,
    height: 0,
    dpr: 1,
    maxRow: 1,
    minRow: 0,
    printProgress: 1,
    printActive: false,
    printStartTime: 0,
    pointerX: -9999,
    pointerY: -9999,
    pointerActive: false,
    lastPointerTime: 0,
    inView: true,
    tabVisible: true,
    paused,
    reducedMotion: false,
    rafId: null,
    lastFrameTime: 0,
    lastScrollProgress: 0,
    isDark,
    completedNotified: false,
  });

  const wakeLoopRef = useRef<() => void>(() => {});
  const paintImmediateRef = useRef<() => void>(() => {});
  const finishPrintRef = useRef<() => void>(() => {});
  const onPrintCompleteRef = useRef(onPrintComplete);
  onPrintCompleteRef.current = onPrintComplete;

  // Handle external skip button trigger
  useEffect(() => {
    if (skipTrigger > 0) {
      finishPrintRef.current();
    }
  }, [skipTrigger]);

  // Pause or resume the canvas render loop cleanly (keeps intro match cuts zero-jank)
  useEffect(() => {
    const s = stateRef.current;
    s.paused = paused;
    if (paused) {
      if (s.rafId !== null) {
        cancelAnimationFrame(s.rafId);
        s.rafId = null;
      }
      return;
    }
    paintImmediateRef.current();
    wakeLoopRef.current();
  }, [paused]);

  // Rebuild glyph bitmap atlas and paint synchronously before View Transition snapshot
  useLayoutEffect(() => {
    const s = stateRef.current;
    s.isDark = isDark;
    if (s.width > 0 && s.height > 0) {
      const colors = getThemeColors(isDark);
      const fontSize = Math.max(8, Math.round(Math.min(s.cellW * 1.32, s.cellH * 0.86)));
      const newAtlas = new Map<string, HTMLCanvasElement>();
      const chars = new Set<string>();
      for (const p of s.particles) {
        chars.add(`${p.tone}|${p.char}`);
      }
      chars.forEach((key) => {
        const [tone, ch] = key.split('|');
        const off = document.createElement('canvas');
        const pad = 2;
        const w = Math.ceil(s.cellW + pad * 2);
        const h = Math.ceil(s.cellH + pad * 2);
        off.width = Math.max(1, Math.round(w * s.dpr));
        off.height = Math.max(1, Math.round(h * s.dpr));
        const octx = off.getContext('2d');
        if (!octx) return;
        octx.scale(s.dpr, s.dpr);
        const weight = tone === 'muted' ? '400' : '500';
        octx.font = `${weight} ${fontSize}px "Martian Mono", ui-monospace, monospace`;
        octx.textAlign = 'center';
        octx.textBaseline = 'middle';
        octx.fillStyle =
          tone === 'accent'
            ? colors.accent
            : tone === 'highlight'
              ? colors.highlight
              : tone === 'muted'
                ? colors.muted
                : colors.ink;
        octx.fillText(ch, w / 2, h / 2 + 0.5);
        newAtlas.set(key, off);
      });
      s.atlas = newAtlas;
      paintImmediateRef.current();
      wakeLoopRef.current();
    }
  }, [isDark]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const s = stateRef.current;
    const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    s.reducedMotion = mqReduce.matches;

    let alreadyPlayed = false;
    try {
      alreadyPlayed = sessionStorage.getItem(SESSION_KEY) === '1';
    } catch {
      alreadyPlayed = false;
    }

    const markPlayed = () => {
      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // Ignore storage errors in restricted contexts
      }
    };

    const buildAtlas = (particles: Particle[], cellW: number, cellH: number, dpr: number) => {
      const colors = getThemeColors(s.isDark);
      const fontSize = Math.max(8, Math.round(Math.min(cellW * 1.32, cellH * 0.86)));
      const map = new Map<string, HTMLCanvasElement>();
      const uniqueKeys = new Set<string>();

      for (const p of particles) {
        uniqueKeys.add(`${p.tone}|${p.char}`);
      }

      uniqueKeys.forEach((key) => {
        const [tone, ch] = key.split('|');
        const off = document.createElement('canvas');
        const pad = 2;
        const w = Math.ceil(cellW + pad * 2);
        const h = Math.ceil(cellH + pad * 2);
        off.width = Math.max(1, Math.round(w * dpr));
        off.height = Math.max(1, Math.round(h * dpr));
        const octx = off.getContext('2d');
        if (!octx) return;
        octx.scale(dpr, dpr);
        const weight = tone === 'muted' ? '400' : '500';
        octx.font = `${weight} ${fontSize}px "Martian Mono", ui-monospace, monospace`;
        octx.textAlign = 'center';
        octx.textBaseline = 'middle';
        octx.fillStyle =
          tone === 'accent'
            ? colors.accent
            : tone === 'highlight'
              ? colors.highlight
              : tone === 'muted'
                ? colors.muted
                : colors.ink;
        octx.fillText(ch, w / 2, h / 2 + 0.5);
        map.set(key, off);
      });
      return map;
    };

    const layoutGrid = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(280, Math.floor(rect.width));
      const height = Math.max(300, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      s.width = width;
      s.height = height;
      s.dpr = dpr;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      // Choose responsive grid density so IBRAHIM / NAVEED fits sharply from 320px to 1920px
      const isNarrow = width < 640;
      const isTablet = width >= 640 && width < 1024;
      const targetCols = isNarrow ? 45 : isTablet ? 60 : Math.min(82, Math.max(66, Math.floor(width / 16)));
      const cellW = width / targetCols;
      const cellH = Math.max(isNarrow ? 11 : 13, Math.min(isNarrow ? 15 : 20, cellW * (isNarrow ? 1.48 : 1.24)));

      // Reserve clean top clearance for the 64px fixed header and lower area for the headline lockup
      const headerClearRows = Math.ceil(72 / cellH);
      const usableNameHeight = isNarrow ? height * 0.46 : height * 0.48;
      const totalRows = Math.max(19, Math.floor(height / cellH));
      const artRows = Math.max(headerClearRows + 16, Math.floor(usableNameHeight / cellH));

      s.cols = targetCols;
      s.rows = totalRows;
      s.cellW = cellW;
      s.cellH = cellH;

      // Generate the printed name centered inside the upper art stage below the header
      const rawCells = buildNameGrid(targetCols, artRows, ['IBRAHIM', 'NAVEED'], headerClearRows);

      // Add very subtle continuation dots in the lower band so it feels like one full-screen continuous sheet
      const extraMuted: GlyphCell[] = [];
      for (let r = artRows; r < totalRows - 1; r++) {
        if (r % 3 !== 1) continue;
        for (let c = 1; c < targetCols - 1; c += 5) {
          extraMuted.push({
            col: c,
            row: r,
            char: '.',
            tone: 'muted',
          });
        }
      }

      const allCells = [...rawCells, ...extraMuted];
      const particles: Particle[] = allCells.map((cell) => {
        const hx = cell.col * cellW + cellW / 2;
        const hy = cell.row * cellH + cellH / 2;
        const driftDir = (cell.col < targetCols / 2 ? -1 : 1) * (0.45 + ((cell.row * 7 + cell.col) % 5) * 0.14);
        return {
          ...cell,
          hx,
          hy,
          x: hx,
          y: hy,
          vx: 0,
          vy: 0,
          driftDir,
        };
      });

      s.particles = particles;
      s.minRow = rawCells.reduce((acc, c) => Math.min(acc, c.row), 0);
      s.maxRow = totalRows - 1;
      s.atlas = buildAtlas(particles, cellW, cellH, dpr);
    };

    const finishPrint = () => {
      s.printProgress = 1;
      s.printActive = false;
      setIsPrinting(false);
      markPlayed();
      if (!s.completedNotified) {
        s.completedNotified = true;
        onPrintCompleteRef.current?.();
      }
      wakeLoop();
    };
    finishPrintRef.current = finishPrint;

    const renderFrame = (now: number) => {
      s.rafId = null;
      if (s.paused || !s.inView || !s.tabVisible) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - (s.lastFrameTime || now)) / 1000));
      s.lastFrameTime = now;

      const colors = getThemeColors(s.isDark);
      const scrollP = s.reducedMotion ? 0 : Math.max(0, Math.min(1, scrollProgressRef?.current ?? 0));
      const scrollChanged = Math.abs(scrollP - s.lastScrollProgress) > 0.0008;
      s.lastScrollProgress = scrollP;

      // Update printing sweep
      let activeRowFloat = s.maxRow + 2;
      if (s.printActive) {
        const elapsed = now - s.printStartTime;
        const linear = Math.min(1, elapsed / PRINT_DURATION_MS);
        // Smooth carriage progression like a fast line printer
        const eased = 1 - Math.pow(1 - linear, 1.35);
        s.printProgress = eased;
        activeRowFloat = s.minRow + eased * (s.maxRow - s.minRow + 2);

        if (linear >= 1) {
          s.printActive = false;
          s.printProgress = 1;
          setIsPrinting(false);
          markPlayed();
          if (!s.completedNotified) {
            s.completedNotified = true;
            onPrintCompleteRef.current?.();
          }
        }
      }

      // Expire pointer scatter cleanly after brief pause
      const pointerFresh = s.pointerActive && now - s.lastPointerTime < 140;
      const scatterRadius = s.width < 640 ? 78 : 112;
      const scatterRadiusSq = scatterRadius * scatterRadius;
      const stiffness = 130;
      const damping = Math.pow(0.0014, dt);

      let anyMoving = false;
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      ctx.clearRect(0, 0, s.width, s.height);

      const pad = 2;
      const drawW = Math.ceil(s.cellW + pad * 2);
      const drawH = Math.ceil(s.cellH + pad * 2);

      // Draw subtle printer carriage bar during active row-by-row print
      if (s.printActive && activeRowFloat <= s.maxRow) {
        const carriageY = Math.floor(activeRowFloat) * s.cellH;
        ctx.fillStyle = colors.headGlow;
        ctx.fillRect(0, carriageY, s.width, s.cellH);
        ctx.fillStyle = colors.headLine;
        ctx.fillRect(0, carriageY + s.cellH - 1, s.width, 1);

        // Moving accent print head indicator gliding across the active row
        const rowFrac = activeRowFloat - Math.floor(activeRowFloat);
        const headX = rowFrac * s.width;
        ctx.fillStyle = colors.head;
        ctx.fillRect(Math.max(0, headX - 6), carriageY + 2, 12, Math.max(4, s.cellH - 4));
      }

      const particles = s.particles;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // Skip unprinted rows during load sequence
        if (s.printActive && p.row > activeRowFloat) continue;

        // Scroll parting offset: subtle sheet-feed dispersion as hero scrolls out
        const targetX = p.hx + scrollP * p.driftDir * (p.tone === 'muted' ? 28 : 95);
        const targetY = p.hy - scrollP * (p.tone === 'muted' ? 18 : 54);

        if (!s.reducedMotion) {
          // Cursor / touch radial scatter
          if (pointerFresh) {
            const dx = p.x - s.pointerX;
            const dy = p.y - s.pointerY;
            const distSq = dx * dx + dy * dy;
            if (distSq < scatterRadiusSq && distSq > 0.01) {
              const dist = Math.sqrt(distSq);
              const force = (1 - dist / scatterRadius) * (p.tone === 'muted' ? 26 : 64);
              const nx = dx / dist;
              const ny = dy / dist;
              p.vx += nx * force;
              p.vy += ny * force;
            }
          }

          // Spring return back to home cell
          const ax = (targetX - p.x) * stiffness;
          const ay = (targetY - p.y) * stiffness;
          p.vx = (p.vx + ax * dt) * damping;
          p.vy = (p.vy + ay * dt) * damping;
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          const distHome = Math.abs(targetX - p.x) + Math.abs(targetY - p.y);
          const speed = Math.abs(p.vx) + Math.abs(p.vy);
          if (distHome > 0.2 || speed > 0.6) {
            anyMoving = true;
          } else {
            p.x = targetX;
            p.y = targetY;
            p.vx = 0;
            p.vy = 0;
          }
        } else {
          p.x = targetX;
          p.y = targetY;
        }

        const sprite = s.atlas.get(`${p.tone}|${p.char}`);
        if (!sprite) continue;

        // Slight fresh-ink alpha fade right as a row prints
        if (s.printActive && activeRowFloat - p.row < 1.2) {
          ctx.globalAlpha = Math.max(0.35, Math.min(1, activeRowFloat - p.row));
        } else if (scrollP > 0.02) {
          ctx.globalAlpha = Math.max(0.18, 1 - scrollP * 0.72);
        } else {
          ctx.globalAlpha = 1;
        }

        ctx.drawImage(sprite, p.x - drawW / 2, p.y - drawH / 2, drawW, drawH);
      }

      ctx.globalAlpha = 1;

      if (s.printActive || anyMoving || pointerFresh || scrollChanged) {
        if (s.rafId === null) {
          s.rafId = requestAnimationFrame(renderFrame);
        }
      }
    };

    const paintStaticOnce = () => {
      if (s.width <= 0 || s.height <= 0) return;
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      ctx.clearRect(0, 0, s.width, s.height);
      const pad = 2;
      const drawW = Math.ceil(s.cellW + pad * 2);
      const drawH = Math.ceil(s.cellH + pad * 2);
      const particles = s.particles;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const sprite = s.atlas.get(`${p.tone}|${p.char}`);
        if (!sprite) continue;
        ctx.drawImage(sprite, p.hx - drawW / 2, p.hy - drawH / 2, drawW, drawH);
      }
    };

    paintImmediateRef.current = () => {
      if (s.paused) {
        paintStaticOnce();
        return;
      }
      if (!s.inView || !s.tabVisible) return;
      renderFrame(performance.now());
    };

    const wakeLoop = () => {
      if (s.paused || !s.inView || !s.tabVisible) return;
      if (s.rafId === null) {
        s.lastFrameTime = performance.now();
        s.rafId = requestAnimationFrame(renderFrame);
      }
    };
    wakeLoopRef.current = wakeLoop;

    // Initial layout
    layoutGrid();

    if (s.reducedMotion || alreadyPlayed || s.paused) {
      s.printProgress = 1;
      s.printActive = false;
      setIsPrinting(false);
      if (s.reducedMotion || alreadyPlayed) {
        s.completedNotified = true;
        onPrintCompleteRef.current?.();
      }
      paintStaticOnce();
    } else {
      s.printProgress = 0;
      s.printActive = true;
      s.printStartTime = performance.now();
      setIsPrinting(true);
      wakeLoop();
    }

    // Rebuild crisp atlas once Google Fonts finish loading
    let fontCancelled = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (fontCancelled) return;
        s.atlas = buildAtlas(s.particles, s.cellW, s.cellH, s.dpr);
        paintImmediateRef.current();
        wakeLoop();
      });
    }

    // Pointer / touch scatter handlers (never blocks vertical scrolling)
    const updatePointer = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      s.pointerX = clientX - rect.left;
      s.pointerY = clientY - rect.top;
      s.pointerActive = true;
      s.lastPointerTime = performance.now();
      wakeLoop();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (s.reducedMotion) return;
      updatePointer(e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (s.printActive) {
        finishPrint();
      }
      if (!s.reducedMotion) {
        updatePointer(e.clientX, e.clientY);
      }
    };

    const onPointerLeave = () => {
      s.pointerActive = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (s.printActive && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) {
        finishPrint();
      }
    };

    // Pause when scrolled off screen
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        s.inView = Boolean(entry?.isIntersecting);
        if (s.inView) {
          wakeLoop();
        } else if (s.rafId !== null) {
          cancelAnimationFrame(s.rafId);
          s.rafId = null;
        }
      },
      { threshold: 0 }
    );
    io.observe(container);

    // Pause when tab is hidden
    const onVisibilityChange = () => {
      s.tabVisible = document.visibilityState !== 'hidden';
      if (s.tabVisible) {
        wakeLoop();
      } else if (s.rafId !== null) {
        cancelAnimationFrame(s.rafId);
        s.rafId = null;
      }
    };

    // Resize observer with debounced relayout
    let resizeTimer: number | null = null;
    const ro = new ResizeObserver(() => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        layoutGrid();
        paintImmediateRef.current();
        wakeLoop();
      }, 90);
    });
    ro.observe(container);

    // React to live scroll updates
    const onScroll = () => {
      if (s.inView) wakeLoop();
    };

    // React to live prefers-reduced-motion changes
    const onReduceChange = (e: MediaQueryListEvent) => {
      s.reducedMotion = e.matches;
      if (e.matches && s.printActive) {
        finishPrint();
      }
      wakeLoop();
    };

    container.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('pointerdown', onPointerDown, { passive: true });
    container.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    mqReduce.addEventListener('change', onReduceChange);

    return () => {
      fontCancelled = true;
      if (resizeTimer) window.clearTimeout(resizeTimer);
      if (s.rafId !== null) cancelAnimationFrame(s.rafId);
      io.disconnect();
      ro.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      mqReduce.removeEventListener('change', onReduceChange);
    };
  }, [scrollProgressRef]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full overflow-hidden touch-pan-y select-none"
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      {isPrinting && (
        <span className="sr-only">Printing Muhammad Ibrahim Naveed character art</span>
      )}
    </div>
  );
}
