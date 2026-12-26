"""Render the pictures of the evidence from the scans, and store them for the game.

    python tools/evidence/make.py                 everything, about 10 minutes on 4 cores
    python tools/evidence/make.py wax,glass       some clues only
    python tools/evidence/make.py drop,foam       some effects only

Every clue gets a print (src/prints, part of the program) and a photo for the
evidence card (assets/clues). See README.md for what has to be installed.
"""

import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

from studio import *


def light(frame, uv, reach=1.0, k=1.0, front=0.5, seed=0.0):
    at = frame.translation
    f = lambda x, y, z: frame @ Vector((x * reach, y * reach, z * reach))
    p = reach * reach * k
    if uv:
        world(0x07031A, 0x5A3BE0, 1.5, seed)
        lamp("uv", 0x5A2BFF, 42 * p, f(1.6, 2.4, 2.4), 1.6 * reach, at)
        lamp("rim", 0x2B45FF, 26 * p, f(-2.4, 0.8, 1.0), 1 * reach, at)
        lamp("low", 0x7A3BFF, 9 * p, f(0.4, -2.4, 1.4), 1.4 * reach, at)
    else:
        world(0x0C0906, 0xB89A78, 0.75, seed)
        lamp("key", 0xFFD6A4, 74 * p, f(1.7, 2.3, 2.3), 1.5 * reach, at)
        lamp("front", 0xFFF0DC, 20 * p * front, f(-0.7, 0.5, 3.4), 2.4 * reach, at)
        lamp("rim", 0x8FD8E6, 30 * p, f(-2.6, 0.5, 1.1), 0.9 * reach, at)
        lamp("low", 0xFF9C5A, 12 * p, f(0.7, -2.5, 1.0), 1.2 * reach, at)


def print_picture(name, spec, samples):
    size = spec["size"]
    path = str(WORK / "prints" / (name + ".png"))
    big = 512
    flat = None
    if not spec.get("solid"):
        made = spec["make"](size)
        flat = made if isinstance(made, np.ndarray) else None
    if flat is None:
        s = reset(samples, big, True)
        if size[0] >= size[1]:
            s.render.resolution_y = max(16, round(big * size[1] / size[0]))
        else:
            s.render.resolution_x = round(big * size[0] / size[1])
        made = spec["make"](size)
        made = made if isinstance(made, list) else [made]
        wounds = [m for m in made if isinstance(m, Wound)]
        for m in wounds:
            m.patch(size)
        flat = next((m for m in made if isinstance(m, np.ndarray)), None)
        cam = bpy.data.cameras.new("c")
        o = link(bpy.data.objects.new("c", cam))
        cam.type = "ORTHO"
        cam.ortho_scale = max(size) * (1 if wounds else 1.08)
        o.location = (0, 0, 2)
        bpy.context.scene.camera = o
        if not wounds and spec.get("shadow", not spec.get("uv")):
            c = obj(
                "floor",
                [(-2, -2, 0), (2, -2, 0), (2, 2, 0), (-2, 2, 0)],
                [(0, 1, 2, 3)],
                material("floor", 0x808080, 0.9),
            )
            c.is_shadow_catcher = True
        light(
            Matrix(),
            False,
            max(size) * 1.5,
            0.8 * spec.get("light", 1),
            spec.get("front", 0.5),
            spec.get("seed", 0.0),
        )
        shoot(path)
        img = np.asarray(Image.open(path)).astype(float) / 255
        if flat is not None:  # the things lie on the ink
            under = (
                np.asarray(
                    Image.fromarray((np.clip(flat, 0, 1) * 255).astype("uint8")).resize(img.shape[1::-1], Image.LANCZOS)
                )
                / 255.0
            )
            a, b = img[..., 3:], under[..., 3:]
            out = a + b * (1 - a)
            img = np.dstack([(img[..., :3] * a + under[..., :3] * b * (1 - a)) / np.maximum(out, 1e-6), out])
    else:
        img = flat
    if spec.get("uv"):
        img = glow(img, img.shape[0] * 0.035, 0.5, spec.get("halo", 0x18D8C4))
    save(fade(img, 0.035 if flat is made or flat is not None else 0.07), path)


