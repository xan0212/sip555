# 555

Website for **555** — matcha, thai tea and Viet coffee, 116 N 29th St, Billings, Montana.

No framework, no build ceremony beyond Vite. Vanilla ES modules and CSS, so
anyone can open a file and read what it does.

---

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
```

```bash
npm run build    # → dist/
npm run preview  # serve the built site locally
```

Recommended VS Code extensions are in `.vscode/extensions.json` — VS Code will
offer to install them on first open.

---

## Changing the menu

**`data/menu.json` is the only file you need to edit.** The grid, the filter
chips, the detail panel and the pouring animation at the top of the page all
read from it. Nothing in `index.html` needs touching to add a drink.

### The quick way

```bash
npm run drinks:add -- "Peach Green Tea" "Blueberry Matcha"
npm run drinks:add -- --hero --category=matcha --tag="New this week" "Ube Matcha"
```

That writes the entries for you and tells you which photos are still missing.
Then save each photo as `public/images/drinks/<id>.webp` and run:

```bash
npm run check
```

`check` compares the menu against the photos on disk and reports anything that
won't work — a missing photograph, a duplicated id, a colour typo. It also runs
automatically before every `npm run build`, so a broken menu can't ship.

### The manual way

Add an entry to `drinks` and save the photo as `public/images/drinks/<id>.webp`.

```json
{
  "id": "peaches-and-cream",
  "name": "Peaches and Cream Matcha",
  "category": ["matcha"],
  "blurb": "Peach through the bottom, matcha and cold foam over the top.",
  "tag": "Back for summer",
  "available": true,
  "hero": false
}
```

Only `id`, `name` and `blurb` are required. `id` doubles as the photo filename.

| Field | What it does |
|---|---|
| `category` | Any labels you like. **Filter chips build themselves** from whatever appears here |
| `tag` | The small line under the blurb |
| `available` | `false` hides it without deleting it — use this for seasonal drinks |
| `hero` | `true` adds it to the pouring sequence at the top of the page |

### Hero drinks

`hero: true` is all a drink needs to join the pour — the headline, the Lao
numeral and the scroll timing are generated from the menu. Three optional fields
fine-tune it, and each has a working default:

| Field | Default if omitted |
|---|---|
| `heroBlurb` | falls back to `blurb` — set it only if the big headline wants different wording |
| `fillTo` | `4.5` — % down the photo the drink reaches when full. The photos are framed alike, so this is usually close |
| `tones` | **averaged from the photograph automatically.** Set it only to tune the pour colour by hand |

> Adding a hero drink used to mean hand-writing an `<article class="beat">` block
> in `index.html` as well. That's gone — and so is the copy drift it caused, where
> the markup said "Japanese green tea" while the menu said "Japanese matcha".

### Changing hours, address or links

`data/shop.json`. The open/closed pill, the hours table and today's highlight
all follow automatically.

> ⚠️ **Known discrepancy:** Google lists Saturday opening at 8am; the Instagram
> graphic says 10am. Confirm which is right and fix it in both places.
>
> This now matters more than it did. The same hours are written into the
> `openingHoursSpecification` in `index.html`, which is machine-readable — a
> wrong Saturday there can end up in a search result telling people you're open
> two hours before you are. The two copies are not linked; fix both.

---

## Instagram feed

The feed reads a small JSON payload from `/api/instagram`, produced by
`netlify/functions/instagram.js`.

**The access token must never reach the browser.** Anyone who can read it can
access the connected account. That's the whole reason the function exists.

Setup:

1. sip.555 must be a **Business or Creator** account. Personal accounts have had
   no API access since the Basic Display API shut down in December 2024.
2. Create an app at [developers.facebook.com](https://developers.facebook.com)
   and add the Instagram product.
3. Generate a **long-lived** token. The default short-lived one expires in an
   hour and the feed will die the same afternoon.
4. Put it in the host's environment variables as `IG_ACCESS_TOKEN`. Never commit it.

**Long-lived tokens expire after about 60 days.** The function refreshes
opportunistically but can't write the new value back to the host's environment,
so put a recurring reminder in a calendar. The feed degrades silently to
placeholders when it breaks — which is good for customers and bad for noticing.

If the feed isn't set up — or the token has expired — **the whole "Lately"
section is removed from the page.** It used to render six dashed placeholder
boxes, which under a heading promising new drinks and market dates reads as an
abandoned shop. A section that isn't there costs nothing; one that looks dead
costs trust.

That makes the expiry invisible from the front end by design, so the calendar
reminder above is the only thing standing between you and a section that has
quietly been gone for a month.

---

## Project structure

```
data/
  menu.json          the menu — edit this
  shop.json          hours, address, links
public/
  images/drinks/     one .webp per drink, named by id
  images/og.jpg      1200x630 link-preview card — generated, see below
  favicon.svg
  apple-touch-icon.png   180x180, iOS home screen
  robots.txt  sitemap.xml
scripts/
  add-drink.mjs      npm run drinks:add — writes menu entries for you
  check-drinks.mjs   npm run check — menu vs photos, runs before every build
  make-social-assets.py   one-off, redraws og.jpg + apple-touch-icon.png
