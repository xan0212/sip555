import { prefersReducedMotion } from './util.js';

/**
 * Fades sections in as they enter the viewport.
 * Observers disconnect after firing — nothing keeps running once it's done.
 */
export function initReveal() {
  const targets = document.querySelectorAll('.reveal, .story__body, .quote');
  const cells = document.querySelectorAll('.item');

  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    [...targets, ...cells].forEach((n) => n.classList.add('in'));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
  );
  targets.forEach((t) => io.observe(t));

  // Menu cards stagger, but only the ones actually on screen — otherwise you
  // get a wave of animations firing off in the distance.
  const grid = new IntersectionObserver(
    (entries) => {
      let n = 0;
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const node = e.target;
        setTimeout(() => node.classList.add('in'), n * 60);
        n += 1;
        grid.unobserve(node);
      });
    },
    { threshold: 0.2 }
  );
  cells.forEach((c) => grid.observe(c));
}
