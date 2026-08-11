/**
 * Stream colour, taken from the drink photograph itself.
 *
 * The three tones shade the pouring liquid: a shadow edge, the body, and a lit
 * edge. They used to be measured off each photo by hand and typed into the
 * menu, which was the fiddliest part of adding a drink. Averaging the middle of
 * the cup gets close enough that nobody needs to reach for a colour picker —
 * and an explicit `tones` in the menu still wins if you want to tune it.
 */

/** Used only if a photo cannot be read at all. A neutral tea colour. */
export const DEFAULT_TONES = { dark: '#8A7A46', mid: '#B8A66B', lite: '#DCD0A4' };

const byte = (v) => Math.min(255, Math.max(0, Math.round(v)));
const hex = (r, g, b) =>
  `#${[r, g, b].map((v) => byte(v).toString(16).padStart(2, '0')).join('')}`;

export function sampleTones(img) {
  try {
    if (!img.naturalWidth) return null;

    // Tiny canvas: this is an average, so resolution buys nothing.
    const W = 48;
    const H = 60;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, W, H);

    // The body of the drink: the middle of the cup, clear of the rim, the lid
    // and the base, all of which are cup rather than contents.
    const x = Math.round(W * 0.35);
    const y = Math.round(H * 0.45);
    const { data } = ctx.getImageData(x, y, Math.round(W * 0.3), Math.round(H * 0.3));

    let r = 0;
    let g = 0;
    let b = 0;
    let n = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue; // skip the transparent surround
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      n += 1;
    }
    if (!n) return null;
    r /= n;
    g /= n;
    b /= n;

    return {
      dark: hex(r * 0.78, g * 0.78, b * 0.7),
      mid: hex(r, g, b),
      lite: hex(r * 1.28 + 12, g * 1.28 + 12, b * 1.24 + 18),
    };
  } catch {
    // A tainted canvas or an unsupported decode — fall back, never throw.
    return null;
  }
}
