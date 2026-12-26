"""The moments of a test: foam that boils up, a falling drop, its fumes, and the spark of a magnet."""

from studio import *

OUT = WORK / "effects"
FRAMES = 16


def acid(name, deep=1.0):
    m = material(
        name, 0xFFFFFF, 0.03, 0, IOR=1.33, Transmission_Weight=1, Emission_Color=rgb(0x59D61A), Emission_Strength=0.08
    )
    n = m.node_tree
    v = n.nodes.new("ShaderNodeVolumeAbsorption")
    v.inputs[0].default_value = (0.32, 0.95, 0.1, 1)
    v.inputs[1].default_value = deep
    n.links.new(v.outputs[0], next(x for x in n.nodes if x.type == "OUTPUT_MATERIAL").inputs["Volume"])
    return m


def film():
    # A soap film: thin in front, and it mirrors the lamp and the room more and more towards the rim
    m = bpy.data.materials.new("film")
    m.use_nodes = True
    n = m.node_tree
    n.nodes.clear()
    L = n.links.new
    o = n.nodes.new("ShaderNodeOutputMaterial")
    w = n.nodes.new("ShaderNodeLayerWeight")
    w.inputs[0].default_value = 0.5
    t = n.nodes.new("ShaderNodeBsdfTransparent")
    t.inputs[0].default_value = (0.8, 0.95, 0.7, 1)
    g = n.nodes.new("ShaderNodeBsdfGlossy")
    g.inputs["Roughness"].default_value = 0.04
    g.inputs[0].default_value = (0.8, 1, 0.7, 1)
    e = n.nodes.new("ShaderNodeEmission")
    e.inputs[0].default_value = rgb(0xB9DE8C)
    e.inputs[1].default_value = 0.1
    a = n.nodes.new("ShaderNodeAddShader")
    L(g.outputs[0], a.inputs[0])
    L(e.outputs[0], a.inputs[1])
    mx = n.nodes.new("ShaderNodeMixShader")
    r = n.nodes.new("ShaderNodeMath")
    r.operation = "POWER"
    r.inputs[1].default_value = 1.25
    L(w.outputs["Facing"], r.inputs[0])
    L(r.outputs[0], mx.inputs[0])
    L(t.outputs[0], mx.inputs[1])
    L(a.outputs[0], mx.inputs[2])
    L(mx.outputs[0], o.inputs[0])
    return m


def flat_camera(width, z=3, tilt=0):
    cam = bpy.data.cameras.new("c")
    o = link(bpy.data.objects.new("c", cam))
    cam.type = "ORTHO"
    cam.ortho_scale = width
    o.location = (0, 0, z)
    bpy.context.scene.camera = o


def lights(k=1.0):
    world(0x0C0906, 0xB8C89A, 0.8)
    lamp("key", 0xFFF0C8, 60 * k, (1.6, 2.2, 2.4), 1.2)
    lamp("rim", 0x9FE8FF, 30 * k, (-2.4, 0.8, 1.0), 1.0)
    lamp("back", 0xD8FFB0, 30 * k, (0, -1.2, -1.6), 1.4)


