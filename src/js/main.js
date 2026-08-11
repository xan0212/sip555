import '../styles/main.css';

import menu from '../../data/menu.json';
import shop from '../../data/shop.json';

import { prefersReducedMotion } from './util.js';
import { initLoader } from './loader.js';
import { renderHero } from './hero.js';
import { initCup } from './cup.js';
import { initMenu } from './menu.js';
import { initFeed } from './feed.js';
import { initMap } from './map.js';
import { initStatus } from './status.js';
import { initReview } from './review.js';
import { initReveal } from './reveal.js';
import { initNav, initAnchors } from './nav.js';

const live = menu.drinks.filter((d) => d.available !== false);
const hero = live.filter((d) => d.hero);

initLoader();
renderHero(hero);   // must precede initCup — it measures the beats it builds
initCup(hero);
initMenu(menu);
initStatus(shop);
initReview(shop);
initFeed(shop);
initMap(shop);
initReveal();
initNav();
initAnchors(prefersReducedMotion());

// Last line on purpose. The inline failsafe in index.html reads this at 4s: if
// anything above threw — a syntax error on an older browser, a chunk that never
// arrived — the flag is missing and the page falls back to showing everything
// rather than a curtain over an empty document.
window.__555_BOOTED = true;
