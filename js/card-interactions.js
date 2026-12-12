(function () {
  'use strict';

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches;
  if (!finePointer) return;

  const cardSelector = [
    '.timeline-card',
    '.experience-card',
    '.project-card',
    '.tech-card',
    '.area-card',
    '.achievement-card',
    '.tool-card',
    '.faq-item',
    '.about-contact-card'
  ].join(', ');

  document.querySelectorAll(cardSelector).forEach(function (card) {
    const flat = card.matches('.faq-item');
    card.classList.add('card-interactive', flat ? 'card-interactive--flat' : 'card-interactive--tilted');

    card.addEventListener('pointermove', function (event) {
      const bounds = card.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
      const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
      card.style.setProperty('--mouse-x', (x * 100) + '%');
      card.style.setProperty('--mouse-y', (y * 100) + '%');
      if (!flat) {
        card.style.setProperty('--tilt-x', ((0.5 - y) * 9) + 'deg');
        card.style.setProperty('--tilt-y', ((x - 0.5) * 9) + 'deg');
      }
      card.classList.add('is-hovered');
    }, { passive: true });

    card.addEventListener('pointerleave', function () {
      card.style.setProperty('--mouse-x', '50%');
      card.style.setProperty('--mouse-y', '50%');
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
      card.classList.remove('is-hovered');
    }, { passive: true });
  });
})();
