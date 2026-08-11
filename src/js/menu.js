import { drinkImage, escapeHtml, prefersReducedMotion } from './util.js';

/**
 * Menu grid, filter chips and the detail panel.
 * Everything here derives from data/menu.json — add a drink there and it
 * appears in all three, with its filter chip created automatically.
 */
export function initMenu(menu) {
  const reduced = prefersReducedMotion();
  const live = menu.drinks.filter((d) => d.available !== false);
  const grid = document.getElementById('menugrid');
  const chipBox = document.getElementById('filters');
  if (!grid) return live;

  // --- cards -------------------------------------------------------------
  const cells = live.map((drink, index) => {
    const card = document.createElement('div');
    card.className = 'item';
    card.dataset.cat = (drink.category || []).join(' ');
    card.dataset.i = String(index);
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    // The name is a heading, not a caption: it puts every drink into the
    // document outline under "The whole menu" instead of leaving the section a
    // wall of unlabelled divs. Intrinsic size on the photo so the row reserves
    // its height before the image lands — every drink photo is 492x600.
    card.innerHTML = `
      <div class="item__cup">
        <img src="${drinkImage(drink)}" alt="${escapeHtml(drink.name)}"
             width="492" height="600" loading="lazy" decoding="async">
      </div>
      <h3 class="item__name">${escapeHtml(drink.name)}</h3>`;
    grid.appendChild(card);
    return card;
  });

  // --- filter chips, built from whatever categories exist ----------------
  const categories = [...new Set(live.flatMap((d) => d.category || []))];
  const labels = menu.categoryLabels || {};
  const chips = [];

  function addChip(value, text, active = false) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `chip${active ? ' is-on' : ''}`;
    b.dataset.f = value;
    b.textContent = text;
    chipBox?.appendChild(b);
    chips.push(b);
  }

  if (chipBox) {
    addChip('all', 'Everything', true);
    categories.forEach((c) => addChip(c, labels[c] || c));

    chipBox.addEventListener('click', (ev) => {
      const chip = ev.target.closest('.chip');
      if (!chip) return;
      const filter = chip.dataset.f;
      cells.forEach((cell) => {
        const cats = cell.dataset.cat.split(' ');
        cell.classList.toggle('is-out', filter !== 'all' && !cats.includes(filter));
      });
      chips.forEach((c) => c.classList.toggle('is-on', c.dataset.f === filter));
    });
  }

  // --- detail panel ------------------------------------------------------
  const panel = document.getElementById('detail');
  const els = {
    img: document.getElementById('detailimg'),
    name: document.getElementById('detailname'),
    body: document.getElementById('detailbody'),
    tag: document.getElementById('detailtags'),
    close: document.getElementById('detailclose'),
  };
  let openIndex = -1;

  function close() {
    if (panel) panel.hidden = true;
    openIndex = -1;
    cells.forEach((c) => c.classList.remove('is-active'));
  }

  function open(index) {
    if (index === openIndex) return close();
    const drink = live[index];
    openIndex = index;
    if (els.img) {
      els.img.src = drinkImage(drink);
      els.img.alt = drink.name;
    }
    if (els.name) els.name.textContent = drink.name;
    if (els.body) els.body.textContent = drink.blurb || '';
    if (els.tag) els.tag.textContent = drink.tag || '';
    if (panel) {
      panel.hidden = false;
      // The panel opens below the grid, which on a phone is off screen — the tap
      // looked like it did nothing. 'nearest' means a panel already in view
      // doesn't jump.
      panel.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    }
    cells.forEach((c, i) => c.classList.toggle('is-active', i === index));
  }

  cells.forEach((card, index) => {
    card.addEventListener('click', () => open(index));
    card.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        open(index);
      }
    });
  });
  els.close?.addEventListener('click', close);
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && openIndex >= 0) close();
  });

  return live;
}
