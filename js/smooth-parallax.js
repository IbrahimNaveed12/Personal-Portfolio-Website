(function () {
  'use strict';

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const Lenis = window.Lenis;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lenis = null;

  if (gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    if (Lenis && !reducedMotion) {
      lenis = new Lenis({
        duration: 1.15,
        easing: function (time) { return Math.min(1, 1.001 - Math.pow(2, -10 * time)); },
        smoothWheel: true
      });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    }

    if (!reducedMotion) {
      const hero = document.querySelector('#home');
      const heroMedia = document.querySelector('.hero-parallax-media');
      if (hero && heroMedia) {
        gsap.fromTo(heroMedia, { yPercent: 0 }, {
          yPercent: 22,
          ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }
        });
      }

      document.querySelectorAll('.parallax-window').forEach(function (windowElement) {
        const media = windowElement.querySelector('.parallax-media');
        if (!media) return;
        gsap.fromTo(media, { yPercent: -15 }, {
          yPercent: 15,
          ease: 'none',
          scrollTrigger: {
            trigger: windowElement,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true
          }
        });
      });
    }
  } else {
    console.warn('GSAP or ScrollTrigger did not load; parallax effects are disabled.');
  }

  const aboutHeading = document.querySelector('.about-heading');
  const aboutSvg = aboutHeading && aboutHeading.querySelector('.about-scroll-svg');
  const aboutPath = aboutSvg && aboutSvg.querySelector('path');
  let aboutPathTween = null;
  let aboutPathUpdateQueued = false;

  function updateAboutScrollPath() {
    aboutPathUpdateQueued = false;
    if (!aboutHeading || !aboutSvg || !aboutPath) return;
    const svgBounds = aboutSvg.getBoundingClientRect();
    const headingBounds = aboutHeading.getBoundingClientRect();
    const kicker = aboutHeading.querySelector('.section-kicker');
    const tagline = aboutHeading.querySelector('.about-tagline');
    if (!kicker || !tagline || svgBounds.width < 1 || svgBounds.height < 1) return;
    const kickerBounds = kicker.getBoundingClientRect();
    const taglineBounds = tagline.getBoundingClientRect();
    const width = svgBounds.width;
    const height = svgBounds.height;
    const railX = Math.max(8, headingBounds.left - svgBounds.left - 10);
    const startY = Math.max(2, kickerBounds.top + kickerBounds.height / 2 - svgBounds.top);
    const endY = Math.min(height - 4, taglineBounds.bottom - svgBounds.top + 10);
    const bendY = Math.min(startY + 22, endY - 18);

    aboutSvg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    aboutPath.setAttribute('d', [
      'M ' + railX + ' ' + startY,
      'C ' + (railX + 8) + ' ' + (startY + 10) + ', ' + (railX - 6) + ' ' + (bendY - 4) + ', ' + railX + ' ' + bendY,
      'L ' + railX + ' ' + (endY - 14),
      'Q ' + railX + ' ' + endY + ', ' + (railX + 14) + ' ' + endY,
      'H ' + (width - 10)
    ].join(' '));
    const length = aboutPath.getTotalLength();
    if (aboutPathTween && aboutPathTween.scrollTrigger) aboutPathTween.scrollTrigger.kill();
    if (aboutPathTween) aboutPathTween.kill();
    aboutPath.style.strokeDasharray = String(length);
    aboutPath.style.strokeDashoffset = String(length);

    if (gsap && ScrollTrigger && !reducedMotion) {
      aboutPathTween = gsap.fromTo(aboutPath, { strokeDashoffset: length }, {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: {
          id: 'about-scroll-path',
          trigger: '#about',
          start: 'top 80%',
          end: 'center 40%',
          scrub: .6
        }
      });
      ScrollTrigger.refresh();
    } else {
      aboutPath.style.strokeDasharray = 'none';
      aboutPath.style.strokeDashoffset = '0';
    }
  }

  function queueAboutPathUpdate() {
    if (aboutPathUpdateQueued) return;
    aboutPathUpdateQueued = true;
    window.requestAnimationFrame(updateAboutScrollPath);
  }

  if (aboutHeading && aboutSvg && aboutPath) {
    if ('ResizeObserver' in window) new ResizeObserver(queueAboutPathUpdate).observe(aboutHeading);
    window.addEventListener('resize', queueAboutPathUpdate, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueAboutPathUpdate);
    queueAboutPathUpdate();
  }

  function scrollToElement(target) {
    if (lenis) {
      lenis.scrollTo(target, { offset: -80 });
      return;
    }
    const top = target.getBoundingClientRect().top + window.scrollY - 80;
    window.scrollTo({ top: Math.max(0, top), behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  document.addEventListener('click', function (event) {
    const anchor = event.target.closest('a[href^="#"]');
    const backToTop = event.target.closest('[data-scroll-top], .back-to-top, #backToTop');
    if (backToTop) {
      event.preventDefault();
      scrollToElement(document.getElementById('top') || document.body);
      return;
    }
    if (!anchor) return;
    const id = anchor.getAttribute('href').slice(1);
    if (!id) return;
    let target;
    try {
      target = document.getElementById(decodeURIComponent(id));
    } catch (error) {
      console.warn('Could not resolve internal navigation target:', id, error);
      return;
    }
    if (!target) return;
    event.preventDefault();
    scrollToElement(target);
  }, true);

  const footer = document.querySelector('.sticky-footer-outer');
  const footerInner = footer && footer.querySelector('.sticky-footer-inner');
  if (footer && footerInner) {
    let updateQueued = false;
    function syncFooterHeight() {
      updateQueued = false;
      const contentHeight = Math.ceil(Math.max(footerInner.scrollHeight, footerInner.getBoundingClientRect().height));
      const compact = contentHeight > window.innerHeight * .88;
      footer.classList.toggle('is-compact', compact);
      footerInner.classList.toggle('is-compact', compact);
      document.documentElement.style.setProperty('--sticky-footer-height', contentHeight + 'px');
      if (gsap && ScrollTrigger) ScrollTrigger.refresh();
    }
    function queueFooterUpdate() {
      if (updateQueued) return;
      updateQueued = true;
      window.requestAnimationFrame(syncFooterHeight);
    }
    if ('ResizeObserver' in window) {
      new ResizeObserver(queueFooterUpdate).observe(footerInner);
    }
    window.addEventListener('resize', queueFooterUpdate, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueFooterUpdate);
    queueFooterUpdate();
  }

  if (gsap && ScrollTrigger) {
    window.addEventListener('load', function () { ScrollTrigger.refresh(); }, { once: true });
  }
})();
