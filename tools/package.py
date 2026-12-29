"""Create a deterministic, self-contained game archive with index.html at its root."""

import argparse
import base64
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from voices import installed

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
SLOTS = json.loads((ROOT / "src/slots.json").read_text(encoding="utf-8"))
DRESSING = json.loads((ROOT / "src/dressing.json").read_text(encoding="utf-8"))
DRESSING.update(json.loads((ROOT / "src/salon.json").read_text(encoding="utf-8")))
SLOTS.update({slot: [] for slot in DRESSING})
MOVIES = json.loads((ROOT / "src/movies.json").read_text(encoding="utf-8"))
MEDIA = [f"assets/video/{slug}{ext}" for slug in MOVIES.values() for ext in (".mp4", "-poster.jpg")]
CUTS = json.loads((ROOT / "src/direction/footage.json").read_text(encoding="utf-8"))
RETAKES = (ROOT / "docs/retakes-manifest.json").is_file()
ACTORS = ("luca", "mara") if RETAKES else ("luca", "mara", "vito")
LOTS = json.loads((ROOT / "src/scene/present.json").read_text(encoding="utf-8"))["prints"]
ADDITIONS = [
    *[f"assets/actors/{name}{suffix}.webp" for name in ACTORS for suffix in ("", "-wait", "-lie", "-caught", "-wait-uv", "-lie-uv", "-caught-uv")],
    *[f"assets/present/{name}.webp" for name in LOTS],
    *[f"assets/plates-hd/{index}{light}.webp" for index in range(3) for light in ("", "-uv") if not RETAKES],
    "assets/fflate-LICENSE.txt",
    *[f"assets/plates/{index}{light}.webp" for index in range(3) for light in ("", "-uv")],
    *[f"assets/detail/{name}.js" for name in ("luca", "mara", "watch", "lighter", "camera",
        "jewel_box", "dagger", "perfume", "chalice", "ring", "mask")],
    *[f"assets/cuts/{name}.{ext}" for name in CUTS for ext in ("mp4", "webp")],
    *[f"assets/night-{shot}.webp" for shot in ("luca", "mara", "phone", "duel")],
    "assets/voice.js", *MEDIA, "manifest.webmanifest", "assets/icons/icon-192.png", "assets/icons/icon-512.png",
    "assets/icons/apple-touch-icon.png", "assets/lobby.webp", "assets/lobby-tall.webp", "assets/counter.webp"
]
FILES = [
    *ADDITIONS,
    "index.html", "style.css", "assets/game.min.js", "assets/model-worker.js",
    "assets/emblem.svg",
    "assets/Three-LICENSE.txt", "assets/Draco-LICENSE.txt", "assets/Meshoptimizer-LICENSE.txt",
    *[f"assets/fonts/{face}{suffix}" for face in ("Cinzel", "NotoSansKR", "NotoSerifKR")
      for suffix in (".woff2", "-OFL.txt")],
]


def write(archive, name, data):
    entry = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
    entry.create_system = 3
    entry.external_attr = (0o40755 if name.endswith("/") else 0o100644) << 16
    archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)


def retake_batch():
    """Return the optional slots and the matching bundle's cache revision."""
    config = json.loads((ROOT / "tools/retake-slots.json").read_text(encoding="utf-8"))
    names = [slot for slot, *_ in config["models"].values()]
    extra = {slot: [] for slot in names if slot not in SLOTS}
    paths = {slot: ROOT / "assets/models" / f"{slot}.glb" for slot in names}
    manifest = ROOT / "docs/retakes-manifest.json"
    if not manifest.exists() and not any(paths[slot].exists() for slot in extra):
        return {}, VERSION
    if not manifest.is_file():
        raise ValueError("Install all five models and docs/retakes-manifest.json together")
    entries = json.loads(manifest.read_text(encoding="utf-8"))
    if set(entries) != {path.name for path in paths.values()}:
        raise ValueError("Expected all five retake entries")
    js = (ROOT / "assets/game.min.js").read_bytes()
    revision = "hd-" + hashlib.sha256(manifest.read_bytes()).hexdigest()[:20]
    if revision.encode() not in js:
        raise ValueError("Run npm run build:retakes for the installed model batch")
    for slot, path in paths.items():
        if not path.is_file() or path.is_symlink():
            raise ValueError("Missing retake model " + slot)
        if entries[path.name]["node"].encode() not in js:
            raise ValueError("Wrong retake bundle for " + slot)
        web = entries[path.name]["web"]
        if web["bytes"] != path.stat().st_size or web["sha256"] != hashlib.sha256(path.read_bytes()).hexdigest():
            raise ValueError("Wrong retake model " + slot)
    if any("pictures" in row for row in entries.values()):
        from retake_media import verify_pictures
        verify_pictures(ROOT, entries)
    return extra, revision


def game_file(name, revision):
    # Cut and model URLs are versioned inside the bundle. Give the bundle,
    # the counter plates in CSS and their preload links the same lifetime.
    data = (ROOT / name).read_bytes()
    if revision != VERSION and name in ("index.html", "style.css"):
        data = data.replace(f"?v={VERSION}".encode(), f"?v={revision}".encode())
    return data