def foam(frame):
    # Froth boils up from the spot where the acid eats, swells, and bursts. The last frame leads back to the first.
    reset(int(os.environ.get("SAMPLES", 40)), 256, True)
    lights(0.62)
    flat_camera(2.15)
    r = rng(301)
    t = frame / FRAMES
    skin = film()
    froth = [
        material(
            "froth",
            c,
            0.05,
            0,
            IOR=1.2,
            Transmission_Weight=0.72,
            Coat_Weight=1.0,
            Emission_Color=rgb(c),
            Emission_Strength=0.05,
        )
        for c in (0xF2FFE0, 0xCDF29A, 0xA6E05A)
    ]
    wet = acid("acid", 7)
    # A heap of small bubbles, packed so tightly that hardly any light gets through
    for i in range(900):
        life = (t + r.random()) % 1
        q, a = math.sqrt(r.random()), r.uniform(0, 6.283)
        x = q * math.cos(a) * 0.62
        top = 0.62 * (1 - (x / 0.72) ** 2) * (0.82 + 0.18 * math.sin(9 * x + 1.3))
        foot = -0.6 - 0.17 * math.sqrt(max(0, 1 - (x / 0.66) ** 2)) + 0.03 * math.sin(17 * x)
        y = foot + (top - 0.6 - foot) * life * r.uniform(0.55, 1.0)
        s = (
            (0.013 + 0.045 * r.random() ** 2.5)
            * min(1, life * 5) ** 0.6
            * (1 + 0.5 * life)
            * min(1, (1 - life) * 9) ** 0.5
        )
        if s > 0.004:
            z = 0.3 * (1 - abs(x)) * math.sin(a) + 0.12 * life
            ball("froth", (x, y, z), s, froth[i % 3], (1, 1, 1), 2)
    # Some large ones between them, and a few that come free
    for i in range(20):
        life = (t + r.random()) % 1
        col = r.normal(0, 0.26)
        free = i % 4 == 0
        x = col * (0.9 + 0.5 * life) + 0.02 * math.sin(6.283 * (life + r.random()))
        y = -0.6 + life**1.3 * (r.uniform(0.75, 1.15) if free else r.uniform(0.3, 0.52)) * (1 - 0.7 * abs(col))
        s = r.uniform(0.05, 0.12) * min(1, life * 3.4) ** 0.7 * (0.62 if free else 1)
        if life < 0.95:
            ball("bubble", (x, y, 0.34), s, skin, (1, 1, 1), 4)
    r = rng(302)
    for i in range(12):
        life = (t + r.random()) % 1
        vx, vy = float(np.clip(r.normal(0, 0.5), -0.85, 0.85)), r.uniform(0.5, 1.15)
        where = (vx * life, -0.5 + vy * life - 0.9 * life * life, 0.2)
        ball("spit", where, r.uniform(0.008, 0.022) * (1 - 0.6 * life), wet, (1, 1, 1), 3)
    shoot(f"{OUT}/foam-{frame:02d}.png")


def drop():
    reset(96, 256, True)
    lights(1.0)
    flat_camera(1.0)
    prof = (
        [(0, -0.3)]
        + [
            (
                0.17 * math.sin(a) * (1 if a < 1.7 else (1 - 0.42 * (a - 1.7) / 1.44)),
                -0.13 - 0.17 * math.cos(a) if a < 1.57 else -0.13 + 0.46 * ((a - 1.57) / 1.57) ** 1.35,
            )
            for a in np.linspace(0.05, 3.12, 48)
        ]
        + [(0, 0.335)]
    )
    V, F, n = [], [], 64
    for q, y in prof:
        V += [(q * math.cos(j * 6.2832 / n), y, q * math.sin(j * 6.2832 / n)) for j in range(n)]
    for i in range(len(prof) - 1):
        F += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    o = obj("drop", V, F, acid("acid", 5.0))
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    shoot(f"{OUT}/drop.png")


