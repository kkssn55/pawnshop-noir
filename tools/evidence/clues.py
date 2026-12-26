"""All 45 clues, as real objects, ink or damage. X is right, Y is up, Z comes out of the item."""

from studio import *

GOLD, BRASS = 0xE8B04A, 0xD9A441


def gem(sides=9, table=0.56, girdle=1.0, crown=0.3, depth=0.78, sx=1.0, sy=1.0):
    # A brilliant cut: table, star, kite and girdle facets above, a pavilion below
    v, f = [], []
    n = sides
    add = lambda r, a, z: v.append((r * math.cos(a) * sx, r * math.sin(a) * sy, z)) or len(v) - 1
    T = [add(table, (i + 0.5) * 6.2832 / n, crown) for i in range(n)]
    K = [add(0.8, i * 6.2832 / n, crown * 0.55) for i in range(n)]
    G = [add(girdle, i * 3.1416 / n, 0.05) for i in range(2 * n)]
    g = [add(girdle, i * 3.1416 / n, -0.02) for i in range(2 * n)]
    P = [add(0.52, (i + 0.5) * 6.2832 / n, -depth * 0.5) for i in range(n)]
    c = add(0, 0, -depth)
    f.append(T)
    for i in range(n):
        j, h = (i + 1) % n, i - 1
        f.append((K[i], T[i], T[h]))
        f += [
            (K[i], G[2 * i], G[2 * i + 1]),
            (K[i], G[2 * i + 1], T[i]),
            (T[i], G[2 * i + 1], K[j]),
            (K[j], G[2 * i + 1], G[(2 * i + 2) % (2 * n)]),
        ]
        f += [
            (G[2 * i], g[2 * i], g[2 * i + 1], G[2 * i + 1]),
            (G[2 * i + 1], g[2 * i + 1], g[(2 * i + 2) % (2 * n)], G[(2 * i + 2) % (2 * n)]),
        ]
        f += [
            (g[2 * i + 1], P[i], g[(2 * i + 2) % (2 * n)]),
            (g[2 * i], P[i], g[2 * i + 1]),
            (g[2 * i], P[h], P[i]),
            (P[h], c, P[i]),
        ]
    return v, f


def ruby(size):
    # A paste stone: red glass poured into a mould, its edges soft, set in brass over foil. Through
    # the flat table one looks down on a neat row of round bubbles.
    R = min(size) * 0.4
    glass = material("glass", 0xFFFFFF, 0.012, 0, IOR=1.52, Transmission_Weight=1)
    n = glass.node_tree
    vol = n.nodes.new("ShaderNodeVolumeAbsorption")
    vol.inputs[0].default_value = (0.9, 0.025, 0.045, 1)
    vol.inputs[1].default_value = 1.5 / R
    n.links.new(vol.outputs[0], next(x for x in n.nodes if x.type == "OUTPUT_MATERIAL").inputs["Volume"])
    o = obj("stone", *gem(12, 0.66, 1, 0.3, 0.62), glass, False)
    o.scale = (R * 0.88, R * 0.88, R * 0.8)
    o.location = (0, 0, R * 0.46)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    soft = o.modifiers.new("soft", "BEVEL")
    soft.width, soft.segments, soft.limit_method = 0.035, 3, "NONE"
    out = [o]
    air = bubble()
    # Round, but no two alike: they rose from different depths
    for x, y, z, r in (
        (-0.43, -0.12, 0.56, 0.062),
        (-0.27, -0.06, 0.5, 0.088),
        (-0.065, -0.005, 0.57, 0.074),
        (0.15, 0.045, 0.46, 0.108),
        (0.35, 0.105, 0.55, 0.068),
        (0.475, 0.15, 0.58, 0.036),
    ):
        out.append(ball("bubble", (x * R, y * R, R * z), r * R, air, detail=5))
    brass = material("bezel", GOLD, 0.2, 1)
    foil = material("foil", 0xFFC49A, 0.22, 1)
    ring = lambda r0, z, t, m, n=160: tube(
        "ring", [(r0 * math.cos(a), r0 * math.sin(a), z) for a in np.linspace(0, 6.2832, n)], t, m, sides=16
    )
    out += [ring(R * 0.95, R * 0.42, R * 0.085, brass), ring(R * 1.07, R * 0.12, R * 0.1, brass)]
    for i in range(44):
        a = i * 6.2832 / 44
        out.append(
            ball("grain", (R * 1.12 * math.cos(a), R * 1.12 * math.sin(a), R * 0.17), R * 0.062, brass, detail=2)
        )
    N = 48
    rim = [(R * 0.92 * math.cos(i * 6.2832 / N), R * 0.92 * math.sin(i * 6.2832 / N), R * 0.34) for i in range(N)]
    out.append(obj("cup", rim + [(0, 0, -R * 0.16)], [(i, (i + 1) % N, N) for i in range(N)], foil))
    return out


def bubble():
    # Air in glass. It bends the light like a lens, and throws it back towards its rim.
    m = material("air", 0xFFFFFF, 0.0, 0, IOR=1 / 1.52, Transmission_Weight=1)
    n = m.node_tree
    L = n.links.new
    out = next(x for x in n.nodes if x.type == "OUTPUT_MATERIAL")
    lens_ = n.nodes["Principled BSDF"]
    facing = n.nodes.new("ShaderNodeLayerWeight")
    facing.inputs[0].default_value = 0.5
    rim = n.nodes.new("ShaderNodeValToRGB")
    rim.color_ramp.interpolation = "EASE"
    e = rim.color_ramp.elements
    e[0].position, e[0].color = 0.2, (0.05, 0.05, 0.05, 1)
    e[1].position, e[1].color = 0.95, (0.62, 0.62, 0.62, 1)
    L(facing.outputs["Facing"], rim.inputs[0])
    # The lamp stands at the upper right: its light gathers at the lower left of every bubble.
    geo = n.nodes.new("ShaderNodeNewGeometry")
    turn = n.nodes.new("ShaderNodeVectorMath")
    turn.operation = "DOT_PRODUCT"
    turn.inputs[1].default_value = (-0.55, -0.7, 0.2)
    L(geo.outputs["Normal"], turn.inputs[0])
    lit = n.nodes.new("ShaderNodeMapRange")
    lit.inputs["From Min"].default_value = -0.75
    lit.inputs["From Max"].default_value = 0.8
    lit.inputs["To Min"].default_value = 0.12
    lit.inputs["To Max"].default_value = 1.5
    L(turn.outputs["Value"], lit.inputs[0])
    bright = n.nodes.new("ShaderNodeEmission")
    bright.inputs[0].default_value = rgb(0xFF9C84)
    L(lit.outputs[0], bright.inputs[1])
    mix = n.nodes.new("ShaderNodeMixShader")
    L(rim.outputs[0], mix.inputs[0])
    L(lens_.outputs[0], mix.inputs[1])
    L(bright.outputs[0], mix.inputs[2])
    L(mix.outputs[0], out.inputs[0])
    return m


def wax(size):
    h = w = 768
    x, y = grid(h, w)
    r = np.hypot(x, y)
    a = np.arctan2(y, x)
    k = rng(5)
    edge = 0.84 + sum(k.normal(0, 0.032 / (i + 1) ** 0.4) * np.cos((i + 2) * a + k.uniform(0, 6)) for i in range(7))
    body = smooth(edge - r, 0, 0.13) ** 0.5
    pressed = smooth(0.635 - r, -0.028, 0.028)
    H = body * (0.62 + 0.1 * fbm(h, w, 90, 8, 3)) + 0.2 * np.exp(-(((r - 0.71) / 0.055) ** 2)) - 0.3 * pressed
    glyph = np.maximum(text(h, w, "9", FONTS["book"], 0.5, (0.5, 0.57)), anchor(h, w, (0, -0.36), 0.3))
    rings = np.exp(-(((r - 0.575) / 0.012) ** 2))
    beads = np.zeros((h, w))
    for i in range(48):
        t = i * 6.2832 / 48
        beads = np.maximum(beads, np.exp(-(((x - 0.535 * np.cos(t)) ** 2 + (y - 0.535 * np.sin(t)) ** 2) / 0.011**2)))
    raised = blur(np.maximum(glyph, 0), 2.2)
    H += 0.27 * raised + 0.07 * np.maximum(blur(rings, 1), beads) + 0.008 * fbm(h, w, 6, 3, 3)
    H *= size[0] * 0.085
    m = material("wax", 0x8F1710, 0.34, 0, Subsurface_Weight=0.35, Coat_Weight=0.3, Coat_Roughness=0.2)
    m.node_tree.nodes["Principled BSDF"].inputs["Subsurface Radius"].default_value = (0.03, 0.006, 0.004)
    return [relief("wax", H, size, m, body > 0.02)]


def anchor(h, w, at, s):
    x, y = grid(h, w)
    X, Y = (x - at[0]) / s, (y - at[1]) / s
    seg = lambda ax, ay, bx, by, t0, t1: _seg(X, Y, ax, ay, bx, by, t0, t1)
    ring = np.abs(np.hypot(X, Y - 0.82) - 0.13) - 0.05
    arc = np.where(Y < -0.12, np.abs(np.hypot(X, Y + 0.12) - 0.62) - (0.1 - 0.05 * np.abs(X)), 9)
    d = np.minimum.reduce([ring, seg(0, 0.68, 0, -0.7, 0.07, 0.085), seg(-0.34, 0.46, 0.34, 0.46, 0.055, 0.055), arc])
    for q in (-1, 1):
        d = np.minimum(
            d,
            np.maximum(
                np.abs((X * q - 0.62) * 0.8 + (Y + 0.02) * 0.6) - 0.17,
                np.abs(-(X * q - 0.62) * 0.6 + (Y + 0.02) * 0.8 - 0.02)
                - 0.15
                + 0.8 * np.maximum(0, (X * q - 0.62) * 0.8 + (Y + 0.02) * 0.6),
            ),
        )
    return smooth(-d, -0.025, 0.025)


