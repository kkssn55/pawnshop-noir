"""Height maps, masks and ink on numpy arrays. Y points up, like the picture on the item."""

import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

# Fonts of the project and of any Linux desktop
_WORK = Path(os.environ.get("WORK", Path(__file__).resolve().parent / "work"))
_SYSTEM = "/usr/share/fonts/truetype/"
FONTS = {
    "serif": str(_WORK / "Cinzel.ttf"),
    "book": _SYSTEM + "crosextra/Caladea-Bold.ttf",
    "small": _SYSTEM + "crosextra/Carlito-Bold.ttf",
    "mono": _SYSTEM + "freefont/FreeMonoBold.ttf",
}


def rng(seed):
    return np.random.default_rng(seed)


def blur(a, s):
    return nd.gaussian_filter(a, s, mode="nearest")


def norm(a):
    return (a - a.min()) / (np.ptp(a) + 1e-9)


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def fbm(h, w, scale, seed, octaves=5, gain=0.5):
    r, out, amp, total = rng(seed), np.zeros((h, w)), 1.0, 0.0
    for i in range(octaves):
        s = max(scale / 2**i, 0.7)
        n = blur(r.standard_normal((h, w)), s)
        out += amp * n / (n.std() + 1e-9)
        total += amp
        amp *= gain
    return out / total


def grid(h, w):
    y, x = np.mgrid[0:h, 0:w]
    return (x + 0.5) / w * 2 - 1, 1 - (y + 0.5) / h * 2


def text(h, w, string, font, size, at=(0.5, 0.5), angle=0, spacing=0, weight=None):
    img = Image.new("L", (w * 2, h * 2))
    d = ImageDraw.Draw(img)
    f = ImageFont.truetype(font, int(size * h * 2))
    if weight:
        try:
            f.set_variation_by_axes([weight])
        except Exception:
            pass
    widths = [d.textlength(c, font=f) for c in string]
    total = sum(widths) + spacing * h * 2 * (len(string) - 1)
    x = at[0] * w * 2 - total / 2
    box = d.textbbox((0, 0), string, font=f)
    y = (1 - at[1]) * h * 2 - (box[1] + box[3]) / 2
    for c, cw in zip(string, widths):
        d.text((x, y), c, font=f, fill=255)
        x += cw + spacing * h * 2
    if angle:
        img = img.rotate(angle, resample=Image.BICUBIC)
    return np.asarray(img.resize((w, h), Image.LANCZOS)) / 255.0


def around(n, string, font, size, radius, start=90, sweep=None, foot=False):
    # Text on a circle, for seals and stamps. At the foot it reads from left to right as well.
    img = Image.new("L", (n * 2, n * 2))
    f = ImageFont.truetype(font, int(size * n * 2))
    d = ImageDraw.Draw(img)
    widths = [d.textlength(c, font=f) for c in string]
    total = sum(widths)
    R = radius * n * 2
    angles = total / R if sweep is None else np.radians(sweep)
    turn = -1 if foot else 1
    a = np.radians(start) + turn * angles / 2
    for c, cw in zip(string, widths):
        step = angles * cw / total
        mid = a - turn * step / 2
        a -= turn * step
        tile = Image.new("L", (int(size * n * 5),) * 2)
        td = ImageDraw.Draw(tile)
        td.text((tile.width / 2, tile.height / 2), c, font=f, fill=255, anchor="mm")
        tile = tile.rotate(np.degrees(mid) - 90 * turn, resample=Image.BICUBIC)
        x, y = n + R * np.cos(mid) - tile.width / 2, n - R * np.sin(mid) - tile.height / 2
        img.paste(255, (int(x), int(y)), tile)
    return np.asarray(img.resize((n, n), Image.LANCZOS)) / 255.0


