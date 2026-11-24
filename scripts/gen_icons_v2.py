#!/usr/bin/env python
"""Regenerate Zybe launcher icons using the REAL artwork as the adaptive foreground.

Key change vs gen_icons.py: the adaptive icon foreground is now a WEBP bitmap of
the actual sticker artwork (pink rounded square + mouse + striped A), scaled to
the adaptive-icon safe zone, over the deep purple gradient background.
"""
from PIL import Image, ImageDraw, ImageFilter
import os

SRC = r"C:/Users/HP/Downloads/68de62ff-2a73-4bf4-8a82-72f8a4945c75.png"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAIN = os.path.join(ROOT, "app", "src", "main", "res")

BG_TOP = (34, 16, 44)
BG_BOTTOM = (16, 8, 24)

DENSITIES = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}


def make_gradient(size):
    img = Image.new("RGBA", (size, size))
    px = img.load()
    for y in range(size):
        t = y / max(1, size - 1)
        r = int(BG_TOP[0] + (BG_BOTTOM[0] - BG_TOP[0]) * t)
        g = int(BG_TOP[1] + (BG_BOTTOM[1] - BG_TOP[1]) * t)
        b = int(BG_TOP[2] + (BG_BOTTOM[2] - BG_TOP[2]) * t)
        for x in range(size):
            px[x, y] = (r, g, b, 255)
    return img


def rounded_mask(size, radius):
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
    """Cut the rounded-square sticker out of its black backdrop."""
    bbox = img.getbbox()
    sticker = img.crop(bbox)
    sw, sh = sticker.size
    s = min(sw, sh)
    sticker = sticker.crop(((sw - s) // 2, (sh - s) // 2, (sw + s) // 2, (sh + s) // 2))
    radius = int(s * 0.225)
    keep = rounded_mask(s, radius).filter(ImageFilter.GaussianBlur(2))
    black = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    sticker = Image.composite(sticker, black, keep)
    return sticker.resize((out_size, out_size), Image.LANCZOS)


def main():
    src = Image.open(SRC).convert("RGBA")
    sticker1024 = extract_sticker(src, 1024)
    sticker1024.save(os.path.join(ROOT, "scripts", "zybe_sticker_1024.png"))

    # --- adaptive foreground bitmaps: sticker inside 108dp canvas safe zone ---
    # foreground canvas is 108dp; visible safe circle is 66dp -> sticker ~ 62% of canvas
    for density, dp in DENSITIES.items():
        canvas = dp * 108 // 48  # px per 108dp at this density
        fg = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
        st = (canvas * 62) // 100
        art = sticker1024.resize((st, st), Image.LANCZOS)
        pos = ((canvas - st) // 2, (canvas - st) // 2)
        fg.alpha_composite(art, pos)
        out = os.path.join(MAIN, f"mipmap-{density}", "ic_launcher_foreground.webp")
        fg.save(out, "WEBP", quality=92, method=6)

    # --- legacy squares/rounds: full-bleed gradient + big sticker ---
    for density, size in DENSITIES.items():
        bg = make_gradient(size)
        st = int(size * 0.74)
        art = sticker1024.resize((st, st), Image.LANCZOS)
        bg.alpha_composite(art, ((size - st) // 2, (size - st) // 2))
        bg.convert("RGB").save(
            os.path.join(MAIN, f"mipmap-{density}", "ic_launcher.webp"),
            "WEBP", quality=90, method=6)
        round_img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        round_img.paste(bg, (0, 0), circle_mask(size))
        round_img.save(
            os.path.join(MAIN, f"mipmap-{density}", "ic_launcher_round.webp"),
            "WEBP", quality=90, method=6)

    # --- banner ---
    bw, bh = 320, 180
    banner = Image.new("RGBA", (bw, bh))
    px = banner.load()
    for y in range(bh):
        t = y / (bh - 1)
        r = int(BG_TOP[0] + (BG_BOTTOM[0] - BG_TOP[0]) * t)
        g = int(BG_TOP[1] + (BG_BOTTOM[1] - BG_TOP[1]) * t)
        b = int(BG_TOP[2] + (BG_BOTTOM[2] - BG_TOP[2]) * t)
        for x in range(bw):
            px[x, y] = (r, g, b, 255)
    st = int(bh * 0.82)
    art = sticker1024.resize((st, st), Image.LANCZOS)
    banner.alpha_composite(art, (int(bw * 0.05), (bh - st) // 2))
    banner.convert("RGB").save(os.path.join(MAIN, "mipmap-xhdpi", "ic_banner.png"), "PNG")

    # --- playstore 512 ---
    ps = make_gradient(512)
    st = int(512 * 0.78)
    art = sticker1024.resize((st, st), Image.LANCZOS)
    ps.alpha_composite(art, ((512 - st) // 2, (512 - st) // 2))
    ps.convert("RGB").save(os.path.join(MAIN, "ic_launcher-playstore.png"), "PNG")

    print("done")


if __name__ == "__main__":
    main()
