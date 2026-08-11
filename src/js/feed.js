import { escapeHtml, truncate } from './util.js';

/**
 * Instagram feed.
 *
 * Reads a small JSON payload produced server-side — the Meta access token never
 * reaches the browser. See netlify/functions/instagram.js.
 *
 * If the endpoint isn't wired up, errors, or is slow, the whole section is
 * removed rather than filled with placeholders. Six dashed boxes under a heading
 * promising "new drinks and market dates" reads as an abandoned shop — worse
 * than not mentioning Instagram at all, which is the message it accidentally
 * sends every time the 60-day token quietly expires.
 *
 * That expiry is the usual cause. See the token note in README.md — it needs a
 * recurring calendar reminder; nothing here can refresh it permanently.
 */

const FEED_URL = import.meta.env.VITE_FEED_URL || '/api/instagram';
const COUNT = 6;
const TIMEOUT_MS = 6000;

const GLYPH = `
  <svg class="feed__badge" viewBox="0 0 24 24" fill="none" stroke="#FFFDF6"
       stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5"/>
    <circle cx="12" cy="12" r="4"/>
    <circle cx="17.5" cy="6.5" r="1.2" fill="#FFFDF6"/>
  </svg>`;

export function initFeed(shop) {
  const grid = document.getElementById('feedgrid');
  if (!grid) return;

  const section = document.getElementById('lately');

  function collapse() {
    grid.setAttribute('data-state', 'empty');
    if (section) section.hidden = true;
  }

  function render(posts) {
    const usable = posts.filter((p) => p.thumbnail_url || p.media_url).slice(0, COUNT);
    if (!usable.length) return collapse();

    grid.setAttribute('data-state', 'ready');
    grid.replaceChildren(
      ...usable.map((post) => {
        const link = document.createElement('a');
        link.className = 'feed__cell';
        link.href = post.permalink || shop.links.instagram;
        link.target = '_blank';
        link.rel = 'noopener';

        const caption = truncate(post.caption, 110);
        link.setAttribute('aria-label', truncate(post.caption, 90) || 'Instagram post');
        link.innerHTML = `
          <img src="${escapeHtml(post.thumbnail_url || post.media_url)}"
               alt="" loading="lazy" decoding="async">
          ${post.media_type === 'VIDEO' || post.media_type === 'CAROUSEL_ALBUM' ? GLYPH : ''}
          ${caption ? `<span class="feed__cap">${escapeHtml(caption)}</span>` : ''}`;
        return link;
      })
    );
  }

  async function load() {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(FEED_URL, {
        headers: { Accept: 'application/json' },
        signal: abort.signal,
      });
      if (!res.ok) throw new Error(`feed ${res.status}`);
      const json = await res.json();
      render(Array.isArray(json) ? json : json?.data ?? []);
    } catch {
      collapse();
    } finally {
      clearTimeout(timer);
    }
  }

  // Don't fetch for someone who bounces at the hero.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        load();
      },
      { rootMargin: '300px' }
    );
    io.observe(grid);
  } else {
    load();
  }
}
