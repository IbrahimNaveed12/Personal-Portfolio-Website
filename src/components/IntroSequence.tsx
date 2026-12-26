import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Volume2, VolumeX } from 'lucide-react';
import { Signature } from './Signature';
import {
  playIntroSting,
  playVoiceSegment,
  preloadIntroAudio,
  setIntroAudioMuted,
  stopAllIntroAudio,
  unlockIntroAudio,
  VOICE_PART_A_END,
  VOICE_PART_A_START,
  VOICE_PART_B_START,
  type IntroAudioSession,
} from '../lib/introAudio';
import { getThemePalette } from '../lib/theme';

interface IntroSequenceProps {
  active: boolean;
  isDark: boolean;
  audioSessionRef: React.MutableRefObject<IntroAudioSession>;
  muted: boolean;
  onToggleMute: () => void;
  onRevealStart: () => void;
  onRevealEnd: () => void;
  onFinish: (skipped: boolean, withSound: boolean) => void;
}

interface MatchCutFrame {
  before: string;
  anchor: string;
  after: string;
  className: string;
  wdth?: number;
}

const MATCH_CUTS: MatchCutFrame[] = [
  {
    before: 'BUILDE',
    anchor: 'R',
    after: '',
    className: 'font-display font-black uppercase tracking-[-0.04em]',
    wdth: 72,
  },
  {
    before: 'DEVELOPE',
    anchor: 'R',
    after: '',
    className: 'font-code font-medium uppercase tracking-[0.04em]',
  },
  {
    before: 'IB',
    anchor: 'R',
    after: 'AHIM',
    className: 'font-display font-extrabold uppercase tracking-[-0.02em]',
    wdth: 100,
  },
];

// Single GSAP timeline cues (seconds):
// 0.0 -> 1.4: name slam + Web Audio sting
// 1.4 -> 4.8: signature writes under name (2.4s write + 1.0s rest) while Part A plays (1.05-4.15s)
// 4.8 -> 5.2: soft crossfade from name + signature into match cut
// 5.2 -> 8.2: match cuts BUILDER (1.0s), DEVELOPER (1.0s), IBRAHIM (1.0s) with R locked
// 8.2 -> 10.0: pre-rendered destination-out cut-out reveal (1.8s, power3.inOut, no fade/pop)
// 10.0 -> 10.4: hero settles with header signature already drawn; hero canvas unpauses at 10.0s
// 10.4+: hero live and Part B plays over it
const SIG_DRAW_SEC = 2.4;
const SIG_DURATION_SCALE = SIG_DRAW_SEC / 3.99;
const MAX_SAFETY_MS = 16000;

interface MatchCutLayout {
  anchorCenterX: number;
  fontSizes: [number, number, number];
  wdths: [number | undefined, number | undefined, number | undefined];
  tightTrackingIbrahim: boolean;
}

interface CutoutRevealMetrics {
  originXPct: number;
  originYPct: number;
  finalScale: number;
  openRadiusCss: number;
}

interface ProbeTriple {
  before: HTMLSpanElement | null;
  anchor: HTMLSpanElement | null;
  after: HTMLSpanElement | null;
}

/**
 * Draws the solid `--paper` layer with `destination-out` "IBRAHIM" letters and runs a
 * 2-pass Chamfer Euclidean distance transform on the rendered alpha channel to locate
 * the widest transparent stroke opening near center, plus the exact scale required so
 * that opening covers every corner of the viewport.
 */
