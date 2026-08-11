import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const SITE = 'https://sip555.com';

/**
 * Writes the menu into index.html as schema.org/Menu.
 *
 * Every drink on this site is rendered by JavaScript from data/menu.json. Google
 * executes scripts and will see them; most other crawlers — Bing, and every
 * social and messaging scraper that builds a preview — do not, and to them the
 * menu section is an empty div. This is the one copy of the drinks that exists
 * in the HTML as it leaves the server.
 *
 * Generated rather than hand-written for the same reason the pouring beats are:
 * a second hand-maintained copy of the menu drifts out of step with the first.
 * Adding a drink to data/menu.json is still the whole job.
 */
function menuStructuredData() {
  return {
    name: 'menu-structured-data',
    transformIndexHtml(html) {
      const menu = JSON.parse(
        readFileSync(new URL('./data/menu.json', import.meta.url), 'utf8')
      );

      const live = menu.drinks.filter((d) => d.available !== false);
      const labels = menu.categoryLabels || {};

      // First category only. A drink listed under both matcha and tea would
      // otherwise appear twice in the same menu.
      const sections = [];
      for (const drink of live) {
        const key = (drink.category || [])[0] || 'other';
        let section = sections.find((s) => s.key === key);
        if (!section) {
          section = { key, '@type': 'MenuSection', name: labels[key] || key, hasMenuItem: [] };
          sections.push(section);
        }
        section.hasMenuItem.push({
          '@type': 'MenuItem',
          name: drink.name,
          description: drink.blurb,
          image: `${SITE}/images/drinks/${drink.id}.webp`,
        });
      }

      const data = {
        '@context': 'https://schema.org',
        '@type': 'Menu',
        '@id': `${SITE}/#menu`,
        name: 'Drinks',
        inLanguage: 'en-US',
        hasMenuSection: sections.map(({ key, ...rest }) => rest),
      };

      // Escaping < keeps a stray "</script>" in a blurb from ending the block.
      const json = JSON.stringify(data, null, 2).replace(/</g, '\\u003c');

      return html.replace(
        '<!--menu-jsonld-->',
        `<script type="application/ld+json">\n${json}\n  </script>`
      );
    },
  };
}

export default defineConfig({
  plugins: [menuStructuredData()],
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,   // keep the drink photos as cacheable files
    cssCodeSplit: false,
    sourcemap: false,
  },
  server: {
    port: 5173,
    open: true,
  },
});