def stamp(mask, seed, wear=0.5, squeeze=0.6, grain=0.35, soak=1.2):
    # What a rubber stamp leaves: ink creeps along the surface, gathers at the
    # edges of the letters, and misses where the pressure was low.
    h, w = mask.shape
    k = h / 512
    creep = blur(mask, soak * 3 * k) + 0.16 * fbm(h, w, 5 * k, seed, 3) * blur(mask, 8 * k)
    body = smooth(creep, 0.38, 0.56)
    edge = np.clip(body - blur(body, 7 * k), 0, 1) * 2
    pressure = smooth(fbm(h, w, 90 * k, seed + 1, 3), -1.5 + wear, 0.3 + wear * 0.4)
    tooth = smooth(fbm(h, w, 2.2 * k, seed + 2, 2), -1.9, -0.1 - 0.4 * (1 - grain))
    ink = body * (0.55 + 0.45 * pressure) * (1 - grain + grain * tooth * 1.25) + squeeze * edge * body
    halo = blur(body, 11 * k) * 0.16
    return np.clip(np.maximum(ink, halo * (1 - body)), 0, 1.25)


def tint(density, shades):
    # density -> colour through a list of (density, 0xRRGGBB); alpha follows density
    xs = [s[0] for s in shades]
    cs = np.array([[s[1] >> n & 255 for n in (16, 8, 0)] for s in shades]) / 255
    out = np.stack([np.interp(density, xs, cs[:, i]) for i in range(3)] + [np.clip(density, 0, 1)], -1)
    return out


def glow(rgba, radius, strength, colour):
    # Fluorescence lights the air and the surface around it
    a = blur(rgba[..., 3], radius) * strength
    c = np.array([colour >> n & 255 for n in (16, 8, 0)]) / 255
    alpha = rgba[..., 3] + a * (1 - rgba[..., 3])
    col = (rgba[..., :3] * rgba[..., 3:] + c * (a * (1 - rgba[..., 3]))[..., None]) / np.maximum(alpha, 1e-6)[..., None]
    return np.dstack([col, np.clip(alpha, 0, 1)])


def fade(rgba, edge=0.05):
    # Nothing may touch the border: the picture would smear over the item
    h, w = rgba.shape[:2]
    x, y = grid(h, w)
    m = smooth(1 - np.abs(x), 0, edge * 2) * smooth(1 - np.abs(y), 0, edge * 2)
    out = rgba.copy()
    out[..., 3] *= m
    return out


def save(rgba, path):
    Image.fromarray((np.clip(rgba, 0, 1) * 255 + 0.5).astype("uint8")).save(path)


def polyline(h, w, points, width, value=1.0):
    img = Image.new("L", (w * 3, h * 3))
    d = ImageDraw.Draw(img)
    pts = [((x * 0.5 + 0.5) * w * 3, (0.5 - y * 0.5) * h * 3) for x, y in points]
    d.line(pts, fill=int(255 * value), width=max(1, int(width * h * 3)), joint="curve")
    return np.asarray(img.resize((w, h), Image.LANCZOS)) / 255.0


def fissures(h, w, seed, arms=6, reach=0.95, centre=(0, 0), width=0.01, fork=0.3, wander=0.4, start=None):
    # Cracks run straight and change direction with a jerk. They thin out and fork.
    r = rng(seed)
    img = Image.new("L", (w * 3, h * 3))
    d = ImageDraw.Draw(img)
    todo = []
    asp = w / h
    first = r.uniform(0, 6.28) if start is None else start
    for i in range(arms):
        todo.append((centre, first + i * 6.283 / arms + r.normal(0, 0.2), reach * r.uniform(0.6, 1), width))
    while todo:
        (x, y), course, left, thick = todo.pop()
        total = left
        while left > 0:
            step = r.uniform(0.03, 0.1)
            a = course + r.normal(0, wander)
            course += r.normal(0, 0.07)
            nx, ny = x + np.cos(a) * step, y + np.sin(a) * step * asp
            t = max(thick * (left / total) ** 0.8, 0.0022)
            d.line(
                [
                    ((x * 0.5 + 0.5) * w * 3, (0.5 - y * 0.5) * h * 3),
                    ((nx * 0.5 + 0.5) * w * 3, (0.5 - ny * 0.5) * h * 3),
                ],
                fill=255,
                width=max(1, int(t * h * 3)),
            )
            if r.random() < fork and thick > 0.003:
                todo.append(
                    (
                        (nx, ny),
                        course + r.choice([-1, 1]) * r.uniform(0.45, 1.1),
                        left * r.uniform(0.25, 0.6),
                        t * 0.6,
                    )
                )
            x, y = nx, ny
            left -= step
            if abs(x) > 0.92 or abs(y) > 0.92:
                break
    return np.asarray(img.resize((w, h), Image.LANCZOS)) / 255.0
