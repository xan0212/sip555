import { prefersReducedMotion } from './util.js';

/**
 * Loading screen: the 555 mark fills from the bottom, then hands off to the
 * logo printed on the cup.
 *
 * Reduce Motion means no vestibular motion — it does NOT mean skip the loader.
 * The fill still rises, it just loses the sloshing surface.
 */

/* Measured: on a normal connection the page is fully loaded in well under
 * 200ms, but the curtain sat for 1400ms — the visitor spent about nine tenths
 * of the wait watching an animation of nothing loading. These two numbers are
 * the whole duration of the mark; raise them back to 350/1050 if the shorter
 * beat feels rushed. */
const ENTER = 220;   // numerals settle before anything pours
const POUR = 680;    // the fill itself
const SETTLE = 0;
const HOLD_MAX = 900; // longest the fill will wait on a slow hero photo
const MAX_MS = 9000; // absolute failsafe — never trap anyone behind it

// Where the 555 is printed on the cup, measured from the product photographs.
const PRINT = { x: 0.49, y: 0.506, w: 0.293 };

export function initLoader() {
  const loader = document.getElementById('loader');
  if (!loader) return;

  const fills = loader.querySelectorAll('.loader__fill');
  const calm = prefersReducedMotion();

  // Count from when the document started loading, so module fetch and parse
  // happen *inside* the animation rather than before it.
  const started = Date.now() - Math.min(performance.now(), 900);
  let finished = false;

  const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) ** 3);

  /** One continuous wave running across all three numerals. */
  function clipFor(i, level, phase) {
    const surface = 100 - level;
    if (calm) return `inset(${surface.toFixed(2)}% 0 0 0)`;

    const damp = Math.min(level / 15, 1) * (1 - Math.min(level, 100) / 100 * 0.6);
    const amp = 3.4 * damp;
    const pts = [];
    const N = 16;
    for (let k = 0; k <= N; k += 1) {
      const local = k / N;
      const global = (i + local) / 3;   // position across the whole word
      const y =
        surface +
        Math.sin(global * Math.PI * 4.2 + phase) * amp +
        Math.sin(global * Math.PI * 7.7 - phase * 1.35) * amp * 0.35;
      pts.push(`${(local * 100).toFixed(2)}% ${y.toFixed(2)}%`);
    }
    pts.push('100% 100%', '0% 100%');
    return `polygon(${pts.join(',')})`;
  }

  function paint(level, phase) {
    fills.forEach((node, i) => {
      const clip = clipFor(i, level, phase);
      node.style.clipPath = clip;
      node.style.webkitClipPath = clip;
    });
  }

  // Only the first hero photograph matters: it is the one sitting behind the
  // loader, and the one the mark hands off to. Waiting on document.images
  // instead stalls forever — the menu cards below the fold are loading="lazy",
  // so their .complete never flips until someone scrolls to them.
  const heroReady = () => {
    const first = document.querySelector('#cupfill .cupimg');
    return !first || first.complete;
  };

  /** Shrink the mark onto the logo printed on the cup. */
  function handOff() {
    const row = document.getElementById('loaderrow');
    const stage = document.getElementById('cupstage');
    if (!row || !stage) return false;

    const cup = stage.getBoundingClientRect();
    const from = row.getBoundingClientRect();
    if (!cup.width || !from.width) return false;

    const scale = (cup.width * PRINT.w) / from.width;
    const dx = cup.left + cup.width * PRINT.x - (from.left + from.width / 2);
    const dy = cup.top + cup.height * PRINT.y - (from.top + from.height / 2);
    row.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(${scale.toFixed(4)})`;
    return true;
  }

  function finish() {
    if (finished) return;
    finished = true;
    paint(100, 0);

    // Release the page first so the cup is laid out and measurable.
    document.body.classList.remove('loading');

    const flipped = !calm && handOff();
    loader.classList.add('flip');
    setTimeout(() => {
      loader.classList.add('done');
      window.dispatchEvent(new Event('resize'));
    }, flipped ? 640 : 260);
  }

  function tick() {
    if (finished) return;
    const elapsed = Date.now() - started;
    const phase = Date.now() / 340;
    let level = ease((elapsed - ENTER) / POUR) * 100;

    const holding = !heroReady() && elapsed < ENTER + POUR + HOLD_MAX;
    if (holding && level > 94) level = 94;
    paint(level, phase);

    if ((level >= 99.8 && elapsed >= ENTER + POUR + SETTLE) || elapsed >= MAX_MS) {
      finish();
      return;
    }
    window.requestAnimationFrame(tick);
  }

  paint(0, 0);
  requestAnimationFrame(() => loader.classList.add('in'));
  requestAnimationFrame(tick);
  setTimeout(finish, MAX_MS + 800);
}
