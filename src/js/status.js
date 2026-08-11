/**
 * Live open/closed state, driven by data/shop.json.
 * Change the hours there and the pill, the table and today's highlight all follow.
 */

const DAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
];

function nowInShopTime(timezone) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    }).formatToParts(new Date());

    const bag = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return {
      day: days[bag.weekday],
      minutes: parseInt(bag.hour, 10) * 60 + parseInt(bag.minute, 10),
    };
  } catch {
    // Very old browsers without full Intl timezone support.
    const d = new Date();
    return { day: d.getDay(), minutes: d.getHours() * 60 + d.getMinutes() };
  }
}

function clockLabel(hour) {
  const suffix = hour >= 12 ? 'pm' : 'am';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}${suffix}`;
}

/**
 * The pill leads with what you can do next, not with a state: "Open today until
 * 4pm" while we're serving, "Opens tomorrow at 10am" while we're not. The dot
 * carries the open/closed signal, so the words don't have to spend themselves
 * on it.
 */
function describe(hours, { day, minutes }) {
  const today = hours[String(day)];

  if (today) {
    const [open, close] = today;
    if (minutes >= open * 60 && minutes < close * 60) {
      return { closed: false, label: `Open today until ${clockLabel(close)}` };
    }
    if (minutes < open * 60) {
      return { closed: true, label: `Opens today at ${clockLabel(open)}` };
    }
  }

  for (let hop = 1; hop <= 7; hop += 1) {
    const probe = (day + hop) % 7;
    const next = hours[String(probe)];
    if (!next) continue;
    const when = hop === 1 ? 'tomorrow' : DAY_NAMES[probe];
    return { closed: true, label: `Opens ${when} at ${clockLabel(next[0])}` };
  }

  return { closed: true, label: 'Closed' };
}

export function initStatus(shop) {
  const pill = document.getElementById('statuspill');
  const label = document.getElementById('statuslabel');
  const rows = document.querySelectorAll('#hourstable tr');

  function update() {
    const now = nowInShopTime(shop.timezone);
    const state = describe(shop.hours, now);

    if (label) label.textContent = state.label;

    const directions = shop.links?.directions;

    if (pill) {
      // Open, the useful next step is walking over; closed, it's knowing when to
      // come back. Directions leave the site, so they open in a new tab — the
      // hours are three sections down and shouldn't. With no directions link in
      // shop.json the pill still goes somewhere useful rather than to "undefined".
      if (state.closed || !directions) {
        pill.href = '#visit';
        pill.removeAttribute('target');
        pill.removeAttribute('rel');
        pill.setAttribute('aria-label', `${state.label}. See the full hours.`);
      } else {
        pill.href = directions;
        pill.target = '_blank';
        pill.rel = 'noopener';
        pill.setAttribute('aria-label', `${state.label}. Get directions.`);
      }
      pill.classList.toggle('is-closed', state.closed);
      pill.classList.add('ready');
    }

    rows.forEach((row) => {
      const days = (row.getAttribute('data-d') || '').split(',');
      row.classList.toggle('today', days.includes(String(now.day)));
    });
  }

  update();
  window.setInterval(update, 60_000);
}
