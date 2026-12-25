import React, { Suspense, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import Lenis from 'lenis';
import { ArrowDown, ArrowUpRight, Mail, Maximize2 } from 'lucide-react';
import { SEED_PROFILE, type CertificationItem, type ProfileSeed } from './data/seed';
import { subscribePublicPortfolio } from './lib/portfolioService';
import { CharacterField } from './components/CharacterField';
import { ThemeToggle } from './components/ThemeToggle';
import { PerforationEdge } from './components/PerforationEdge';
import { MagneticAction } from './components/MagneticButton';
import { ProjectsSection } from './components/ProjectsSection';
import { StackMarquee } from './components/StackMarquee';
import { CertificateLightbox, CertificationsSection } from './components/CertificationsSection';
import { FaqSection } from './components/FaqSection';
import { ContactSection } from './components/ContactSection';
import { AskPanel } from './components/AskPanel';
import { NotFoundPage } from './components/NotFoundPage';

const AdminPage = React.lazy(() => import('./admin/AdminPage'));

gsap.registerPlugin(useGSAP, ScrollTrigger, Flip, SplitText);

const THEME_STORAGE_KEY = 'ibrahim-theme';
const HERO_SESSION_KEY = 'ibrahim-print-played';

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

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [isDark, setIsDark] = useState<boolean>(getInitialIsDark);

  // Sync theme class, localStorage, and browser theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', isDark ? '#0C1210' : '#F4F5F0');
    }
  }, [isDark]);

  // Listen to OS theme preference changes when user hasn't saved a choice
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

  // Track client navigation (back/forward)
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

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Code-split /admin route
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

  // Clean 404 route for unmatched paths
  if (pathname !== '/' && pathname !== '/index.html') {
    return <NotFoundPage onGoHome={() => navigate('/')} />;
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
  const lenisRef = useRef<Lenis | null>(null);
  const scrollProgressRef = useRef<number>(0);

  const [profile, setProfile] = useState<ProfileSeed>(SEED_PROFILE);
  const [activeOfferCert, setActiveOfferCert] = useState<CertificationItem | null>(null);
  const [scrolledHeader, setScrolledHeader] = useState(false);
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

  const jamwahOfferCert =
    profile.certifications.find((c) => c.id === 'cert-jamwah-offer' && c.published) ?? null;

  // Live Firestore sync with instant seed fallback
  useEffect(() => {
    const unsubscribe = subscribePublicPortfolio((updated) => {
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
      requestAnimationFrame(() => ScrollTrigger.refresh());
    });
    return unsubscribe;
  }, []);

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

  // Drive Lenis smooth scrolling via gsap.ticker on fine-pointer devices; native momentum on touch
  useEffect(() => {
    const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isTouchOnly = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

    if (isReduced || isTouchOnly) return;

    const lenis = new Lenis({
      duration: 1.05,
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
            y: 18,
            opacity: 0,
            duration: 0.65,
            stagger: 0.08,
            delay: 0.55,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          });
        }

        const heroHeading = rootRef.current?.querySelector('.hero-wdth-heading');
        if (heroHeading && heroRef.current) {
          gsap.fromTo(
            heroHeading,
            { fontVariationSettings: "'wdth' 88" },
            {
              fontVariationSettings: "'wdth' 118",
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

        const sectionHeadings = gsap.utils.toArray<HTMLElement>('.section-wdth-heading');
        sectionHeadings.forEach((heading) => {
          gsap.fromTo(
            heading,
            { fontVariationSettings: "'wdth' 78" },
            {
              fontVariationSettings: "'wdth' 114",
              ease: 'none',
              scrollTrigger: {
                trigger: heading,
                start: 'top 92%',
                end: 'top 30%',
                scrub: 0.45,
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
                start: 'top 82%',
                end: 'bottom 55%',
                scrub: 0.35,
              },
            }
          );
        });

        const counterEls = gsap.utils.toArray<HTMLElement>('.fact-counter');
        counterEls.forEach((el) => {
          const target = Number(el.dataset.target || '0');
          const suffix = el.dataset.suffix || '';
          const startVal = target >= 1000 ? target - 16 : 0;
          const obj = { val: startVal };

          ScrollTrigger.create({
            trigger: el,
            start: 'top 90%',
            once: true,
            onEnter: () => {
              gsap.to(obj, {
                val: target,
                duration: target >= 1000 ? 0.85 : 0.9,
                ease: 'power2.out',
                onUpdate: () => {
                  el.textContent = `${Math.round(obj.val)}${suffix}`;
                },
                onComplete: () => {
                  el.textContent = `${target}${suffix}`;
                },
              });
            },
          });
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
        className={`fixed top-0 inset-x-0 z-40 h-14 sm:h-16 px-safe flex items-center justify-between gap-8 transition-colors duration-200 ${
          scrolledHeader
            ? 'bg-[var(--paper)] border-b border-[var(--rule)]'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <a
          href="#top"
          onClick={(e) => handleSmoothAnchor(e, 'top')}
          className="font-display font-bold text-base sm:text-lg tracking-tight text-[var(--ink)] hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
        >
          Ibrahim Naveed
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium text-[var(--ink-muted)]"
        >
          <a
            href="#about"
            onClick={(e) => handleSmoothAnchor(e, 'about')}
            className="hover:text-[var(--ink)] hover:underline underline-offset-4 decoration-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
          >
            About Me
          </a>
          <a
            href="#experience"
            onClick={(e) => handleSmoothAnchor(e, 'experience')}
            className="hover:text-[var(--ink)] hover:underline underline-offset-4 decoration-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
          >
            Experience
          </a>
          <a
            href="#education"
            onClick={(e) => handleSmoothAnchor(e, 'education')}
            className="hover:text-[var(--ink)] hover:underline underline-offset-4 decoration-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
          >
            Education
          </a>
          <a
            href="#certifications"
            onClick={(e) => handleSmoothAnchor(e, 'certifications')}
            className="hover:text-[var(--ink)] hover:underline underline-offset-4 decoration-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
          >
            Certifications
          </a>
          <a
            href="#projects"
            onClick={(e) => handleSmoothAnchor(e, 'projects')}
            className="hover:text-[var(--ink)] hover:underline underline-offset-4 decoration-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
          >
            Projects
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
        </div>
      </header>

      <main id="top">
        {/* 1. HERO */}
        <section
          ref={heroRef}
          className="relative min-h-[100svh] w-full flex flex-col justify-end bg-[var(--paper)] printout-bands overflow-x-clip"
        >
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-0 bottom-0 left-2 w-5 sprocket-rail pointer-events-none z-10"
          />
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-0 bottom-0 right-2 w-5 sprocket-rail pointer-events-none z-10"
          />

          <CharacterField
            isDark={isDark}
            scrollProgressRef={scrollProgressRef}
            skipTrigger={skipTrigger}
            onPrintComplete={() => setShowSkip(false)}
          />

          <div className="relative z-20 w-full max-w-[1360px] mx-auto px-safe pt-[46svh] sm:pt-[48svh] pb-10 sm:pb-14 lg:pb-16 pointer-events-none">
            <div className="border-t border-[var(--rule-strong)] pt-6 sm:pt-7 pointer-events-auto">
              <div className="hero-copy-anim flex flex-wrap items-center justify-between gap-3 mb-4">
                <p className="text-xs sm:text-sm text-[var(--ink-muted)] tracking-[0.01em]">
                  <span>{profile.name}</span>
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span>{profile.location}</span>
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span>{profile.status}</span>
                </p>

                {showSkip && (
                  <button
                    type="button"
                    onClick={handleSkipPrint}
                    className="tactile-btn text-xs font-medium text-[var(--accent)] underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Skip print
                  </button>
                )}
              </div>

              <h1
                className="hero-copy-anim hero-wdth-heading font-display font-extrabold text-[var(--ink)] tracking-[-0.03em] leading-[0.94] [text-wrap:balance] max-w-[18ch]"
                style={{
                  fontSize: 'clamp(2.35rem, 6vw, 5.2rem)',
                  fontVariationSettings: "'wdth' 88",
                }}
              >
                {profile.headline}
              </h1>

              <div className="hero-copy-anim mt-6 sm:mt-8 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-end">
                <div className="md:col-span-7 space-y-1.5">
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
                    className="inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
                  >
                    <span>View projects</span>
                    <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </MagneticAction>

                  <MagneticAction
                    href="#contact"
                    onClick={(e) => handleSmoothAnchor(e, 'contact')}
                    className="inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] bg-[var(--paper)] hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap shrink-0"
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

        {/* 2. ABOUT ME */}
        <section
          id="about"
          className="relative w-full bg-[var(--band)] band-ledger overflow-x-clip scroll-mt-16"
        >
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-0 bottom-0 left-2 w-5 sprocket-rail pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-0 bottom-0 right-2 w-5 sprocket-rail pointer-events-none"
          />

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
                  About Me
                </h2>

                <p className="text-lg sm:text-[1.24rem] text-[var(--ink)] leading-[1.65] max-w-[54ch]">
                  {profile.about}
                </p>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2">
                  {profile.links.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 transition-colors whitespace-nowrap"
                    >
                      <span>{link.label}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  ))}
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
              {profile.facts.map((fact) => (
                <div key={fact.label} className="space-y-1.5">
                  <div
                    className="fact-counter font-display font-extrabold text-[var(--ink)] tabular-nums leading-none tracking-[-0.03em]"
                    data-target={fact.value}
                    data-suffix={fact.suffix}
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

              <div className="lg:col-span-8 relative pl-7 sm:pl-9">
                <div
                  aria-hidden="true"
                  className="absolute left-0 top-1 bottom-1 w-px bg-[var(--rule)]"
                />
                <div
                  aria-hidden="true"
                  className="timeline-draw-line absolute left-0 top-1 bottom-1 w-[2px] bg-[var(--accent)] origin-top"
                />

                <div className="space-y-10">
                  {profile.experience.map((item) => (
                    <article key={item.id} className="relative space-y-3">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[33px] sm:-left-[41px] top-2 w-2.5 h-2.5 bg-[var(--accent)]"
                      />
                      <p className="text-xs sm:text-sm text-[var(--ink-muted)] tabular-nums">
                        <span>{item.period}</span>
                        <span aria-hidden="true" className="mx-2">·</span>
                        <span>{item.mode}</span>
                      </p>
                      <h3 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)] tracking-[-0.02em]">
                        {item.role}
                        <span className="text-[var(--ink-muted)] font-normal"> — {item.company}</span>
                      </h3>
                      <p className="text-base sm:text-lg text-[var(--ink-muted)] leading-relaxed max-w-[60ch]">
                        {item.summary}
                      </p>

                      {item.id === 'jamwah-studios' && jamwahOfferCert && (
                        <div className="pt-4 max-w-[620px]">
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
                                  alt={jamwahOfferCert.title}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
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
                              <p className="text-xs text-[var(--ink-muted)]">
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
                                  className="tactile-btn inline-flex items-center gap-1.5 h-9 px-3.5 text-xs sm:text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] bg-[var(--paper)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
                                >
                                  <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>View full letter</span>
                                </button>

                                {jamwahOfferCert.verifyUrl && (
                                  <a
                                    href={jamwahOfferCert.verifyUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[var(--accent)] hover:underline underline-offset-4 whitespace-nowrap"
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
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <PerforationEdge fromBg="var(--paper)" toBg="var(--band)" />

        {/* 4. EDUCATION */}
        <section
          id="education"
          className="relative w-full bg-[var(--band)] band-ledger overflow-x-clip scroll-mt-16"
        >
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-0 bottom-0 left-2 w-5 sprocket-rail pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-0 bottom-0 right-2 w-5 sprocket-rail pointer-events-none"
          />
          <div className="relative z-10 max-w-[1360px] mx-auto px-safe py-20 sm:py-24 lg:py-28">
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

              <div className="lg:col-span-8 relative pl-7 sm:pl-9">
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
                        className="absolute -left-[33px] sm:-left-[41px] top-2 w-2.5 h-2.5 bg-[var(--accent)]"
                      />
                      <p className="text-xs sm:text-sm text-[var(--ink-muted)] tabular-nums">
                        <span>{edu.period}</span>
                        {edu.status && (
                          <>
                            <span aria-hidden="true" className="mx-2">·</span>
                            <span className="text-[var(--accent)] font-medium">{edu.status}</span>
                          </>
                        )}
                      </p>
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

        <PerforationEdge fromBg="var(--band)" toBg="var(--paper)" />

        {/* 5. CERTIFICATIONS */}
        <CertificationsSection
          items={profile.certifications}
          surface="paper"
          excludeIds={jamwahOfferCert ? ['cert-jamwah-offer'] : []}
        />

        <PerforationEdge fromBg="var(--paper)" toBg="var(--band)" />

        {/* 6. PROJECTS */}
        <ProjectsSection
          featured={profile.featuredProjects}
          moreWork={profile.moreWork}
          surface="band"
        />

        <PerforationEdge fromBg="var(--band)" toBg="var(--paper)" />

        {/* 7. STACK */}
        <StackMarquee items={profile.stack} surface="paper" />

        <PerforationEdge fromBg="var(--paper)" toBg="var(--band)" />

        {/* 8. COMMUNITY */}
        <section
          id="community"
          className="relative w-full bg-[var(--band)] band-ledger overflow-x-clip scroll-mt-16"
        >
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-0 bottom-0 left-2 w-5 sprocket-rail pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-0 bottom-0 right-2 w-5 sprocket-rail pointer-events-none"
          />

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
                  Workshops, peer sessions and campus design contributions.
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
        <FaqSection items={profile.faqs} />

        <PerforationEdge fromBg="var(--paper)" toBg="var(--band)" />

        {/* 10. CONTACT */}
        <ContactSection profile={profile} />

        <PerforationEdge fromBg="var(--band)" toBg="var(--paper)" />
      </main>

      <footer className="bg-[var(--paper)] px-safe pt-8 pb-20 sm:pb-10">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs sm:text-sm text-[var(--ink-muted)]">
          <p>
            <span>© 2026 {profile.name}</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>{profile.location}</span>
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a
              href={`mailto:${profile.email}`}
              className="hover:text-[var(--accent)] transition-colors whitespace-nowrap"
            >
              {profile.email}
            </a>
            <a
              href="#top"
              onClick={(e) => handleSmoothAnchor(e, 'top')}
              className="hover:text-[var(--ink)] transition-colors whitespace-nowrap"
            >
              Back to top
            </a>
          </div>
        </div>
      </footer>

      <AskPanel profile={profile} />
      {activeOfferCert && (
        <CertificateLightbox cert={activeOfferCert} onClose={() => setActiveOfferCert(null)} />
      )}
    </div>
  );
}