def fumes():
    # Real smoke: light scattered in a ragged cloud
    s = reset(48, 256, True)
    s.cycles.volume_step_rate = 1.5
    world(0x20301A, 0x8FB070, 0.4)
    lamp("key", 0xF4FFD8, 90, (1.4, 2.2, 1.8), 1.0)
    lamp("rim", 0xB8FFD0, 40, (-2.2, 0.2, 0.8), 1.0)
    flat_camera(2.0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.92, segments=48, ring_count=24)
    o = bpy.context.object
    m = bpy.data.materials.new("smoke")
    m.use_nodes = True
    n = m.node_tree
    n.nodes.clear()
    L = n.links.new
    out = n.nodes.new("ShaderNodeOutputMaterial")
    v = n.nodes.new("ShaderNodeVolumePrincipled")
    v.inputs["Color"].default_value = (0.86, 1, 0.78, 1)
    v.inputs["Anisotropy"].default_value = 0.2
    tc = n.nodes.new("ShaderNodeTexCoord")
    no = n.nodes.new("ShaderNodeTexNoise")
    no.inputs["Scale"].default_value = 2.1
    no.inputs["Detail"].default_value = 7
    no.inputs["Roughness"].default_value = 0.62
    no.inputs["Distortion"].default_value = 0.7
    L(tc.outputs["Object"], no.inputs["Vector"])
    ln = n.nodes.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    L(tc.outputs["Object"], ln.inputs[0])
    f = n.nodes.new("ShaderNodeMath")
    f.operation = "MULTIPLY_ADD"
    f.inputs[1].default_value = -0.62
    f.inputs[2].default_value = 0
    L(ln.outputs["Value"], f.inputs[0])
    a = n.nodes.new("ShaderNodeMath")
    a.operation = "ADD"
    L(no.outputs[0], a.inputs[0])
    L(f.outputs[0], a.inputs[1])
    mr = n.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = 0.12
    mr.inputs["From Max"].default_value = 0.5
    mr.inputs["To Max"].default_value = 5.0
    L(a.outputs[0], mr.inputs[0])
    L(mr.outputs[0], v.inputs["Density"])
    L(v.outputs[0], out.inputs["Volume"])
    o.data.materials.append(m)
    shoot(f"{OUT}/fumes.png")


def sparks():
    # Glowing iron, photographed with the shutter open: streaks that cool down on their way
    n = 512
    k = 2
    N = n * k
    r = rng(331)
    heat = np.zeros((N, N))
    for i in range(130):
        a = r.uniform(0, 6.283)
        v = r.uniform(0.25, 0.95) ** 1.2
        t0 = r.uniform(0.05, 0.45)
        t1 = t0 + r.uniform(0.12, 0.5)
        g = -0.16
        steps = 40
        img = Image.new("F", (N, N))
        d = ImageDraw.Draw(img)
        last = None
        wd = r.uniform(1.2, 4.2) * (1.2 - v * 0.5)
        for j in range(steps + 1):
            t = t0 + (t1 - t0) * j / steps
            x = math.cos(a) * v * t
            y = math.sin(a) * v * t + g * t * t
            p = ((x * 0.5 + 0.5) * N, (0.5 - y * 0.5) * N)
            q = j / steps
            if last:
                d.line(
                    [last, p], fill=float((q**0.8) * r.uniform(0.75, 1.05)), width=max(1, int(wd * (0.35 + 0.75 * q)))
                )
            last = p
        d.ellipse([last[0] - wd * 0.8, last[1] - wd * 0.8, last[0] + wd * 0.8, last[1] + wd * 0.8], fill=1.25)
        if r.random() < 0.3:  # some burst at the end
            for _ in range(int(r.integers(4, 8))):
                b = r.uniform(0, 6.283)
                L = r.uniform(0.015, 0.05) * N / 2
                d.line([last, (last[0] + math.cos(b) * L, last[1] + math.sin(b) * L)], fill=0.8, width=1)
        heat = np.maximum(heat, np.asarray(img))
    heat = nd.zoom(blur(heat, 1.0), 1 / k, order=1)
    x, y = grid(n, n)
    q = np.hypot(x, y)
    core = np.exp(-((q / 0.07) ** 2)) * 1.6 + np.exp(-((q / 0.16) ** 2)) * 0.5
    h = heat + core
    bloom = blur(h, 4) * 0.7 + blur(h, 14) * 0.8
    d = np.clip(h + bloom, 0, 1.4)
    out = tint(
        np.clip(d, 0, 1.3), [(0, 0xFF5A10), (0.25, 0xFF7A1C), (0.6, 0xFFB648), (0.95, 0xFFE9AE), (1.2, 0xFFFFFF)]
    )
    save(fade(out, 0.06), f"{OUT}/sparks.png")