def photo_picture(name, spec, samples):
    spec = {**spec, **spec.get("card", {})}
    model, clue = name.split("-")
    size = spec["size"]
    s = reset(samples, 384)
    body = scan(model)
    if spec.get("matte"):  # sharp reflections of the crystal would hide the marks
        n = body.data.materials[0].node_tree
        for b in [x for x in n.nodes if x.type == "BSDF_PRINCIPLED"]:
            most = n.nodes.new("ShaderNodeMath")
            most.operation = "MAXIMUM"
            most.inputs[0].default_value = b.inputs["Roughness"].default_value
            most.inputs[1].default_value = spec["matte"]
            if b.inputs["Roughness"].links:
                n.links.new(b.inputs["Roughness"].links[0].from_socket, most.inputs[0])
            n.links.new(most.outputs[0], b.inputs["Roughness"])
    frame, p = place(model, clue)
    made = spec["make"](size)
    made = made if isinstance(made, list) else [made]
    things = []
    for m in made:
        if isinstance(m, np.ndarray):
            ink(body, frame, size, m, spec.get("emit", 2.6) if spec.get("uv") else 0, spec.get("rough", 0.45))
        elif isinstance(m, Wound) and spec.get("plate"):
            things += m.patch(size)
        elif isinstance(m, Wound):
            carve(
                body,
                frame,
                size,
                m.height * 0.5 + 0.5,
                m.rgba,
                0.35,
                spec.get("strength", 1.0),
                m.metal,
                m.rough,
                max(size) * m.scale * 2,
            )
        else:
            things.append(m)
    bpy.context.view_layer.update()
    settle(things, frame, body, spec.get("lift", 0.012 if spec.get("plate") else 0))
    reach = max(size) * spec.get("zoom", 1.5)
    light(
        frame,
        spec.get("uv"),
        max(reach * 1.4, 0.5),
        spec.get("light", 1),
        spec.get("front", 0.5),
        spec.get("seed", 0.0),
    )
    d = reach / 2 / math.tan(math.atan(18 / 85))
    camera(
        frame,
        d,
        85,
        spec.get("tilt", (0.3, -0.22)),
        spec.get("fstop", 5.6 / max(reach, 0.2) * 0.35),
        spec.get("shift", (0, 0)),
    )
    shoot(str(WORK / "photos" / (name + ".png")))


SIZES = json.loads((HERE / "sizes.json").read_text(encoding="utf-8"))
EFFECTS = {"foam": 768, "drop": 128, "fumes": 256, "sparks": 384}


def work(job):
    """One picture, in a process of its own: Blender keeps things between scenes."""
    kind, name = job.split(":")
    if kind == "effect":
        import effects

        effects.foam(int(name)) if name.isdigit() else getattr(effects, name)()
        return
    from clues import BOOK

    model, clue = name.split("-")
    spec = {"size": SIZES[name], **BOOK[name]}
    spec["uv"] = next(c for c in PLACES[model]["clues"] if c["id"] == clue)["uv"]
    samples = int(os.environ.get("SAMPLES", 40 if kind == "print" else 28))
    print_picture(name, spec, samples) if kind == "print" else photo_picture(name, spec, samples)


def prepare():
    for folder in ("scans", "prints", "photos", "effects"):
        (WORK / folder).mkdir(parents=True, exist_ok=True)
    # Blender's module comes without the Draco decoder.
    subprocess.run(["node", str(HERE / "unpack.mjs"), str(WORK / "scans")], check=True)
    from fontTools.ttLib import TTFont

    font = TTFont(REPO / "assets/fonts/Cinzel.woff2")
    font.flavor = None
    font.save(WORK / "Cinzel.ttf")


def store(image, path, width, quality, alpha):
    image.thumbnail((width, width), Image.LANCZOS)
    image.save(path, quality=quality, method=6, alpha_quality=alpha)
    print(path.relative_to(REPO), path.stat().st_size, flush=True)


def main():
    wanted = set(sys.argv[1].split(",")) if len(sys.argv) > 1 else None
    clues = [n for n in SIZES if not wanted or n.split("-")[1] in wanted]
    effects = [n for n in EFFECTS if not wanted or n in wanted]
    prepare()
    jobs = [f"{kind}:{n}" for kind in ("print", "photo") for n in clues]
    for name in effects:
        jobs += [f"effect:{i}" for i in range(16)] if name == "foam" else [f"effect:{name}"]
    run = lambda job: subprocess.run(
        [sys.executable, __file__, "--job", job],
        check=True,
        stdout=subprocess.DEVNULL,
        env={**os.environ, "THREADS": "1"},
    )
    with ThreadPoolExecutor(os.cpu_count()) as pool:
        list(pool.map(run, jobs))
    for name in clues:
        clue = name.split("-")[1]
        width = max(224, min(448, round(max(SIZES[name]) * 900)))
        store(Image.open(WORK / f"prints/{name}.png").convert("RGBA"), REPO / f"src/prints/{clue}.webp", width, 72, 50)
        store(Image.open(WORK / f"photos/{name}.png").convert("RGB"), REPO / f"assets/clues/{clue}.webp", 384, 84, 84)
    for name in effects:
        if name == "foam":
            image = Image.new("RGBA", (1024, 1024))
            for i in range(16):
                image.paste(Image.open(WORK / f"effects/foam-{i:02d}.png"), (i % 4 * 256, i // 4 * 256))
        else:
            image = Image.open(WORK / f"effects/{name}.png").convert("RGBA")
        store(image, REPO / f"src/prints/{name}.webp", EFFECTS[name], 62, 40)


if __name__ == "__main__":
    work(sys.argv[2]) if sys.argv[1:2] == ["--job"] else main()