function buildCutoutRevealCanvas(
  canvas: HTMLCanvasElement,
  w: number,
  h: number,
  isDark: boolean
): CutoutRevealMetrics {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { originXPct: 50, originYPct: 50, finalScale: 68, openRadiusCss: 10 };
  }

  const palette = getThemePalette(isDark);
  const targetWordW = w < 768 ? w * 0.86 : w * 0.78;
  let cutFontSize = Math.max(44, Math.min(h * 0.34, w * 0.25));

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = `900 ${cutFontSize}px "Anybody", system-ui, -apple-system, sans-serif`;
  const initialMeasure = ctx.measureText('IBRAHIM').width;
  if (initialMeasure > 0) {
    cutFontSize = Math.max(40, Math.min(h * 0.36, cutFontSize * (targetWordW / initialMeasure)));
  }

  ctx.clearRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, w, h);

  // Punch transparent "IBRAHIM" letters directly onto the cutout mask
  ctx.globalCompositeOperation = 'destination-out';
  ctx.font = `900 ${cutFontSize}px "Anybody", system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000000';
  ctx.fillText('IBRAHIM', w / 2, h / 2);

  const wordSpanW = Math.min(w * 0.94, ctx.measureText('IBRAHIM').width || targetWordW);
  ctx.globalCompositeOperation = 'source-over';

  const scanW = Math.max(24, Math.min(canvas.width, Math.ceil(wordSpanW * 0.56 * dpr)));
  const scanH = Math.max(24, Math.min(canvas.height, Math.ceil(cutFontSize * 1.15 * dpr)));
  const scanX0 = Math.max(0, Math.floor((canvas.width - scanW) / 2));
  const scanY0 = Math.max(0, Math.floor((canvas.height - scanH) / 2));

  try {
    const data = ctx.getImageData(scanX0, scanY0, scanW, scanH).data;
    const totalPx = scanW * scanH;
    const dt = new Float32Array(totalPx);

    for (let y = 0; y < scanH; y++) {
      const row = y * scanW;
      const borderY = y === 0 || y === scanH - 1;
      for (let x = 0; x < scanW; x++) {
        const idx = row + x;
        const isBorder = borderY || x === 0 || x === scanW - 1;
        dt[idx] = !isBorder && data[idx * 4 + 3] === 0 ? 1e5 : 0;
      }
    }

    const SQRT2 = 1.41421356;
    for (let y = 0; y < scanH; y++) {
      const row = y * scanW;
      for (let x = 0; x < scanW; x++) {
        const idx = row + x;
        let v = dt[idx];
        if (v === 0) continue;
        if (x > 0) v = Math.min(v, dt[idx - 1] + 1);
        if (y > 0) {
          v = Math.min(v, dt[idx - scanW] + 1);
          if (x > 0) v = Math.min(v, dt[idx - scanW - 1] + SQRT2);
          if (x < scanW - 1) v = Math.min(v, dt[idx - scanW + 1] + SQRT2);
        }
        dt[idx] = v;
      }
    }

    let bestIdx = -1;
    let bestRadius = 0;
    let bestCenterScore = Infinity;
    const midX = scanW / 2;
    const midY = scanH / 2;

    for (let y = scanH - 1; y >= 0; y--) {
      const row = y * scanW;
      for (let x = scanW - 1; x >= 0; x--) {
        const idx = row + x;
        if (x === 0 || y === 0 || x === scanW - 1 || y === scanH - 1) continue;
        let v = dt[idx];
        if (v === 0) continue;
        v = Math.min(
          v,
          dt[idx + 1] + 1,
          dt[idx + scanW] + 1,
          dt[idx + scanW + 1] + SQRT2,
          dt[idx + scanW - 1] + SQRT2
        );
        dt[idx] = v;

        const distSq = (x - midX) * (x - midX) + (y - midY) * (y - midY);
        if (v > bestRadius + 0.5 || (Math.abs(v - bestRadius) <= 0.5 && distSq < bestCenterScore)) {
          bestRadius = v;
          bestCenterScore = distSq;
          bestIdx = idx;
        }
      }
    }

    if (bestIdx >= 0 && bestRadius >= 2) {
      const bx = bestIdx % scanW;
      const by = Math.floor(bestIdx / scanW);
      const ox = (scanX0 + bx + 0.5) / dpr;
      const oy = (scanY0 + by + 0.5) / dpr;
      const openRadiusCss = Math.max(2, (bestRadius - 1.5) / dpr);
      const dMax = Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy));
      const finalScale = Math.max(24, Math.min(180, Math.ceil((dMax / openRadiusCss) * 1.15)));
      return {
        originXPct: (ox / w) * 100,
        originYPct: (oy / h) * 100,
        finalScale,
        openRadiusCss,
      };
    }
  } catch {
    // Fallback metrics below if pixel readback is blocked
  }

  return { originXPct: 50, originYPct: 50, finalScale: 72, openRadiusCss: 10 };
}

export function IntroSequence({
  active,
  isDark,
  audioSessionRef,
  muted,
  onToggleMute,
  onRevealStart,
  onRevealEnd,
  onFinish,
}: IntroSequenceProps) {
  const [stage, setStage] = useState<'gate' | 'playing' | 'settling'>('gate');
  const [assetsReady, setAssetsReady] = useState(false);
  const [fontRefreshTick, setFontRefreshTick] = useState(0);
  const [sigPlaying, setSigPlaying] = useState(false);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [matchLayout, setMatchLayout] = useState<MatchCutLayout>(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const isPhone = w < 768;
    const devW = w * (isPhone ? 0.88 : 0.75);
    const fs1 = devW / 6.05;
    const devLeft = Math.max(6, w * (isPhone ? 0.02 : 0.04));
    const anchorCenterX = devLeft + devW * (8.5 / 9);
    return {
      anchorCenterX,
      fontSizes: [fs1 * (isPhone ? 1.12 : 0.96), fs1, isPhone ? Math.max(24, fs1 * 0.56) : fs1 * 0.72],
      wdths: [72, undefined, isPhone ? 54 : 88],
      tightTrackingIbrahim: isPhone,
    };
  });

  const slamLayerRef = useRef<HTMLDivElement | null>(null);
  const slamInnerRef = useRef<HTMLDivElement | null>(null);
  const slamTextRef = useRef<HTMLDivElement | null>(null);
  const sigSlotRef = useRef<HTMLDivElement | null>(null);
  const cutStageRef = useRef<HTMLDivElement | null>(null);
  const cutWordRefs = useRef<(HTMLDivElement | null)[]>([]);
  const probeRefs = useRef<[ProbeTriple, ProbeTriple, ProbeTriple]>([
    { before: null, anchor: null, after: null },
    { before: null, anchor: null, after: null },
    { before: null, anchor: null, after: null },
  ]);
  const cutoutLayerRef = useRef<HTMLDivElement | null>(null);
  const cutoutCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const revealMetricsRef = useRef<CutoutRevealMetrics>({
    originXPct: 50,
    originYPct: 50,
    finalScale: 72,
    openRadiusCss: 10,
  });

  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const mutedRef = useRef(muted);
  const withSoundRef = useRef(false);
  const finishedRef = useRef(false);

  const onRevealStartRef = useRef(onRevealStart);
  const onRevealEndRef = useRef(onRevealEnd);
  const onFinishRef = useRef(onFinish);
  onRevealStartRef.current = onRevealStart;
  onRevealEndRef.current = onRevealEnd;
  onFinishRef.current = onFinish;
  mutedRef.current = muted;

  // Sync mute live
  useEffect(() => {
    setIntroAudioMuted(audioSessionRef.current, muted);
  }, [audioSessionRef, muted]);

  // Track viewport size cleanly for responsive match cuts and cutout canvas
  useEffect(() => {
    if (!active) return;
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    onResize();
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [active]);

  // Preload exact display/mono fonts + /audio/voice.wav before enabling Enter buttons
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    setAssetsReady(false);

    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled) setAssetsReady(true);
    }, 2600);

    const loadFonts = async () => {
      try {
        if (document.fonts && typeof document.fonts.load === 'function') {
          await Promise.all([
            document.fonts.load("900 48px 'Anybody'"),
            document.fonts.load("800 48px 'Anybody'"),
            document.fonts.load("500 48px 'Martian Mono'"),
            document.fonts.ready,
          ]);
        }
      } catch {
        // Proceed with fallback fonts if stylesheet blocked
      }
    };

    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) setFontRefreshTick((n) => n + 1);
      });
    }

    Promise.all([loadFonts(), preloadIntroAudio(audioSessionRef.current)]).finally(() => {
      if (!cancelled) {
        window.clearTimeout(fallbackTimer);
        setAssetsReady(true);
      }
    });

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, [active, audioSessionRef]);

  // Measure real font metrics at 100px to size longest word (DEVELOPER) to 75% desktop / 88% phone
  // while keeping 'R' pixel-locked at the exact same screen coordinate across all 3 match cuts.
  useLayoutEffect(() => {
    if (!active) return;
    const w = Math.max(280, viewport.w);
    const h = Math.max(320, viewport.h);
    const isPhone = w < 768;

    const triples = probeRefs.current;
    if (
      !triples[0].anchor ||
      !triples[1].before ||
      !triples[1].anchor ||
      !triples[2].before ||
      !triples[2].anchor ||
      !triples[2].after
    ) {
      return;
    }

    const measure = (p: ProbeTriple) => {
      const kb = (p.before?.getBoundingClientRect().width ?? 0) / 100;
      const ka = Math.max(0.25, (p.anchor?.getBoundingClientRect().width ?? 50) / 100);
      const kf = (p.after?.getBoundingClientRect().width ?? 0) / 100;
      return { kb, ka, kf, kt: kb + ka + kf };
    };

    const m0 = measure(triples[0]);
    const m1 = measure(triples[1]);
    const m2 = measure(triples[2]);

    const targetDevW = w * (isPhone ? 0.88 : 0.75);
    const fs1 = Math.min(h * 0.34, targetDevW / Math.max(1, m1.kt));
    const devW = fs1 * m1.kt;

    const leftMargin = Math.max(6, w * (isPhone ? 0.018 : 0.038));
    const rightMargin = Math.max(6, w * (isPhone ? 0.018 : 0.028));
    const anchorCenterX = leftMargin + fs1 * (m1.kb + m1.ka / 2);
    const availLeft = Math.max(40, anchorCenterX - leftMargin);
    const availRight = Math.max(28, w - rightMargin - anchorCenterX);

    // Ensure right edge of DEVELOPER itself stays within viewport too
    const clampedRightFromAnchor = Math.min(availRight, w - rightMargin - anchorCenterX);

    // BUILDER fits cleanly left of locked R
    const fs0 = Math.max(
      18,
      Math.min(
        fs1 * (isPhone ? 1.12 : 0.96),
        h * 0.34,
        availLeft / Math.max(0.5, m0.kb + m0.ka / 2),
        (w - rightMargin - anchorCenterX) / Math.max(0.25, m0.ka / 2 + m0.kf)
      )
    );

    // IBRAHIM fits cleanly with R locked in place and AHIM unclipped on the right
    const fs2 = Math.max(
      18,
      Math.min(
        fs1 * (isPhone ? 0.9 : 0.82),
        h * 0.34,
        availLeft / Math.max(0.5, m2.kb + m2.ka / 2),
        clampedRightFromAnchor / Math.max(0.5, m2.ka / 2 + m2.kf)
      )
    );

    // Keep anchorCenterX valid even when devW + leftMargin is slightly past rightMargin edge
    const safeAnchorX = Math.min(anchorCenterX, w - rightMargin - (fs1 * m1.ka) / 2);
    const finalAnchorX = devW > 0 ? safeAnchorX : w * 0.8;

    setMatchLayout({
      anchorCenterX: finalAnchorX,
      fontSizes: [fs0, fs1, fs2],
      wdths: [72, undefined, isPhone ? 54 : 88],
      tightTrackingIbrahim: isPhone,
    });
  }, [active, viewport.w, viewport.h, assetsReady, fontRefreshTick]);

  // Pre-render cutout canvas and compute exact transparent-stroke origin + final scale
  useLayoutEffect(() => {
    if (!active) return;
    const canvas = cutoutCanvasRef.current;
    if (!canvas) return;
    const w = Math.max(280, viewport.w);
    const h = Math.max(320, viewport.h);

    const metrics = buildCutoutRevealCanvas(canvas, w, h, isDark);
    revealMetricsRef.current = metrics;

    if (cutoutLayerRef.current) {
      cutoutLayerRef.current.style.transformOrigin = `${metrics.originXPct.toFixed(3)}% ${metrics.originYPct.toFixed(3)}%`;
    }
  }, [active, viewport.w, viewport.h, isDark, assetsReady, fontRefreshTick]);

  const cleanupTimeline = () => {
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (tlRef.current) {
      tlRef.current.kill();
      tlRef.current = null;
    }
  };

  const handleSkip = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    cleanupTimeline();
    stopAllIntroAudio(audioSessionRef.current);
    document.body.style.overflow = '';
    onFinishRef.current(true, withSoundRef.current);
  };

  const completeNormally = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    cleanupTimeline();
    document.body.style.overflow = '';
    onFinishRef.current(false, withSoundRef.current);
  };

  // Reset cleanly whenever intro activates (first load or Replay intro)
  useEffect(() => {
    if (!active) {
      cleanupTimeline();
      return;
    }

    finishedRef.current = false;
    withSoundRef.current = false;
    setStage('gate');
    setSigPlaying(false);
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleSkip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      cleanupTimeline();
      document.body.style.overflow = '';
    };
  }, [active]);

  const beginSequence = (withSound: boolean) => {
    if (finishedRef.current) return;
    cleanupTimeline();
    withSoundRef.current = withSound;

    // Unlock Web Audio + HTMLAudioElement inside user gesture
    if (withSound) {
      unlockIntroAudio(audioSessionRef.current, mutedRef.current);
    }

    setStage('playing');
    setSigPlaying(false);

    // Hard 16-second safety limit guarantee
    safetyTimerRef.current = window.setTimeout(completeNormally, MAX_SAFETY_MS);

    if (withSound) {
      playIntroSting(audioSessionRef.current, mutedRef.current);
    }

    const slamLayer = slamLayerRef.current;
    const slamInner = slamInnerRef.current;
    const slamText = slamTextRef.current;
    const sigSlot = sigSlotRef.current;
    const cutStage = cutStageRef.current;
    const cutoutLayer = cutoutLayerRef.current;
    const cutWords = cutWordRefs.current;

    const { originXPct, originYPct, finalScale } = revealMetricsRef.current;
    const originStr = `${originXPct.toFixed(3)}% ${originYPct.toFixed(3)}%`;

    const tl = gsap.timeline({
      onComplete: completeNormally,
    });
    tlRef.current = tl;

    // Reset all animated layer transforms/opacity before building cues
    tl.set(slamLayer, { autoAlpha: 1 }, 0);
    tl.set(slamInner, { opacity: 1 }, 0);
    tl.set(slamText, { opacity: 0, scale: 1.24, fontVariationSettings: "'wdth' 55" }, 0);
    tl.set(sigSlot, { opacity: 0 }, 0);
    tl.set(cutStage, { autoAlpha: 0 }, 0);
    cutWords.forEach((wordEl) => {
      if (wordEl) tl.set(wordEl, { opacity: 0 }, 0);
    });
    tl.set(
      cutoutLayer,
      { autoAlpha: 0, scale: 1, opacity: 1, transformOrigin: originStr },
      0
    );

    // 0.0 - 1.4s: "IBRAHEEEMMM" slams in & widens
    tl.to(slamText, { opacity: 1, scale: 1, duration: 0.28, ease: 'power3.out' }, 0);
    tl.to(
      slamText,
      { fontVariationSettings: "'wdth' 145", duration: 1.25, ease: 'power3.out' },
      0
    );

    // 1.4 - 4.8s: Signature writes under name (2.4s write + 1.0s rest) + Part A plays (1.05-4.15s)
    tl.call(
      () => {
        if (finishedRef.current) return;
        setSigPlaying(true);
        if (withSound) {
          playVoiceSegment(audioSessionRef.current, {
            start: VOICE_PART_A_START,
            end: VOICE_PART_A_END,
            parkAfterSec: VOICE_PART_B_START,
            muted: mutedRef.current,
          });
        }
      },
      [],
      1.4
    );
    tl.to(sigSlot, { opacity: 1, duration: 0.16, ease: 'power1.out' }, 1.4);

    // 4.8 - 5.2s: Clean fade out of name + signature, then fade in BUILDER (no overlap ghosting)
    tl.to(slamInner, { opacity: 0, duration: 0.18, ease: 'power2.in' }, 4.8);
    if (cutWords[0]) {
      tl.set(cutWords[0], { opacity: 1 }, 5.02);
    }
    tl.to(cutStage, { autoAlpha: 1, duration: 0.18, ease: 'power2.out' }, 5.02);
    // Hide slamLayer as soon as cutStage is opaque so slamLayer never sits behind cutoutLayer
    tl.set(slamLayer, { autoAlpha: 0 }, 5.2);

    // 5.2 - 8.2s: Hard match cuts (1.0s each -> BUILDER 5.2-6.2, DEVELOPER 6.2-7.2, IBRAHIM 7.2-8.2)
    if (cutWords[0] && cutWords[1]) {
      tl.set(cutWords[0], { opacity: 0 }, 6.2);
      tl.set(cutWords[1], { opacity: 1 }, 6.2);
    }
    if (cutWords[1] && cutWords[2]) {
      tl.set(cutWords[1], { opacity: 0 }, 7.2);
      tl.set(cutWords[2], { opacity: 1 }, 7.2);
    }

    // 8.2 - 10.0s: Cut-out reveal (1.8s, power3.inOut, zero fade to black, zero pop)
    // cutoutLayer is the ONLY opaque layer during reveal, with live Hero visible immediately inside IBRAHIM.
    tl.call(
      () => {
        if (!finishedRef.current) onRevealStartRef.current();
      },
      [],
      8.2
    );
    tl.set(slamLayer, { autoAlpha: 0 }, 8.2);
    tl.set(cutStage, { autoAlpha: 0 }, 8.2);
    tl.set(
      cutoutLayer,
      {
        autoAlpha: 1,
        scale: 1,
        opacity: 1,
        transformOrigin: originStr,
        force3D: true,
      },
      8.2
    );
    tl.to(
      cutoutLayer,
      {
        scale: finalScale,
        duration: 1.8,
        ease: 'power3.inOut',
        transformOrigin: originStr,
        force3D: true,
      },
      8.2
    );
    // At 10.0s the transparent opening already covers all 4 viewport corners, so hiding leaves zero pop
    tl.set(cutoutLayer, { autoAlpha: 0 }, 10.0);

    // 10.0 - 10.4s: Hero settles, character canvas resumes at reveal end (10.0s), Part B follows at 10.4s
    tl.call(
      () => {
        if (finishedRef.current) return;
        document.body.style.overflow = '';
        setStage('settling');
        onRevealEndRef.current();
      },
      [],
      10.0
    );
    tl.to({}, { duration: 0.4 }, 10.0);
  };

  if (!active) return null;

  return (
    <div
      role={stage === 'settling' ? undefined : 'dialog'}
      aria-modal={stage === 'settling' ? undefined : true}
      aria-label="Portfolio introduction"
      className={`fixed inset-0 z-[70] select-none overflow-hidden ${
        stage === 'settling' ? 'pointer-events-none' : ''
      }`}
    >
      {/* Hidden 100px typography probe used to compute exact viewport-fitted sizes + R lock */}
      <div
        aria-hidden="true"
        className="fixed left-0 top-0 pointer-events-none opacity-0 invisible whitespace-nowrap leading-none"
        style={{ fontSize: '100px', lineHeight: 1 }}
      >
        {MATCH_CUTS.map((cut, i) => {
          const isIbrahim = Boolean(cut.after);
          const wdthVal = isIbrahim ? (viewport.w < 768 ? 54 : 88) : cut.wdth;
          return (
            <div
              key={`probe-${cut.before}${cut.anchor}${cut.after}`}
              className={cut.className}
              style={{
                fontSize: '100px',
                lineHeight: 1,
                ...(typeof wdthVal === 'number' ? { fontVariationSettings: `'wdth' ${wdthVal}` } : {}),
                ...(isIbrahim && viewport.w < 768 ? { letterSpacing: '-0.04em' } : {}),
              }}
            >
              <span ref={(el) => { probeRefs.current[i].before = el; }}>{cut.before}</span>
              <span ref={(el) => { probeRefs.current[i].anchor = el; }}>{cut.anchor}</span>
              <span ref={(el) => { probeRefs.current[i].after = el; }}>{cut.after}</span>
            </div>
          );
        })}
      </div>

      {/* Persistent Mute & Skip controls visible throughout */}
      <div className="fixed top-0 inset-x-0 z-[90] h-14 sm:h-16 px-safe flex items-center justify-between gap-2 pointer-events-none">
        <span className="text-[11px] sm:text-xs font-code uppercase tracking-[0.14em] text-[var(--ink-muted)] pointer-events-none">
          {stage === 'gate' ? 'Muhammad Ibrahim Naveed' : ''}
        </span>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute intro audio' : 'Mute intro audio'}
            title={muted ? 'Unmute' : 'Mute'}
            className="tactile-btn inline-flex items-center gap-1.5 h-10 px-3 text-xs sm:text-sm font-medium border border-[var(--rule-strong)] bg-[var(--paper)]/90 text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
            )}
            <span>{muted ? 'Muted' : 'Mute'}</span>
          </button>

          <button
            type="button"
            onClick={handleSkip}
            className="tactile-btn inline-flex items-center h-10 px-3.5 text-xs sm:text-sm font-medium border border-[var(--rule-strong)] bg-[var(--paper)]/90 text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
          >
            Skip
          </button>
        </div>
      </div>

      {/* PRE-STAGE: Minimal gate until both fonts & audio preload */}
      {stage === 'gate' && (
        <div className="absolute inset-0 bg-[var(--paper)] text-[var(--ink)] flex flex-col items-center justify-center px-safe text-center">
          <div className="w-full max-w-md space-y-8">
            <div className="space-y-3">
              <p className="text-xs font-code uppercase tracking-[0.18em] text-[var(--accent)]">
                Portfolio
              </p>
              <h2
                className="font-display font-extrabold tracking-[-0.03em] leading-[0.98] text-[var(--ink)]"
                style={{ fontSize: 'clamp(1.75rem, 4.5vw, 2.75rem)' }}
              >
                Muhammad Ibrahim Naveed
              </h2>
              <p className="text-sm text-[var(--ink-muted)]">
                Full-stack web apps, Django APIs &amp; shipped systems.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex flex-col min-[380px]:flex-row items-stretch min-[380px]:items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={!assetsReady}
                  onClick={() => beginSequence(true)}
                  className="tactile-btn inline-flex items-center justify-center gap-2 min-h-[48px] px-7 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer disabled:cursor-wait whitespace-nowrap"
                >
                  <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Enter</span>
                </button>

                <button
                  type="button"
                  disabled={!assetsReady}
                  onClick={() => beginSequence(false)}
                  className="tactile-btn inline-flex items-center justify-center gap-2 min-h-[48px] px-6 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50 cursor-pointer disabled:cursor-wait whitespace-nowrap bg-transparent"
                >
                  <span>Enter silently</span>
                </button>
              </div>
              {!assetsReady && (
                <p className="text-[11px] font-code uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  Preparing audio &amp; type…
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 0.0 -> 5.2s: IBRAHEEEMMM slam + Signature write beneath (75% phones / 40% desktop) */}
      <div
        ref={slamLayerRef}
        className="invisible absolute inset-0 bg-[var(--paper)] flex flex-col items-center justify-center px-3 pointer-events-none"
      >
        <div ref={slamInnerRef} className="flex flex-col items-center justify-center w-full">
          <div
            ref={slamTextRef}
            className="font-display font-black uppercase text-[var(--ink)] text-center leading-none whitespace-nowrap will-change-transform"
            style={{
              fontSize: 'clamp(1.08rem, 4.9vw, 6.25rem)',
              fontVariationSettings: "'wdth' 55",
              letterSpacing: '-0.02em',
              opacity: 0,
            }}
          >
            IBRAHEEEMMM
          </div>

          <div
            ref={sigSlotRef}
            className="mt-5 sm:mt-8 flex items-center justify-center w-full"
            style={{ minHeight: 'clamp(88px, 16vw, 240px)', opacity: 0 }}
          >
            <Signature
              mode="animated"
              playing={sigPlaying}
              durationScale={SIG_DURATION_SCALE}
              className="w-[75vw] md:w-[40vw] max-h-[38vh] h-auto"
              ariaLabel="Muhammad Ibrahim Naveed handwritten signature"
            />
          </div>
        </div>
      </div>

      {/* 4.8 -> 8.2s: Pre-rendered stacked match cuts (R locked at anchorCenterX, longest ~75%/88%) */}
      <div
        ref={cutStageRef}
        className="invisible absolute inset-0 bg-[var(--paper)] pointer-events-none overflow-hidden"
      >
        {MATCH_CUTS.map((cut, idx) => {
          const isIbrahim = Boolean(cut.after);
          const wdthVal = matchLayout.wdths[idx];
          return (
            <div
              key={`${cut.before}${cut.anchor}${cut.after}`}
              ref={(el) => {
                cutWordRefs.current[idx] = el;
              }}
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 leading-none ${cut.className}`}
              style={{
                left: `${matchLayout.anchorCenterX}px`,
                opacity: 0,
                fontSize: `${matchLayout.fontSizes[idx]}px`,
                lineHeight: 1,
                ...(typeof wdthVal === 'number'
                  ? { fontVariationSettings: `'wdth' ${wdthVal}` }
                  : {}),
                ...(isIbrahim && matchLayout.tightTrackingIbrahim
                  ? { letterSpacing: '-0.04em' }
                  : {}),
              }}
            >
              <span className="relative inline-flex items-baseline justify-center">
                <span
                  aria-hidden="true"
                  className="absolute right-full whitespace-nowrap text-[var(--ink)]"
                >
                  {cut.before}
                </span>
                <span className="text-[var(--accent)] leading-none">{cut.anchor}</span>
                <span
                  aria-hidden="true"
                  className="absolute left-full whitespace-nowrap text-[var(--ink)]"
                >
                  {cut.after}
                </span>
              </span>
            </div>
          );
        })}
      </div>

      {/* 8.2 -> 10.0s: Pre-rendered destination-out canvas reveal (only opaque layer) */}
      <div
        ref={cutoutLayerRef}
        aria-hidden="true"
        className="invisible absolute inset-0 flex items-center justify-center pointer-events-none will-change-transform"
      >
        <canvas ref={cutoutCanvasRef} className="block w-full h-full" />
      </div>
    </div>
  );
}
