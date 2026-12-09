"""Post-process the Blender renders into web assets.

Usage: python3 scripts/post_x1.py <render_dir> <out_dir>

Expects <render_dir>/final_{hero,hero_land,code,counsel,space,ground}.png from
scripts/render_x1.py. Writes WebP images, the Open Graph card, and favicons.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(3)
MONO = "/usr/share/fonts/truetype/ubuntu/UbuntuSansMono[wght].ttf"
ICE = (124, 247, 255)


def glow(im, radius, amount):
    """Add a soft bloom from the brightest parts of the image."""
    a = np.asarray(im, np.float32) / 255
    lum = a.mean(axis=2, keepdims=True)
    bright = np.clip((lum - 0.55) / 0.45, 0, 1) * a
    b = Image.fromarray((bright * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius))
    a = a + np.asarray(b, np.float32) / 255 * amount
    return a


def finish(a, grain=0.012):
    a = a + rng.normal(0, grain, a.shape[:2])[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))


def mark(img, cx, cy, s, color=(237, 237, 237), seed=ICE):
    """The YuleLabs mark: a seed inside a tilted orbit (drawn at 4x, then pasted)."""
    k = 4
    n = int(s * 2.4 * k)
    layer = Image.new("L", (n, n), 0)
    d = ImageDraw.Draw(layer)
    w = max(k, round(s * 0.07 * k))
    c = n / 2
    d.ellipse((c - s * k, c - s * 0.34 * k, c + s * k, c + s * 0.34 * k), outline=255, width=w)
    layer = layer.rotate(28, resample=Image.BICUBIC).resize((n // k, n // k), Image.LANCZOS)
    img.paste(Image.new("RGB", layer.size, color), (int(cx - layer.width / 2), int(cy - layer.height / 2)), layer)
    r = s * 0.22
    ImageDraw.Draw(img).ellipse((cx - r, cy - r, cx + r, cy + r), fill=seed)


# -- section images
sizes = {"hero_land": (2400, 1350), "code": (1200, 1200), "counsel": (1200, 1200),
         "space": (1200, 1200), "ground": (1200, 1200)}
for name, size in sizes.items():
    im = Image.open(src / f"final_{name}.png").convert("RGB")
    a = glow(im, radius=im.width / 90, amount=0.9)
    img = finish(a).resize(size, Image.LANCZOS)
    base = "hero" if name == "hero_land" else name  # the page draws the seed live
    img.save(out / f"{base}.webp", quality=82, method=6)
    if base == "hero":
        img.resize((1200, 675), Image.LANCZOS).save(out / "hero-small.webp", quality=80, method=6)

# -- Open Graph card (1200x630)
# the card keeps the rendered seed, since it cannot move
hero = finish(glow(Image.open(src / "final_hero.png").convert("RGB"), 2560 / 90, 0.9))
card = hero.resize((1200, 675), Image.LANCZOS).crop((0, 22, 1200, 652))
shade = Image.new("L", card.size, 0)
ImageDraw.Draw(shade).rectangle((0, 0, 1200, 630), fill=90)
card = Image.composite(Image.new("RGB", card.size, (0, 0, 0)), card, shade)
d = ImageDraw.Draw(card)
font = ImageFont.truetype(MONO, 30)
font.set_variation_by_axes([300])
small = ImageFont.truetype(MONO, 22)
mark(card, 92, 86, 24)
d.text((132, 70), "Y U L E L A B S", font=font, fill=(237, 237, 237))
d.text((72, 560), "soil · signal · intelligence — Portugal", font=small, fill=(185, 185, 185))
card.save(out / "og.jpg", quality=88)

# -- favicons
for px in (32, 180, 512):
    S = px * 4
    ic = Image.new("RGB", (S, S), (0, 0, 0))
    mark(ic, S / 2, S / 2, S * 0.4)
    ic = ic.resize((px, px), Image.LANCZOS)
    ic.save(out / ("apple-touch-icon.png" if px == 180 else f"icon-{px}.png"))
print("ok")
