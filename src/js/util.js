/** Shared helpers. */

export const SVG_NS = 'http://www.w3.org/2000/svg';

export function prefersReducedMotion() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Create an SVG element with attributes in one call. */
export function svg(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

/** Smoothstep — eases in and out, settles rather than stopping dead. */
export function smoothstep(t) {
  const u = Math.min(Math.max(t, 0), 1);
  return u * u * (3 - 2 * u);
}

export function clamp(v, lo, hi) {
  return Math.min(Math.max(v, lo), hi);
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function truncate(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}\u2026` : t;
}

/** Path to a drink photo. Vite copies public/ through untouched. */
export function drinkImage(drink) {
  return `/images/drinks/${drink.id}.webp`;
}
