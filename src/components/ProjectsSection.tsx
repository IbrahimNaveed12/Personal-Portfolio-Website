import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, ChevronDown, ChevronUp, Code2, Maximize2, X } from 'lucide-react';
import type { MoreWorkItem, ProjectItem, ProjectStatus } from '../data/seed';
import { MagneticAction } from './MagneticButton';

interface ProjectsSectionProps {
  featured: ProjectItem[];
  moreWork: MoreWorkItem[];
  surface?: 'paper' | 'band';
}

function getStatusLabel(status: ProjectStatus): string {
  switch (status) {
    case 'live':
      return 'Live';
    case 'publishing soon':
      return 'Publishing soon';
    case 'in development':
      return 'In development';
    default:
      return 'Concept preview';
  }
}

function ProjectPreviewArt({
  kind,
  title,
  imageUrl,
}: {
  kind: ProjectItem['previewKind'];
  title: string;
  imageUrl?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  if (imageUrl && !imgFailed) {
    return (
      <div
        className="project-preview-box relative w-full aspect-[16/10] border border-[var(--rule-strong)] bg-[var(--paper)] overflow-hidden transition-colors duration-150 group-hover:border-[var(--accent)] group-active:border-[var(--accent)] md:transition-transform md:group-active:scale-[0.985]"
        aria-label={`${title} screenshot`}
      >
        <div
          data-parallax="image"
          className="project-preview-parallax relative w-full h-[calc(100%+16px)] -top-2 md:h-full md:top-0 will-change-transform"
        >
          <img
            src={imageUrl}
            alt={`${title} screenshot — web app project by Muhammad Ibrahim Naveed`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => ScrollTrigger.refresh()}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </div>
        <div
          aria-hidden="true"
          className="preview-strip-overlay absolute inset-0 flex flex-col pointer-events-none"
        >
          {[0, 1, 2, 3, 4].map((stripIdx) => (
            <div
              key={stripIdx}
              className="preview-strip flex-1 w-full bg-[var(--paper)]"
              style={{ transformOrigin: 'right center', transform: 'scaleX(0)' }}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="project-preview-box relative w-full h-full min-h-[210px] sm:min-h-[250px] border border-[var(--rule-strong)] bg-[var(--paper)] p-4 sm:p-6 flex flex-col justify-between overflow-hidden transition-colors duration-150 group-hover:border-[var(--accent)] group-active:border-[var(--accent)] md:transition-transform md:group-active:scale-[0.985]"
      aria-label={`${title} interface preview`}
    >
      <div
        data-parallax="schematic"
        className="project-preview-parallax flex-1 flex flex-col justify-between will-change-transform"
      >
      {/* Top window strip with subtle ambient scan */}
      <div className="schematic-scan flex items-center justify-between pb-3 border-b border-[var(--rule)] text-[11px] font-code text-[var(--ink-muted)]">
        <span className="truncate">
          {kind === 'portal' && 'pathway-nat / mock-test'}
          {kind === 'ats' && 'hiretrack / pipeline'}
          {kind === 'api' && 'GET /api/books/'}
          {kind === 'tasks' && 'tasks / filter=open'}
          {kind === 'banking' && 'nexus / pin-guard'}
        </span>
        <span className="shrink-0 ml-2 inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] schematic-pulse"
          />
          {kind === 'portal' && '01:29:40'}
          {kind === 'ats' && 'Django'}
          {kind === 'api' && '200 OK'}
          {kind === 'tasks' && 'CRUD'}
          {kind === 'banking' && '3 tries'}
        </span>
      </div>

      {/* Domain-specific minimal schematic graphic with subtle always-on motion */}
      <div className="my-auto py-4 space-y-3">
        {kind === 'portal' && (
          <div className="space-y-2.5">
            <div className="h-3 w-4/5 bg-[var(--ink)] opacity-85" />
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="h-9 border border-[var(--rule-strong)] flex items-center px-3 text-xs font-code text-[var(--ink-muted)]">
                A. Option
              </div>
              <div className="h-9 bg-[var(--accent)] text-[var(--accent-ink)] flex items-center px-3 text-xs font-code schematic-pulse">
                B. Selected
              </div>
              <div className="h-9 border border-[var(--rule)] flex items-center px-3 text-xs font-code text-[var(--ink-muted)]">
                C. Option
              </div>
              <div className="h-9 border border-[var(--rule)] flex items-center px-3 text-xs font-code text-[var(--ink-muted)]">
                D. Option
              </div>
            </div>
          </div>
        )}

        {kind === 'ats' && (
          <div className="grid grid-cols-3 gap-2">
            {['Applied', 'Review', 'Shortlist'].map((col, idx) => (
              <div key={col} className="space-y-2 border border-[var(--rule)] p-2.5">
                <div className="text-[10px] font-code text-[var(--ink-muted)]">{col}</div>
                <div
                  className={`h-5 w-full ${idx === 1 ? 'schematic-pulse' : ''}`}
                  style={{
                    backgroundColor: idx === 1 ? 'var(--highlight)' : 'var(--band)',
                  }}
                />
                <div className="h-4 w-3/4 bg-[var(--band)]" />
              </div>
            ))}
          </div>
        )}

        {kind === 'api' && (
          <pre className="font-code text-[11px] sm:text-xs leading-[1.55] text-[var(--ink)] overflow-hidden">
{`{
  "title": "Clean Code",
  "price": "1850",
  "stock": 14,
  "available": true
}`}<span aria-hidden="true" className="schematic-cursor" />
          </pre>
        )}

        {kind === 'tasks' && (
          <div className="space-y-2">
            {[
              { label: 'Write ORM models', done: true },
              { label: 'Add status filter', done: true },
              { label: 'Upload attachment', done: false },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 px-3 py-2 border border-[var(--rule)] text-xs"
              >
                <span className={row.done ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink)]'}>
                  {row.label}
                </span>
                <span
                  className={`text-[10px] font-code shrink-0 ${!row.done ? 'schematic-pulse' : ''}`}
                  style={{ color: row.done ? 'var(--accent)' : 'var(--ink-muted)' }}
                >
                  {row.done ? 'DONE' : 'OPEN'}
                </span>
              </div>
            ))}
          </div>
        )}

        {kind === 'banking' && (
          <div className="grid grid-cols-12 gap-3 items-center">
            <div className="col-span-7 border border-[var(--rule-strong)] p-3 space-y-2">
              <div className="text-[10px] font-code text-[var(--ink-muted)]">PIN ENTRY</div>
              <div className="flex gap-2">
                {[0, 1, 2, 3].map((dot) => (
                  <div
                    key={dot}
                    className="w-3 h-3 rounded-full schematic-pin-dot"
                    style={{
                      backgroundColor: dot < 2 ? 'var(--accent)' : 'var(--band)',
                      border: '1px solid var(--rule-strong)',
                      animationDelay: `${dot * 0.35}s`,
                    }}
                  />
                ))}
              </div>
              <div className="h-1.5 w-2/3 bg-[var(--highlight)] schematic-pulse" />
            </div>
            <div className="col-span-5 grid grid-cols-3 gap-1">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-6 border border-[var(--rule)] flex items-center justify-center font-code text-[10px] text-[var(--ink-muted)]"
                >
                  {n}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom meta hairline */}
      <div className="flex items-center justify-between pt-2.5 border-t border-[var(--rule)] text-[11px] text-[var(--ink-muted)]">
        <span>Preview schematic</span>
        <span className="font-code">{kind.toUpperCase()}</span>
      </div>
      </div>

      {/* Printer-head unmasking strips (animate via transform scaleX on scroll) */}
      <div
        aria-hidden="true"
        className="preview-strip-overlay absolute inset-0 flex flex-col pointer-events-none"
      >
        {[0, 1, 2, 3, 4].map((stripIdx) => (
          <div
            key={stripIdx}
            className="preview-strip flex-1 w-full bg-[var(--paper)]"
            style={{ transformOrigin: 'right center', transform: 'scaleX(0)' }}
          />
        ))}
      </div>
    </div>
  );
}

export function ProjectsSection({ featured, moreWork, surface = 'paper' }: ProjectsSectionProps) {
  const sectionBg = surface === 'band' ? 'bg-[var(--band)] band-ledger' : 'bg-[var(--paper)]';
  const cardBg = surface === 'band' ? 'bg-[var(--paper)]' : 'bg-[var(--band)]';
  const sectionRef = useRef<HTMLElement | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [showMoreProjects, setShowMoreProjects] = useState(false);

  const visibleProjects = featured.filter((p) => p.published !== false && p.hidden !== true);
  const featuredItems = visibleProjects.filter((p) => p.featured !== false);
  const nonFeaturedItems = visibleProjects.filter((p) => p.featured === false);

  const featuredKey = featuredItems.map((p) => p.id).join('|');
  const nonFeaturedKey = nonFeaturedItems.map((p) => p.id).join('|');
  const moreWorkKey = moreWork.map((m) => m.id).join('|');

  // Scroll choreography:
  // - Desktop (>=768px): keeps existing GSAP card entrance + strip unmasking + sticky stacking.
  // - Mobile (<768px): dedicated CSS transform+opacity reveal (threshold 0.08), staggered inner
  //   elements, and 60fps requestAnimationFrame parallax/scale zoom on previews.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      section.classList.remove('projects-mobile-motion');
      return;
    }
    if (typeof IntersectionObserver === 'undefined') return;

    const mobileMq = window.matchMedia('(max-width: 767px)');
    let cleanupMode: (() => void) | null = null;

    const setup = () => {
      cleanupMode?.();
      cleanupMode = null;

      if (mobileMq.matches) {
        section.classList.add('projects-mobile-motion');
        const sheets = Array.from(section.querySelectorAll<HTMLElement>('.project-sheet-item'));
        const parallaxTargets = Array.from(
          section.querySelectorAll<HTMLElement>('.project-sheet-item .project-preview-parallax')
        );
        const rows = Array.from(section.querySelectorAll<HTMLElement>('.project-more-row'));
        const seenRows = new WeakSet<Element>();

        // Prepare initial reveal state (only already-visible cards skip waiting for scroll)
        sheets.forEach((sheet) => {
          if (sheet.dataset.reveal === 'true') return;
          const rect = sheet.getBoundingClientRect();
          if (rect.top < window.innerHeight * 0.85 && rect.bottom > 0) {
            sheet.dataset.reveal = 'true';
          } else {
            sheet.dataset.reveal = 'false';
          }
        });

        const mobileCardObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              const el = entry.target as HTMLElement;
              el.dataset.reveal = 'true';
              mobileCardObserver.unobserve(el);
            });
          },
          { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
        );

        sheets.forEach((sheet) => {
          if (sheet.dataset.reveal !== 'true') {
            mobileCardObserver.observe(sheet);
          }
        });

        const rowObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry, idx) => {
              if (!entry.isIntersecting || seenRows.has(entry.target)) return;
              seenRows.add(entry.target);
              rowObserver.unobserve(entry.target);
              gsap.fromTo(
                entry.target,
                { y: 12, opacity: 0.7 },
                {
                  y: 0,
                  opacity: 1,
                  duration: 0.4,
                  delay: Math.min(idx * 0.04, 0.16),
                  ease: 'power2.out',
                  clearProps: 'transform,opacity',
                }
              );
            });
          },
          { threshold: 0.05 }
        );
        rows.forEach((row) => rowObserver.observe(row));

        // 60fps continuous scroll-linked parallax + subtle 1.0 -> 1.04 scale zoom on previews
        let rafId = 0;
        const updateParallax = () => {
          rafId = 0;
          const vh = window.innerHeight || 1;
          const vCenter = vh * 0.5;

          for (let i = 0; i < parallaxTargets.length; i += 1) {
            const target = parallaxTargets[i];
            const host = target.parentElement;
            if (!host) continue;
            const rect = host.getBoundingClientRect();
            if (rect.bottom < -60 || rect.top > vh + 60) continue;

            const cardCenter = rect.top + rect.height * 0.5;
            const progress = Math.max(-1, Math.min(1, (cardCenter - vCenter) / (vh * 0.65)));
            const centerFactor = 1 - Math.abs(progress);
            const scale = (1 + centerFactor * 0.04).toFixed(4);
            const isImage = target.dataset.parallax === 'image';
            const py = (progress * (isImage ? -6 : -7)).toFixed(2);
            target.style.transform = `translate3d(0, ${py}px, 0) scale(${scale})`;
          }
        };

        const scheduleParallax = () => {
          if (!rafId) {
            rafId = window.requestAnimationFrame(updateParallax);
          }
        };

        updateParallax();
        window.addEventListener('scroll', scheduleParallax, { passive: true });
        window.addEventListener('resize', scheduleParallax, { passive: true });

        cleanupMode = () => {
          mobileCardObserver.disconnect();
          rowObserver.disconnect();
          window.removeEventListener('scroll', scheduleParallax);
          window.removeEventListener('resize', scheduleParallax);
          if (rafId) window.cancelAnimationFrame(rafId);
          parallaxTargets.forEach((target) => {
            target.style.transform = '';
          });
        };
        return;
      }

      // Desktop (>= 768px): keep original GSAP choreography intact
      section.classList.remove('projects-mobile-motion');
      section.querySelectorAll<HTMLElement>('.project-sheet-item').forEach((sheet) => {
        delete sheet.dataset.reveal;
      });

      const seenCards = new WeakSet<Element>();
      const seenPreviews = new WeakSet<Element>();
      const seenRows = new WeakSet<Element>();

      const cardObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting || seenCards.has(entry.target)) return;
            seenCards.add(entry.target);
            cardObserver.unobserve(entry.target);
            gsap.fromTo(
              entry.target,
              { y: 20, opacity: 0.72 },
              {
                y: 0,
                opacity: 1,
                duration: 0.5,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              }
            );
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -2% 0px' }
      );

      const previewObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting || seenPreviews.has(entry.target)) return;
            seenPreviews.add(entry.target);
            previewObserver.unobserve(entry.target);
            const strips = entry.target.querySelectorAll<HTMLElement>('.preview-strip');
            if (!strips.length) return;
            gsap.fromTo(
              strips,
              { scaleX: 1 },
              {
                scaleX: 0,
                duration: 0.55,
                stagger: 0.055,
                ease: 'power3.out',
              }
            );
          });
        },
        { threshold: 0.05, rootMargin: '0px 0px -2% 0px' }
      );

      const rowObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry, idx) => {
            if (!entry.isIntersecting || seenRows.has(entry.target)) return;
            seenRows.add(entry.target);
            rowObserver.unobserve(entry.target);
            gsap.fromTo(
              entry.target,
              { y: 12, opacity: 0.7 },
              {
                y: 0,
                opacity: 1,
                duration: 0.4,
                delay: Math.min(idx * 0.04, 0.16),
                ease: 'power2.out',
                clearProps: 'transform,opacity',
              }
            );
          });
        },
        { threshold: 0.05 }
      );

      section.querySelectorAll<HTMLElement>('.project-sheet-item').forEach((s) => cardObserver.observe(s));
      section.querySelectorAll<HTMLElement>('.project-preview-box').forEach((b) => previewObserver.observe(b));
      section.querySelectorAll<HTMLElement>('.project-more-row').forEach((r) => rowObserver.observe(r));

      cleanupMode = () => {
        cardObserver.disconnect();
        previewObserver.disconnect();
        rowObserver.disconnect();
      };
    };

    setup();
    mobileMq.addEventListener('change', setup);

    return () => {
      mobileMq.removeEventListener('change', setup);
      cleanupMode?.();
    };
  }, [featuredKey, nonFeaturedKey, moreWorkKey, showMoreProjects]);

  // Open detail modal with GSAP Flip motion
  const openProject = (project: ProjectItem, e: React.MouseEvent<HTMLElement>) => {
    lastTriggerRef.current = e.currentTarget;
    const prefersReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduce) {
      const state = Flip.getState(e.currentTarget);
      setSelectedProject(project);
      requestAnimationFrame(() => {
        if (modalRef.current) {
          Flip.from(state, {
            targets: modalRef.current,
            duration: 0.42,
            ease: 'power3.out',
            scale: true,
            absolute: false,
            simple: true,
            onEnter: (els) =>
              gsap.fromTo(els, { opacity: 0.65 }, { opacity: 1, duration: 0.25 }),
          });
        }
      });
    } else {
      setSelectedProject(project);
    }
  };

  const closeProject = () => {
    setSelectedProject(null);
    requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  };

  useEffect(() => {
    if (!selectedProject) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeProject();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [selectedProject]);

  // Refresh ScrollTrigger once cards mount or expand
  useEffect(() => {
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [featuredItems.length, nonFeaturedItems.length, showMoreProjects]);

  return (
    <section
      id="projects"
      ref={sectionRef}
      className={`relative w-full ${sectionBg} overflow-x-clip scroll-mt-16`}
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
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-10 sm:pb-14 border-b border-[var(--rule-strong)]">
          <div className="space-y-3">
            <h2
              className="section-wdth-heading font-display font-extrabold text-[var(--ink)] tracking-[-0.03em] leading-[0.95]"
              style={{
                fontSize: 'clamp(2.3rem, 5.2vw, 4.4rem)',
                fontVariationSettings: "'wdth' 96",
              }}
            >
              Projects
            </h2>
            <p className="text-sm sm:text-base text-[var(--ink-muted)] max-w-[54ch]">
              Featured web apps, REST APIs and full-stack builds. Select any sheet to inspect details.
            </p>
          </div>
          <p className="text-sm font-medium text-[var(--ink-muted)] tabular-nums shrink-0">
            {featuredItems.length} featured
            {nonFeaturedItems.length + moreWork.length > 0
              ? ` · ${nonFeaturedItems.length + moreWork.length} more`
              : ''}
          </p>
        </div>

        {/* Stacking full-width featured project sheets */}
        {featuredItems.length > 0 && (
          <div className="mt-10 sm:mt-12 space-y-6 sm:space-y-8">
            {featuredItems.map((project, index) => {
              const topOffset = 68 + index * 8;
              const statusLabel = getStatusLabel(project.status);
              const hasHighlightBg = project.status === 'publishing soon';
              const cardStack = (project.stack || []).slice(0, 5);

              return (
                <article
                  key={project.id}
                  className={`project-sheet-item relative lg:sticky ${cardBg} border border-[var(--rule-strong)] transition-colors`}
                  style={{
                    top: `${topOffset}px`,
                    zIndex: 10 + index,
                  }}
                >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-9 p-5 sm:p-6 lg:p-8 items-stretch">
                  {/* Left: Editorial details */}
                  <div className="lg:col-span-7 flex flex-col justify-between gap-5">
                    <div className="space-y-3.5">
                      {/* Unboxed quiet metadata row */}
                      <div
                        data-stagger="3"
                        className="m-stagger flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs sm:text-sm text-[var(--ink-muted)]"
                      >
                        <span
                          className={`font-medium ${
                            hasHighlightBg
                              ? 'bg-[var(--highlight)] text-[var(--highlight-ink)] px-2 py-0.5'
                              : project.status === 'live'
                                ? 'text-[var(--accent)]'
                                : 'text-[var(--ink)]'
                          }`}
                        >
                          {statusLabel}
                        </span>
                        {cardStack.length > 0 && <span aria-hidden="true">·</span>}
                        {cardStack.map((tech) => (
                          <span
                            key={tech}
                            className="text-xs font-medium px-2 py-0.5 border border-[var(--rule)] text-[var(--ink-muted)]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>

                      <h3
                        data-stagger="1"
                        className="m-stagger font-display font-bold text-[var(--ink)] tracking-[-0.025em] leading-[1.06] [text-wrap:balance]"
                        style={{ fontSize: 'clamp(1.5rem, 2.6vw, 2.3rem)' }}
                      >
                        <button
                          type="button"
                          onClick={(e) => openProject(project, e)}
                          className="text-left hover:text-[var(--accent)] active:text-[var(--accent)] transition-colors cursor-pointer"
                        >
                          {project.title}
                        </button>
                      </h3>

                      <p
                        data-stagger="2"
                        className="m-stagger text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed max-w-[56ch] line-clamp-2 sm:line-clamp-1"
                      >
                        {project.summary}
                      </p>
                    </div>

                    {/* Action buttons — render ONLY when links exist */}
                    <div
                      data-stagger="4"
                      className="m-stagger flex flex-wrap items-center gap-3 pt-2"
                    >
                      {project.liveUrl && (
                        <MagneticAction
                          href={project.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] active:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
                        >
                          <span>Live demo</span>
                          <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                        </MagneticAction>
                      )}

                      {project.codeUrl && (
                        <MagneticAction
                          href={project.codeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] active:border-[var(--accent)] active:text-[var(--accent)] whitespace-nowrap shrink-0"
                        >
                          <Code2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Code</span>
                        </MagneticAction>
                      )}

                      <button
                        type="button"
                        onClick={(e) => openProject(project, e)}
                        className="tactile-btn inline-flex items-center gap-1.5 h-11 px-3 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] active:text-[var(--accent)] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Details</span>
                      </button>
                    </div>
                  </div>

                  {/* Right: Unmasking schematic preview panel */}
                  <button
                    type="button"
                    data-stagger="0"
                    onClick={(e) => openProject(project, e)}
                    aria-label={`Open details for ${project.title}`}
                    className="m-stagger group lg:col-span-5 text-left cursor-pointer focus-visible:outline-2"
                  >
                    <ProjectPreviewArt
                      kind={project.previewKind}
                      title={project.title}
                      imageUrl={project.imageUrl}
                    />
                  </button>
                </div>
              </article>
            );
          })}
          </div>
        )}

        {/* Collapsible non-featured projects ("Show more" / "Show less") */}
        {nonFeaturedItems.length > 0 && (
          <div className="mt-10 sm:mt-12 space-y-6">
            <div className="flex justify-center sm:justify-start">
              <button
                type="button"
                aria-expanded={showMoreProjects}
                aria-controls="more-projects-list"
                onClick={() => setShowMoreProjects((prev) => !prev)}
                className="tactile-btn inline-flex items-center gap-2 min-h-[44px] px-5 text-sm font-medium border border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] active:border-[var(--accent)] active:text-[var(--accent)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>
                  {showMoreProjects
                    ? 'Show less'
                    : `Show more (${nonFeaturedItems.length})`}
                </span>
                {showMoreProjects ? (
                  <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
              </button>
            </div>

            {showMoreProjects && (
              <div id="more-projects-list" className="space-y-6 sm:space-y-8">
                {nonFeaturedItems.map((project) => {
                  const statusLabel = getStatusLabel(project.status);
                  const hasHighlightBg = project.status === 'publishing soon';
                  const cardStack = (project.stack || []).slice(0, 5);

                  return (
                    <article
                      key={project.id}
                      className={`project-sheet-item relative ${cardBg} border border-[var(--rule-strong)] transition-colors`}
                    >
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-9 p-5 sm:p-6 lg:p-8 items-stretch">
                        <div className="lg:col-span-7 flex flex-col justify-between gap-5">
                          <div className="space-y-3.5">
                            <div
                              data-stagger="3"
                              className="m-stagger flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs sm:text-sm text-[var(--ink-muted)]"
                            >
                              <span
                                className={`font-medium ${
                                  hasHighlightBg
                                    ? 'bg-[var(--highlight)] text-[var(--highlight-ink)] px-2 py-0.5'
                                    : project.status === 'live'
                                      ? 'text-[var(--accent)]'
                                      : 'text-[var(--ink)]'
                                }`}
                              >
                                {statusLabel}
                              </span>
                              {cardStack.length > 0 && <span aria-hidden="true">·</span>}
                              {cardStack.map((tech) => (
                                <span
                                  key={tech}
                                  className="text-xs font-medium px-2 py-0.5 border border-[var(--rule)] text-[var(--ink-muted)]"
                                >
                                  {tech}
                                </span>
                              ))}
                            </div>

                            <h3
                              data-stagger="1"
                              className="m-stagger font-display font-bold text-[var(--ink)] tracking-[-0.025em] leading-[1.06] [text-wrap:balance]"
                              style={{ fontSize: 'clamp(1.5rem, 2.6vw, 2.3rem)' }}
                            >
                              <button
                                type="button"
                                onClick={(e) => openProject(project, e)}
                                className="text-left hover:text-[var(--accent)] active:text-[var(--accent)] transition-colors cursor-pointer"
                              >
                                {project.title}
                              </button>
                            </h3>

                            <p
                              data-stagger="2"
                              className="m-stagger text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed max-w-[56ch] line-clamp-2 sm:line-clamp-1"
                            >
                              {project.summary}
                            </p>
                          </div>

                          <div
                            data-stagger="4"
                            className="m-stagger flex flex-wrap items-center gap-3 pt-2"
                          >
                            {project.liveUrl && (
                              <MagneticAction
                                href={project.liveUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] active:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
                              >
                                <span>Live demo</span>
                                <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                              </MagneticAction>
                            )}

                            {project.codeUrl && (
                              <MagneticAction
                                href={project.codeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] active:border-[var(--accent)] active:text-[var(--accent)] whitespace-nowrap shrink-0"
                              >
                                <Code2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Code</span>
                              </MagneticAction>
                            )}

                            <button
                              type="button"
                              onClick={(e) => openProject(project, e)}
                              className="tactile-btn inline-flex items-center gap-1.5 h-11 px-3 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] active:text-[var(--accent)] cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Details</span>
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          data-stagger="0"
                          onClick={(e) => openProject(project, e)}
                          aria-label={`Open details for ${project.title}`}
                          className="m-stagger group lg:col-span-5 text-left cursor-pointer focus-visible:outline-2"
                        >
                          <ProjectPreviewArt
                            kind={project.previewKind}
                            title={project.title}
                            imageUrl={project.imageUrl}
                          />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* More work — compact hairline list */}
        <div className="mt-20 sm:mt-24 pt-10 border-t border-[var(--rule-strong)]">
          <h3 className="font-display font-bold text-xl sm:text-2xl text-[var(--ink)] tracking-[-0.02em] mb-6">
            More work
          </h3>

          <div className="divide-y divide-[var(--rule)] border-t border-b border-[var(--rule)]">
            {moreWork.map((item) => (
              <div
                key={item.id}
                className="project-more-row py-5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-baseline active:bg-[var(--band)]/60"
              >
                <div className="md:col-span-4 font-medium text-base text-[var(--ink)]">
                  {item.title}
                </div>
                <div className="md:col-span-5 text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed">
                  {item.summary}
                </div>
                <div className="md:col-span-3 flex flex-wrap md:justify-end items-center gap-4 pt-1 md:pt-0">
                  {item.liveUrl && (
                    <a
                      href={item.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)] hover:underline underline-offset-4 whitespace-nowrap"
                    >
                      <span>Live demo</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  )}
                  {item.codeUrl && (
                    <a
                      href={item.codeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 whitespace-nowrap"
                    >
                      <span>Code</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Flip-animated Detail Modal */}
      {selectedProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/65"
          onClick={closeProject}
        >
          <div
            ref={modalRef}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90svh] overflow-y-auto bg-[var(--paper)] border border-[var(--rule-strong)] p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--rule)] pb-4">
              <div className="space-y-1.5">
                <p className="text-xs sm:text-sm text-[var(--ink-muted)]">
                  <span
                    className={
                      selectedProject.status === 'publishing soon'
                        ? 'bg-[var(--highlight)] text-[var(--highlight-ink)] px-2 py-0.5 font-medium'
                        : selectedProject.status === 'live'
                          ? 'text-[var(--accent)] font-medium'
                          : 'font-medium text-[var(--ink)]'
                    }
                  >
                    {getStatusLabel(selectedProject.status)}
                  </span>
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span>{selectedProject.stack.join(' · ')}</span>
                </p>
                <h3
                  id="project-modal-title"
                  className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)] tracking-[-0.02em]"
                >
                  {selectedProject.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={closeProject}
                aria-label="Close project details"
                className="tactile-btn inline-flex items-center justify-center w-10 h-10 border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-[220px]">
              <ProjectPreviewArt
                kind={selectedProject.previewKind}
                title={selectedProject.title}
                imageUrl={selectedProject.imageUrl}
              />
            </div>

            <p className="text-base text-[var(--ink)] leading-relaxed">
              {selectedProject.details}
            </p>

            {(selectedProject.problem?.trim() ||
              selectedProject.built?.trim() ||
              selectedProject.takeaway?.trim()) && (
              <div className="space-y-3.5 pt-2">
                {selectedProject.problem?.trim() && (
                  <div className="border-l-2 border-[var(--accent)] bg-[var(--band)] px-4 py-3 space-y-1">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                      Problem
                    </h4>
                    <p className="text-sm sm:text-base text-[var(--ink)] leading-relaxed whitespace-pre-line">
                      {selectedProject.problem.trim()}
                    </p>
                  </div>
                )}
                {selectedProject.built?.trim() && (
                  <div className="border-l-2 border-[var(--accent)] bg-[var(--band)] px-4 py-3 space-y-1">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                      What I built
                    </h4>
                    <p className="text-sm sm:text-base text-[var(--ink)] leading-relaxed whitespace-pre-line">
                      {selectedProject.built.trim()}
                    </p>
                  </div>
                )}
                {selectedProject.takeaway?.trim() && (
                  <div className="border-l-2 border-[var(--highlight)] bg-[var(--band)] px-4 py-3 space-y-1">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                      Key takeaway
                    </h4>
                    <p className="text-sm sm:text-base text-[var(--ink)] leading-relaxed whitespace-pre-line">
                      {selectedProject.takeaway.trim()}
                    </p>
                  </div>
                )}
              </div>
            )}

            {(selectedProject.liveUrl || selectedProject.codeUrl) ? (
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--rule)]">
                {selectedProject.liveUrl && (
                  <a
                    href={selectedProject.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tactile-btn inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap"
                  >
                    <span>Live demo</span>
                    <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </a>
                )}
                {selectedProject.codeUrl && (
                  <a
                    href={selectedProject.codeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tactile-btn inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap"
                  >
                    <Code2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Code</span>
                  </a>
                )}
              </div>
            ) : (
              <p className="text-sm text-[var(--ink-muted)] pt-2 border-t border-[var(--rule)]">
                Links are not published yet for this project.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
