import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import Lenis from 'lenis';
import { ArrowDown, ArrowUpRight, FileDown, Mail, Maximize2, Menu, Volume2, VolumeX, X } from 'lucide-react';
import {
  SEED_PROFILE,
  computeLiveStats,
  isOfferLetterCert,
  type CertificationItem,
  type ProfileSeed,
} from './data/seed';
import { applyThemeToDocument, THEME_STORAGE_KEY } from './lib/theme';
import { sanitizePathOrUrl } from './lib/url';
import {
  createEmptyAudioSession,
  playVoiceSegment,
  setIntroAudioMuted,
  stopAllIntroAudio,
  VOICE_PART_B_START,
  type IntroAudioSession,
} from './lib/introAudio';
import { CharacterField } from './components/CharacterField';
import { ThemeToggle } from './components/ThemeToggle';
import { Signature } from './components/Signature';
import { IntroSequence } from './components/IntroSequence';
import { PerforationEdge } from './components/PerforationEdge';
import { MagneticAction } from './components/MagneticButton';
import { MarkerHighlight } from './components/MarkerHighlight';

const AdminPage = React.lazy(() => import('./admin/AdminPage'));
const NotFoundPage = React.lazy(() =>
  import('./components/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);
const ProjectsSection = React.lazy(() =>
  import('./components/ProjectsSection').then((m) => ({ default: m.ProjectsSection }))
);
const StackMarquee = React.lazy(() =>
  import('./components/StackMarquee').then((m) => ({ default: m.StackMarquee }))
);
const CertificationsSection = React.lazy(() =>
  import('./components/CertificationsSection').then((m) => ({
    default: m.CertificationsSection,
  }))
);
const CertificateLightbox = React.lazy(() =>
  import('./components/CertificationsSection').then((m) => ({
    default: m.CertificateLightbox,
  }))
);
const FaqSection = React.lazy(() =>
  import('./components/FaqSection').then((m) => ({ default: m.FaqSection }))
);
const ContactSection = React.lazy(() =>
  import('./components/ContactSection').then((m) => ({ default: m.ContactSection }))
);
const AskPanel = React.lazy(() =>
  import('./components/AskPanel').then((m) => ({ default: m.AskPanel }))
);

gsap.registerPlugin(useGSAP, ScrollTrigger, Flip, SplitText);

const HERO_SESSION_KEY = 'ibrahim-print-played';
const INTRO_SESSION_KEY = 'ibrahim-v2-intro-played';
const INTRO_MUTE_KEY = 'ibrahim-intro-muted';
const HEADER_SIG_SCALE = 0.45;
const HEADER_SIG_DURATION_MS = Math.ceil(3990 * HEADER_SIG_SCALE);

const NAV_ITEMS: { id: string; label: string }[] = [
  { id: 'projects', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'about', label: 'About Me' },
  { id: 'education', label: 'Education' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'contact', label: 'Contact' },
];

function getInitialIsDark(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // Fallback to media query below
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

/** Highlights "full-stack" with the editorial marker wipe without changing copy or layout. */
function renderHeadline(headline: string, highlightActive: boolean): React.ReactNode {
  const parts = headline.split(/(full-stack)/gi);
  return parts.map((part, idx) =>
    /^full-stack$/i.test(part) ? (
      <MarkerHighlight key={idx} triggerMode="manual" active={highlightActive}>
        {part}
      </MarkerHighlight>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [isDark, setIsDark] = useState<boolean>(getInitialIsDark);

  useEffect(() => {
    applyThemeToDocument(isDark);
  }, [isDark]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY);
        if (!saved) setIsDark(e.matches);
      } catch {
        setIsDark(e.matches);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
      setPathname(nextPath);
      window.scrollTo({ top: 0 });
    }
  };

  const themeTransitionIdRef = useRef(0);

  const commitThemeChange = (next: boolean) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
    applyThemeToDocument(next);
    setIsDark(next);
  };

  const handleToggleTheme = () => {
    const next = !isDark;
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => {
        ready: Promise<void>;
        finished: Promise<void>;
        updateCallbackDone: Promise<void>;
      };
    };
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (typeof doc.startViewTransition === 'function' && !prefersReduced) {
      const transitionId = ++themeTransitionIdRef.current;
      const root = document.documentElement;
      root.classList.add('theme-wiping');
      try {
        const transition = doc.startViewTransition(() => {
          flushSync(() => {
            commitThemeChange(next);
          });
        });
        transition.finished.finally(() => {
          if (themeTransitionIdRef.current === transitionId) {
            root.classList.remove('theme-wiping');
          }
        });
        return;
      } catch {
        root.classList.remove('theme-wiping');
      }
    }

    if (!prefersReduced) {
      document.documentElement.classList.add('theme-crossfade');
      window.setTimeout(() => {
        document.documentElement.classList.remove('theme-crossfade');
      }, 320);
    }
    commitThemeChange(next);
  };

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <Suspense
        fallback={
          <div className="min-h-[100svh] bg-[var(--paper)] text-[var(--ink)] flex items-center justify-center p-6">
            <p className="text-sm text-[var(--ink-muted)]">Loading admin panel…</p>
          </div>
        }
      >
        <AdminPage
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onGoHome={() => navigate('/')}
        />
      </Suspense>
    );
  }

  if (pathname !== '/' && pathname !== '/index.html') {
    return (
      <Suspense fallback={<div className="min-h-[100svh] bg-[var(--paper)]" />}>
        <NotFoundPage onGoHome={() => navigate('/')} />
      </Suspense>
    );
  }

  return <PublicPortfolio isDark={isDark} onToggleTheme={handleToggleTheme} />;
}

