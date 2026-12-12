(function () {
  'use strict';

  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const themeToggle = document.getElementById('themeToggle');
  const menuToggle = document.getElementById('mobileMenuToggle');
  const primaryNav = document.getElementById('primaryNav');
  const introOverlay = document.getElementById('introOverlay');
  const skipIntro = document.getElementById('skipIntro');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches;
  root.classList.add('js-ready');

  // Theme: follow the operating system until the visitor makes a manual choice.
  function applyTheme(theme, persist) {
    const nextTheme = theme === 'dark' ? 'dark' : 'light';
    root.dataset.theme = nextTheme;
    if (themeToggle) {
      const nextLabel = nextTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
      themeToggle.setAttribute('aria-label', nextLabel);
      themeToggle.setAttribute('title', nextLabel);
    }
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', nextTheme === 'dark' ? '#090D16' : '#F6F7F9');
    if (persist) {
      try { localStorage.setItem('min-portfolio-theme', nextTheme); } catch (_) { /* Storage may be unavailable. */ }
    }
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
    });
  }

  // Mobile navigation.
  function closeMenu() {
    if (!menuToggle || !primaryNav) return;
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open navigation menu');
    primaryNav.classList.remove('is-open');
  }
  if (menuToggle && primaryNav) {
    menuToggle.addEventListener('click', function () {
      const opening = menuToggle.getAttribute('aria-expanded') !== 'true';
      menuToggle.setAttribute('aria-expanded', String(opening));
      menuToggle.setAttribute('aria-label', opening ? 'Close navigation menu' : 'Open navigation menu');
      primaryNav.classList.toggle('is-open', opening);
    });
    primaryNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });
    document.addEventListener('click', function (event) {
      if (!primaryNav.contains(event.target) && !menuToggle.contains(event.target)) closeMenu();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeMenu();
    });
  }

  // Compact glass navigation after scrolling.
  function updateHeader() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 24);
  }
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });

  // Refined custom cursor: dot/ring/glow, disabled for touch and reduced motion.
  if (finePointer) {
    const cursorDot = document.querySelector('.cursor-dot');
    const cursorRing = document.querySelector('.cursor-ring');
    const cursorGlow = document.querySelector('.cursor-glow');
    let ringX = 0;
    let ringY = 0;
    let targetX = 0;
    let targetY = 0;

    window.addEventListener('mousemove', function (event) {
      targetX = event.clientX;
      targetY = event.clientY;
      if (cursorDot) cursorDot.style.transform = 'translate(' + (targetX - 3) + 'px,' + (targetY - 3) + 'px)';
      if (cursorGlow) cursorGlow.style.transform = 'translate(' + (targetX - 120) + 'px,' + (targetY - 120) + 'px)';
      document.body.classList.add('cursor-active');
    }, { passive: true });

    function animateCursor() {
      ringX += (targetX - ringX) * 0.16;
      ringY += (targetY - ringY) * 0.16;
      if (cursorRing) cursorRing.style.transform = 'translate(' + (ringX - 17) + 'px,' + (ringY - 17) + 'px)';
      requestAnimationFrame(animateCursor);
    }
    animateCursor();

    document.querySelectorAll('a, button, input, textarea, [role="button"]').forEach(function (element) {
      element.addEventListener('mouseenter', function () { document.body.classList.add('cursor-hover'); });
      element.addEventListener('mouseleave', function () { document.body.classList.remove('cursor-hover'); });
    });
    document.addEventListener('mouseleave', function () { document.body.classList.remove('cursor-active'); });
  }

  // Bonus coursework archive.
  const archiveToggle = document.querySelector('.archive-toggle');
  const archivePanel = document.getElementById('archivePanel');
  if (archiveToggle && archivePanel) {
    archiveToggle.addEventListener('click', function () {
      const opening = archivePanel.hidden;
      archivePanel.hidden = !opening;
      archiveToggle.setAttribute('aria-expanded', String(opening));
      archiveToggle.firstChild.textContent = opening ? 'Hide additional entries ' : 'Show 6 more entries ';
      archiveToggle.querySelector('span').textContent = opening ? '−' : '+';
    });
  }

  // Current section indicator in the navigation.
  const sections = Array.from(document.querySelectorAll('main section[id]'));
  const navLinks = Array.from(document.querySelectorAll('.nav-link'));
  if ('IntersectionObserver' in window && navLinks.length) {
    const sectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (link) {
          const active = link.getAttribute('href') === '#' + entry.target.id;
          link.classList.toggle('active', active);
        });
      });
    }, { rootMargin: '-30% 0px -60% 0px', threshold: 0 });
    sections.forEach(function (section) { sectionObserver.observe(section); });
  }

  // Cinematic MIN intro: five seconds, skippable, and absent for reduced-motion visitors.
  function finishIntro() {
    if (!introOverlay) return;
    introOverlay.classList.add('is-done');
    introOverlay.setAttribute('aria-hidden', 'true');
    window.setTimeout(function () {
      introOverlay.style.display = 'none';
    }, 550);
  }
  if (introOverlay) {
    if (reducedMotion) {
      introOverlay.style.display = 'none';
      introOverlay.setAttribute('aria-hidden', 'true');
    } else {
      root.classList.add('intro-active');
      introOverlay.setAttribute('aria-hidden', 'false');
      const buildSteps = [
        { at: 0, percent: 18, status: 'Analyzing profile', active: 0 },
        { at: 850, percent: 46, status: 'Mapping sections', active: 1 },
        { at: 1700, percent: 74, status: 'Assembling interface', active: 2 },
        { at: 2550, percent: 92, status: 'Polishing interactions', active: 2 },
        { at: 3400, percent: 100, status: 'Portfolio ready', active: 2 }
      ];
      const buildLog = document.getElementById('buildLog');
      const buildPercent = document.getElementById('buildPercent');
      const buildStatus = document.getElementById('buildStatus');
      const buildProgress = document.getElementById('buildProgress');
      const logRows = buildLog ? Array.from(buildLog.children) : [];

      buildSteps.forEach(function (step) {
        window.setTimeout(function () {
          if (buildPercent) buildPercent.textContent = step.percent + '%';
          if (buildStatus) buildStatus.textContent = step.status;
          if (buildProgress) buildProgress.style.transform = 'scaleX(' + (step.percent / 100) + ')';
          logRows.forEach(function (row, index) {
            row.classList.toggle('is-done', index < step.active);
            row.classList.toggle('is-active', index === step.active);
          });
        }, step.at);
      });
      window.setTimeout(finishIntro, 4450);
      if (skipIntro) skipIntro.addEventListener('click', finishIntro);
    }
  }

  // Section reveals. GSAP/ScrollTrigger are progressive enhancements, never a requirement.
  const revealTargets = document.querySelectorAll(
    '.section-heading, .about-art, .about-copy, .hero-focus-card, .tech-card, .area-card, .timeline-item, .experience-card, .project-card, .project-archive, .achievement-card, .tool-card, .faq-item, .faq-cta, .contact-info, .contact-form'
  );
  revealTargets.forEach(function (element) { element.classList.add('reveal'); });

  if (!reducedMotion && window.gsap && window.ScrollTrigger) {
    try {
      gsap.registerPlugin(ScrollTrigger);
      gsap.utils.toArray('.reveal').forEach(function (element) {
        const interactiveCard = element.matches('.card-interactive');
        const revealStart = { autoAlpha: 0 };
        const revealEnd = {
          autoAlpha: 1,
          duration: .65,
          ease: 'power2.out',
          scrollTrigger: { trigger: element, start: 'top 92%', once: true }
        };
        if (!interactiveCard) {
          revealStart.y = 20;
          revealEnd.y = 0;
        }
        gsap.fromTo(element, revealStart, revealEnd);
      });
      gsap.from('.hero-copy > *', {
        y: 22,
        opacity: 0,
        duration: .72,
        stagger: .07,
        ease: 'power2.out',
        delay: .12
      });
    } catch (_) {
      revealWithObserver();
    }
  } else if (!reducedMotion) {
    revealWithObserver();
  } else {
    revealTargets.forEach(function (element) { element.classList.add('is-visible'); });
  }

  // Scroll compiler: briefly indicates that each entering section is being built.
  const scrollBuild = document.getElementById('scrollBuild');
  const scrollBuildLabel = document.getElementById('scrollBuildLabel');
  let scrollBuildTimer = null;
  if (!reducedMotion && scrollBuild && 'IntersectionObserver' in window) {
    const buildObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        const section = entry.target;
        const heading = section.querySelector('.section-heading h1, .section-heading h2, h1, h2');
        const sectionName = heading ? heading.textContent.trim().replace(/\s+/g, ' ').slice(0, 28) : 'CONTENT';
        if (scrollBuildLabel) scrollBuildLabel.textContent = 'COMPILING · ' + sectionName;
        scrollBuild.classList.remove('is-visible');
        void scrollBuild.offsetWidth;
        scrollBuild.classList.add('is-visible');
        window.clearTimeout(scrollBuildTimer);
        scrollBuildTimer = window.setTimeout(function () {
          scrollBuild.classList.remove('is-visible');
        }, 720);
        buildObserver.unobserve(section);
      });
    }, { threshold: .16, rootMargin: '0px 0px -12% 0px' });
    document.querySelectorAll('main section[id]').forEach(function (section) { buildObserver.observe(section); });
  }

  function revealWithObserver() {
    if (!('IntersectionObserver' in window)) {
      revealTargets.forEach(function (element) { element.classList.add('is-visible'); });
      return;
    }
    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: .08, rootMargin: '0px 0px -35px 0px' });
    revealTargets.forEach(function (element) { observer.observe(element); });
  }

  // Animate portfolio counters when they enter the viewport.
  const counters = document.querySelectorAll('[data-count]');
  const canAnimateCounters = !reducedMotion && 'IntersectionObserver' in window;
  if (canAnimateCounters) {
    counters.forEach(function (counter) { counter.textContent = '0'; });
  }
  function animateCounter(counter) {
    const target = Number(counter.getAttribute('data-count')) || 0;
    if (reducedMotion || !('IntersectionObserver' in window)) {
      counter.textContent = String(target);
      return;
    }
    const start = performance.now();
    const duration = 700;
    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      counter.textContent = String(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  if ('IntersectionObserver' in window) {
    const counterObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          counterObserver.unobserve(entry.target);
        }
      });
    }, { threshold: .45 });
    counters.forEach(function (counter) { counterObserver.observe(counter); });
  }

  // FAQ accordion: one expanded answer at a time.
  document.querySelectorAll('.faq-question').forEach(function (button) {
    button.addEventListener('click', function () {
      const item = button.closest('.faq-item');
      const shouldOpen = !item.classList.contains('is-open');
      document.querySelectorAll('.faq-item').forEach(function (faqItem) {
        faqItem.classList.remove('is-open');
        const faqButton = faqItem.querySelector('.faq-question');
        faqButton.setAttribute('aria-expanded', 'false');
        faqItem.querySelector('.faq-symbol').textContent = '+';
      });
      if (shouldOpen) {
        item.classList.add('is-open');
        button.setAttribute('aria-expanded', 'true');
        item.querySelector('.faq-symbol').textContent = '−';
      }
    });
  });

  // Contact form: prepare a message; the visitor still confirms sending in their own app.
  const contactForm = document.getElementById('contactForm');
  const formHelper = document.getElementById('formHelper');
  const emailButton = document.getElementById('sendEmail');
  const whatsappButton = document.getElementById('sendWhatsapp');
  const contactEmailAddress = 'ibrahimnaveed00@gmail.com';

  function getField(name) {
    return contactForm ? contactForm.elements.namedItem(name) : null;
  }
  function setFieldError(field, message, errorId) {
    if (!field) return;
    field.classList.toggle('invalid', Boolean(message));
    const error = document.getElementById(errorId);
    if (error) error.textContent = message || '';
  }
  function validateContactForm() {
    if (!contactForm) return null;
    const nameField = getField('name');
    const emailField = getField('email');
    const messageField = getField('message');
    const name = nameField.value.trim();
    const email = emailField.value.trim();
    const message = messageField.value.trim();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    setFieldError(nameField, name ? '' : 'Please enter your name.', 'nameError');
    setFieldError(emailField, emailValid ? '' : (email ? 'Enter a valid email address.' : 'Please enter your email address.'), 'emailError');
    setFieldError(messageField, message ? '' : 'Please add a message.', 'messageError');

    if (!name || !emailValid || !message) {
      if (formHelper) {
        formHelper.textContent = 'Please check the highlighted fields and try again.';
        formHelper.className = 'form-helper is-error';
      }
      const firstInvalid = contactForm.querySelector('.invalid');
      if (firstInvalid) firstInvalid.focus();
      return null;
    }
    return {
      name: name,
      email: email,
      subject: getField('subject').value.trim(),
      message: message
    };
  }
  function buildContactMessage(values) {
    return [
      'Hello Muhammad Ibrahim Naveed, I am contacting you from your portfolio website.',
      '',
      'Name: ' + values.name,
      'Email: ' + values.email,
      'Subject: ' + values.subject,
      'Message: ' + values.message
    ].join('\n');
  }
  function setFormNotice(text, state) {
    if (!formHelper) return;
    formHelper.textContent = text;
    formHelper.className = 'form-helper' + (state ? ' is-' + state : '');
  }
  function sendEmailMessage() {
    const values = validateContactForm();
    if (!values) return;
    const body = buildContactMessage(values);
    const subject = values.subject || 'Portfolio contact from ' + values.name;
    const mailto = 'mailto:' + contactEmailAddress + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    setFormNotice('Your default email application is opening. Review the message and press Send to deliver it.', 'success');
    window.location.href = mailto;
  }
  function sendWhatsappMessage() {
    const values = validateContactForm();
    if (!values) return;
    const body = buildContactMessage(values);
    const url = new URL(whatsappButton.dataset.whatsappUrl);
    url.searchParams.set('text', body);
    const popup = window.open(url, '_blank');
    if (popup) {
      popup.opener = null;
      setFormNotice('WhatsApp opened with your message prepared. Please review it and press Send in WhatsApp.', 'success');
    } else {
      window.location.href = url;
      setFormNotice('Opening WhatsApp with your message prepared. Please review it and press Send in WhatsApp.', 'success');
    }
  }
  if (emailButton) emailButton.addEventListener('click', sendEmailMessage);
  if (whatsappButton) whatsappButton.addEventListener('click', sendWhatsappMessage);
  if (contactForm) {
    contactForm.addEventListener('submit', function (event) {
      event.preventDefault();
      sendEmailMessage();
    });
    contactForm.querySelectorAll('input, textarea').forEach(function (field) {
      field.addEventListener('input', function () {
        if (field.classList.contains('invalid')) {
          field.classList.remove('invalid');
          const error = document.getElementById(field.name + 'Error');
          if (error) error.textContent = '';
        }
      });
    });
  }

  // Display the actual current year without requiring a future content edit.
  const year = document.getElementById('currentYear');
  if (year) year.textContent = String(new Date().getFullYear());
})();
