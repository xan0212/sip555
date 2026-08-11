import { clamp, drinkImage, prefersReducedMotion, smoothstep } from './util.js';
import { createPour, VIEW } from './pour.js';
import { DEFAULT_TONES, sampleTones } from './tones.js';

/** Where the drink reaches when full, as a % down the photo, if unstated.
 *  The photographs are framed alike, so this is close for any new drink and
 *  only needs setting when one sits noticeably higher or lower. */
const DEFAULT_FILL_TO = 4.5;

/**
 * The hero: real product photographs revealed from the bottom as you scroll.
 *
 * The "empty" cup is the same photograph, ghosted — clear plastic is nearly
 * invisible, and using the identical image guarantees the filled and empty
 * states line up exactly.
 */

/** Cup silhouette, sampled from the product photos: half-width as a fraction
 *  of image width, from the top of the cup to its base.
 *  The first entries are clamped to the rim: the raw samples there are the back
 *  of the rim curving away, not the cup's interior width. The last is clamped
 *  for the same reason at the rounded base. */
const SILHOUETTE = [
  0.441, 0.441, 0.441, 0.404, 0.395, 0.383, 0.375, 0.368, 0.360, 0.353,
  0.346, 0.338, 0.330, 0.323, 0.315, 0.308, 0.302, 0.289, 0.280, 0.260, 0.250,
];

const geometry = {
  CUP_TOP: 3.0,        // % of canvas height
  CUP_BOTTOM: 99.2,
  CENTRE_X: 0.499,
  ELLIPSE: 0.279,      // rim ellipse ry:rx, measured off the photograph
  ASPECT: 492 / 600,   // canvas w:h, to convert an x% into a y%

  halfWidthAt(pct) {
    const u = clamp((pct - this.CUP_TOP) / (this.CUP_BOTTOM - this.CUP_TOP), 0, 1);
    const f = u * (SILHOUETTE.length - 1);
    const i = Math.floor(f);
    if (i >= SILHOUETTE.length - 1) return SILHOUETTE.at(-1);
    return SILHOUETTE[i] + (SILHOUETTE[i + 1] - SILHOUETTE[i]) * (f - i);
  },

  surfaceDepth(pct) {
    return (this.halfWidthAt(pct) * this.ELLIPSE) / this.ASPECT * 100;
  },
};

/**
 * Liquid seen slightly from above has an elliptical surface, not a flat line.
 * That single change is most of what makes the pour read as three-dimensional.
 */
function surfaceClip(pct) {
  const hw = geometry.halfWidthAt(pct);
  const ry = geometry.surfaceDepth(pct);
  const cx = geometry.CENTRE_X * 100;
  const points = [];
  const N = 18;
  let firstX = 0;
  let lastX = 0;

  for (let i = 0; i <= N; i += 1) {
    const a = Math.PI * (1 + i / N);       // left rim, over the top, to right rim
    const x = cx + Math.cos(a) * hw * 100;
    const y = pct + Math.sin(a) * ry;
    if (i === 0) firstX = x;
    if (i === N) lastX = x;
    points.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
  }
  // Drop straight down from the arc's ends. The cup narrows below the surface,
  // so the photo's own alpha trims the sides — running to the corners instead
  // produced a visible wedge.
  points.push(`${lastX.toFixed(2)}% 110%`, `${firstX.toFixed(2)}% 110%`);
  return `polygon(${points.join(',')})`;
}

// An elliptical surface has depth, so "empty" is not 100% — the arc's apex
// would still poke above the base and show a lens of drink.
const EMPTY = 100 + geometry.surfaceDepth(100) + 1.5;

/**
 * Choreography, measured in beat-heights from the middle of the screen.
 * 0 is dead centre, positive is still below, negative is already past.
 *
 * Every drink is driven by its own beat rather than by one number spanning
 * the whole section: the section is three viewport-heights of travel but
 * holds four drinks, so a shared scalar put the pour progressively out of
 * step with the words — three quarters of a screen late on the first drink,
 * dead on by the last. Reading each beat separately keeps the pour and its
 * headline locked together no matter how many drinks there are.
 */
