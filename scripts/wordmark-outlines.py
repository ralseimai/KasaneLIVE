#!/usr/bin/env python3
"""Build the KasaneLIVE wordmark as outlined SVG paths.

The wordmark is Archivo ExtraBold Italic, uppercase, tracking 0.18em, with the
"LIVE" half in the signal colour and a blush dot at the end. Outlining it means
the artwork does not depend on the font being installed.

This is a build-time helper for the brand kit, not part of `bun run build`.
It needs fontTools, which is not a project dependency:

    python3 -m venv /tmp/brandenv
    /tmp/brandenv/bin/pip install fonttools
    /tmp/brandenv/bin/python scripts/wordmark-outlines.py

Writes:
    public/brand/logo/kasanelive-wordmark.svg
    public/brand/logo/kasanelive-wordmark-light.svg
"""

from pathlib import Path
from urllib.request import urlretrieve

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "brand" / "logo"
FONT_URL = (
    "https://raw.githubusercontent.com/google/fonts/main/ofl/archivo/"
    "Archivo-Italic%5Bwdth,wght%5D.ttf"
)
CACHE = Path("/tmp/kasanelive-brandfont.ttf")

WEIGHT = 800
TRACKING = 0.18  # em, matches tracking-[0.18em] in Logo.tsx
WORD_GAP = 0.3  # em between "KASANE" and "LIVE" (the flex gap)
DOT_RADIUS = 0.15  # em
DOT_LIFT = 0.45  # em above the baseline

INK = "#0A0A0A"
SIGNAL = "#C8334F"
BLUSH = "#E87484"
PAPER = "#FFFFFF"

# Keep the drawing upright: font space has y up, SVG has y down.
FLIP = 'transform="scale(1 -1)"'


def fmt(value: float) -> str:
    return f"{round(value, 1):g}"


def load_font() -> TTFont:
    if not CACHE.exists():
        urlretrieve(FONT_URL, CACHE)
    font = TTFont(CACHE)
    axes = {axis.axisTag for axis in font["fvar"].axes}
    location = {"wght": WEIGHT}
    if "wdth" in axes:
        location["wdth"] = 100
    return instantiateVariableFont(font, location, inplace=False)


def draw_word(font: TTFont, text: str, start_x: float):
    """Return (path d, advance width) for one run at the current baseline."""
    cmap = font.getBestCmap()
    glyphs = font.getGlyphSet()
    upem = font["head"].unitsPerEm
    x = start_x
    parts: list[str] = []
    for char in text:
        name = cmap[ord(char)]
        pen = SVGPathPen(glyphs, ntos=fmt)
        glyphs[name].draw(pen)
        parts.append(f'<path transform="translate({fmt(x)} 0)" d="{pen.getCommands()}"/>')
        x += font["hmtx"][name][0] + TRACKING * upem
    # Tracking after the last glyph is not ink, so take it back off.
    x -= TRACKING * upem
    return "".join(parts), x


def ink_bounds(font: TTFont, text: str, start_x: float):
    cmap = font.getBestCmap()
    glyphs = font.getGlyphSet()
    upem = font["head"].unitsPerEm
    x = start_x
    bounds = None
    for char in text:
        name = cmap[ord(char)]
        pen = BoundsPen(glyphs)
        glyphs[name].draw(TransformPen(pen, (1, 0, 0, 1, x, 0)))
        if pen.bounds:
            b = pen.bounds
            bounds = b if bounds is None else (
                min(bounds[0], b[0]),
                min(bounds[1], b[1]),
                max(bounds[2], b[2]),
                max(bounds[3], b[3]),
            )
        x += font["hmtx"][name][0] + TRACKING * upem
    return bounds


def build(font: TTFont, kasane_colour: str, live_colour: str, dot_colour: str) -> str:
    upem = font["head"].unitsPerEm
    kasane, x_end = draw_word(font, "KASANE", 0)
    live, x_live_end = draw_word(font, "LIVE", x_end + WORD_GAP * upem)

    bounds = ink_bounds(font, "KASANE", 0)
    live_bounds = ink_bounds(font, "LIVE", x_end + WORD_GAP * upem)
    xmin = min(bounds[0], live_bounds[0])
    ymin = min(bounds[1], live_bounds[1])
    ymax = max(bounds[3], live_bounds[3])

    dot_cx = x_live_end + WORD_GAP * upem + DOT_RADIUS * upem
    dot_cy = DOT_LIFT * upem
    xmax = dot_cx + DOT_RADIUS * upem

    pad = 0.04 * upem
    vx = xmin - pad
    vy = -(ymax + pad)
    vw = xmax - xmin + 2 * pad
    vh = (ymax - ymin) + 2 * pad

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{fmt(vw)}" height="{fmt(vh)}" viewBox="{fmt(vx)} {fmt(vy)} {fmt(vw)} {fmt(vh)}" role="img" aria-label="KasaneLIVE">
  <title>KasaneLIVE</title>
  <g {FLIP}>
    <g fill="{kasane_colour}">{kasane}</g>
    <g fill="{live_colour}">{live}</g>
    <circle cx="{fmt(dot_cx)}" cy="{fmt(dot_cy)}" r="{fmt(DOT_RADIUS * upem)}" fill="{dot_colour}"/>
  </g>
</svg>
"""


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    font = load_font()
    (OUT / "kasanelive-wordmark.svg").write_text(
        build(font, INK, SIGNAL, BLUSH), encoding="utf-8"
    )
    (OUT / "kasanelive-wordmark-light.svg").write_text(
        build(font, PAPER, BLUSH, BLUSH), encoding="utf-8"
    )
    print(f"Wordmark SVGs written to {OUT}")


if __name__ == "__main__":
    main()
