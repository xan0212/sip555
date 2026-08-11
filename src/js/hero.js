import { escapeHtml } from './util.js';

/**
 * The pouring sequence at the top of the page, built from data/menu.json.
 *
 * These used to be hand-written <article class="beat"> blocks in index.html,
 * which meant adding a hero drink was a two-file job and the wording drifted
 * out of step with the menu — the markup said "Japanese green tea" while the
 * database said "Japanese matcha". Generating them means `hero: true` is the
 * only thing a new drink needs.
 */

const LAO_ZERO = 0x0ed0; // ໐ — Lao digits run consecutively from here

/** Lao numeral for a 1-based position: ໑ ໒ ໓ … */
function laoNumeral(n) {
  return String(n)
    .split('')
    .map((d) => String.fromCharCode(LAO_ZERO + Number(d)))
    .join('');
}

/**
 * Break a name across two lines the way the headlines are set — "iced matcha"
 * over two rows, not one long one. Splits wherever the two halves come out
 * closest in length, so longer names still stack sensibly.
 */
function headline(name) {
  const words = String(name).trim().split(/\s+/);
  if (words.length < 2) return escapeHtml(name);

  let at = 1;
  let closest = Infinity;
  for (let i = 1; i < words.length; i += 1) {
    const gap = Math.abs(
      words.slice(0, i).join(' ').length - words.slice(i).join(' ').length
    );
    if (gap < closest) {
      closest = gap;
      at = i;
    }
  }
  const top = escapeHtml(words.slice(0, at).join(' '));
  const bottom = escapeHtml(words.slice(at).join(' '));
  return `${top}<br>${bottom}`;
}

/**
 * A beat keeps three children — heading, spacer, footing — because the scroll
 * choreography in cup.js addresses them positionally.
 */
function beatMarkup(drink, index) {
  const note = drink.heroBlurb || drink.blurb || '';
  const tag = drink.tag ? `<span class="beat__tag">${escapeHtml(drink.tag)}</span>` : '';
  return `
    <article class="beat">
      <div class="beat__top">
        <p class="beat__num">${laoNumeral(index + 1)}</p>
        <h2 class="beat__name">${headline(drink.name)}</h2>
      </div>
      <div></div>
      <div class="beat__bottom">
        <p class="beat__note">${escapeHtml(note)}</p>
        ${tag}
      </div>
    </article>`;
}

/** Fill the scroll section. Must run before initCup, which measures the beats. */
export function renderHero(heroDrinks) {
  const zone = document.getElementById('fillzone');
  if (!zone) return;
  zone.innerHTML = heroDrinks.map(beatMarkup).join('');
}