def _seg(X, Y, ax, ay, bx, by, t0, t1):
    dx, dy = bx - ax, by - ay
    t = np.clip(((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
    return np.hypot(X - ax - t * dx, Y - ay - t * dy) - (t0 + (t1 - t0) * t)


def crack(size):
    # The case is pushed in on one side, and the gold has split
    h = w = 768
    x, y = grid(h, w)
    lines = fissures(h, w, 23, 7, 1.05, (-0.12, 0.08), 0.0105, 0.24, 0.3, 0.4)
    deep = blur(lines, 1.4)
    lip = np.clip(blur(lines, 5) - 0.8 * blur(lines, 2), 0, 1)
    # A blow from one side: a hollow with a hard edge, its floor buckled into planes
    far = np.hypot((x + 0.17) / 1.05, (y - 0.06) / 0.9)
    dent = smooth(0.47 + 0.07 * fbm(h, w, 90, 24, 3) - far, 0, 0.13)
    facets = np.abs(fbm(h, w, 60, 4, 2)) * dent
    H = (-0.95 * deep + 0.5 * lip - 1.1 * dent + 0.8 * facets + 0.01 * fbm(h, w, 3, 9, 2)) * size[0] * 0.05
    near = np.clip(smooth(blur(lines, 9), 0.015, 0.1) + 0.85 * smooth(dent, 0.02, 0.35), 0, 1)
    colour = tint(np.clip(deep * 1.25, 0, 1), [(0, 0xE2AE4C), (0.35, 0x9A6A22), (0.7, 0x2B1606), (1, 0x0C0603)])
    colour[..., 3] = near
    return Wound(H / (size[0] * 0.05), colour, 1, 0.24, 0.045)


def serial(size):
    h, w = 256, 1024
    mask = text(h, w, "Nº 17", FONTS["book"], 0.62, (0.5, 0.52), 0, 0.035)
    d = stamp(mask, 3, 0.7, 0.5, 0.3, 1.0)
    x, y = grid(h, w)
    r = rng(12)
    files = np.zeros((h, w))
    for i in range(150):
        yy = r.uniform(-1.1, 1.1)
        xx = r.uniform(-1, 1)
        L = r.uniform(0.2, 0.9)
        s = r.normal(0.1, 0.06)
        files = np.maximum(
            files,
            polyline(
                h,
                w,
                [(xx - L / 2, yy - s * L * 2), (xx + L / 2, yy + s * L * 2)],
                r.uniform(0.003, 0.013),
                r.uniform(0.3, 1),
            ),
        )
    # The ink still glows out of the metal around the number, but not where the file has cut
    plate = smooth(0.8 - np.abs(x) + 0.12 * fbm(h, w, 40, 13, 3), 0, 0.3) * smooth(0.95 - np.abs(y), 0, 0.3)
    lips = np.clip(nd.shift(files, (2, 0)) - files, 0, 1)
    d = np.maximum(d * (1 - 0.85 * files), plate * (0.2 * (1 - files) + 0.4 * lips))
    d = np.clip(d, 0, 1.2)
    return tint(d, [(0, 0x0B7D78), (0.3, 0x18C9B4), (0.7, 0x5DFFE0), (1.1, 0xE6FFF6)])


TEAL = [(0, 0x086A70), (0.3, 0x14B8A8), (0.7, 0x4DF5D6), (1.1, 0xDCFFF4)]
VIOLET = [(0, 0x3C0CA8), (0.3, 0x7B36F2), (0.7, 0xB38BFF), (1.1, 0xF0E6FF)]
PINK = [(0, 0x6A0A2C), (0.35, 0xD41F55), (0.75, 0xFF4A7C), (1.15, 0xFFC4D2)]
SMALL = FONTS["small"]
MONO = FONTS["mono"]
BOOK_ = FONTS["book"]


# ---- ink ---------------------------------------------------------------------
def frame_(h, w, x0, y0, t):
    x, y = grid(h, w)
    X, Y = x * w / h, y
    d = np.maximum(np.abs(X) - x0 * w / h, np.abs(Y) - y0)
    return smooth(t - np.abs(d), -0.006, 0.012)


def rule(h, w, y0, x0, x1, t):
    x, y = grid(h, w)
    return smooth(t - np.abs(y - y0), -0.006, 0.012) * (x > x0) * (x < x1)


def stencil(mask, h, w, xs, t=0.018):  # the bridges that hold the letters of a stencil
    x, _ = grid(h, w)
    out = mask.copy()
    for a in xs:
        out *= 1 - smooth(t - np.abs(x - a), -0.004, 0.004)
    return out


def spray(h, w, seed, n, core, reach, big=0.016):
    # Droplets of a spray: dense in the middle, coarse and rare at the edge
    r = rng(seed)
    img = Image.new("L", (w * 2, h * 2))
    d = ImageDraw.Draw(img)
    asp = h / w
    for _ in range(n):
        q = abs(r.normal(0, 1))
        a = r.uniform(0, 6.283)
        x, y = core[0] + np.cos(a) * q * reach[0], core[1] + np.sin(a) * q * reach[1]
        s = big * h * 2 * r.random() ** 3.2 + 1
        px, py = (x * 0.5 + 0.5) * w * 2, (0.5 - y * 0.5) * h * 2
        e = 1 + 0.7 * r.random() * min(1, q)
        d.ellipse([px - s * e, py - s, px + s * e, py + s], fill=int(120 + 135 * r.random()))
    return np.asarray(img.resize((w, h), Image.LANCZOS)) / 255.0


def roster(size):
    h, w = 384, 704
    m = text(h, w, "22:10", MONO, 0.62, (0.5, 0.5), 0, -0.015)
    lines = sum(rule(h, w, y, -0.9, 0.9, 0.008) for y in (-0.74, 0.74, 0.92, -0.92))
    lines = lines + sum(
        rule(h, w, 0, -9, 9, 9) * smooth(0.004 - np.abs(grid(h, w)[0] - q), -0.003, 0.004) * 0.7 for q in (-0.86, 0.86)
    )
    d = stamp(m, 41, 0.35, 0.35, 0.5, 1.6)
    wet = nd.shift(blur(m, (2, 16)), (3, 20)) * 0.3
    return tint(
        np.clip(
            np.maximum(np.maximum(d, wet * (1 - m)), 0.55 * stamp(np.clip(lines, 0, 1), 42, 0.15, 0.2, 0.7)), 0, 1.1
        ),
        TEAL,
    )


def negative(size):
    # The last frame of a film: worn perforations, the print along its edge, grain, scratches and a
    # flash that burnt out one side. The clock of the camera has exposed the time into it.
    h, w = 420, 860
    x, y = grid(h, w)
    k = w / h
    r = rng(53)
    edge = 0.96 + 0.012 * fbm(h, w, 90, 54, 3)
    base = smooth(edge - np.abs(y), 0, 0.02) * smooth(1.02 - np.abs(x) + 0.05 * fbm(h, w, 30, 55, 4), 0, 0.05)
    holes = np.zeros((h, w))
    for i in range(-5, 6):
        cx = (i * 0.2 + 0.07) * k + r.normal(0, 0.004)
        for side in (-1, 1):
            qx, qy = np.abs(x * k - cx) - 0.055, np.abs(y - side * 0.79) - 0.05
            d = np.hypot(np.clip(qx, 0, 9), np.clip(qy, 0, 9)) + np.minimum(np.maximum(qx, qy), 0) - 0.035
            tear = 0.012 * fbm(h, w, 7, 60 + i, 2) + (0.05 if (i, side) == (2, 1) else 0) * np.exp(-((qx / 0.05) ** 2))
            holes = np.maximum(holes, smooth(tear - d, -0.006, 0.01))
    window = smooth(0.6 - np.abs(y) + 0.006 * fbm(h, w, 25, 56, 3), 0, 0.02) * smooth(0.9 - np.abs(x), 0, 0.012)
    burn = np.exp(-(((x - 0.62) / 0.36) ** 2 + ((y - 0.2) / 0.5) ** 2))
    quay = smooth(-0.22 + 0.14 * (np.sin(x * 9) > 0.35) + 0.1 * (np.sin(x * 23 + 1) > 0.7) - y, -0.03, 0.05)
    scene = 0.3 + 0.2 * norm(blur(fbm(h, w, 60, 57, 4), 3)) + 0.4 * burn - 0.3 * quay * (1 - burn)
    grain = 0.72 + 0.28 * norm(fbm(h, w, 2.2, 58, 2))
    digits = text(h, w, "22:10", MONO, 0.42, (0.47, 0.49), 0, 0.0)
    time = np.maximum(blur(digits, 2.2), 0.55 * blur(digits, 10))
    margin = np.maximum(
        text(h, w, "12", SMALL, 0.085, (0.13, 0.135 / 2 + 0.13)), text(h, w, "SAFETY FILM", SMALL, 0.075, (0.42, 0.197))
    )
    margin = np.maximum(margin, text(h, w, "12A", SMALL, 0.085, (0.8, 0.197)))
    d = 0.13 * (1 - window) + window * scene * grain
    d = np.maximum(d, 1.12 * time * window * (0.8 + 0.25 * grain))
    d = np.maximum(d, 0.75 * blur(margin, 0.8))
    d = np.maximum(d, 0.34 * np.clip(blur(holes, 4) * 2.2 * (1 - holes), 0, 1))
    for _ in range(16):
        yy, L, x0 = r.uniform(-0.95, 0.95), r.uniform(0.2, 1.4), r.uniform(-1, 0.6)
        line = polyline(
            h, w, [(x0, yy), (x0 + L, yy + r.normal(0, 0.03))], r.uniform(0.002, 0.005), r.uniform(0.25, 0.8)
        )
        d = d * (1 - 0.6 * line) if r.random() < 0.5 else np.maximum(d, 0.4 * line)
    return tint(np.clip(d * base * (1 - holes), 0, 1.1), TEAL)


def pass_(size):
    h, w = 320, 704
    m = np.maximum.reduce(
        [
            text(h, w, "22:10", BOOK_, 0.5, (0.5, 0.4), 0, 0.03),
            text(h, w, "VAULT PASS", SMALL, 0.2, (0.5, 0.79), 0, 0.045),
            frame_(h, w, 0.9, 0.84, 0.024),
            frame_(h, w, 0.865, 0.76, 0.01),
        ]
    )
    return tint(stamp(m, 61, 0.4, 0.6, 0.4), TEAL)


def departure(size):
    h, w = 352, 680
    x, y = grid(h, w)
    q = np.hypot(x / 0.92, y / 0.88)
    ring = smooth(0.022 - np.abs(q - 1), -0.006, 0.01) + smooth(0.01 - np.abs(q - 0.9), -0.005, 0.008)
    m = np.maximum.reduce(
        [
            np.clip(ring, 0, 1),
            text(h, w, "22:10", BOOK_, 0.4, (0.5, 0.45), 0, 0.03),
            text(h, w, "DEPARTED", SMALL, 0.16, (0.5, 0.735), 0, 0.035),
            text(h, w, "· · ·", BOOK_, 0.17, (0.5, 0.2)),
        ]
    )
    return tint(stamp(m, 71, 0.3, 0.55, 0.45), TEAL)


def postmark(size):
    n = 512
    x, y = grid(n, n)
    r = np.hypot(x, y)
    ring = smooth(0.02 - np.abs(r - 0.86), -0.005, 0.01) + smooth(0.012 - np.abs(r - 0.57), -0.005, 0.008)
    bars = np.clip(smooth(0.012 - np.abs(np.abs(y) - 0.24), -0.005, 0.008) * (np.abs(x) < 0.8), 0, 1)
    m = np.maximum.reduce(
        [
            np.clip(ring, 0, 1),
            text(n, n, "22:10", BOOK_, 0.19, (0.5, 0.5), 0, 0.004),
            around(n, "HARBOR WATCH", SMALL, 0.1, 0.358, 90, 118),
            around(n, "NIGHT", SMALL, 0.1, 0.358, -90, 44, True),
            bars * (r < 0.84) * (r > 0.57),
        ]
    )
    return tint(stamp(m, 81, 0.4, 0.6, 0.4), TEAL)


def pier(uv):
    def make(size):
        h, w = 400, round(400 * size[0] / size[1])
        m = np.maximum(
            text(h, w, "09", BOOK_, 0.56, (0.5, 0.38), 0, 0.05), text(h, w, "PIER", SMALL, 0.24, (0.5, 0.82), 0, 0.07)
        )
        k = h / w
        m = stencil(m, h, w, (-0.3 * k * 1.0, 0.31 * k * 1.0), 0.02)
        m = np.maximum(m, frame_(h, w, 0.92, 0.93, 0.02) * (np.abs(grid(h, w)[0]) > 0.12))
        d = np.maximum(stamp(m, 91 + uv, 0.35, 0.4, 0.45, 1.3), 0.5 * spray(h, w, 92, 260, (0, 0), (0.5, 0.5), 0.009))
        return tint(d, TEAL) if uv else tint(np.clip(d * 0.95, 0, 1), [(0, 0x4A2812), (0.5, 0x2A1208), (1, 0x120604)])

    return make


def stolen(seed, pooled=False):
    def make(size):
        w = 768
        h = round(w * size[1] / size[0])
        big = text(h, w, "17", BOOK_, 0.6, (0.5, 0.39), 0, 0.06)
        top = text(h, w, "STOLEN", SMALL, 0.24, (0.5, 0.82), 0, 0.05)
        k = h / w
        m = np.maximum(stencil(big, h, w, (-0.2 * k * 1.75, 0.2 * k * 1.75), 0.02), stencil(top, h, w, (), 0))
        m = np.maximum(m, frame_(h, w, 0.93, 0.93, 0.022) * (np.abs(grid(h, w)[1]) > 0.1))
        if pooled:  # no stamp, the canister only marked its number
            m = stencil(
                text(h, w, "17", BOOK_, 0.62, (0.5, 0.56), 0, 0.06), h, w, (-0.2 * k * 1.75, 0.2 * k * 1.75), 0.02
            )
        r = rng(seed)
        x, y = grid(h, w)
        d = stamp(m, seed, 0.5, 0.5, 0.35, 1.5)
        mist = np.exp(-((x / 0.75) ** 2 + (y / 0.8) ** 2) * 1.4) * (0.12 + 0.05 * fbm(h, w, 40, seed, 4))
        d = np.maximum(d, np.clip(mist, 0, 1))
        d = np.maximum(d, spray(h, w, seed + 1, 700, (0.1, -0.1), (0.6, 0.55), 0.008))
        for _ in range(4):  # it ran before it dried
            cx = r.uniform(-0.7, 0.7)
            y0 = r.uniform(-0.35, 0.1)
            L = r.uniform(0.25, 0.55)
            q = _seg(x * w / h, y, cx * w / h, y0, cx * w / h + r.normal(0, 0.02), y0 - L, 0.012, 0.03)
            d = np.maximum(d, 0.85 * smooth(-q, -0.01, 0.012))
        out = tint(np.clip(d, 0, 1.1), TEAL)
        if not pooled:
            return out
        # The rest ran down into the corner of the guard and stood there until it dried.
        F = np.zeros((h, w))
        for cx, cy, sx, sy in (
            (-0.5, -0.62, 0.3, 0.13),
            (-0.12, -0.68, 0.36, 0.15),
            (0.3, -0.63, 0.3, 0.14),
            (0.62, -0.58, 0.2, 0.1),
        ):
            F += np.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2))
        for _ in range(7):
            cx, top = r.uniform(-0.62, 0.62), r.uniform(-0.3, 0.15)
            F += 0.9 * np.exp(-(((x - cx) / 0.022) ** 2)) * smooth(top - y, 0, 0.1) * smooth(y + 0.75, 0, 0.1)
        F *= 1 + 0.2 * fbm(h, w, 40, seed + 5, 4)
        T = np.clip(1 - np.exp(-np.clip(F - 0.5, 0, 9) * 1.7), 0, 1) * (0.55 + 0.45 * norm(fbm(h, w, 50, seed + 6, 3)))
        T = np.maximum(T, drops_(h, w, seed + 7, 16, (0, -0.35), (0.5, 0.25), 0.05))
        wet = liquid(T, TEAL, 0.7)
        a, b = wet[..., 3:], out[..., 3:]
        both = a + b * (1 - a)
        return np.dstack([(wet[..., :3] * a + out[..., :3] * b * (1 - a)) / np.maximum(both, 1e-6), both])

    return make


def seventeen(size):
    h, w = 420, 570
    m = stencil(text(h, w, "17", BOOK_, 0.72, (0.5, 0.5), 0, 0.07), h, w, (-0.27, 0.27), 0.022)
    d = np.maximum(stamp(m, 101, 0.55, 0.5, 0.35, 1.5), spray(h, w, 102, 900, (0.05, 0), (0.5, 0.42), 0.011))
    x, y = grid(h, w)
    d = np.maximum(d, np.clip(np.exp(-(x**2 + y**2) * 1.6) * (0.2 + 0.06 * fbm(h, w, 40, 7, 4)), 0, 1))
    return tint(d, TEAL)


def key(size):
    # A vault key pressed against the inside. Only what stood up on it left ink: the rims of its bow,
    # the back of the round shaft, the collars and the flat bit with its wards. Then it was rubbed.
    h, w = 448, 720
    x, y = grid(h, w)
    X, Y = x * w / h, y
    r = np.hypot(X + 0.92, Y)
    ring = lambda at, t: smooth(t - np.abs(r - at), -0.008, 0.012)
    box = lambda x0, x1, y0, y1, e=0.012: smooth(
        np.minimum(np.minimum(X - x0, x1 - X), np.minimum(Y - y0, y1 - Y)), -e / 2, e
    )
    lobes = np.zeros((h, w))
    for a in (0.5236, 2.618, 4.712):
        lobes = np.maximum(
            lobes,
            smooth(0.028 - np.abs(np.hypot(X + 0.92 - 0.56 * np.cos(a), Y - 0.56 * np.sin(a)) - 0.1), -0.008, 0.012),
        )
    shaft = box(-0.3, 1.36, -0.085, 0.085) * (0.28 + 0.8 * np.exp(-((Y / 0.04) ** 2)))
    lines = box(-0.3, 1.36, -0.09, 0.09) - box(-0.3, 1.36, -0.07, 0.07)
    collars = sum(
        box(a, b, -c, c)
        for a, b, c in ((-0.33, -0.24, 0.2), (-0.2, -0.16, 0.15), (-0.12, -0.06, 0.18), (1.3, 1.4, 0.11))
    )
    bit = box(0.72, 1.22, -0.62, -0.1)
    for cut in (
        (0.8, 0.86, -0.62, -0.38),
        (1.08, 1.14, -0.62, -0.38),
        (0.9, 1.04, -0.42, -0.36),
        (0.94, 1.0, -0.52, -0.26),
        (0.72, 0.8, -0.27, -0.22),
        (1.14, 1.22, -0.27, -0.22),
    ):
        bit = bit * (1 - box(*cut))
    m = np.maximum.reduce(
        [
            ring(0.6, 0.035),
            ring(0.49, 0.016),
            lobes * (r > 0.6),
            lines * 0.8,
            np.clip(collars, 0, 1),
            bit,
            text(h, w, "17", BOOK_, 0.42, ((-0.92 * h / w) * 0.5 + 0.5, 0.5), 0, 0.01),
        ]
    )
    solid = np.maximum(ring(0.545, 0.05), bit)
    d = np.maximum(
        stamp(np.clip(blur(m, 1), 0, 1), 111, 0.75, 0.75, 0.65, 0.9), 0.62 * shaft * norm(fbm(h, w, 12, 112, 4)) * 1.2
    )
    missed = smooth(fbm(h, w, 34, 113, 4), -1.35, -0.35) * smooth(fbm(h, w, 5, 114, 3), -1.9, -0.7)
    d = d * (0.12 + 0.88 * missed)
    rubbed = blur(nd.shift(np.maximum(solid, m), (9, 26)), (2.5, 13)) * (0.3 + 0.2 * norm(fbm(h, w, (3), 115, 2)))
    return tint(np.clip(np.maximum(d, rubbed), 0, 1.1), TEAL)


def customs(size):
    n = 640
    x, y = grid(n, n)
    r = np.hypot(x, y)
    ring = np.clip(
        smooth(0.028 - np.abs(r - 0.9), -0.005, 0.008) + smooth(0.012 - np.abs(r - 0.63), -0.005, 0.008), 0, 1
    )
    m = np.maximum.reduce(
        [
            ring,
            around(n, "PORT CUSTOMS", SMALL, 0.115, 0.382, 90, 140),
            around(n, "CLEARED", SMALL, 0.115, 0.382, -90, 78, True),
            text(n, n, "4", BOOK_, 0.34, (0.5, 0.6)),
            anchor(n, n, (0, -0.28), 0.24),
        ]
    )
    d = stamp(m, 121, 0.45, 0.5, 0.5, 1.0)
    return tint(np.clip(d * 1.05, 0, 1), [(0, 0x3F78C8), (0.5, 0x2F68BD), (1, 0x2558AE)])


def crown(h, w, points, at=(0, 0), s=1.0, aspect=None):
    # A heraldic crown as a height map: leaves, pearls, arches, a jewelled band
    x, y = grid(h, w)
    k = aspect or w / h
    X, Y = (x * k - at[0]) / s, (y - at[1]) / s
    Y = Y + 0.13 * (1 - np.clip(X, -1, 1) ** 2) - 0.05
    H = np.zeros((h, w))
    dome = lambda d, r: np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1)) * r
    xs = np.linspace(-0.74, 0.74, points)
    half = 0.74 / (points - 1) * 0.98
    for i, a in enumerate(xs):
        top = 0.74 - 0.2 * abs(a) ** 1.6 / 0.74
        tip = a * 1.24
        t = np.clip((Y + 0.3) / (top + 0.3), 0, 1)
        mid = a + (tip - a) * t**1.3
        wide = half * (1 - t) ** 1.25 * (1 + 0.55 * np.sin(np.clip(t * 1.5, 0, 1) * 3.1416) * 0.5) + 0.012
        d = np.abs(X - mid)
        body = np.clip(1 - d / np.maximum(wide, 1e-3), 0, 1) * ((Y > -0.32) & (Y < top))
        leaf = smooth(body, 0, 0.22) * (0.1 + 0.13 * body**0.8)
        vein = np.exp(-((d / 0.012) ** 2)) * (Y > -0.2) * (Y < top - 0.1) * 0.035
        H = np.maximum(H, leaf - vein)
        H = np.maximum(H, dome(np.hypot(X - tip, Y - top - 0.055), 0.085) * 1.5)
        H = np.maximum(
            H,
            dome(np.hypot(X - mid, Y + 0.02), 0.05) * 1.2 * (np.abs(Y + 0.02) < 0.06)
            + 0.16 * (np.hypot(X - mid, Y + 0.02) < 0.05),
        )
    X2 = X / 0.9
    inside = np.abs(X2) < 0.93
    band = (Y > -0.62) & (Y < -0.3) & inside
    H = np.where(band, 0.11 + 0.035 * np.cos(X2 * 1.45), H)
    for yy, t in ((-0.31, 0.035), (-0.62, 0.045), (-0.4, 0.012), (-0.53, 0.012)):
        H = np.maximum(H, (dome(Y - yy, t) * 1.6 + 0.1) * (np.abs(Y - yy) < t) * inside)
    for i in range(9):
        a = -0.72 + i * 0.18
        q = np.abs(X2 - a) / 0.055 + np.abs(Y + 0.465) / 0.05 if i % 2 else np.hypot(X2 - a, Y + 0.465) / 0.046
        H = np.maximum(H, (0.13 + 0.07 * np.clip(1.4 - q, 0, 1)) * (q < 1))
    return H * s


