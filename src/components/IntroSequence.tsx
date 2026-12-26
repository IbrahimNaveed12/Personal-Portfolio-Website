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
// 4.8 -> 5.2: soft fade from name + signature into match cut
// 5.2 -> 8.2: match cuts BUILDER (1.0s), DEVELOPER (1.0s), IBRAHIM (1.0s) with R locked
// 8.2 -> 10.6: pre-rendered cut-out reveal scaled with power3.inOut, fading last 0.5s
// 10.6 -> 11.0: hero settles with header signature already drawn; hero canvas unpauses at 10.6s
// 11.0+: hero live and Part B plays over it
const SIG_DRAW_SEC = 2.4;
const SIG_DURATION_SCALE = SIG_DRAW_SEC / 3.99;
const MAX_SAFETY_MS = 16000;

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
  const [sigPlaying, setSigPlaying] = useState(false);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  const slamLayerRef = useRef<HTMLDivElement | null>(null);
  const slamInnerRef = useRef<HTMLDivElement | null>(null);
  const slamTextRef = useRef<HTMLDivElement | null>(null);
  const sigSlotRef = useRef<HTMLDivElement | null>(null);
  const cutStageRef = useRef<HTMLDivElement | null>(null);
  const cutWordRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cutoutLayerRef = useRef<HTMLDivElement | null>(null);
  const cutoutCanvasRef = useRef<HTMLCanvasElement | null>(null);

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

  // Track viewport size cleanly for the pre-rendered cut-out canvas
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

  // Pre-render lightweight cut-out canvas mask once per size/theme/font readiness
  // so 8.2-10.6s reveal only applies GPU transform: scale() with zero per-frame SVG mask rasterization.
  useLayoutEffect(() => {
    if (!active) return;
    const canvas = cutoutCanvasRef.current;
    if (!canvas) return;
    const w = Math.max(280, viewport.w);
    const h = Math.max(320, viewport.h);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = getThemePalette(isDark);
    const fontSize = Math.max(42, Math.round(Math.min(w * 0.165, h * 0.22)));

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Solid theme surface cover
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, w, h);

    // Punch transparent "IBRAHIM" window in center
    ctx.globalCompositeOperation = 'destination-out';
    ctx.font = `900 ${fontSize}px "Anybody", system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('IBRAHIM', w / 2, h / 2);

    ctx.globalCompositeOperation = 'source-over';
  }, [active, viewport.w, viewport.h, isDark, assetsReady]);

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
    tl.set(cutoutLayer, { autoAlpha: 0, scale: 1, opacity: 1 }, 0);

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

    // 4.8 - 5.2s: Soft fade from name + signature into match cut (solid --paper stays opaque)
    if (cutWords[0]) {
      tl.set(cutWords[0], { opacity: 1 }, 4.8);
    }
    tl.to(slamInner, { opacity: 0, duration: 0.3, ease: 'power2.inOut' }, 4.8);
    tl.to(cutStage, { autoAlpha: 1, duration: 0.35, ease: 'power2.inOut' }, 4.85);

    // 5.2 - 8.2s: Hard match cuts (1.0s each -> BUILDER 5.2-6.2, DEVELOPER 6.2-7.2, IBRAHIM 7.2-8.2)
    if (cutWords[0] && cutWords[1]) {
      tl.set(cutWords[0], { opacity: 0 }, 6.2);
      tl.set(cutWords[1], { opacity: 1 }, 6.2);
    }
    if (cutWords[1] && cutWords[2]) {
      tl.set(cutWords[1], { opacity: 0 }, 7.2);
      tl.set(cutWords[2], { opacity: 1 }, 7.2);
    }

    // 8.2 - 10.6s: Cut-out reveal (header signature already drawn behind reveal; continuous power3.inOut scale + 0.5s fade)
    tl.call(
      () => {
        if (!finishedRef.current) onRevealStartRef.current();
      },
      [],
      8.2
    );
    tl.set(cutStage, { autoAlpha: 0 }, 8.2);
    tl.set(cutoutLayer, { autoAlpha: 1, scale: 1, opacity: 1 }, 8.2);
    tl.to(
      cutoutLayer,
      {
        scale: 34,
        duration: 2.4,
        ease: 'power3.inOut',
        force3D: true,
      },
      8.2
    );
    tl.to(
      cutoutLayer,
      {
        opacity: 0,
        duration: 0.5,
        ease: 'power2.out',
      },
      10.1
    );
    tl.set(cutoutLayer, { autoAlpha: 0 }, 10.6);

    // 10.6 - 11.0s: Hero settles, character canvas resumes at reveal end (10.6s)
    tl.call(
      () => {
        if (finishedRef.current) return;
        document.body.style.overflow = '';
        setStage('settling');
        onRevealEndRef.current();
      },
      [],
      10.6
    );
    tl.to({}, { duration: 0.4 }, 10.6);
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

      {/* 0.0 -> 5.2s: IBRAHEEEMMM slam + Signature write beneath (2.4s + rest) -> soft fade */}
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
            style={{ minHeight: 'clamp(88px, 16vw, 180px)', opacity: 0 }}
          >
            <Signature
              mode="animated"
              playing={sigPlaying}
              durationScale={SIG_DURATION_SCALE}
              className="w-[min(78vw,460px)] h-auto"
              ariaLabel="Muhammad Ibrahim Naveed handwritten signature"
            />
          </div>
        </div>
      </div>

      {/* 4.8 -> 8.2s: Pre-rendered stacked match cuts (R locked at exact viewport center) */}
      <div
        ref={cutStageRef}
        className="invisible absolute inset-0 bg-[var(--paper)] pointer-events-none overflow-hidden"
      >
        {MATCH_CUTS.map((cut, idx) => (
          <div
            key={`${cut.before}${cut.anchor}${cut.after}`}
            ref={(el) => {
              cutWordRefs.current[idx] = el;
            }}
            className={`absolute inset-0 flex items-center justify-center leading-none ${cut.className}`}
            style={{
              opacity: 0,
              fontSize: 'clamp(1.15rem, 4.4vw, 4.5rem)',
              lineHeight: 1,
              ...(typeof cut.wdth === 'number'
                ? { fontVariationSettings: `'wdth' ${cut.wdth}` }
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
        ))}
      </div>

      {/* 8.2 -> 10.6s: Pre-rendered canvas cut-out reveal scaled purely with GPU transform */}
      <div
        ref={cutoutLayerRef}
        aria-hidden="true"
        className="invisible absolute inset-0 flex items-center justify-center pointer-events-none will-change-transform"
        style={{ transformOrigin: '48.5% 47%' }}
      >
        <canvas ref={cutoutCanvasRef} className="block w-full h-full" />
      </div>
    </div>
  );
}