function PublicPortfolio({
  isDark,
  onToggleTheme,
}: {
  isDark: boolean;
  onToggleTheme: () => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);
  const headerLogoRef = useRef<HTMLAnchorElement | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const scrollProgressRef = useRef<number>(0);

  const [profile, setProfile] = useState<ProfileSeed>(SEED_PROFILE);
  const [activeOfferCert, setActiveOfferCert] = useState<CertificationItem | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolledHeader, setScrolledHeader] = useState(false);
  const [footerSigVisible, setFooterSigVisible] = useState(false);
  const [introActive, setIntroActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    try {
      return sessionStorage.getItem(INTRO_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [introMuted, setIntroMuted] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(INTRO_MUTE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [introRevealStarted, setIntroRevealStarted] = useState(false);
  const [introRevealEnded, setIntroRevealEnded] = useState(false);
  const [partBActive, setPartBActive] = useState(false);
  const [heroHighlightActive, setHeroHighlightActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });
  const [headerSigRunId, setHeaderSigRunId] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 0;
    try {
      // Write on page load only when intro is not playing; otherwise appear already drawn
      return sessionStorage.getItem(INTRO_SESSION_KEY) === '1' ? 1 : 0;
    } catch {
      return 0;
    }
  });
  const audioSessionRef = useRef<IntroAudioSession>(createEmptyAudioSession());
  const heroHighlightTimerRef = useRef<number | null>(null);
  const headerSigBusyRef = useRef<boolean>(headerSigRunId > 0);
  const headerSigTimerRef = useRef<number | null>(null);
  const themeSigTimerRef = useRef<number | null>(null);
  const prevIsDarkRef = useRef<boolean>(isDark);
  const introMutedRef = useRef<boolean>(introMuted);
  introMutedRef.current = introMuted;

  const [skipTrigger, setSkipTrigger] = useState(0);
  const [showSkip, setShowSkip] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    try {
      return sessionStorage.getItem(HERO_SESSION_KEY) !== '1';
    } catch {
      return false;
    }
  });

  const triggerHeaderSignature = () => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (introActive || headerSigBusyRef.current) return;

    headerSigBusyRef.current = true;
    setHeaderSigRunId((n) => n + 1);
    if (headerSigTimerRef.current !== null) {
      window.clearTimeout(headerSigTimerRef.current);
    }
    headerSigTimerRef.current = window.setTimeout(() => {
      headerSigBusyRef.current = false;
      headerSigTimerRef.current = null;
    }, HEADER_SIG_DURATION_MS + 80);
  };

  // Clear initial load busy lock once first page-load header write finishes
  useEffect(() => {
    if (headerSigRunId === 1 && headerSigBusyRef.current && headerSigTimerRef.current === null) {
      headerSigTimerRef.current = window.setTimeout(() => {
        headerSigBusyRef.current = false;
        headerSigTimerRef.current = null;
      }, HEADER_SIG_DURATION_MS + 80);
    }
  }, [headerSigRunId]);

  // Write header signature once cleanly after a theme switch finishes wiping
  useEffect(() => {
    if (prevIsDarkRef.current === isDark) return;
    prevIsDarkRef.current = isDark;
    if (introActive) return;

    if (themeSigTimerRef.current !== null) {
      window.clearTimeout(themeSigTimerRef.current);
    }
    themeSigTimerRef.current = window.setTimeout(() => {
      themeSigTimerRef.current = null;
      triggerHeaderSignature();
    }, 720);
  }, [isDark, introActive]);

  // Start hero highlight 300ms after load when intro is not playing
  useEffect(() => {
    if (introActive || heroHighlightActive) return;
    heroHighlightTimerRef.current = window.setTimeout(() => {
      setHeroHighlightActive(true);
    }, 300);
    return () => {
      if (heroHighlightTimerRef.current !== null) {
        window.clearTimeout(heroHighlightTimerRef.current);
        heroHighlightTimerRef.current = null;
      }
    };
  }, []);

  // Cleanup all audio & timers on unmount
  useEffect(() => {
    return () => {
      stopAllIntroAudio(audioSessionRef.current);
      if (heroHighlightTimerRef.current !== null) {
        window.clearTimeout(heroHighlightTimerRef.current);
      }
      if (headerSigTimerRef.current !== null) {
        window.clearTimeout(headerSigTimerRef.current);
      }
      if (themeSigTimerRef.current !== null) {
        window.clearTimeout(themeSigTimerRef.current);
      }
    };
  }, []);

  const handleIntroRevealStart = () => {
    setIntroRevealStarted(true);
    setShowSkip(false);
  };

  const handleIntroRevealEnd = () => {
    setIntroRevealEnded(true);
    setSkipTrigger((n) => n + 1);
  };

  const handleIntroFinish = (skipped: boolean, withSound: boolean) => {
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setIntroActive(false);
    setIntroRevealStarted(false);
    setIntroRevealEnded(false);
    setSkipTrigger((n) => n + 1);
    setShowSkip(false);

    if (heroHighlightTimerRef.current !== null) {
      window.clearTimeout(heroHighlightTimerRef.current);
      heroHighlightTimerRef.current = null;
    }

    if (skipped) {
      stopAllIntroAudio(audioSessionRef.current);
      setPartBActive(false);
      heroHighlightTimerRef.current = window.setTimeout(() => {
        setHeroHighlightActive(true);
      }, 300);
      return;
    }

    // Intro completed naturally -> start hero marker highlight immediately + play Part B over Hero
    setHeroHighlightActive(true);
    if (withSound) {
      setPartBActive(true);
      playVoiceSegment(audioSessionRef.current, {
        start: VOICE_PART_B_START,
        end: null,
        muted: introMutedRef.current,
        onEnded: () => setPartBActive(false),
        onError: () => setPartBActive(false),
      });
    }
  };

  const handleIntroFinishRef = useRef(handleIntroFinish);
  handleIntroFinishRef.current = handleIntroFinish;

  const handleToggleIntroMute = () => {
    setIntroMuted((prev) => {
      const next = !prev;
      setIntroAudioMuted(audioSessionRef.current, next);
      try {
        localStorage.setItem(INTRO_MUTE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleStopPartB = () => {
    stopAllIntroAudio(audioSessionRef.current);
    setPartBActive(false);
  };

  const handleReplayIntro = () => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (heroHighlightTimerRef.current !== null) {
      window.clearTimeout(heroHighlightTimerRef.current);
      heroHighlightTimerRef.current = null;
    }
    if (headerSigTimerRef.current !== null) {
      window.clearTimeout(headerSigTimerRef.current);
      headerSigTimerRef.current = null;
    }
    if (themeSigTimerRef.current !== null) {
      window.clearTimeout(themeSigTimerRef.current);
      themeSigTimerRef.current = null;
    }
    headerSigBusyRef.current = false;
    setHeaderSigRunId(0);
    stopAllIntroAudio(audioSessionRef.current);
    setPartBActive(false);
    setHeroHighlightActive(false);
    setIntroRevealStarted(false);
    setIntroRevealEnded(false);
    try {
      sessionStorage.removeItem(INTRO_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setMobileMenuOpen(false);
    setIntroActive(true);
  };

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches && (introActive || partBActive)) {
        handleIntroFinishRef.current(true, false);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [introActive, partBActive]);

  const publishedExperience = useMemo(
    () => profile.experience.filter((item) => item.published !== false),
    [profile.experience]
  );

  const jamwahOfferCert = useMemo(
    () =>
      profile.certifications.find(
        (c) => c.published && c.hidden !== true && isOfferLetterCert(c)
      ) ?? null,
    [profile.certifications]
  );

  const liveStats = useMemo(() => computeLiveStats(profile), [profile]);

  const showEducation = profile.sectionVisibility?.education !== false;
  const showCertifications = profile.sectionVisibility?.certifications !== false;
  const cvUrl = sanitizePathOrUrl(profile.cvUrl);

  const visibleNavItems = useMemo(
    () =>
      NAV_ITEMS.filter((item) => {
        if (item.id === 'education' && !showEducation) return false;
        if (item.id === 'certifications' && !showCertifications) return false;
        return true;
      }),
    [showEducation, showCertifications]
  );

  // Lazy-load Firebase Firestore sync after first paint (keeps initial JS bundle lean)
  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let idleId: number | undefined;
    let timeoutId: number | undefined;

    const startSync = () => {
      import('./lib/portfolioService')
        .then(({ subscribePublicPortfolio }) => {
          if (cancelled) return;
          unsubscribe = subscribePublicPortfolio((updated) => {
            setProfile(updated);
            if (updated.seoTitle) {
              document.title = updated.seoTitle;
              const ogTitle = document.querySelector('meta[property="og:title"]');
              if (ogTitle) ogTitle.setAttribute('content', updated.seoTitle);
              const twTitle = document.querySelector('meta[name="twitter:title"]');
              if (twTitle) twTitle.setAttribute('content', updated.seoTitle);
            }
            if (updated.seoDescription) {
              const desc = document.querySelector('meta[name="description"]');
              if (desc) desc.setAttribute('content', updated.seoDescription);
              const ogDesc = document.querySelector('meta[property="og:description"]');
              if (ogDesc) ogDesc.setAttribute('content', updated.seoDescription);
              const twDesc = document.querySelector('meta[name="twitter:description"]');
              if (twDesc) twDesc.setAttribute('content', updated.seoDescription);
            }
            const rawOgImage = sanitizePathOrUrl(updated.ogImageUrl);
            if (rawOgImage) {
              const absoluteOgImage = rawOgImage.startsWith('/')
                ? `https://ibrahimnaveed.dev${rawOgImage}`
                : rawOgImage;
              const ogImg = document.querySelector('meta[property="og:image"]');
              if (ogImg) ogImg.setAttribute('content', absoluteOgImage);
              const ogImgSecure = document.querySelector('meta[property="og:image:secure_url"]');
              if (ogImgSecure) ogImgSecure.setAttribute('content', absoluteOgImage);
              const twImg = document.querySelector('meta[name="twitter:image"]');
              if (twImg) twImg.setAttribute('content', absoluteOgImage);
            }
            window.setTimeout(() => ScrollTrigger.refresh(), 80);
          });
        })
        .catch((err) => {
          console.warn('Deferred portfolio sync unavailable:', err);
        });
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(startSync, { timeout: 1800 });
    } else {
      timeoutId = win.setTimeout(startSync, 120);
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      if (timeoutId !== undefined) win.clearTimeout(timeoutId);
      unsubscribe?.();
    };
  }, []);

  // Dismiss mobile nav on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  // Honor direct hash links after mount/refresh
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash) return;
    const targetId = hash.slice(1);
    const timer = window.setTimeout(() => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'auto', block: 'start' });
        ScrollTrigger.refresh();
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, []);

  // Refresh ScrollTrigger once all images finish loading
  useEffect(() => {
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoad);
    return () => window.removeEventListener('load', onLoad);
  }, []);

  // Drive Lenis smooth scrolling via gsap.ticker on fine-pointer devices; native momentum on touch
  useEffect(() => {
    const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isTouchOnly = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

    if (isReduced || isTouchOnly) return;

    const lenis = new Lenis({
      duration: 1.0,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      touchMultiplier: 1.2,
    });
    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);

    const tickerCb = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tickerCb);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tickerCb);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolledHeader(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Trigger footer signature write-on once scrolled into view
  useEffect(() => {
    const el = footerRef.current;
    if (!el) return;
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setFooterSigVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setFooterSigVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // GSAP scroll choreography (content always visible by default in HTML/CSS)
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      if (heroRef.current) {
        ScrollTrigger.create({
          trigger: heroRef.current,
          start: 'top top',
          end: 'bottom top',
          onUpdate: (self) => {
            scrollProgressRef.current = self.progress;
          },
          onLeave: () => {
            scrollProgressRef.current = 1;
          },
          onEnterBack: (self) => {
            scrollProgressRef.current = self.progress;
          },
        });
      }

      let playedThisSession = false;
      try {
        playedThisSession = sessionStorage.getItem(HERO_SESSION_KEY) === '1';
      } catch {
        playedThisSession = false;
      }

      const midPageLoad = typeof window !== 'undefined' && window.scrollY > 80;

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        if (!playedThisSession && !midPageLoad) {
          gsap.from('.hero-copy-anim', {
            y: 10,
            duration: 0.45,
            stagger: 0.06,
            ease: 'power3.out',
            clearProps: 'transform',
          });
        }

        const heroHeading = rootRef.current?.querySelector('.hero-wdth-heading');
        if (heroHeading && heroRef.current) {
          gsap.fromTo(
            heroHeading,
            { fontVariationSettings: "'wdth' 88" },
            {
              fontVariationSettings: "'wdth' 116",
              ease: 'none',
              scrollTrigger: {
                trigger: heroRef.current,
                start: 'top top',
                end: 'bottom top',
                scrub: 0.4,
              },
            }
          );
        }

        // Identical subtle match-cut style entrance under 0.6s for all section headings
        const sectionHeadings = gsap.utils.toArray<HTMLElement>('.section-wdth-heading');
        sectionHeadings.forEach((heading) => {
          gsap.fromTo(
            heading,
            { y: 12, opacity: 0.85, fontVariationSettings: "'wdth' 76" },
            {
              y: 0,
              opacity: 1,
              fontVariationSettings: "'wdth' 96",
              duration: 0.44,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: heading,
                start: 'top 90%',
                once: true,
              },
            }
          );
        });

        const drawRails = gsap.utils.toArray<HTMLElement>('.timeline-draw-line');
        drawRails.forEach((rail) => {
          gsap.fromTo(
            rail,
            { scaleY: 0 },
            {
              scaleY: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: rail.parentElement,
                start: 'top 84%',
                end: 'bottom 58%',
                scrub: 0.35,
              },
            }
          );
        });
      });

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          ScrollTrigger.refresh();
        });
      }

      return () => {
        mm.revert();
      };
    },
    { scope: rootRef }
  );

  const handleSmoothAnchor = (e: React.MouseEvent<HTMLElement>, targetId: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const el = document.getElementById(targetId);
    if (!el) return;
    window.history.replaceState(null, '', targetId === 'top' ? '/' : `#${targetId}`);
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { offset: -64 });
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSkipPrint = () => {
    setSkipTrigger((n) => n + 1);
    setShowSkip(false);
  };

  return (
    <div ref={rootRef} className="min-h-[100svh] bg-[var(--paper)] text-[var(--ink)]">
      <header
        className={`fixed top-0 inset-x-0 z-40 h-14 sm:h-16 px-safe flex items-center justify-between gap-2 sm:gap-4 transition-colors duration-200 ${
          scrolledHeader || mobileMenuOpen
            ? 'bg-[var(--paper)] border-b border-[var(--rule-strong)]'
            : 'bg-[var(--paper)]/90 border-b border-transparent'
        }`}
      >
        <a
          ref={headerLogoRef}
          href="#top"
          onClick={(e) => {
            handleSmoothAnchor(e, 'top');
            triggerHeaderSignature();
          }}
          onMouseEnter={() => {
            if (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) {
              triggerHeaderSignature();
            }
          }}
          aria-label="Muhammad Ibrahim Naveed — Back to top"
          className={`min-h-[44px] min-w-0 max-w-[calc(100vw-214px)] sm:max-w-none inline-flex items-center shrink transition-opacity ${
            introActive && !introRevealStarted
              ? 'opacity-0 pointer-events-none'
              : 'hover:opacity-80'
          }`}
        >
          <Signature
            key={headerSigRunId > 0 ? `header-sig-${headerSigRunId}` : 'header-sig-static'}
            mode={headerSigRunId > 0 ? 'animated' : 'static'}
            playing={true}
            durationScale={HEADER_SIG_SCALE}
            decorative
            strokeWidth={6.8}
            className="h-12 w-auto max-w-full"
          />
          <span className="sr-only">Ibrahim Naveed</span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium text-[var(--ink-muted)]"
        >
          {visibleNavItems.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => handleSmoothAnchor(e, item.id)}
              className="hover:text-[var(--ink)] hover:underline underline-offset-4 decoration-[var(--accent)] transition-colors whitespace-nowrap shrink-0 min-h-[44px] inline-flex items-center"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden tactile-btn inline-flex items-center justify-center w-11 h-11 border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer bg-transparent"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          className="md:hidden fixed inset-x-0 top-14 sm:top-16 z-30 bg-[var(--paper)] border-b-2 border-[var(--rule-strong)] px-safe py-4"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col divide-y divide-[var(--rule)]">
            {visibleNavItems.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => handleSmoothAnchor(e, item.id)}
                className="min-h-[48px] flex items-center justify-between text-base font-medium text-[var(--ink)] hover:text-[var(--accent)]"
              >
                <span>{item.label}</span>
                <ArrowUpRight className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
              </a>
            ))}
          </nav>
        </div>
      )}

      <main id="top">
        {/* 1. HERO */}
        <section
          ref={heroRef}
          className="relative min-h-[100svh] w-full flex flex-col justify-end bg-[var(--paper)] overflow-x-clip"
        >

          <CharacterField
            isDark={isDark}
            paused={introActive && !introRevealEnded}
            scrollProgressRef={scrollProgressRef}
            skipTrigger={skipTrigger}
            onPrintComplete={() => setShowSkip(false)}
          />

          {/* Above-the-fold copy lockup */}
          <div className="relative z-20 w-full max-w-[1360px] mx-auto px-safe pt-[46svh] sm:pt-[48svh] pb-10 sm:pb-14 lg:pb-16 pointer-events-none">
            <div className="border-t border-[var(--rule-strong)] pt-6 sm:pt-7 pointer-events-auto">
              <div className="hero-copy-anim flex flex-wrap items-center justify-between gap-3 mb-4">
                <p className="text-xs sm:text-sm text-[var(--ink-muted)] tracking-[0.01em] leading-relaxed">
                  <span>{profile.name}</span>
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span>{profile.location}</span>
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span>{profile.status}</span>
                </p>

                {showSkip && !introActive && (
                  <button
                    type="button"
                    onClick={handleSkipPrint}
                    className="tactile-btn min-h-[36px] text-xs font-medium text-[var(--accent)] underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Skip print
                  </button>
                )}
              </div>

              <h1
                className="hero-copy-anim hero-wdth-heading font-display font-extrabold text-[var(--ink)] tracking-[-0.03em] leading-[0.98] [text-wrap:balance] max-w-[19ch]"
                style={{
                  fontSize: 'clamp(1.95rem, 5.2vw, 4.45rem)',
                  fontVariationSettings: "'wdth' 88",
                }}
              >
                <span className="sr-only">{profile.name} — </span>
                {renderHeadline(profile.headline, heroHighlightActive)}
              </h1>

              <div className="hero-copy-anim mt-5 sm:mt-7 grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 items-end">
                <div className="md:col-span-7 space-y-1">
                  <p className="text-base sm:text-lg font-medium text-[var(--ink)] leading-snug">
                    {profile.role}
                  </p>
                  <p className="text-sm sm:text-base text-[var(--ink-muted)] max-w-[54ch] leading-relaxed">
                    {profile.tagline}
                  </p>
                </div>

                <div className="md:col-span-5 flex flex-wrap md:justify-end items-center gap-3">
                  <MagneticAction
                    href="#projects"
                    onClick={(e) => handleSmoothAnchor(e, 'projects')}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
                  >
                    <span>View projects</span>
                    <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </MagneticAction>

                  <MagneticAction
                    href="#contact"
                    onClick={(e) => handleSmoothAnchor(e, 'contact')}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] bg-[var(--paper)] hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap shrink-0"
                  >
                    <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Get in touch</span>
                  </MagneticAction>
                </div>
              </div>
            </div>
          </div>
        </section>

        <PerforationEdge fromBg="var(--paper)" toBg="var(--band)" />

        {/* 2. PROJECTS — lead with shipped work */}
        <Suspense fallback={<div id="projects" className="min-h-[420px] bg-[var(--band)]" />}>
          <ProjectsSection
            featured={profile.featuredProjects}
            moreWork={profile.moreWork}
            surface="band"
          />
        </Suspense>

        <PerforationEdge fromBg="var(--band)" toBg="var(--paper)" />

        {/* 3. EXPERIENCE */}
        <section
          id="experience"
          className="relative w-full bg-[var(--paper)] overflow-x-clip scroll-mt-16"
        >
          <div className="max-w-[1360px] mx-auto px-safe py-20 sm:py-24 lg:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
              <div className="lg:col-span-4 space-y-3">
                <h2
                  className="section-wdth-heading font-display font-extrabold text-[var(--ink)] tracking-[-0.03em] leading-[0.95]"
                  style={{
                    fontSize: 'clamp(2.2rem, 4.8vw, 4rem)',
                    fontVariationSettings: "'wdth' 96",
                  }}
                >
                  Experience
                </h2>
                <p className="text-sm sm:text-base text-[var(--ink-muted)] max-w-[34ch]">
                  Backend and full-stack web engineering deliverables.
                </p>
              </div>

              <div className="lg:col-span-8 relative pl-5 min-[480px]:pl-7 sm:pl-9">
                <div
                  aria-hidden="true"
                  className="absolute left-0 top-1 bottom-1 w-px bg-[var(--rule)]"
                />
                <div
                  aria-hidden="true"
                  className="timeline-draw-line absolute left-0 top-1 bottom-1 w-[2px] bg-[var(--accent)] origin-top"
                />

                <div className="space-y-10">
                  {publishedExperience.map((item) => {
                    const showJamwahLetter = item.id === 'jamwah-studios' && jamwahOfferCert;
                    return (
                      <article key={item.id} className="relative space-y-3">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[25px] min-[480px]:-left-[33px] sm:-left-[41px] top-2 w-2.5 h-2.5 bg-[var(--accent)]"
                        />
                        <div className="flex flex-col min-[480px]:flex-row min-[480px]:flex-wrap min-[480px]:items-center gap-0.5 min-[480px]:gap-2 text-xs sm:text-sm text-[var(--ink-muted)] tabular-nums">
                          <span>{item.period}</span>
                          <span aria-hidden="true" className="hidden min-[480px]:inline">·</span>
                          <span>{item.mode}</span>
                        </div>
                        <h3 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)] tracking-[-0.02em] leading-snug">
                          {item.role}
                          <span className="text-[var(--ink-muted)] font-normal"> — {item.company}</span>
                        </h3>
                        <p className="text-base sm:text-lg text-[var(--ink-muted)] leading-relaxed max-w-[60ch]">
                          {item.summary}
                        </p>

                        {showJamwahLetter && (
                          <div className="pt-4 max-w-[640px]">
                            <div className="bg-[var(--band)] border border-[var(--rule-strong)] p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-6">
                              <button
                                type="button"
                                onClick={() => setActiveOfferCert(jamwahOfferCert)}
                                aria-label={`Open ${jamwahOfferCert.title}`}
                                className="w-full max-w-[180px] sm:w-32 shrink-0 aspect-[800/1130] bg-white border border-[var(--rule)] p-1 overflow-hidden cursor-pointer focus-visible:outline-2"
                              >
                                {jamwahOfferCert.imageUrl ? (
                                  <img
                                    src={jamwahOfferCert.imageUrl}
                                    alt={`${jamwahOfferCert.title} — ${jamwahOfferCert.issuer || profile.name}`}
                                    loading="lazy"
                                    referrerPolicy="no-referrer"
                                    onLoad={() => ScrollTrigger.refresh()}
                                    className="w-full h-full object-contain bg-white"
                                  />
                                ) : (
                                  <div className="w-full h-full p-3 flex flex-col justify-between border border-double border-[var(--rule)]">
                                    <span className="text-[10px] font-code text-[var(--ink-muted)]">
                                      LETTER
                                    </span>
                                    <span className="text-[11px] font-medium text-[var(--ink)]">
                                      No image yet
                                    </span>
                                  </div>
                                )}
                              </button>

                              <div className="flex-1 min-w-0 space-y-2.5">
                                <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                                  {jamwahOfferCert.issuer}
                                  {jamwahOfferCert.issuer && jamwahOfferCert.date && (
                                    <span className="mx-1.5">·</span>
                                  )}
                                  {jamwahOfferCert.date}
                                </p>
                                <h4 className="font-display font-bold text-lg sm:text-xl text-[var(--ink)] leading-snug [text-wrap:balance]">
                                  <button
                                    type="button"
                                    onClick={() => setActiveOfferCert(jamwahOfferCert)}
                                    className="text-left hover:text-[var(--accent)] transition-colors cursor-pointer"
                                  >
                                    {jamwahOfferCert.title}
                                  </button>
                                </h4>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setActiveOfferCert(jamwahOfferCert)}
                                    className="tactile-btn inline-flex items-center gap-1.5 min-h-[44px] px-4 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] bg-[var(--paper)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
                                  >
                                    <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span>View full letter</span>
                                  </button>

                                  {jamwahOfferCert.verifyUrl && (
                                    <a
                                      href={jamwahOfferCert.verifyUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 min-h-[44px] text-sm font-medium text-[var(--accent)] hover:underline underline-offset-4 whitespace-nowrap"
                                    >
                                      <span>Verify certificate</span>
                                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        <PerforationEdge fromBg="var(--paper)" toBg="var(--band)" />

        {/* 4. ABOUT ME — live auto-updating stats synced from Firestore */}
        <section
          id="about"
          className="relative w-full bg-[var(--band)] overflow-x-clip scroll-mt-16"
        >

          <div className="relative z-10 w-full max-w-[1360px] mx-auto px-safe py-20 sm:py-24 lg:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              <div className="lg:col-span-6 space-y-6">
                <h2
                  className="section-wdth-heading font-display font-extrabold text-[var(--ink)] tracking-[-0.03em] leading-[0.95]"
                  style={{
                    fontSize: 'clamp(2.3rem, 5vw, 4.2rem)',
                    fontVariationSettings: "'wdth' 96",
                  }}
                >
                  About <MarkerHighlight>Me</MarkerHighlight>
                </h2>

                <p className="text-lg sm:text-[1.2rem] text-[var(--ink)] leading-[1.65] max-w-[54ch]">
                  {profile.about}
                </p>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2">
                  {profile.links
                    .map((link) => ({ ...link, safeHref: sanitizePathOrUrl(link.href) }))
                    .filter((link) => link.label && link.safeHref)
                    .map((link) => (
                      <a
                        key={link.label}
                        href={link.safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 min-h-[44px] text-sm font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 transition-colors whitespace-nowrap"
                      >
                        <span>{link.label}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    ))}
                  {cvUrl && (
                    <a
                      href={cvUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tactile-btn inline-flex items-center gap-1.5 min-h-[44px] px-4 text-sm font-medium border border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
                    >
                      <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Download CV</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="lg:col-span-6 lg:pt-4">
                <dl className="border-t border-[var(--rule-strong)] divide-y divide-[var(--rule)] border-b">
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                    <dt className="text-sm text-[var(--ink-muted)]">Also goes by</dt>
                    <dd className="sm:col-span-2 text-sm sm:text-base font-medium text-[var(--ink)]">
                      {profile.preferredName}
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                    <dt className="text-sm text-[var(--ink-muted)]">Based in</dt>
                    <dd className="sm:col-span-2 text-sm sm:text-base font-medium text-[var(--ink)]">
                      {profile.location}
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                    <dt className="text-sm text-[var(--ink-muted)]">Degree</dt>
                    <dd className="sm:col-span-2 text-sm sm:text-base font-medium text-[var(--ink)]">
                      BS Software Engineering, 2026–2030
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                    <dt className="text-sm text-[var(--ink-muted)]">University</dt>
                    <dd className="sm:col-span-2 text-sm sm:text-base font-medium text-[var(--ink)]">
                      COMSATS University Islamabad, Lahore Campus
                    </dd>
                  </div>
                  <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                    <dt className="text-sm text-[var(--ink-muted)]">Status</dt>
                    <dd className="sm:col-span-2 text-sm sm:text-base font-medium text-[var(--ink)]">
                      {profile.status}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="mt-16 sm:mt-20 pt-10 border-t border-[var(--rule-strong)] grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
              {liveStats.map((fact) => (
                <div key={fact.key} className="space-y-1.5">
                  <div
                    className="font-display font-extrabold text-[var(--ink)] tabular-nums leading-none tracking-[-0.03em]"
                    style={{ fontSize: 'clamp(2.2rem, 4.2vw, 3.6rem)' }}
                  >
                    {fact.value}
                    {fact.suffix}
                  </div>
                  <p className="text-sm sm:text-base font-medium text-[var(--ink)] leading-snug pt-1">
                    {fact.label}
                  </p>
                  <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-snug">
                    {fact.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. EDUCATION (toggleable in /admin) */}
        {showEducation && (
          <>
            <PerforationEdge fromBg="var(--band)" toBg="var(--paper)" />
            <section
              id="education"
              className="relative w-full bg-[var(--paper)] overflow-x-clip scroll-mt-16"
            >
              <div className="relative z-10 w-full max-w-[1360px] mx-auto px-safe py-20 sm:py-24 lg:py-28">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
                  <div className="lg:col-span-4 space-y-3">
                    <h2
                      className="section-wdth-heading font-display font-extrabold text-[var(--ink)] tracking-[-0.03em] leading-[0.95]"
                      style={{
                        fontSize: 'clamp(2.2rem, 4.8vw, 4rem)',
                        fontVariationSettings: "'wdth' 96",
                      }}
                    >
                      Education
                    </h2>
                    <p className="text-sm sm:text-base text-[var(--ink-muted)] max-w-[34ch]">
                      Academic path in Lahore.
                    </p>
                  </div>

                  <div className="lg:col-span-8 relative pl-5 min-[480px]:pl-7 sm:pl-9">
                    <div
                      aria-hidden="true"
                      className="absolute left-0 top-1 bottom-1 w-px bg-[var(--rule)]"
                    />
                    <div
                      aria-hidden="true"
                      className="timeline-draw-line absolute left-0 top-1 bottom-1 w-[2px] bg-[var(--accent)] origin-top"
                    />

                    <div className="space-y-10">
                      {profile.education.map((edu) => (
                        <article key={edu.id} className="relative space-y-1.5">
                          <span
                            aria-hidden="true"
                            className="absolute -left-[25px] min-[480px]:-left-[33px] sm:-left-[41px] top-2 w-2.5 h-2.5 bg-[var(--accent)]"
                          />
                          <div className="flex flex-col min-[480px]:flex-row min-[480px]:flex-wrap min-[480px]:items-center gap-0.5 min-[480px]:gap-2 text-xs sm:text-sm text-[var(--ink-muted)] tabular-nums">
                            <span>{edu.period}</span>
                            {edu.status && (
                              <>
                                <span aria-hidden="true" className="hidden min-[480px]:inline">·</span>
                                <span className="text-[var(--accent)] font-medium">{edu.status}</span>
                              </>
                            )}
                          </div>
                          <h3 className="font-display font-bold text-xl sm:text-2xl text-[var(--ink)] tracking-[-0.02em]">
                            {edu.degree}
                          </h3>
                          <p className="text-sm sm:text-base text-[var(--ink-muted)]">
                            {edu.institution}
                          </p>
                        </article>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* 6. CERTIFICATIONS (toggleable in /admin) */}
        {showCertifications && (
          <>
            <PerforationEdge
              fromBg={showEducation ? 'var(--paper)' : 'var(--band)'}
              toBg="var(--band)"
            />
            <Suspense fallback={<div id="certifications" className="min-h-[320px] bg-[var(--band)]" />}>
              <CertificationsSection
                items={profile.certifications}
                surface="band"
                excludeIds={jamwahOfferCert ? [jamwahOfferCert.id] : []}
              />
            </Suspense>
          </>
        )}

        <PerforationEdge
          fromBg={
            showCertifications
              ? 'var(--band)'
              : showEducation
                ? 'var(--paper)'
                : 'var(--band)'
          }
          toBg="var(--paper)"
        />

        {/* 7. STACK */}
        <Suspense fallback={<div id="stack" className="min-h-[200px] bg-[var(--paper)]" />}>
          <StackMarquee items={profile.stack} surface="paper" />
        </Suspense>

        <PerforationEdge fromBg="var(--paper)" toBg="var(--band)" />

        {/* 8. COMMUNITY */}
        <section
          id="community"
          className="relative w-full bg-[var(--band)] overflow-x-clip scroll-mt-16"
        >

          <div className="relative z-10 w-full max-w-[1360px] mx-auto px-safe py-20 sm:py-24 lg:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
              <div className="lg:col-span-4 space-y-3">
                <h2
                  className="section-wdth-heading font-display font-extrabold text-[var(--ink)] tracking-[-0.03em] leading-[0.95]"
                  style={{
                    fontSize: 'clamp(2.2rem, 4.8vw, 4rem)',
                    fontVariationSettings: "'wdth' 96",
                  }}
                >
                  Community
                </h2>
                <p className="text-sm sm:text-base text-[var(--ink-muted)] max-w-[34ch]">
                  Workshops, bootcamps and learning sessions.
                </p>
              </div>

              <ul className="lg:col-span-8 border-t border-[var(--rule-strong)] divide-y divide-[var(--rule)] border-b">
                {profile.community.map((entry) => (
                  <li
                    key={entry.id}
                    className="py-5 sm:py-6 text-base sm:text-lg text-[var(--ink)] leading-relaxed"
                  >
                    {entry.text}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <PerforationEdge fromBg="var(--band)" toBg="var(--paper)" />

        {/* 9. FAQs */}
        <Suspense fallback={<div className="min-h-[240px] bg-[var(--paper)]" />}>
          <FaqSection items={profile.faqs} />
        </Suspense>

        <PerforationEdge fromBg="var(--paper)" toBg="var(--band)" />

        {/* 10. CONTACT */}
        <Suspense fallback={<div id="contact" className="min-h-[320px] bg-[var(--band)]" />}>
          <ContactSection profile={profile} />
        </Suspense>

        <PerforationEdge fromBg="var(--band)" toBg="var(--paper)" />
      </main>

      <footer ref={footerRef} className="bg-[var(--paper)] px-safe pt-10 pb-24 sm:pb-20">
        <div className="max-w-[1360px] mx-auto space-y-6">
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-[var(--rule)]">
            <Signature
              mode="animated"
              playing={footerSigVisible}
              className="h-14 sm:h-16 w-auto"
              ariaLabel="Muhammad Ibrahim Naveed handwritten signature"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs sm:text-sm text-[var(--ink-muted)]">
            <p>
              <span>© 2026 {profile.name}</span>
              <span aria-hidden="true" className="mx-2">·</span>
              <span>{profile.location}</span>
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <a
                href={`mailto:${profile.email}`}
                className="min-h-[44px] inline-flex items-center hover:text-[var(--accent)] transition-colors whitespace-nowrap"
              >
                {profile.email}
              </a>
              <button
                type="button"
                onClick={handleReplayIntro}
                className="min-h-[44px] inline-flex items-center hover:text-[var(--accent)] transition-colors whitespace-nowrap cursor-pointer bg-transparent"
              >
                Replay intro
              </button>
              <a
                href="#top"
                onClick={(e) => handleSmoothAnchor(e, 'top')}
                className="min-h-[44px] inline-flex items-center hover:text-[var(--ink)] transition-colors whitespace-nowrap"
              >
                Back to top
              </a>
            </div>
          </div>
        </div>
      </footer>

      <IntroSequence
        active={introActive}
        isDark={isDark}
        audioSessionRef={audioSessionRef}
        muted={introMuted}
        onToggleMute={handleToggleIntroMute}
        onRevealStart={handleIntroRevealStart}
        onRevealEnd={handleIntroRevealEnd}
        onFinish={handleIntroFinish}
      />

      {/* Non-blocking Mute & Skip bar kept visible from 10.4s while Part B plays over live Hero */}
      {partBActive && !introActive && (
        <div className="pointer-events-none fixed top-16 sm:top-[4.5rem] inset-x-0 z-50 px-safe flex justify-end">
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={handleToggleIntroMute}
              aria-label={introMuted ? 'Unmute intro audio' : 'Mute intro audio'}
              title={introMuted ? 'Unmute' : 'Mute'}
              className="tactile-btn inline-flex items-center gap-1.5 h-10 px-3 text-xs sm:text-sm font-medium border border-[var(--rule-strong)] bg-[var(--paper)]/95 text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
            >
              {introMuted ? (
                <VolumeX className="w-4 h-4 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
              )}
              <span>{introMuted ? 'Muted' : 'Mute'}</span>
            </button>

            <button
              type="button"
              onClick={handleStopPartB}
              className="tactile-btn inline-flex items-center h-10 px-3.5 text-xs sm:text-sm font-medium border border-[var(--rule-strong)] bg-[var(--paper)]/95 text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
            >
              Skip
            </button>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        <AskPanel profile={profile} />
      </Suspense>
      {activeOfferCert && (
        <Suspense fallback={null}>
          <CertificateLightbox cert={activeOfferCert} onClose={() => setActiveOfferCert(null)} />
        </Suspense>
      )}
    </div>
  );
}
