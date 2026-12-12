(function () {
  'use strict';

  const gsap = window.gsap;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches;
  const interactiveSelector = '.nav-contact, .button, .reference-footer-button, .text-link, .archive-card a';

  function isArrowNode(node) {
    if (!node || node.nodeType !== 1) return false;
    if (node.classList.contains('button-icon') || node.classList.contains('reference-footer-arrow') || node.classList.contains('creative-btn__arrow')) return true;
    if (node.getAttribute('aria-hidden') === 'true') return true;
    return /^[\s↗↑→]+$/.test(node.textContent || '');
  }

  function addCreativeStructure(element) {
    if (element.classList.contains('creative-btn')) return;
    const nodes = Array.from(element.childNodes);
    const arrow = nodes.slice().reverse().find(isArrowNode);
    const labels = nodes.filter(function (node) { return node !== arrow; });
    const labelText = labels.map(function (node) { return node.textContent || ''; }).join('').trim();
    const fill = document.createElement('span');
    fill.className = 'creative-btn__fill';
    fill.setAttribute('aria-hidden', 'true');
    const content = document.createElement('span');
    content.className = 'creative-btn__content';
    const textWindow = document.createElement('span');
    textWindow.className = 'creative-btn__text-window';
    const textTrack = document.createElement('span');
    textTrack.className = 'creative-btn__text-track';
    const primaryText = document.createElement('span');
    primaryText.className = 'creative-btn__label';
    labels.forEach(function (node) { primaryText.appendChild(node); });
    const duplicateText = document.createElement('span');
    duplicateText.className = 'creative-btn__label';
    duplicateText.setAttribute('aria-hidden', 'true');
    duplicateText.textContent = labelText;
    textTrack.appendChild(primaryText);
    textTrack.appendChild(duplicateText);
    textWindow.appendChild(textTrack);
    content.appendChild(textWindow);
    if (arrow) {
      arrow.classList.add('creative-btn__arrow');
      arrow.setAttribute('aria-hidden', 'true');
      content.appendChild(arrow);
    }
    element.replaceChildren(fill, content);
    element.classList.add('creative-btn');
    if (element.matches('.nav-contact, .button-light')) {
      element.classList.add('creative-btn--light');
    } else if (element.matches('.button-primary, .reference-footer-button')) {
      element.classList.add('creative-btn--brand');
    } else {
      element.classList.add('creative-btn--surface');
    }
  }

  function addFillInteractions(element) {
    const fill = element.querySelector('.creative-btn__fill');
    if (!fill) return;
    function enter() {
      element.classList.remove('is-leaving', 'is-rearming');
      element.classList.add('is-filled');
    }
    function leave() {
      element.classList.remove('is-filled', 'is-rearming');
      element.classList.add('is-leaving');
    }
    element.addEventListener('pointerenter', enter);
    element.addEventListener('pointerleave', leave);
    element.addEventListener('focus', enter);
    element.addEventListener('blur', leave);
    fill.addEventListener('transitionend', function (event) {
      if (event.target !== fill || event.propertyName !== 'transform' || !element.classList.contains('is-leaving')) return;
      element.classList.remove('is-leaving');
      element.classList.add('is-rearming');
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () { element.classList.remove('is-rearming'); });
      });
    });
  }

  function addMagneticMotion(element, content) {
    if (!finePointer || !gsap || typeof gsap.quickTo !== 'function') return;
    const elementX = gsap.quickTo(element, 'x', { duration: .45, ease: 'power3.out' });
    const elementY = gsap.quickTo(element, 'y', { duration: .45, ease: 'power3.out' });
    const contentX = content ? gsap.quickTo(content, 'x', { duration: .45, ease: 'power3.out' }) : null;
    const contentY = content ? gsap.quickTo(content, 'y', { duration: .45, ease: 'power3.out' }) : null;
    element.addEventListener('pointermove', function (event) {
      const bounds = element.getBoundingClientRect();
      const offsetX = event.clientX - bounds.left - bounds.width / 2;
      const offsetY = event.clientY - bounds.top - bounds.height / 2;
      elementX(offsetX * .32);
      elementY(offsetY * .32);
      if (contentX && contentY) {
        contentX(offsetX * .16);
        contentY(offsetY * .16);
      }
    }, { passive: true });
    element.addEventListener('pointerleave', function () {
      gsap.to(element, { x: 0, y: 0, duration: .75, ease: 'elastic.out(1, 0.4)' });
      if (content) gsap.to(content, { x: 0, y: 0, duration: .75, ease: 'elastic.out(1, 0.4)' });
    });
  }

  document.querySelectorAll(interactiveSelector).forEach(function (element) {
    addCreativeStructure(element);
    addFillInteractions(element);
    addMagneticMotion(element, element.querySelector('.creative-btn__content'));
  });

  if (gsap && finePointer && typeof gsap.quickTo === 'function') {
    document.querySelectorAll('.about-socials a, .reference-socials a').forEach(function (link) {
      link.classList.add('magnetic-social');
      const icon = link.querySelector('img, svg');
      const linkX = gsap.quickTo(link, 'x', { duration: .4, ease: 'power3.out' });
      const linkY = gsap.quickTo(link, 'y', { duration: .4, ease: 'power3.out' });
      const iconX = icon ? gsap.quickTo(icon, 'x', { duration: .4, ease: 'power3.out' }) : null;
      const iconY = icon ? gsap.quickTo(icon, 'y', { duration: .4, ease: 'power3.out' }) : null;
      link.addEventListener('pointermove', function (event) {
        const bounds = link.getBoundingClientRect();
        const offsetX = event.clientX - bounds.left - bounds.width / 2;
        const offsetY = event.clientY - bounds.top - bounds.height / 2;
        linkX(offsetX * .32);
        linkY(offsetY * .32);
        if (iconX && iconY) {
          iconX(offsetX * .16);
          iconY(offsetY * .16);
        }
      }, { passive: true });
      link.addEventListener('pointerleave', function () {
        gsap.to(link, { x: 0, y: 0, duration: .75, ease: 'elastic.out(1, 0.4)' });
        if (icon) gsap.to(icon, { x: 0, y: 0, duration: .75, ease: 'elastic.out(1, 0.4)' });
      });
    });
  } else {
    document.querySelectorAll('.about-socials a, .reference-socials a').forEach(function (link) {
      link.classList.add('magnetic-social');
    });
  }
})();