src/
  js/
    main.js          entry point, wires everything together
    loader.js        loading screen + handoff to the cup
    hero.js          builds the pouring beats from the menu
    cup.js           hero: photo reveal, cup geometry
    pour.js          the stream — turbulence, shading, ripples
    tones.js         reads pour colours out of each photograph
    menu.js          grid, filters, detail panel
    feed.js          Instagram
    status.js        live open/closed from shop.json — also points the pill
    review.js        the rating beside the status pill
    map.js           click-to-load map
    nav.js           sticky nav + anchor offsets
    reveal.js        scroll reveals
    util.js          shared helpers
  styles/
    main.css         imports the rest
    base.css         variables, resets, story section
    loader.css  cup.css  menu.css  visit.css  chrome.css
netlify/functions/
  instagram.js       keeps the Meta token server-side
```

---

## Notes for whoever picks this up next

**The cup geometry is measured, not guessed.** `src/js/cup.js` holds a
silhouette profile sampled from the product photographs. The liquid surface is
an ellipse derived from it — that's what makes the pour read as 3D rather than a
flat bar rising. The first and last samples are deliberately clamped; the raw
values there are the rim curving away and the rounded base, and using them
produced visible wedge artefacts.

**Reduce Motion is respected but not obeyed literally.** It removes vestibular
motion — the loader still runs, the fill still rises, they just lose the
sloshing and drifting. Skipping the experience entirely is the wrong reading.

**Nothing loops.** Every animation is triggered by something the visitor did,
runs once, and stops. This was deliberate; continuous animation is most of what
separates a template from a considered site.

**The menu is written into the HTML as structured data at build time.** The
plugin at the top of `vite.config.js` reads `data/menu.json` and emits a
`schema.org/Menu` block into `index.html`. Every drink on this site is rendered
by JavaScript, so to any crawler that doesn't execute scripts the menu section
is an empty div — this is the only copy of the drinks in the served HTML. It's
generated rather than written for the same reason the pouring beats are: a
second hand-maintained copy of the menu drifts. Adding a drink is still one
edit to `data/menu.json`.

> The visible menu is still JS-only. Google renders it; if you ever want the
> words themselves in the source, the next step is pre-rendering the grid at
> build time — a bigger change, and it would duplicate what `menu.js` does.

**There is exactly one `<h1>`, and it's the mark.** It carries a visually
hidden clause naming the drinks and the city, because a heading reading "555"
tells a search engine nothing. The drink names in the grid are `<h3>`s under
the menu `<h2>` — that's the document outline, not decoration, so keep new
headings in order rather than picking one that looks right.

**Secondary text has a floor.** `--ink-sub` and `--cream-sub` in `base.css` are
the two greys for anything that carries information. They exist because the
quiet greys here were set by eye at .38–.6 alpha, which measures 2.4–3.5:1 — a
choice that reads as restraint on a desk and as nothing at all on a phone held
outside. Use them rather than a new `rgba()`. The scroll cue is the single
deliberate exemption, and says so in the CSS.

**The link preview and the home-screen icon are generated, not designed.**
`python scripts/make-social-assets.py` redraws both from the brand colours, the
hero photo and Arial Black. They're stopgaps: the OG card is the first thing
most people ever see of 555, usually in a text from a friend, and a photograph
of the actual counter would beat type on green every time. That script is the
only Python in the repo, needs Pillow, and is not part of `npm run build` — the
outputs are committed.

**The map is click-to-load.** A Google Maps iframe pulls roughly a megabyte and
sets tracking cookies on mount. Most visitors just want the address.

**The status pill is the primary call to action.** It isn't a label — it's a
link that re-points itself: directions while the shop is open, the hours table
when it isn't. It sits at roughly screen 0.8, which makes it the shortest path
on the site from interest to a visit. `src/js/status.js` owns both the wording
and the destination.

**The loader fails open.** An inline script in `<head>` — deliberately outside
the module graph — lifts the curtain after 4 seconds no matter what, and adds
`body.failopen` if `main.js` never set its boot flag. That class force-shows
everything that normally waits for JS. Without it, a bundle that 404s or throws
means a visitor stares at a green screen and never gets the address. Anything
new that starts at `opacity:0` and waits for JS belongs in the `.failopen`
block in `chrome.css`.

---

## Still outstanding

- **Photographs of the shop.** There are none. For a site whose job is getting
  people through the door, this is the biggest remaining gap — and it now also
  holds back the link preview, which is stuck with a generated card until a
  photo of the counter exists.
- **The real typefaces.** Archivo Black and Outfit are stand-ins for whatever
  555 actually uses. Their display face has flat terminals neither of these has.
- **Higher-resolution drink photos.** These are traced from a 1200px Instagram
  export. They hold up at current sizes and no larger. The original menu artwork
  file would fix this.
- **Prices.** Deliberately absent — not supplied.
- **A pour video.** Fixed camera, empty cup, one continuous pour. Would let the
  stream use real footage instead of simulating it.
