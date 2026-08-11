/** Sticky nav — hidden over the hero, slides in once you're past it. */
export function initNav() {
  const nav = document.getElementById('nav');
  const sentinel = document.getElementById('top');
  if (!nav || !sentinel || !('IntersectionObserver' in window)) return;

  const io = new IntersectionObserver(
    ([entry]) => nav.classList.toggle('show', !entry.isIntersecting),
    { rootMargin: '-70% 0px 0px 0px' }
  );
  io.observe(sentinel);
}

/** Anchor links, offset so headings don't hide behind the fixed nav. */
export function initAnchors(reduced) {
  // The bar is a different height on a phone than on a desktop, so measure it
  // rather than assuming. A hardcoded offset left headings clipped on mobile.
  const clearance = () => {
    const nav = document.getElementById('nav');
    const h = nav?.getBoundingClientRect().height;
    return (h || 62) + 10;
  };

  // Delegated rather than bound per link: the status pill rewrites its own href
  // between #visit and an external maps URL as the shop opens and closes, so a
  // handler attached at load time would either be missing or be holding a stale
  // idea of where the link goes.
  document.addEventListener('click', (ev) => {
    const link = ev.target.closest?.('a[href]');
    if (!link) return;
    const id = link.getAttribute('href');
    if (!id || !id.startsWith('#') || id.length < 2) return;
    const target = document.querySelector(id);
    if (!target) return;
    ev.preventDefault();
    const y = target.getBoundingClientRect().top + window.pageYOffset - clearance();
    window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  });
}