def crest(seed):
    # The forger printed his crown from a plate: hatched lines, and an ink that bleeds violet
    def make(size):
        w = 640
        h = round(w * size[1] / size[0])
        k = w / h
        s = min(k, 1) * 0.84
        H = blur(crown(h, w, 3, (0, -0.06), s * 1.06), 1.6)
        gy, gx = np.gradient(H * h * 0.5)
        light = np.clip((-gx * 0.55 + gy * 0.65 + 0.45) / np.sqrt(gx**2 + gy**2 + 1), 0, 1)
        inside = smooth(H, 0.015, 0.05)
        x, y = grid(h, w)
        edge = np.clip(inside - nd.grey_erosion(inside, size=(max(3, h // 130),) * 2), 0, 1)
        steep = smooth(np.hypot(gx, gy), 0.8, 2.0)
        hatch = np.sin((y * h / 2 + 7 * H * h * 0.06) * 6.283 / (h / 84)) * 0.5 + 0.5
        tone = smooth(1 - light, 0.22, 0.85)
        m = np.clip(
            np.maximum.reduce(
                [edge * 1.3, steep * 0.8, smooth(tone - hatch * 0.85, -0.12, 0.14) * inside, 0.1 * inside]
            ),
            0,
            1,
        )
        d = stamp(m, seed, 0.8, 0.35, 0.25, 0.5)
        out = tint(d, VIOLET)
        bleed = blur(nd.shift(inside, (h * 0.012, w * 0.014)), h * 0.014) * (0.6 + 0.4 * norm(fbm(h, w, 26, seed + 3)))
        violet = np.array([0.45, 0.1, 1.0])
        a = out[..., 3:]
        b = np.clip(bleed, 0, 0.8)[..., None]
        tot = a + b * (1 - a)
        return np.dstack([(out[..., :3] * a + violet * b * (1 - a)) / np.maximum(tot, 1e-6), tot])

    return make


# ---- liquids -----------------------------------------------------------------
def liquid(T, shades, gloss=0.8, bump=60, seed=77):
    # Thickness -> what a wet, glowing film looks like: rim, depth and highlights
    h, w = T.shape
    t = blur(T, 1.2)
    mott = norm(fbm(h, w, h / 9, seed, 5))
    gy, gx = np.gradient((t + 0.05 * mott) * bump)
    n = np.sqrt(gx**2 + gy**2 + 1)
    body = smooth(T, 0.03, 0.09)
    rim = np.exp(-(((T - 0.1) / 0.045) ** 2)) * body
    hot = (
        np.clip((-gx * 0.5 + gy * 0.62 + 0.6) / n, 0, 1) ** 30 * gloss * body
        + np.clip((gx * 0.7 + gy * 0.1 + 0.55) / n, 0, 1) ** 40 * gloss * 0.4 * body
    )
    d = 0.1 + 0.5 * smooth(T, 0.08, 1.0) * (0.45 + 0.8 * mott) + 0.55 * rim + 0.1 * fbm(h, w, 5, seed + 1, 3) * body
    out = tint(np.clip(d, 0, 1.1), shades)
    out[..., :3] = np.clip(out[..., :3] + hot[..., None] * [0.75, 0.9, 0.9], 0, 1)
    out[..., 3] = body * np.clip(0.42 + 0.42 * T * (0.6 + 0.6 * mott) + 0.4 * rim + hot, 0, 1)
    return out


def drops_(h, w, seed, n, at, reach, big):
    r = rng(seed)
    x, y = grid(h, w)
    X = x * w / h
    T = np.zeros((h, w))
    for _ in range(n):
        cx, cy = at[0] + r.normal(0, reach[0]), at[1] + r.normal(0, reach[1])
        s = big * (0.2 + r.random() ** 2.5)
        q = np.hypot((X - cx * w / h) / r.uniform(0.8, 1.3), y - cy) / s
        T = np.maximum(T, 0.7 * np.sqrt(np.clip(1 - q**2, 0, 1)))
    return T


def spill(seed, slope):
    def make(size):
        w = 704
        h = round(w * size[1] / size[0]) if size[0] > size[1] else 704
        w = 704 if size[0] > size[1] else round(h * size[0] / size[1])
        r = rng(seed)
        x, y = grid(h, w)
        k = w / h
        X, Y = x * k, y
        F = np.zeros((h, w))
        for i in range(11):
            t = i / 10 * 2 - 1
            cx, cy = t * 0.62 * max(k, 0.35), t * slope + r.normal(0, 0.12)
            s = r.uniform(0.2, 0.4) * min(k, 1) * (1.1 - 0.45 * abs(t))
            F += np.exp(-((X - cx) ** 2 + (Y - cy) ** 2) / s**2)
        F *= 1 + 0.16 * fbm(h, w, 46, seed, 4)
        T = np.clip(1 - np.exp(-np.clip(F - 0.55, 0, 9) * 1.5), 0, 1)
        T = T * (0.3 + 0.7 * norm(fbm(h, w, 80, seed + 1, 4)))
        # It dried from the rim inwards, and every pause left a line
        inside = T > 0.05
        deep = nd.distance_transform_edt(inside) / min(h, w) * 2
        wave = 0.03 * fbm(h, w, 50, seed + 4, 4)
        for at, wide, k_ in ((0.07, 0.01, 0.5), (0.13, 0.016, 0.3), (0.21, 0.012, 0.42)):
            T = T + inside * k_ * np.exp(-(((deep - at - wave) / wide) ** 2)) * norm(
                fbm(h, w, 70, seed + int(at * 100), 3)
            )
        T = np.clip(T, 0, 1)
        T = np.maximum(T, drops_(h, w, seed + 2, 22, (0.1, -0.05), (0.42, 0.42), 0.045))
        return liquid(T, TEAL, 0.55)

    return make


def trickle(h, w, seed, starts, pool):
    r = rng(seed)
    x, y = grid(h, w)
    X = x * w / h
    k = w / h
    D = np.full((h, w), 9.0)
    warp = fbm(h, w, 34, seed, 4) * 0.022
    for a, b, wd in pool:
        D = np.minimum(D, _seg(X, y, a[0] * k, a[1], b[0] * k, b[1], wd, wd * 0.8))
    for sx, sy, L, wd in starts:
        px, py = sx * k, sy
        while L > 0:
            step = 0.09
            nx, ny = px + r.normal(0, 0.017), py - step
            q = _seg(X, y, px, py, nx, ny, wd, wd * 0.96)
            D = -np.log(np.exp(-24 * D) + np.exp(-24 * q)) / 24
            wd *= 0.965
            px, py = nx, ny
            L -= step
        D = np.minimum(D, np.hypot(X - px, (y - py) * 0.8) - wd * 1.55)
    return np.clip(-(D + warp) * 9, 0, 1) ** 0.6


def blood(size):
    # It ran down the bowl: a swipe above, three uneven runs, spatter
    h, w = 704, 521
    r = rng(133)
    T = trickle(
        h,
        w,
        131,
        [(-0.42, 0.5, 0.3, 0.05), (-0.16, 0.62, 0.98, 0.06), (0.2, 0.7, 0.56, 0.05), (0.5, 0.72, 1.2, 0.042)],
        [((-0.55, 0.47), (-0.12, 0.6), 0.1), ((-0.12, 0.6), (0.3, 0.72), 0.075), ((0.3, 0.72), (0.66, 0.73), 0.045)],
    )
    x, y = grid(h, w)
    swipe = (
        smooth(1 - ((x - 0.1) / 0.85) ** 2 - ((y - 0.6 - 0.2 * x) / 0.2) ** 2 + 0.5 * fbm(h, w, 26, 134, 4), 0.25, 1.4)
        * 0.5
    )
    return liquid(
        np.maximum.reduce([T, swipe, drops_(h, w, 132, 60, (0.05, -0.35), (0.4, 0.36), 0.038)]), PINK, 0.75, 60, 135
    )


def smear(size):
    # Wet blood, wiped along the band, and a fibre of the glove that was pressed into it
    h = w = 512
    x, y = grid(h, w)
    c, s_ = np.cos(0.5), np.sin(0.5)
    u, v = x * c + y * s_, -x * s_ + y * c
    streak = blur(rng(5).standard_normal((h, w)), (3, 60))
    streak = nd.rotate(streak / streak.std(), 28, reshape=False, mode="reflect")
    body = smooth(1 - ((u + 0.06) / 0.8) ** 2 - (v / 0.44) ** 2 + 0.3 * fbm(h, w, 40, 9), 0.0, 0.5)
    way = [(-0.3, 0.3), (-0.12, 0.1), (0.02, 0.06), (0.16, -0.12), (0.12, -0.3), (0.3, -0.42)]
    P_ = np.array(curve([(*p, 0) for p in way], 900))
    line = np.ones((h, w))
    line[((0.5 - P_[:, 1]) * (h - 1)).astype(int), ((0.5 + P_[:, 0]) * (w - 1)).astype(int)] = 0
    near = blur(nd.distance_transform_edt(line) / h * 2, 5)
    streak = streak * (1 - np.exp(-((near / 0.16) ** 2)))
    T = body * np.clip(0.5 + 0.17 * streak + 0.2 * fbm(h, w, 60, 11, 4) + 0.2 * smooth(-u, 0, 0.7), 0.12, 1)
    T = np.clip(
        T + body * (0.16 * np.exp(-(((near - 0.085) / 0.04) ** 2)) - 0.35 * np.exp(-((near / 0.04) ** 2))), 0, 1
    )
    wet = liquid(np.maximum(T, drops_(h, w, 8, 20, (0.45, 0.4), (0.25, 0.2), 0.05)), PINK, 0.8, 30)
    P = [(*p, z) for p, z in zip(way, (0.012, 0.002, -0.004, -0.004, 0.004, 0.012))]
    fibre = lambda part, colour, e: filament(P, size, 0.0095, colour, e, 5, part=part)
    return (
        [wet] + fibre((0, 0.24), 0xDFE6FF, 0.75) + fibre((0.23, 0.72), 0xFF9DB4, 0.5) + fibre((0.71, 1), 0xDFE6FF, 0.75)
    )


def print_(size):
    # The signet, pressed into blood that was still wet: ring, V, and the nick where the strokes meet
    h, w = 704, 420
    x, y = grid(h, w)
    k = w / h
    X = x * k
    oval = np.hypot(x / 0.84, y / 0.84)
    squeeze = np.exp(-(((oval - 0.97) / 0.07) ** 2))
    T = smooth(1.06 - oval + 0.05 * fbm(h, w, 30, 4), 0.0, 0.1) * (
        0.42 + 0.16 * fbm(h, w, 18, 6, 4)
    ) + 0.5 * squeeze * smooth(1.12 - oval, 0, 0.06)
    V = np.minimum(_seg(X, y, -0.4 * k, 0.42, 0, -0.4, 0.085, 0.06), _seg(X, y, 0.4 * k, 0.42, 0, -0.4, 0.085, 0.06))
    bars = np.maximum(np.abs(np.abs(X) - 0.4 * k) - 0.13, np.abs(y - 0.44) - 0.03)
    V = np.minimum(V, bars)
    groove = smooth(-V, -0.018, 0.018)
    ridge = np.exp(-(((V - 0.03) / 0.02) ** 2))
    nick = smooth(0.06 - (np.abs(X) * 1.25 + np.abs(y + 0.36)), -0.01, 0.012)
    ring = np.exp(-(((oval - 0.76) / 0.025) ** 2))
    T = np.clip(
        T * (1 - 0.97 * np.clip(groove - nick, 0, 1)) * (1 - 0.8 * ring) + 0.35 * ridge * (oval < 0.9) + 0.5 * nick,
        0,
        1,
    )
    return liquid(np.maximum(T, drops_(h, w, 9, 12, (0, 0), (0.7, 0.6), 0.022) * (oval > 1.05)), PINK, 0.7, 40, 136)


def rouge(size):
    h, w = 340, 768
    x, y = grid(h, w)
    arc = y + 0.42 - 0.62 * x**2
    streak = blur(rng(3).standard_normal((h, w)), (2.2, 90))
    streak /= streak.std()
    fine = blur(rng(4).standard_normal((h, w)), (1, 26))
    fine /= fine.std()
    W = map_y(streak, arc)
    F = map_y(fine, arc)
    body = smooth(1 - np.abs(x) / 0.9, 0, 0.4) * smooth(0.36 - np.abs(arc - 0.02) - 0.06 * F, -0.03, 0.2)
    d = np.clip(body * (0.62 + 0.3 * W + 0.2 * F), 0, 1.05) * smooth(fbm(h, w, 1.6, 9, 2), -1.8, 0.1)
    d = np.maximum(d, 0.8 * spray(h, w, 10, 160, (0.1, -0.2), (0.5, 0.3), 0.013) * (d < 0.2))
    return tint(d, PINK)


def map_y(a, shift):
    h, w = a.shape
    yy, xx = np.mgrid[0:h, 0:w]
    return nd.map_coordinates(a, [(yy + (shift - grid(h, w)[1]) * h * 0.5) % h, xx], order=1, mode="wrap")


# ---- damage --------------------------------------------------------------------
def gouges(h, w, seed, n, angle, spread, length, width, centre=(0, 0), reach=(0.6, 0.6)):
    r = rng(seed)
    G = np.zeros((h, w))
    x, y = grid(h, w)
    X = x * w / h
    for _ in range(n):
        a = np.radians(r.normal(angle, spread))
        L = length * r.uniform(0.4, 1.1)
        cx, cy = (centre[0] + r.uniform(-1, 1) * reach[0]) * w / h, centre[1] + r.uniform(-1, 1) * reach[1]
        b = r.normal(0, 0.12)
        ux, uy = np.cos(a), np.sin(a)
        t = ((X - cx) * ux + (y - cy) * uy) / L
        d = np.abs(-(X - cx) * uy + (y - cy) * ux - b * L * (t * t - 0.25))
        wd = width * r.uniform(0.25, 1.1) * np.sqrt(np.clip(1 - (2 * t) ** 2, 0, 1)) + 1e-5
        G = np.maximum(G, np.clip(1 - d / wd, 0, 1) * (np.abs(t) < 0.5) * r.uniform(0.45, 1))
    return G


def scored(G, metal, bright, dark, reach=0.5, rough=0.3, scale=0.03, extra=0):
    # Fresh metal in the grooves, a raised lip beside them
    lip = np.clip(blur(G, 4) - G, 0, 1)
    H = -0.9 * G + 0.8 * lip + extra
    c = tint(np.clip(G, 0, 1), [(0, metal), (0.18, bright), (0.62, bright), (1, dark)])
    c[..., 3] = smooth(blur(G, 5) + 0.4 * G, 0.02, 0.2)
    return Wound(H, c, 1, rough, scale)


def shape(size, big=640):
    return (
        (big, max(64, round(big * size[0] / size[1])))
        if size[1] > size[0]
        else (max(64, round(big * size[1] / size[0])), big)
    )


def pried(size):
    # An old hinge: its pin was bent when the lid was levered off, and fresh shavings hang on it
    h, w = shape(size)
    G = np.maximum(
        gouges(h, w, 141, 12, 62, 12, 0.4, 0.02, (0, 0.1), (0.55, 0.55)),
        gouges(h, w, 142, 26, 58, 26, 0.3, 0.007, (0, 0), (0.7, 0.8)),
    )
    u, L = size
    out = [scored(G, 0xB07A34, 0xFFD88A, 0x2A1406)]
    brass = material("knuckle", 0xC9943C, 0.3, 1)
    steel = material("pin", 0x57493C, 0.42, 1)
    R = u * 0.15
    # Knuckles, the third one twisted out of line
    for y0, y1, lean, off in (
        (0.4, 0.23, 0, 0),
        (0.2, 0.05, 0.03, 0.01),
        (0.015, -0.14, 0.3, 0.05),
        (-0.2, -0.38, -0.05, -0.02),
    ):
        a, b = np.array([off * u, y0 * L]), np.array([off * u + math.tan(lean) * (y0 - y1) * L, y1 * L])
        P = [(*(a + (b - a) * t), R * 0.95) for t in np.linspace(0, 1, 24)]
        out.append(tube("knuckle", P, R, brass, lambda t: 1 - 0.14 * (min(t, 1 - t) < 0.05), 28))
        wrap = [(p[0] + R * 1.01, p[1], R * 0.55) for p in P]
        out.append(tube("seam", wrap, R * 0.05, material("gap", 0x140A04, 0.8, 0), None, 6))
    pin = curve(
        [
            (0, -0.42 * L, R * 0.95),
            (0, -0.17 * L, R * 0.95),
            (0.1 * u, 0, R),
            (0.02 * u, 0.22 * L, R),
            (0, 0.4 * L, R),
            (0.1 * u, 0.445 * L, R * 1.3),
            (0.27 * u, 0.462 * L, R * 1.9),
        ],
        140,
    )
    out.append(tube("pin", pin, R * 0.5, steel, None, 20))
    return out + swarf(
        size, 143, 13, [(0.16, 0.42), (0.05, 0.215), (0.06, 0.03), (0.12, -0.17), (-0.04, -0.4)], R * 1.5
    )


def swarf(size, seed, n, at=None, up=0.0):
    # Curled shavings of brass
    r = rng(seed)
    m = material("swarf", 0xF6C860, 0.2, 1)
    out = []
    u = min(size)
    for i in range(n):
        cx, cy = r.uniform(-0.36, 0.36) * size[0], r.uniform(-0.38, 0.38) * size[1]
        if at:
            cx, cy = (at[i % len(at)][0] + r.normal(0, 0.09)) * size[0], (
                at[i % len(at)][1] + r.normal(0, 0.012)
            ) * size[1]
        a = r.uniform(0, 3.14)
        turns = r.uniform(1.4, 3.2)
        R = u * r.uniform(0.05, 0.085)
        L = u * r.uniform(0.2, 0.42)
        P = []
        for t in np.linspace(0, 1, 60):
            q = t * turns * 6.283
            ax = (t - 0.5) * L
            px, pz = R * np.cos(q) * (1 - 0.3 * t), R * np.sin(q) * (1 - 0.3 * t) + R * 1.1
            P.append((ax * np.cos(a) - px * np.sin(a) + cx, ax * np.sin(a) + px * np.cos(a) + cy, pz + up))
        o = strip("swarf", P, u * r.uniform(0.035, 0.055), u * 0.005, m)
        o["drape"] = 1
        out.append(o)
    return out


def strip(name, P, width, thick, m, side=None):
    P = [np.array(p) for p in P]
    V, F = [], []
    for i, p in enumerate(P):
        t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]
        t /= np.linalg.norm(t) + 1e-9
        s = np.cross(t, (0, 0, 1)) if side is None else np.array(side, float)
        s = s / (np.linalg.norm(s) + 1e-9)
        s = s + 0.35 * t
        f = min(1, 6 * min(i, len(P) - 1 - i) / len(P) + 0.15)
        V += [tuple(p + s * width * f / 2), tuple(p - s * width * f / 2)]
        if i:
            j = 2 * i
            F.append((j - 2, j - 1, j + 1, j))
    o = obj(name, V, F, m)
    q = o.modifiers.new("t", "SOLIDIFY")
    q.thickness = thick
    return o


def lens(size):
    # One hairline fracture, right across the glass. Behind it every light stands twice.
    h = w = 768
    x, y = grid(h, w)
    c = (0.06, 0.02)
    course = 1.12
    lines = np.maximum(
        fissures(h, w, 157, 1, 1.35, c, 0.0075, 0.05, 0.16, course),
        fissures(h, w, 158, 1, 1.35, c, 0.0075, 0.05, 0.16, course + 3.1416),
    )
    inside = smooth(0.93 - np.hypot(x, y), 0, 0.03)
    # The two halves of the glass lean apart: one of them catches the light along the break.
    side = smooth((x - c[0]) * math.sin(course) - (y - c[1]) * math.cos(course), -0.05, 0.05)
    away = nd.distance_transform_edt(lines < 0.4) / h * 2
    sheen = np.exp(-away / 0.2) * (0.04 + 0.3 * side) * (0.7 + 0.3 * norm(fbm(h, w, 30, 159, 3)))
    ghost = nd.shift(lines, (5, 11)) * 0.4 * (1 - lines)
    twins = np.zeros((h, w))
    for lx, ly, s_, b in (
        (-0.36, 0.4, 0.085, 1.0),
        (0.42, 0.36, 0.035, 0.7),
        (-0.44, -0.3, 0.03, 0.6),
        (0.36, -0.46, 0.045, 0.8),
    ):
        for step, k in ((-1, 1), (1, 0.75)):
            q = np.hypot(x - lx - step * 0.055, y - ly + step * 0.028) / s_
            twins = np.maximum(twins, b * k * (np.exp(-(q**2) * 5) + 0.3 * np.exp(-q * 1.5)))
    a_ = np.clip(np.maximum.reduce([lines * 1.35, ghost, sheen, twins * 0.85]) * inside, 0, 1)
    fr = blur(np.maximum(lines, twins), 3)
    shift = lambda d: nd.shift(fr, d)
    red, blue = 0.74 + 0.5 * shift((0, -4)), 0.86 + 0.5 * shift((0, 4))
    return np.dstack([np.clip(red, 0, 1), np.clip(0.82 + 0.4 * fr, 0, 1), np.clip(blue, 0, 1), a_])


def flaking(size):
    h, w = shape(size, 800)
    F = fbm(h, w, 60, 161, 5) + 0.55 * (1 - 2.2 * np.abs(grid(h, w)[0]) ** 2) - 1.6 * np.abs(grid(h, w)[1]) ** 5
    F -= 12 * np.clip(np.abs(grid(h, w)[1]) - 0.8, 0, 1)  # The silver holds at both ends
    bare = smooth(F, 0.32, 0.36)
    edge = np.clip(blur(bare, 5) * (1 - bare) * 3.2, 0, 1)
    lift = edge * (0.6 + 0.6 * norm(fbm(h, w, 16, 3)))
    H = -0.5 * bare + 0.75 * lift + 0.05 * fbm(h, w, 4, 5) * (1 - bare)
    c = np.zeros((h, w, 4))
    g = norm(fbm(h, w, 12, 7))[..., None]
    brass = np.array([0.93, 0.66, 0.22]) * (0.72 + 0.4 * g)
    silver = np.array([0.86, 0.88, 0.9]) * (0.85 + 0.25 * g)
    shade = np.clip(1 - 1.6 * np.clip(nd.shift(edge, (5, 3)) * bare, 0, 1), 0.15, 1)[..., None]
    c[..., :3] = np.clip(np.where(bare[..., None] > 0.5, brass * shade, silver), 0, 1)
    c[..., 3] = np.clip(bare + smooth(blur(bare, 9), 0.06, 0.3) * 0.9, 0, 1)
    return Wound(H, c, 1, 0.3, 0.035)


def forced(size):
    h, w = shape(size)
    G = np.maximum(
        gouges(h, w, 171, 7, 24, 9, 0.75, 0.03, (0.05, 0), (0.35, 0.35)),
        gouges(h, w, 172, 22, 30, 24, 0.4, 0.008, (0, 0), (0.7, 0.65)),
    )
    x, y = grid(h, w)
    hole = smooth(0.13 - np.hypot((x - 0.02) * w / h, y - 0.1), -0.01, 0.02)
    hole = np.maximum(
        hole, smooth(0.055 - np.abs((x - 0.02) * w / h + 0.02 * y), -0.01, 0.012) * (y < 0.1) * (y > -0.42)
    )
    o = scored(np.maximum(G, 0), 0xC98F38, 0xFFDF96, 0x2C1608, scale=0.035)
    o.height = o.height - 1.4 * hole
    o.rgba[..., :3] = o.rgba[..., :3] * (1 - hole[..., None]) + np.array([0.03, 0.015, 0.01]) * hole[..., None]
    o.rgba[..., 3] = np.maximum(o.rgba[..., 3], smooth(blur(hole, 3), 0.1, 0.5))
    return o


def clamped(size):
    # Pliers bit into the rim and slipped: two ribbed tracks of brass, side by side, right across it.
    # Glue has swelled out around it, sagged and dried. Where the jaws passed it broke off.
    h, w = shape(size, 700)
    x, y = grid(h, w)
    X = x * w / h
    turn = math.radians(-24)
    u, v = X * math.cos(turn) + y * math.sin(turn), -X * math.sin(turn) + y * math.cos(turn)
    v = v - 0.05 * u**2  # the hand gave way
    G = np.zeros((h, w))
    for at, start, end, seed in ((0.2, -1.3, 0.75, 1), (-0.13, -1.5, 1.45, 2)):
        ragged = 0.05 * fbm(h, w, 12, 180 + seed, 3)
        along = smooth(u - start + ragged, 0, 0.1) * smooth(end - u + ragged, 0, 0.5)
        across = smooth(0.12 - np.abs(v - at) + 0.3 * ragged, 0, 0.03)
        # The teeth stand close where the jaws bit, and draw out to scratches where they slid
        slide = smooth(u - start, 0.75, 1.5)
        teeth = 0.5 + 0.5 * np.sin((u - start) * 62 + 9 * (v - at) + 0.8 * fbm(h, w, 40, 184 + seed, 2))
        drag = norm(np.sin(v * 210 + 2.2 * fbm(h, w, 26, 190 + seed, 2)))
        G = np.maximum(G, along * across * ((1 - slide) * teeth**0.7 + slide * drag**1.6 * 0.8))
    o = scored(G, 0xD8A850, 0xFFD36A, 0x3A2008, rough=0.32, scale=0.035)
    a = np.arctan2(y / 0.62, x / 0.8)
    q = np.hypot(x / 0.8, y / 0.62)
    there = smooth(0.75 - 0.45 * y + 0.4 * fbm(h, w, 80, 9, 3), 0.1, 0.8)  # thick below, thin above
    wide = there * (0.1 + 0.07 * fbm(h, w, 60, 3, 3) + 0.05 * np.sin(a * 9 + 2.6 * fbm(h, w, 90, 4, 2)))
    glue = there * np.sqrt(np.clip(1 - ((q - 1) / np.clip(wide, 0.012, 1)) ** 2, 0, 1))
    for cx, long, fat in ((-0.5, 0.2, 0.07), (-0.12, 0.13, 0.055), (0.1, 0.22, 0.07)):
        top = -0.62 * math.sqrt(1 - (cx / 0.8) ** 2)
        t = np.clip((top - y) / long, 0, 1)
        r_ = fat * (0.62 + 0.55 * t**2)
        d = np.hypot((x - cx - 0.02 * np.sin(6 * y)) * w / h, y - (top - t * long))
        glue = np.maximum(glue, 0.95 * np.sqrt(np.clip(1 - (d / r_) ** 2, 0, 1)))
    passed = np.minimum(
        smooth(0.42 - np.abs(v - 0.03) + 0.06 * fbm(h, w, 18, 194, 3), 0, 0.08), smooth(1.35 - u, 0, 0.1)
    )
    glue = glue * (1 - passed)
    f = smooth(glue, 0.02, 0.3)[..., None] * 0.92
    c = tint(
        np.clip(0.35 + 0.5 * glue + 0.2 * fbm(h, w, 14, 8, 3), 0, 1), [(0, 0x7A4A12), (0.5, 0xD9A24A), (1, 0xFFE9B0)]
    )[..., :3]
    b = o.rgba[..., 3:]
    both = f + b * (1 - f)
    o.rgba = np.dstack([(c * f + o.rgba[..., :3] * b * (1 - f)) / np.maximum(both, 1e-6), both])
    o.height = o.height * (1 - f[..., 0]) + 1.1 * glue + 0.08 * glue * fbm(h, w, 6, 8)
    o.metal = 0.3
    return o


def seams(size):
    # Two runs of silver solder, laid drop by drop by a hurried hand
    h, w = shape(size, 700)
    x, y = grid(h, w)
    H = np.zeros((h, w))
    A_ = np.zeros((h, w))
    r = rng(192)
    for cx, sd in ((-0.36, 1), (0.34, 2)):
        line = cx + 0.03 * fbm(h, w, 90, sd, 2)[:, w // 2][:, None]
        yy = -1.05
        while yy < 1.05:
            s = r.uniform(0.05, 0.1)
            half = r.uniform(0.1, 0.15)
            q = np.sqrt(((x - line - r.normal(0, 0.012)) / half) ** 2 + ((y - yy) / (s * 1.35)) ** 2)
            d = np.sqrt(np.clip(1 - q**2, 0, 1)) * r.uniform(0.7, 1)
            H = np.maximum(H, d)
            yy += s * r.uniform(0.75, 1.2)
        b = np.sqrt(np.clip(1 - ((x - line) / 0.1) ** 2, 0, 1))
        H = np.maximum(H, 0.72 * b)
    H = blur(H, 3.2)
    A_ = smooth(H, 0.08, 0.3)
    G = gouges(h, w, 191, 26, 6, 10, 0.5, 0.006, (0, 0), (0.8, 0.85))
    g = (smooth(G, 0.2, 0.7) * (1 - A_))[..., None]
    burn = smooth(blur(A_, 16), 0.1, 0.7) * (1 - A_)
    c = np.where(A_[..., None] > 0.02, [0.84, 0.86, 0.9], [0.36, 0.2, 0.1]) * (1 - g) + np.array([1, 0.86, 0.5]) * g
    a = np.maximum(np.maximum(A_, 0.45 * burn), g[..., 0])
    return Wound(H - 0.4 * G * (1 - A_), np.dstack([c, a]), 1, 0.22, 0.045)


def creases(size):
    # The bridge was squeezed. Its skin lies in close folds, one against the other, highest where the
    # fingers pressed and running out above and below. The lacquer has split in the valleys.
    h, w = shape(size, 700)
    x, y = grid(h, w)
    X = x + 0.16 * np.sin(y * 2.1 + 0.5) + 0.07 * fbm(h, w, 85, 211, 3)
    X = X / (0.7 + 0.42 * y**2)  # drawn together in the middle
    near = smooth(1.02 - np.hypot(X / 0.98, y / 0.97) + 0.09 * fbm(h, w, 45, 212, 3), 0.0, 0.5)
    phase = 2.05 * X + 0.17 * fbm(h, w, 60, 213, 3) + 0.35
    ridge = np.abs(np.sin(phase * math.pi)) ** 0.62  # round backs, sharp valleys
    high = 0.6 + 0.55 * norm(fbm(h, w, 55, 214, 3))
    H = near * ridge * high
    split = smooth(0.3 - ridge, 0, 0.2) * smooth(near, 0.25, 0.7) * smooth(fbm(h, w, 14, 215, 3), -0.7, 0.3)
    fine = fissures(h, w, 216, 9, 0.9, (0, 0), 0.0035, 0.45, 0.5) * near
    skin = 0.1 + 0.62 * smooth(H, 0.35, 0.95) * (0.65 + 0.5 * norm(fbm(h, w, 10, 217, 4)))
    c = tint(np.clip(skin - 0.16 * fine, 0, 1), [(0, 0x100B09), (0.3, 0x46372C), (0.65, 0x9A8167), (1, 0xD8C4A2)])
    c[..., :3] = c[..., :3] * (1 - split[..., None]) + np.array([0.03, 0.02, 0.015]) * split[..., None]
    c[..., 3] = smooth(near, 0.05, 0.6)
    return Wound(H - 0.25 * split - 0.03 * fine, c, 0.0, 0.3, 0.1)


# ---- things ----------------------------------------------------------------------
def seconds(size):
    # The thin steel hand, bent up at its pivot. It has to stand out from the
    # black hands of the dial.
    u = size[0] * 1.75
    px, py = -0.07 * size[0], 0.2 * size[0]
    blue = material("steel", 0x5F9BE6, 0.24, 1)
    brass = material("brass", GOLD, 0.22, 1)
    a = math.radians(-74)
    d = lambda t, s=0: (px + t * u * math.cos(a) - s * math.sin(a), py + t * u * math.sin(a) + s * math.cos(a))
    out = []
    V, F = [], []
    prof = [
        (-0.2, 0.02, 0.03),
        (-0.17, 0.034, 0.028),
        (-0.13, 0.036, 0.025),
        (-0.1, 0.016, 0.022),
        (-0.02, 0.02, 0.02),
        (0.0, 0.02, 0.02),
        (0.05, 0.022, 0.05),
        (0.09, 0.02, 0.11),
        (0.14, 0.018, 0.1),
        (0.2, 0.0155, 0.062),
        (0.28, 0.0125, 0.04),
        (0.36, 0.009, 0.055),
        (0.43, 0.004, 0.085),
    ]
    for i, (t, wd, z) in enumerate(prof):
        side = 0.02 * max(0, t - 0.1) / 0.3 * u * 2.2
        V += [(*d(t, wd * u + side), z * u), (*d(t, -wd * u + side), z * u)]
        if i:
            j = 2 * i
            F.append((j - 2, j - 1, j + 1, j))
    o = obj("hand", V, F, blue)
    q = o.modifiers.new("t", "SOLIDIFY")
    q.thickness = 0.012 * u
    out.append(o)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.05 * u, depth=0.05 * u, location=(px, py, 0.03 * u))
    c = bpy.context.object
    c.data.materials.append(brass)
    out.append(c)
    out.append(ball("cap", (px, py, 0.055 * u), 0.036 * u, brass, (1, 1, 0.6)))
    m = material("dent", 0x7A4A22, 0.4, 0.8)
    G = gouges(384, 384, 211, 14, -60, 20, 0.45, 0.013, (0.02, -0.05), (0.24, 0.24))
    x, y = grid(384, 384)
    ring = np.exp(-(((np.hypot(x, y) - 0.2) / 0.03) ** 2)) * smooth(fbm(384, 384, 20, 2), -0.6, 0.5)
    c = tint(np.clip(np.maximum(G, 0.7 * ring), 0, 1), [(0, 0x8A5A30), (0.5, 0x6B3D1B), (1, 0x2F1708)])
    c[..., 3] *= 0.8
    return [c] + out


def grains(size, seed, n, shards, fan):
    r = rng(seed)
    dust = [
        material("dust%d" % i, 0x0A1A18, 0.6, 0, Emission_Color=rgb(c), Emission_Strength=e)
        for i, (c, e) in enumerate(((0x2FE8CC, 1.0), (0x12A596, 0.7), (0x9DFFF0, 1.7)))
    ]
    glass = material(
        "shard",
        0x7DFFB0,
        0.05,
        0,
        IOR=1.5,
        Transmission_Weight=0.55,
        Emission_Color=rgb(0x3DFF8C),
        Emission_Strength=0.75,
    )
    out = []
    u = min(size)
    for i in range(n):
        t = r.random() ** 0.8
        a = fan[0] + r.normal(0, fan[1])
        q = t * 0.82
        x = fan[2][0] + math.cos(a) * q
        y = fan[2][1] + math.sin(a) * q

        if max(abs(x), abs(y)) > 0.46 - 0.1 * r.random():
            continue
        s = u * (0.004 + 0.02 * r.random() ** 3) * (1.25 - 0.5 * t)
        o = ball(
            "grain",
            (x * size[0], y * size[1], s * 0.4),
            s,
            dust[int(r.choice(3, p=(0.5, 0.35, 0.15)))],
            (r.uniform(0.7, 1.3), r.uniform(0.7, 1.3), 0.7),
            1,
            0.22,
            i,
        )
        o.rotation_euler = r.uniform(0, 6, 3)
        out.append(o)
    for i in range(shards):
        x, y = fan[2][0] + r.uniform(0.12, 0.7) * math.cos(fan[0]) + r.normal(0, 0.12), fan[2][1] + r.uniform(
            0.12, 0.7
        ) * math.sin(fan[0]) + r.normal(0, 0.12)
        s = u * r.uniform(0.05, 0.105)
        k = int(r.integers(3, 5))
        A_ = np.sort(r.uniform(0, 6.283, k))
        P = [(s * r.uniform(0.5, 1.2) * math.cos(a), s * 0.6 * math.sin(a), 0) for a in A_]
        o = obj("shard", P, [tuple(range(k))], glass, False)
        q = o.modifiers.new("t", "SOLIDIFY")
        q.thickness = s * 0.22
        o.location = (np.clip(x, -0.42, 0.42) * size[0], np.clip(y, -0.42, 0.42) * size[1], s * 0.25)
        o.rotation_euler = (r.normal(0, 0.35), r.normal(0, 0.35), r.uniform(0, 6))
        out.append(o)
    return out


def salt(size):
    # A tide line: small cubes that grew together where the water stood last
    r = rng(221)
    out = []
    m = [
        material(
            "salt%d" % i,
            0xE8FFFB,
            0.12,
            0,
            IOR=1.54,
            Transmission_Weight=0.4,
            Emission_Color=rgb(c),
            Emission_Strength=e,
        )
        for i, (c, e) in enumerate(((0x3DF0DC, 0.55), (0x18B8AE, 0.4), (0xB6FFF6, 1.0)))
    ]
    u = min(size)
    for i in range(620):
        a = r.uniform(0, 6.283)
        lump = 0.5 + 0.5 * math.sin(3 * a + 1.2) * math.sin(5 * a)
        if r.random() > 0.35 + 0.65 * lump:
            continue
        q = 0.36 + 0.035 * math.sin(4 * a) + r.normal(0, 0.018 + 0.03 * lump)
        s = u * (0.006 + 0.022 * r.random() ** 2.4) * (0.7 + 0.6 * lump)
        bpy.ops.mesh.primitive_cube_add(
            size=1, location=(q * math.cos(a) * size[0], q * math.sin(a) * size[1], s * r.uniform(0.2, 0.8))
        )
        o = bpy.context.object
        o.scale = (s, s * r.uniform(0.8, 1.1), s * r.uniform(0.7, 1.1))
        o.rotation_euler = (r.normal(0, 0.3), r.normal(0, 0.3), r.uniform(0, 3))
        o.data.materials.append(m[int(r.choice(3, p=(0.5, 0.3, 0.2)))])
        out.append(o)
    h = w = 512
    x, y = grid(h, w)
    a = np.arctan2(y, x)
    d = np.exp(-(((np.hypot(x, y) - 0.72 - 0.07 * np.sin(4 * a)) / 0.075) ** 2)) * (0.45 + 0.3 * fbm(h, w, 12, 5, 4))
    return [tint(np.clip(d * 0.8, 0, 0.7), TEAL)] + out


def solder(size):
    h, w = shape(size, 420)
    r = rng(231)
    x, y = grid(h, w)
    X = x * w / h
    F = np.zeros((h, w))
    for cx, cy, s in (
        (0, 0, 0.44),
        (0.42, 0.1, 0.3),
        (-0.44, -0.08, 0.34),
        (0.16, 0.34, 0.22),
        (-0.14, -0.36, 0.24),
        (0.68, -0.12, 0.17),
        (-0.74, 0.12, 0.14),
    ):
        F += np.exp(-((X - cx) ** 2 + (y - cy) ** 2) / s**2)
    T = np.clip(F - 0.42, 0, None)
    H = np.sqrt(np.clip(T, 0, 1.4)) * (1 + 0.05 * fbm(h, w, 26, 6, 3)) * size[1] * 0.2
    m = material("tin", 0xC4C8CC, 0.24, 1)
    n = m.node_tree
    t = n.nodes.new("ShaderNodeTexNoise")
    t.inputs["Scale"].default_value = 60
    b = n.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = 0.16
    n.links.new(t.outputs[0], b.inputs["Height"])
    n.links.new(b.outputs[0], n.nodes["Principled BSDF"].inputs["Normal"])
    o = relief("tin", H, size, m, T > 0.002)
    o["drape"] = 1
    flux = smooth(F, 0.22, 0.42) * (1 - smooth(F, 0.42, 0.5))
    c = tint(np.clip(flux * 0.75, 0, 1), [(0, 0x6A3A12), (1, 0x8A5418)])
    return [c, o]


def silk(name="silk", color=0xF4EFE4, emit=0.0):
    return material(
        name,
        color,
        0.42,
        0,
        Sheen_Weight=0.5,
        Subsurface_Weight=0.12,
        Emission_Color=rgb(color),
        Emission_Strength=emit,
    )


def filament(points, size, radius, color=0xF6F0E2, emit=0.0, strands=6, twist=9, seed=1, splay=0.0, part=(0, 1)):
    # A thread is a bundle of finer ones
    r = rng(seed)
    P = curve([(p[0] * size[0], p[1] * size[1], p[2] * max(size)) for p in points], 160)
    R = radius * max(size)
    m = silk("thread", color, emit)
    out = []
    N = len(P)
    for s in range(strands):
        a0 = s * 6.283 / strands
        Q = []
        dx, dy = r.normal(0, 1, 2) * splay * max(size)
        for i, p in enumerate(P):
            t = i / N
            a = a0 + twist * t * 6.283
            e = max(0, abs(t - 0.5) * 2 - 0.82) / 0.18
            Q.append(
                (
                    p[0] + R * 0.55 * math.cos(a) + dx * e * e,
                    p[1] + R * 0.55 * math.sin(a) * 0.8 + dy * e * e,
                    p[2] + R * 0.55 * math.sin(a) + R,
                )
            )
        Q = Q[int(part[0] * N) : max(2, math.ceil(part[1] * N))]
        o = tube("strand", Q, R * 0.52, m, None if part != (0, 1) else lambda t: 1 if 0.04 < t < 0.96 else 0.55, 8)
        o["drape"] = 1
        out.append(o)
    return out


def thread_(size):
    return filament(
        [
            (-0.3, 0.43, 0.01),
            (-0.02, 0.3, 0.03),
            (0.26, 0.2, 0.03),
            (0.1, 0.05, 0.02),
            (-0.2, -0.03, 0.03),
            (-0.1, -0.18, 0.04),
            (0.16, -0.24, 0.03),
            (0.06, -0.36, 0.03),
            (0.3, -0.44, 0.01),
        ],
        size,
        0.013,
        strands=5,
        twist=14,
        splay=0.025,
    ) + filament(
        [(-0.12, 0.27, 0.02), (-0.33, 0.16, 0.04), (-0.24, 0.02, 0.03), (0, 0.0, 0.03)],
        size,
        0.006,
        strands=3,
        seed=4,
    )


def string(size):
    # Cotton twine with its knot. One end was cut through.
    k = [
        (-0.46, 0.12, 0.02),
        (-0.2, 0.1, 0.03),
        (0.0, 0.17, 0.06),
        (0.15, 0.06, 0.08),
        (0.02, -0.07, 0.055),
        (-0.13, 0.02, 0.035),
        (-0.02, 0.13, 0.03),
        (0.13, 0.16, 0.06),
        (0.2, 0.02, 0.05),
        (0.1, -0.14, 0.03),
        (0.12, -0.3, 0.02),
        (0.02, -0.44, 0.015),
    ]
    # A blade leaves blunt, flat ends
    out = filament(k, size, 0.042, 0xE9DFC8, 0, 4, 13, 7, 0, (0, 0.9999)) + filament(
        [(-0.02, 0.06, 0.08), (0.24, 0.1, 0.06), (0.46, 0.13, 0.02)], size, 0.042, 0xE9DFC8, 0, 4, 5, 8, 0.0
    )
    r = rng(9)
    m = silk("fuzz", 0xF3EAD6)
    for i in range(34):
        j = int(r.integers(1, len(k) - 1))
        c = np.array(k[j]) + r.normal(0, 0.028, 3)
        P = [np.array([c[0] * size[0], c[1] * size[1], abs(c[2]) * max(size) + 0.01])]
        a = r.uniform(0, 6.28)
        [
            P.append(P[-1] + np.array([math.cos(a + i_ * 0.3), math.sin(a + i_ * 0.3), 0.2]) * max(size) * 0.012)
            for i_ in range(4)
        ]
        o = tube("fuzz", P, max(size) * 0.0016, m, None, 4)
        o["drape"] = 1
        out.append(o)
    return out


def cloth(size):
    # A piece of a silk glove. It hangs on a burr of the gold, where the wearer pulled it off:
    # the weave is drawn towards the hook, and its far side is torn.
    r = rng(241)
    h, w = 200, 110
    x, y = grid(h, w)
    L = max(size)
    hook = (0.03, 0.66)
    t = np.clip((hook[1] - y) / 1.45, 0, 1)
    half = 0.1 + 0.8 * t**0.62 - 0.35 * smooth(t, 0.72, 1.0)
    rag = 0.17 * fbm(h, w, 13, 242, 4)
    edge = (
        (np.abs(x - hook[0] - 0.2 * t * np.sin(2.6 * t)) < half + rag)
        & (y < hook[1])
        & (y > -0.72 + 0.3 * fbm(h, w, 16, 243, 4) + 0.35 * x)
    )
    m = silk("weave", 0xF7F2E8)
    out = []
    hx, hy = hook[0] * size[0] / 2, hook[1] * size[1] / 2

    def fold(px, py):
        dx, dy = px - hx, hy - py
        far = math.hypot(dx, dy) / L
        a = math.atan2(dx, max(dy, 1e-6))
        return L * (
            0.03
            + 0.05 * min(far * 2.2, 1) * (math.sin(a * 11 + 1.2) * 0.5 + 0.5)
            + 0.018 * math.sin(far * 17 + a * 3)
            + 0.05 * math.exp(-far * 14)
        )

    def inside(px, py):
        return edge[int(np.clip((0.5 - py / size[1]) * h, 0, h - 1)), int(np.clip((px / size[0] + 0.5) * w, 0, w - 1))]

    pitch = L * 0.0135
    rad = pitch * 0.46

    def drawn(px, py):  # the pull narrows the weave towards the hook
        t = np.clip((hy - py) / (0.5 * size[1]), 0, 1)
        return hx + (px - hx) * (0.55 + 0.45 * t**0.7), py

    def run(points, up):
        seg = []
        for i, (px, py) in enumerate(points):
            ok = inside(px, py)
            if ok:
                q = drawn(px, py)
                seg.append((*q, fold(*q) + (rad * 0.7 if (i + up) % 2 else -rad * 0.7)))
            if (not ok or i == len(points) - 1) and len(seg) > 3:
                for end in (0, -1):  # a loose end
                    p = np.array(seg[end])
                    q = np.array(seg[1 if end == 0 else -2])
                    d = (p - q) / (np.linalg.norm(p - q) + 1e-9)
                    extra = []
                    c = r.normal(0, 0.45)
                    n = int(r.integers(2, 7) if r.random() < 0.75 else r.integers(8, 16))
                    for _ in range(n):
                        k, s_ = math.cos(c * 0.25), math.sin(c * 0.25)
                        d = np.array([d[0] * k - d[1] * s_, d[0] * s_ + d[1] * k, d[2] * 0.6 - 0.05])
                        p = p + d * pitch * 0.9
                        p[2] = max(p[2], rad)
                        extra.append(tuple(p))
                    seg = extra[::-1] + seg if end == 0 else seg + extra
                o = tube("yarn", seg, rad, m, lambda t: 1 if 0.06 < t < 0.94 else 0.6, 6)
                o["drape"] = 1
                out.append(o)
                seg = []
            elif not ok:
                seg = []

    nx, ny = int(size[0] / pitch), int(size[1] / pitch)
    for i in range(nx):
        px = (i + 0.5) / nx * size[0] - size[0] / 2
        run([(px + r.normal(0, pitch * 0.05), (j / ny - 0.5) * size[1]) for j in range(ny)], i)
    for j in range(ny):
        py = (j + 0.5) / ny * size[1] - size[1] / 2
        run([((i / nx - 0.5) * size[0], py + r.normal(0, pitch * 0.05)) for i in range(nx)], j + 1)
    for i in range(13):  # threads that were pulled out and are still taut
        a = (i - 6) / 6
        P = curve(
            [
                (hx + 0.006 * L * a, hy + 0.045 * L, 0.075 * L),
                (hx + 0.035 * L * a, hy - 0.03 * L, 0.08 * L),
                (hx + 0.11 * L * a, hy - r.uniform(0.1, 0.17) * L, 0.055 * L),
            ],
            24,
        )
        o = tube("pulled", P, rad * 0.8, m, None, 6)
        o["drape"] = 1
        out.append(o)
    # The burr: a sliver of gold that stands up and bends over the threads
    V, F = [], []
    path = curve(
        [
            (hx - 0.03 * L, hy + 0.12 * L, 0.0),
            (hx - 0.02 * L, hy + 0.085 * L, 0.06 * L),
            (hx, hy + 0.035 * L, 0.105 * L),
            (hx + 0.015 * L, hy - 0.02 * L, 0.1 * L),
        ],
        30,
    )
    for i, p in enumerate(path):
        t = i / (len(path) - 1)
        half = L * 0.034 * (1 - t) ** 0.7 + 0.0006
        V += [
            (p[0] - half, p[1] + 0.012 * L * math.sin(i), p[2] - 0.01 * L),
            (p[0], p[1], p[2] + 0.012 * L * (1 - t)),
            (p[0] + half, p[1], p[2] - 0.01 * L),
        ]
        if i:
            j = 3 * i
            F += [(j - 3, j - 2, j + 1, j), (j - 2, j - 1, j + 2, j + 1)]
    burr = obj("burr", V, F, material("burr", 0xF2B84C, 0.16, 1), False)
    q = burr.modifiers.new("t", "SOLIDIFY")
    q.thickness = 0.005 * L
    burr["drape"] = 1
    return out + [burr]


def ribbon(size):
    # A satin ribbon, knotted to the mask. It ends in one straight, slanting cut.
    L = max(size)
    k = 30
    W = size[0] * 0.17
    h, w = 512, 128
    x, y = grid(h, w)
    weave = 0.93 + 0.07 * np.sin((x * w + y * h) * 1.6) + 0.025 * fbm(h, w, 5, 361, 2)
    selvage = smooth(np.abs(x), 0.8, 0.84) - 0.6 * smooth(0.02 - np.abs(np.abs(x) - 0.86), -0.01, 0.01)
    shade = np.clip(weave - 0.16 * selvage, 0, 1)[..., None] * np.array([1.0, 0.97, 0.91])
    m = material("satin", 0xFFFFFF, 0.36, 0, Anisotropic=0.7, Sheen_Weight=0.3, Specular_IOR_Level=0.7)
    textured(m, picture("satin", np.dstack([shade, np.ones((h, w))])), "Base Color")

    def band(name, path, width, twist, cut=0.0, crease=0.03):
        n = len(path)
        V, F, UV = [], [], []
        for i, p in enumerate(path):
            t = i / (n - 1)
            along = np.array(path[min(i + 1, n - 1)]) - np.array(path[max(i - 1, 0)])
            along /= np.linalg.norm(along) + 1e-9
            across = np.cross(along, (0, 0, 1))
            across /= np.linalg.norm(across) + 1e-9
            a = twist(t)
            for j in range(k):
                q = j / (k - 1) * 2 - 1
                v = np.array(p) + across * width * q * math.cos(a) + np.array([0, 0, 1]) * width * q * math.sin(a)
                v = v + along * cut * width * q * max(0, t - 0.85) / 0.15
                v[2] += crease * width * (math.sin(q * 5 + t * 13) + 0.6 * math.sin(q * 11 - t * 21))
                V.append(tuple(v))
                UV.append((q * 0.5 + 0.5, t * n / 60))
            if i:
                F += [((i - 1) * k + j, (i - 1) * k + j + 1, i * k + j + 1, i * k + j) for j in range(k - 1)]
        o = obj(name, V, F, m, True, UV)
        q = o.modifiers.new("t", "SOLIDIFY")
        q.thickness = 0.005 * L
        o["drape"] = 1
        o["rows"] = k
        return o

    tail = curve(
        [
            (0.0, 0.3 * L, 0.05 * L),
            (-0.05 * L, 0.18 * L, 0.09 * L),
            (-0.015 * L, 0.05 * L, 0.05 * L),
            (0.045 * L, -0.08 * L, 0.085 * L),
            (0.02 * L, -0.23 * L, 0.05 * L),
            (-0.03 * L, -0.4 * L, 0.03 * L),
        ],
        150,
    )
    out = [band("tail", tail, W, lambda t: 0.62 * math.sin(t * 6.6 + 0.5) * (1 - 0.6 * t), 0.75, 0.05)]
    short = curve(
        [
            (0.0, 0.31 * L, 0.05 * L),
            (0.08 * L, 0.36 * L, 0.08 * L),
            (0.13 * L, 0.3 * L, 0.05 * L),
            (0.15 * L, 0.2 * L, 0.03 * L),
        ],
        60,
    )
    out.append(band("short", short, W * 0.8, lambda t: 0.8 * math.sin(t * 4 + 1), 0.5, 0.06))
    loop = [
        (0.055 * L * math.cos(a) * 0.7, 0.32 * L + 0.02 * L * math.sin(a), 0.07 * L + 0.045 * L * math.sin(a))
        for a in np.linspace(-0.5, 3.7, 40)
    ]
    knot = [np.array(p) for p in loop]
    out.append(band("knot", knot, W * 0.42, lambda t: 0.15, 0, 0.12))
    return out


# ---- engraved gold -----------------------------------------------------------------
def struck(H, near, colour=(0.95, 0.69, 0.28), dirt=(0.2, 0.1, 0.03), scale=0.04, rough=0.24):
    # A coin: polished on the heights, dark in the depths
    deep = np.clip(blur(H, 7) - H, 0, 1) * 4
    low = np.clip(deep + 0.12 * (1 - smooth(H, 0.0, 0.06)), 0, 0.85)[..., None]
    c = np.dstack([np.array(colour) * (1 - low) + np.array(dirt) * low, near])
    return Wound(blur(H, 1.3) + 0.003 * fbm(*H.shape, 7, 7), c, 1, rough, scale)


def seal17(size):
    h, w = shape(size, 760)
    x, y = grid(h, w)
    k = w / h
    r = np.hypot(x, y)
    H = crown(h, w, 5, (0, 0.26), 0.56)
    H = np.maximum(
        H, 0.17 * smooth(blur(text(h, w, "17", FONTS["serif"], 0.38, (0.5, 0.265), 0, 0.02, 900), 2.4), 0.1, 0.8)
    )
    rim = np.sqrt(np.clip(1 - ((r - 0.9) / 0.05) ** 2, 0, 1)) * 0.16
    beads = np.zeros((h, w))
    for i in range(56):
        a = i * 6.283 / 56
        q = np.hypot((x - 0.81 * np.cos(a)), (y - 0.81 * np.sin(a))) / 0.026
        beads = np.maximum(beads, 0.13 * np.sqrt(np.clip(1 - q**2, 0, 1)))
    H = np.maximum.reduce([H, rim, beads])
    return struck(H, smooth(0.965 - r, 0, 0.04))


def insignia(size):
    h, w = shape(size, 700)
    H = crown(h, w, 5, (0, 0.1), 0.74 * w / h * 1.05)
    near = smooth(blur(H, 4), 0.012, 0.05)
    o = struck(H, near, (0.98, 0.74, 0.32), (0.22, 0.1, 0.03), 0.06, 0.2)
    u = min(size)
    v, f = gem(8, 0.56, 1, 0.32, 0.4, 0.8, 1.0)
    red = material("stone", 0xB00D1C, 0.06, 0, IOR=1.7, Coat_Weight=1.0, Specular_IOR_Level=0.9)
    g = obj("gem", v, f, red, False)
    g.scale = (u * 0.13,) * 3
    g.location = (0, -size[1] * 0.315, u * 0.05)
    ring = tube(
        "collet",
        [
            (u * 0.118 * math.cos(a), -size[1] * 0.315 + u * 0.145 * math.sin(a), u * 0.035)
            for a in np.linspace(0, 6.2832, 60)
        ],
        u * 0.024,
        material("gold", GOLD, 0.2, 1),
    )
    return [o, g, ring]


def monogram(size):
    # The V of the signet, and the nick that a file left at its foot
    h, w = shape(size, 760)
    x, y = grid(h, w)
    X = x * w / h
    m = text(h, w, "V", FONTS["serif"], 0.98, (0.5, 0.5), 0, 0, 900)
    d = nd.distance_transform_edt(m > 0.5) / h * 2
    nick = smooth(0.12 - (np.abs(X - 0.012) * 1.6 + np.abs(y + 0.56)), -0.006, 0.008)
    H = np.minimum(d * 1.5, 0.075) + 0.075 * smooth(m, 0.3, 0.7)
    H = H * (1 - nick) - 0.1 * nick * m
    line = np.exp(-(((d - 0.04) / 0.008) ** 2)) * 0.018
    o = struck(
        np.clip(H - line, -0.12, 1), smooth(blur(m, 3), 0.12, 0.55), (1, 0.77, 0.35), (0.12, 0.05, 0.015), 0.055, 0.17
    )
    return o


U = dict
# Ink on a rugged surface is only whole where the stamp came from.
FLAT = U(tilt=(0.03, -0.03))
BOOK = {
    "watch-seconds": U(make=seconds, zoom=1.35, front=0.6, light=1.5, lift=0.05, card=U(light=1.1)),
    "watch-powder": U(make=lambda s: grains(s, 251, 330, 13, (0.35, 0.42, (-0.42, -0.18))), zoom=1.3),
    "watch-crack": U(make=crack, zoom=1.15, front=0, tilt=(0.35, -0.2), seed=2.0),
    "watch-serial": U(make=serial, zoom=1.0),
    "lighter-glass": U(make=ruby, zoom=1.2, front=0.1, light=1.1, tilt=(0.16, -0.3), card=U(front=0, light=1.05)),
    "lighter-wick": U(make=pried, zoom=1.1, light=1.4, card=U(light=2.0)),
    "lighter-lamp_oil": U(make=spill(261, 0.2), zoom=1.1),
    "lighter-rota": U(make=roster, zoom=1.05),
    "camera-lens": U(make=lens, zoom=1.15, rough=0.15, card=U(light=1.5)),
    "camera-bulb": U(make=solder, zoom=1.15),
    "camera-film": U(make=negative, zoom=1.05),
    "camera-flash": U(make=lambda s: grains(s, 271, 420, 0, (0.5, 0.5, (-0.45, -0.3))), zoom=1.15),
    "jewel_box-port": U(make=customs, zoom=1.2, emit=0, rough=0.6, card=U(light=2.4)),
    "jewel_box-wax": U(make=wax, zoom=1.2, front=0.25, card=U(light=1.7)),
    "jewel_box-lock": U(make=forced, zoom=1.2),
    "jewel_box-crest": U(make=crest(281), zoom=1.15, emit=1.05, halo=0x7030FF),
    "jewel_box-stolen": U(make=stolen(291), zoom=1.05),
    "dagger-plate": U(make=flaking, zoom=0.85),
    "dagger-blade_crown": U(make=crest(282), zoom=1.15, emit=1.05, halo=0x7030FF),
    "dagger-cord": U(make=string, zoom=1.15),
    "dagger-manifest": U(make=pier(1), zoom=1.2),
    "dagger-blade_dye": U(make=stolen(292, True), zoom=1.1, card=FLAT),
    "perfume-label": U(make=crest(283), zoom=1.15, emit=1.05, halo=0x7030FF),
    "perfume-stopper": U(make=clamped, zoom=1.1, card=U(tilt=(0.12, -0.12), matte=0.42, light=1.3)),
    "perfume-violet": U(make=spill(262, 0.55), zoom=1.05),
    "perfume-lot": U(make=pier(0), zoom=1.2),
    "perfume-bottle_dye": U(make=stolen(293), zoom=1.05),
    "chalice-brine": U(make=salt, zoom=1.05),
    "chalice-fiber": U(make=thread_, zoom=1.0),
    "chalice-sign": U(make=print_, zoom=1.25, halo=0xFF2F63),
    "chalice-vault": U(make=seal17, zoom=1.1, front=0.9, light=1.5, card=U(light=0.9, front=0.25, tilt=(0.36, -0.1))),
    "chalice-blood": U(make=blood, zoom=1.05, halo=0xFF2F63),
    "chalice-time": U(make=postmark, zoom=1.1, card=FLAT),
    "ring-monogram": U(make=monogram, zoom=1.15, front=1.0, light=1.5, plate=1, card=U(light=1.0, front=0.4)),
    "ring-jade": U(make=seams, zoom=1.1),
    "ring-glove": U(make=cloth, zoom=1.05, front=0.8, light=1.6, card=U(light=1.0, front=0.3)),
    "ring-pass": U(make=pass_, zoom=1.1),
    "ring-ring_dye": U(make=seventeen, zoom=1.15),
    "ring-ring_blood": U(make=smear, zoom=1.2, halo=0xFF2F63, solid=1),
    "mask-ruby_seal": U(make=insignia, zoom=1.3, front=1.6, light=2.3, card=U(front=1.0, light=1.4, zoom=1.15)),
    "mask-rouge": U(make=rouge, zoom=1.1, halo=0xFF2F63, card=U(light=2.0)),
    "mask-cord_end": U(
        make=ribbon, zoom=1.05, front=0.6, light=1.7, card=U(light=1.5, front=0.1, tilt=(0.1, -0.1), zoom=1.1)
    ),
    "mask-ball_time": U(make=departure, zoom=1.1, card=FLAT),
    "mask-pass_dye": U(make=key, zoom=1.25, card=FLAT),
    "mask-silk_cut": U(make=creases, zoom=1.0, front=0.8, light=3.6, card=U(front=0.6, light=2.6)),
}