def package_update():
    """Web host update with the Tripo set, app manifest and five native films."""
    DIST.mkdir(exist_ok=True)
    extras, revision = retake_batch()
    tracks = installed()
    destination = DIST / f"Pawnshop-Noir-v{VERSION}-update.zip"
    with ZipFile(destination, "w") as archive:
        models = [f"assets/models/{slot}.glb" for slot in (*DRESSING, *extras, "boss", "vito", "luca", "mara")]
        for name in ("assets/game.min.js", "assets/model-worker.js", "index.html", "style.css", *ADDITIONS, *models, *tracks):
            write(archive, name, game_file(name, revision))
    print(f"{destination} ({destination.stat().st_size:,} bytes, requires web v2.1, v3.0, v3.1, v3.2, v3.3.x, v4.0, v4.1.x or v4.2.0–4.2.2)")


def package_tripo(folder):
    """The artist book can carry the local 3D review page alongside its PNGs."""
    pages = json.loads((folder / "prompts.json").read_text(encoding="utf-8"))
    if {card["slot"] for card in pages["cards"]} != set(SLOTS):
        raise ValueError("Lookbook must include every slot")
    images = []
    for card in pages["cards"]:
        for angle in card["views"]:
            if angle not in {"front", "quarter", "side", "back", "lid", "base"}:
                raise ValueError("Unknown view")
            images.append(f"references/{card['slot']}/{angle}.png")
    for card in pages["cards"]:
        if card["slot"] in {"luca", "mara", "vito", "boss"}:
            if set(card["fitted"]) != {"front", "quarter", "side", "back"}:
                raise ValueError("Missing fitted portrait")
            images.extend(f"references/{card['slot']}/fitted/{view}.png" for view in card["fitted"])
    if len(images) != len(set(images)) or len(images) != pages["images"] + pages["closeups"]:
        raise ValueError("Check the reference sheet")
    DIST.mkdir(exist_ok=True)
    destination = DIST / "Pawnshop-Noir-v4.1-Tripo.zip"
    include = ["index.html", "prompts.json", "docs/Tripo-Guide.md", "docs/Cinematic-Assets.md", "docs/Tripo-Casting.md",
               "docs/model-manifest.json", "docs/dressing-manifest.json", "docs/salon-manifest.json"]
    if pages.get("studio"):
        include.append("studio.html")
    if pages.get("counter"):
        include.append("counter.html")
    with ZipFile(destination, "w") as archive:
        for name in include + images:
            write(archive, name, (folder / name).read_bytes())
    with ZipFile(destination) as archive:
        if archive.testzip():
            raise RuntimeError("Invalid reference book")
    print(f"{destination} ({destination.stat().st_size:,} bytes, {len(images)} PNGs)")


def package(http_only=False):
    DIST.mkdir(exist_ok=True)
    suffix = "-web" if http_only else ""
    tracks = installed()
    destination = DIST / f"Pawnshop-Noir-Chapter-Zero-v{VERSION}{suffix}.zip"
    extras, revision = retake_batch()
    slots = {**SLOTS, **extras}
    embedded = []
    with ZipFile(destination, "w") as archive:
        for name in [*FILES, *tracks]:
            write(archive, name, game_file(name, revision))
        write(archive, "assets/models/", b"")
        for slot, aliases in slots.items():
            name = next((f"assets/models/{s}.glb" for s in [slot, *aliases]
                         if (ROOT / f"assets/models/{s}.glb").is_file()), None)
            if name is None:
                continue
            path = ROOT / name
            if path.is_symlink():
                raise ValueError("Model slots must be regular files: " + name)
            data = path.read_bytes()
            write(archive, name, data)
            if not http_only:
                # file:// cannot fetch local GLBs on many browsers. Split the
                # offline payload so unused lots need never be parsed or held.
                embedded.append(slot)
                js = b'document.currentScript.modelBytes="' + base64.b64encode(data) + b'"\n'
                write(archive, f"assets/offline/{slot}.js", js)
        js = "globalThis.PawnshopModels = " + json.dumps(embedded, separators=(",", ":")) + "\n"
        write(archive, "assets/offline-models.js", js)
    with ZipFile(destination) as archive:
        broken = archive.testzip()
        if broken or "index.html" not in archive.namelist():
            raise RuntimeError(f"Invalid game archive: {broken}")
    with ZipFile(destination) as archive:
        count = sum(name.endswith(".glb") for name in archive.namelist())
    print(f"{destination} ({destination.stat().st_size:,} bytes, {count} GLBs, {len(embedded)} offline copies, {len(tracks)} English takes)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--http-only", action="store_true", help="Omit duplicate offline GLB data for large uploads")
    mode.add_argument("--update-only", action="store_true", help=f"Update a web v2.1, v3.0, v3.1, v3.2, v3.3.x, v4.0, v4.1.x or v4.2.0–4.2.2 distribution to v{VERSION}")
    mode.add_argument("--tripo", type=Path, metavar="DIRECTORY", help="Package a separate Tripo reference book")
    args = parser.parse_args()
    if args.update_only:
        package_update()
    elif args.tripo:
        package_tripo(args.tripo)
    else:
        package(args.http_only)
