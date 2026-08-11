/**
 * The rating beside the status pill.
 *
 * It used to live below the map at the very bottom of the page — nine screens
 * after the point where a stranger decides whether this place is worth the walk.
 * The full quote stays down there; this is just the number, brought up to where
 * the asking happens.
 *
 * index.html carries the same figures as static text, so the line is already
 * correct on first paint and survives a dead bundle. This keeps it honest to
 * data/shop.json, which is where they're meant to be edited.
 */
export function initReview(shop) {
  const el = document.getElementById('herorating');
  const review = shop.review;
  if (!el || !review || typeof review.score !== 'number' || !review.count) return;

  el.textContent = `${review.score} ★ · ${review.count} reviews`;
}