const POUR_IN = 0.46;    // the pour starts as the beat climbs into view
const HOLD_TO = 0.20;    // stays full a little past centre, while the words sit
const DRAIN_TO = 0.46;   // empty again by here — the photo swap hides in the gap
const TEXT_FADE = 0.42;  // the words are gone by here, just before the swap
const DRIFT = 0.06;      // parallax on the words, as a fraction of beat height
const DRIFT_CAP = 52;    // …but never more than this, or short screens lurch

/**
 * How full the cup is for a beat sitting at `d`.
 *
 * Filling and draining both finish inside ±DRAIN_TO, so at the halfway point
 * between two beats the cup is empty — which is where the photograph is
 * swapped. Previously the swap was a hard cut from full to empty in the middle
 * of a scroll, in plain view.
 */
function fillFor(d) {
  if (d >= POUR_IN) return 0;                       // below the fold: empty
  if (d > 0) return smoothstep(1 - d / POUR_IN);    // pouring
  if (d >= -HOLD_TO) return 1;                      // full, words at their peak
  if (d > -DRAIN_TO) return smoothstep((DRAIN_TO + d) / (DRAIN_TO - HOLD_TO));
  return 0;                                         // drained, ready to swap
}

export function initCup(heroDrinks) {
  const stage = document.getElementById('cupstage');
  const zone = document.getElementById('fillzone');
  const fillBox = document.getElementById('cupfill');
  const ghostBox = document.getElementById('cupghost');
  const streamSvg = document.getElementById('cupstream');
  const stateEl = document.getElementById('cupstate');
  if (!stage || !zone || !fillBox || !ghostBox || !streamSvg) return;

  const reduced = prefersReducedMotion();
  const beats = document.querySelectorAll('.beat');

  // Build one image pair per hero drink.
  //
  // Only the first cup is on screen at rest, but all four used to be fetched
  // during load — measured at 107KB when 25KB was needed. The rest are held
  // back until the browser is idle: a visitor has to scroll a full screen
  // before the second one is wanted, which is an age in network terms.
  const deferred = [];
  heroDrinks.forEach((drink, index) => {
    const src = drinkImage(drink);
    for (const box of [ghostBox, fillBox]) {
      const img = document.createElement('img');
      img.className = 'cupimg';
      img.alt = '';
      img.decoding = 'async';
      if (index === 0) {
        img.fetchPriority = 'high';
        img.src = src;
      } else {
        img.fetchPriority = 'low';
        deferred.push(() => { img.src = src; });
      }
      box.appendChild(img);
    }
  });

  const loadRest = () => deferred.forEach((go) => go());
  if (deferred.length) {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
    if (document.readyState === 'complete') idle(loadRest);
    else window.addEventListener('load', () => idle(loadRest), { once: true });
  }

  const fills = fillBox.querySelectorAll('.cupimg');
  const ghosts = ghostBox.querySelectorAll('.cupimg');

  // Stream colour: read off each photograph once it lands, so a new drink needs
  // no colour measuring. An explicit `tones` in the menu is taken as final.
  const tones = heroDrinks.map((d) => d.tones || DEFAULT_TONES);
  fills.forEach((img, i) => {
    if (heroDrinks[i]?.tones) return;
    const read = () => {
      const sampled = sampleTones(img);
      if (sampled) tones[i] = sampled;
    };
    if (img.complete) read();
    else img.addEventListener('load', read, { once: true });
  });

  streamSvg.setAttribute('viewBox', `0 ${-34} ${VIEW.w} ${VIEW.h + 34}`);
  const pour = createPour(streamSvg, geometry);

  // One beat per hero drink, in order. The beats are authored in the markup
  // and the drinks come from the menu, so pair only as far as both go.
  const heroBeats = [...zone.querySelectorAll('.beat')].slice(0, heroDrinks.length);
  const pairs = Math.min(heroBeats.length, heroDrinks.length);
  if (!pairs) return;

  let shown = -1;
  function show(index) {
    if (index === shown) return;
    fills.forEach((n, i) => n.classList.toggle('on', i === index));
    ghosts.forEach((n, i) => n.classList.toggle('on', i === index));
    shown = index;
    if (stateEl) stateEl.textContent = heroDrinks[index].name;
  }

  /**
   * Where a beat sits relative to the middle of the screen, measured in that
   * beat's own height. Its own height, not the viewport's: on a short landscape
   * screen a beat can grow past 100svh and by different amounts per drink,
   * since the blurbs are different lengths. Measuring against the viewport made
   * the rhythm wander whenever that happened; measuring against the beat means
   * neighbouring beats always meet at exactly ±0.5, on any screen.
   */
  function offsetOf(rect, viewport) {
    const span = rect.height || viewport || 1;
    return (rect.top + rect.height / 2 - viewport / 2) / span;
  }

  function paintCup(viewport) {
    let index = 0;
    let offset = offsetOf(heroBeats[0].getBoundingClientRect(), viewport);

    // The drink on screen is whichever beat is nearest the middle.
    for (let i = 1; i < pairs; i += 1) {
      const d = offsetOf(heroBeats[i].getBoundingClientRect(), viewport);
      if (Math.abs(d) < Math.abs(offset)) {
        index = i;
        offset = d;
      }
    }

    show(index);

    const drink = heroDrinks[index];
    const level = fillFor(offset);
    const fillTo = typeof drink.fillTo === 'number' ? drink.fillTo : DEFAULT_FILL_TO;
    const surface = EMPTY - level * (EMPTY - fillTo);

    const clip = surfaceClip(surface);
    fillBox.style.clipPath = clip;
    fillBox.style.webkitClipPath = clip;

    // The stream only exists while the cup is actually filling.
    if (level > 0.015 && level < 0.995) {
      pour.draw(surface, tones[index], window.pageYOffset / 90);
    } else {
      pour.clear();
    }
  }

  function paintText(viewport) {
    beats.forEach((beat) => {
      const r = beat.getBoundingClientRect();
      if (r.bottom < -60 || r.top > viewport + 60) return;
      // Same measurement the pour uses, so the words and the drink cannot drift.
      const d = offsetOf(r, viewport);
      const vis = smoothstep(1 - Math.abs(d) / TEXT_FADE);
      const drift = d * Math.min(r.height * DRIFT, DRIFT_CAP);
      const [top, , bottom] = beat.children;
      top.style.opacity = vis;
      top.style.transform = `translateY(${drift.toFixed(1)}px)`;
      bottom.style.opacity = vis;
      bottom.style.transform = `translateY(${(drift * 0.55).toFixed(1)}px)`;
    });
  }

  function paint() {
    const viewport = window.innerHeight;
    paintCup(viewport);
    if (!reduced) paintText(viewport);
  }

  let lastY = -1;
  let lastH = -1;
  let running = false;

  function frame() {
    if (!running) return;
    const y = window.pageYOffset;
    const h = window.innerHeight;
    if (y !== lastY || h !== lastH) {
      paint();
      lastY = y;
      lastH = h;
    }
    window.requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    lastY = -1;   // whatever moved while we were stopped, repaint on frame one
    window.requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
  }

  // Turning the phone can reflow every beat without moving the scroll position
  // or changing the height, so force the next frame to repaint regardless.
  const invalidate = () => { lastY = -1; };
  window.addEventListener('resize', invalidate);
  window.addEventListener('orientationchange', invalidate);

  paint();

  // The loop only has work while the pouring section is on screen. Left running
  // it wakes the main thread ~60 times a second to read two properties while
  // someone is five sections down reading the menu — free on a desktop,
  // measurable on a phone's battery, and competing for the same frame budget as
  // the scroll itself on a cheap Android. 200px of margin means it is already
  // running by the time anything of the stage is visible.
  const section = document.getElementById('stage');
  if (section && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      ([entry]) => (entry.isIntersecting ? start() : stop()),
      { rootMargin: '200px' }
    );
    io.observe(section);
  } else {
    start();
  }
}
