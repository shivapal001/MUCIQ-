#!/usr/bin/env python
"""Generate Zybe launcher icon assets from the provided source image.

Strategy: the source image is a pink rounded-square sticker on a black
background. The black corners are converted to transparency, then the
rounded-square sticker is placed on a dark romantic background
(deep purple gradient) so it works on both light and dark launchers.

Outputs (all under app/src/main):
  mipmap-mdpi..xxxhdpi/ic_launcher.webp + ic_launcher_round.webp
  mipmap-xhdpi/ic_banner.png
  ic_launcher-playstore.png
"""

from PIL import Image, ImageDraw, ImageOps
import os

SRC = r"C:/Users/HP/Downloads/68de62ff-2a73-4bf4-8a82-72f8a4945c75.png"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAIN = os.path.join(ROOT, "app", "src", "main")

# Romantic dark gradient colors (deep purple -> dark plum)
BG_TOP = (34, 16, 44)      # deep purple
BG_BOTTOM = (16, 8, 24)    # near-black purple
EDGE = (61, 34, 76)        # soft purple edge highlight

DENSITIES = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}


def make_vertical_gradient(size, top, bottom):
    """Vertical two-stop gradient as RGBA image."""
    img = Image.new("RGBA", (size, size))
    px = img.load()
    for y in range(size):
        t = y / max(1, size - 1)
        r = int(top[0] + (bottom[0] - top[0]) * t)
        g = int(top[1] + (bottom[1] - top[1]) * t)
        b = int(top[2] + (bottom[2] - top[2]) * t)
        for x in range(size):
            px[x, y] = (r, g, b, 255)
    return img


def rounded_rect_mask(size, radius):
    """Mask with a rounded-rectangle opaque area."""
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def circle_mask(size):
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    d.ellipse([0, 0, size - 1, size - 1], fill=255)
    return m


def extract_sticker(img, out_size):
    """Cut the rounded-square sticker out of the black background.

    The source has opaque black corners; convert near-black pixels that are
    OUTSIDE the sticker's rounded rect to transparent by detecting the
    sticker bbox from saturation/brightness, then masking the rect corners.
    """
    w, h = img.size
    # bbox of non-transparent content
    bbox = img.getbbox()  # (l, t, r, b) of alpha>0
    sticker = img.crop(bbox)

    # The sticker itself is a rounded rect with black corners inside the bbox.
    # Build an inverse rounded-corner mask: transparent corners, opaque middle.
    sw, sh = sticker.size
    s = min(sw, sh)
    # make square
    sticker = sticker.crop(((sw - s) // 2, (sh - s) // 2, (sw + s) // 2, (sh + s) // 2))

    # corner radius in source px: sticker occupies ~87% of image; visually r ~ 22% of side
    radius = int(s * 0.225)

    # opaque rounded-rect mask
    keep = rounded_rect_mask(s, radius)
    # feather the mask slightly
    keep = keep.filter(__import__("PIL.ImageFilter", fromlist=["GaussianBlur"]).GaussianBlur(2))

    black = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    sticker = Image.composite(sticker, black, keep)

    return sticker.resize((out_size, out_size), Image.LANCZOS)


def compose_adaptive(out_size, sticker_fraction=0.72):
    """Full-bleed dark gradient background with centered sticker (safe zone 66%)."""
    bg = make_vertical_gradient(out_size, BG_TOP, BG_BOTTOM)

    # subtle radial edge glow: lighter ring near borders (drawn as translucent layer)
    glow = Image.new("L", (out_size, out_size), 0)
    gd = ImageDraw.Draw(glow)
    inset = int(out_size * 0.06)
    gd.rounded_rectangle(
        [inset, inset, out_size - 1 - inset, out_size - 1 - inset],
        radius=int(out_size * 0.2),
        outline=255,
        width=max(2, out_size // 48),
    )
    glow = glow.filter(__import__("PIL.ImageFilter", fromlist=["GaussianBlur"]).GaussianBlur(out_size // 24))
    edge_layer = Image.new("RGBA", (out_size, out_size), EDGE + (255,))
    bg = Image.composite(Image.blend(bg, edge_layer, 0.35), bg, glow)

    st_size = int(out_size * sticker_fraction)
    sticker = STICKER_1024.resize((st_size, st_size), Image.LANCZOS)

    pos = ((out_size - st_size) // 2, (out_size - st_size) // 2)
    bg.alpha_composite(sticker, pos)
    return bg


def compose_legacy_square(size):
    """Legacy square launcher icon: full gradient + sticker, no transparency."""
    return compose_adaptive(size, sticker_fraction=0.70).convert("RGB")


def compose_legacy_round(size):
    """Legacy round launcher icon: gradient disc with sticker."""
    img = compose_adaptive(size, sticker_fraction=0.68)
    mask = circle_mask(size)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


def compose_banner(w, h):
    """Adaptive banner 320x180 style image with sticker + wordmark hint."""
    img = Image.new("RGBA", (w, h))
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(BG_TOP[0] + (BG_BOTTOM[0] - BG_TOP[0]) * t)
        g = int(BG_TOP[1] + (BG_BOTTOM[1] - BG_TOP[1]) * t)
        b = int(BG_TOP[2] + (BG_BOTTOM[2] - BG_TOP[2]) * t)
        for x in range(w):
            px[x, y] = (r, g, b, 255)
    st = STICKER_1024.resize((int(h * 0.78), int(h * 0.78)), Image.LANCZOS)
    img.alpha_composite(st, (int(w * 0.06), int(h * 0.11)))
    return img


def save_webp(img, path, quality=90):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, "WEBP", quality=quality, method=6)


def main():
    global STICKER_1024
    src = Image.open(SRC).convert("RGBA")
    STICKER_1024 = extract_sticker(src, 1024)
    STICKER_1024.save(os.path.join(ROOT, "scripts", "zybe_sticker_1024.png"))

    # 1) Adaptive preview / legacy squares & rounds per density
    for density, size in DENSITIES.items():
        folder = os.path.join(MAIN, "mipmap-" + density)
        # legacy square
        save_webp(compose_legacy_square(size), os.path.join(folder, "ic_launcher.webp"))
        # legacy round
        save_webp(compose_legacy_round(size), os.path.join(folder, "ic_launcher_round.webp"))

    # 2) Banner (xhdpi 320x180)
    banner = compose_banner(320, 180).convert("RGB")
    os.makedirs(os.path.join(MAIN, "mipmap-xhdpi"), exist_ok=True)
    banner.save(os.path.join(MAIN, "mipmap-xhdpi", "ic_banner.png"), "PNG")

    # 3) Play Store icon 512
    compose_legacy_square(512).save(os.path.join(MAIN, "ic_launcher-playstore.png"), "PNG")

    print("done")


if __name__ == "__main__":
    main()
