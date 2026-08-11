"""
Generates the two images the page links to but couldn't ship:

    public/images/og.jpg       1200x630  link previews (iMessage, WhatsApp, X…)
    public/apple-touch-icon.png  180x180  iOS "Add to Home Screen"

One-off, NOT part of `npm run build` — the outputs are committed. Run it again
only if the branding or the hero photo changes:

    python scripts/make-social-assets.py

Needs Python 3 with Pillow (`pip install pillow`) and the Arial family, which
ships with Windows. Arial Black stands in for the display face here for the same
reason favicon.svg names it: the real 555 typeface isn't in the repo.

⚠️ The OG card is a STOPGAP. It is type and a product cut-out on brand green —
honest, but it is not a photograph of the shop. A link preview is the first
thing most people ever see of 555, usually in a text from a friend, and a real
photo of the counter would do more work than anything else here. Replace
og.jpg the day such a photo exists; nothing else needs changing.
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"

GREEN = (73, 105, 68)
CREAM = (255, 253, 246)

BLACK_FACE = "C:/Windows/Fonts/ariblk.ttf"
BOLD_FACE = "C:/Windows/Fonts/arialbd.ttf"
BODY_FACE = "C:/Windows/Fonts/arial.ttf"


def tracked(draw, xy, text, font, fill, tracking=0.0):
    """Draw text with letter-spacing, which PIL has no notion of.

    tracking is in em, matching the CSS the site uses. Returns the width drawn.
    """
    x, y = xy
    start = x
    for ch in text:
        draw.text((x, y), ch, font=font, fill=fill)
        x += draw.textlength(ch, font=font) + font.size * tracking
    return x - start - (font.size * tracking if text else 0)


def tracked_width(draw, text, font, tracking=0.0):
    if not text:
        return 0
    w = sum(draw.textlength(ch, font=font) for ch in text)
    return w + font.size * tracking * (len(text) - 1)


def make_og():
    W, H = 1200, 630
    card = Image.new("RGBA", (W, H), GREEN + (255,))
    draw = ImageDraw.Draw(card)

    # --- the cup, right --------------------------------------------------
    # The hero drink, same photograph the page opens on.
    cup = Image.open(PUBLIC / "images/drinks/iced-matcha.webp").convert("RGBA")
    target_h = 520
    scale = target_h / cup.height
    cup = cup.resize((round(cup.width * scale), target_h), Image.LANCZOS)
    cup_x = W - 96 - cup.width
    cup_y = (H - cup.height) // 2

    # A soft contact shadow, or the cut-out floats on the flat green.
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse(
        [cup_x + 30, cup_y + cup.height - 34, cup_x + cup.width - 30, cup_y + cup.height + 26],
        fill=(20, 30, 18, 130),
    )
    card.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(18)))
    card.alpha_composite(cup, (cup_x, cup_y))

    # --- the words, left -------------------------------------------------
    mark = ImageFont.truetype(BLACK_FACE, 196)
    gloss = ImageFont.truetype(BODY_FACE, 21)
    line1 = ImageFont.truetype(BOLD_FACE, 27)
    line2 = ImageFont.truetype(BODY_FACE, 25)

    x = 96
    y = 140

    # Arial Black carries deep side bearings; nudge left so the 5 aligns
    # optically with the rules and small caps under it. The advance below is
    # measured from the digits, not the font box — Arial Black's line box runs
    # well past the numerals and set from that the gloss collides with them.
    draw.text((x - 10, y), "555", font=mark, fill=CREAM)
    y += 240

    tracked(draw, (x, y), "[HAA-HAA-HAA]", gloss, CREAM + (150,), tracking=0.30)
    y += 56

    draw.line([x, y, x + 92, y], fill=CREAM + (90,), width=2)
    y += 34

    tracked(draw, (x, y), "MATCHA · THAI TEA · VIET COFFEE", line1, CREAM, tracking=0.06)
    y += 44

    tracked(draw, (x, y), "DOWNTOWN BILLINGS, MONTANA", line2, CREAM + (175,), tracking=0.06)

    out = PUBLIC / "images/og.jpg"
    card.convert("RGB").save(out, "JPEG", quality=86, optimize=True, progressive=True)
    print(f"  og.jpg              {W}x{H}  {out.stat().st_size / 1024:6.1f} KB")


def make_touch_icon():
    """A square redraw of favicon.svg.

    No rounded corners and no transparency on purpose: iOS applies its own mask,
    and an alpha channel here comes out with black corners on the home screen.
    """
    S = 180
    icon = Image.new("RGB", (S, S), GREEN)
    draw = ImageDraw.Draw(icon)

    # favicon.svg sets font-size 44 with the baseline at y=68 in a 100 box.
    k = S / 100
    font = ImageFont.truetype(BLACK_FACE, round(44 * k))
    draw.text((S / 2, 68 * k), "555", font=font, fill=CREAM, anchor="ms")

    out = PUBLIC / "apple-touch-icon.png"
    icon.save(out, "PNG", optimize=True)
    print(f"  apple-touch-icon    {S}x{S}    {out.stat().st_size / 1024:6.1f} KB")


if __name__ == "__main__":
    make_og()
    make_touch_icon()
    print("\n  Both are stopgaps — see the note at the top of this file.")
