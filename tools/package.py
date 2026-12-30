"""Create a deterministic, self-contained game archive with index.html at its root."""

import argparse
import base64
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from voices import installed
from retakes import check_delivery

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
SLOTS = json.loads((ROOT / "src/slots.json").read_text(encoding="utf-8"))
DRESSING = json.loads((ROOT / "src/dressing.json").read_text(encoding="utf-8"))
DRESSING.update(json.loads((ROOT / "src/salon.json").read_text(encoding="utf-8")))
SLOTS.update({slot: [] for slot in DRESSING})
# Kept separate from models so a gallery visit or close-up cannot select a
# background LOD by mistake. The direct-open build indexes the same bytes.
DISTANCE = sorted((ROOT / "assets/distance").glob("*.glb"))
ADDITIONS = [
    "assets/voice.js", "manifest.webmanifest", "assets/icons/icon-192.png",
    "assets/icons/icon-512.png", "assets/icons/apple-touch-icon.png"
]
FILES = [
    *ADDITIONS,
    "index.html", "style.css", "assets/game.min.js", "assets/model-worker.js",
    "assets/emblem.svg",
    "assets/Three-LICENSE.txt", "assets/Draco-LICENSE.txt", "assets/Meshoptimizer-LICENSE.txt", "assets/fflate-LICENSE.txt",
    *[f"assets/fonts/{face}{suffix}" for face in ("Cinzel", "NotoSansKR", "NotoSerifKR")
      for suffix in (".woff2", "-OFL.txt")],
]


def write(archive, name, data):
    entry = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
    entry.create_system = 3
    entry.external_attr = (0o40755 if name.endswith("/") else 0o100644) << 16
    archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=5)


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
        data = path.read_bytes()
        if web["bytes"] != len(data) or web["sha256"] != hashlib.sha256(data).hexdigest():
            raise ValueError("Wrong retake model " + slot)
        check_delivery(path.name, data, entries[path.name])
    return extra, revision


def game_file(name, revision):
    # The manifest and bundle share a revision with the models they reference.
    data = (ROOT / name).read_bytes()
    if revision != VERSION and name in ("index.html", "style.css"):
        data = data.replace(f"?v={VERSION}".encode(), f"?v={revision}".encode())
    return data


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


def package(http_only=False, update=False):
    DIST.mkdir(exist_ok=True)
    suffix = "-web" if http_only else ""
    tracks = installed()
    destination = DIST / f"Pawnshop-Noir-Chapter-Zero-v{VERSION}{suffix}.zip"
    if update:
        destination = DIST / f"Pawnshop-Noir-v{VERSION}-update.zip"
    extras, revision = retake_batch()
    slots = {**SLOTS, **extras}
    embedded = []
    with ZipFile(destination, "w") as archive:
        for name in [*FILES, *tracks]:
            write(archive, name, game_file(name, revision))
        payload = {}
        for slot, aliases in slots.items():
            name = next((f"assets/models/{s}.glb" for s in [slot, *aliases]
                         if (ROOT / f"assets/models/{s}.glb").is_file()), None)
            if name is None:
                raise ValueError("Missing model " + slot)
            payload[slot] = ROOT / name
        for path in DISTANCE:
            if path.stem not in DRESSING:
                raise ValueError("Non-scenery model in distance directory: " + path.name)
            payload["distance_" + path.stem] = path
        for key, path in payload.items():
            if path.is_symlink() or not path.is_file():
                raise ValueError("Expected regular file: " + str(path))
            data = path.read_bytes()
            if http_only:
                write(archive, path.relative_to(ROOT).as_posix(), data)
            else:
                # file:// cannot fetch local GLBs. Include each payload once,
                # as a separate lazy script, including on HTTP mirrors of this ZIP.
                embedded.append(key)
                js = b'document.currentScript.modelBytes="' + base64.b64encode(data) + b'"\n'
                write(archive, f"assets/offline/{key}.js", js)
        js = "globalThis.PawnshopModels = " + json.dumps(embedded, separators=(",", ":")) + "\n"
        write(archive, "assets/offline-models.js", js)
    with ZipFile(destination) as archive:
        broken = archive.testzip()
        if broken or "index.html" not in archive.namelist():
            raise RuntimeError(f"Invalid game archive: {broken}")
    with ZipFile(destination) as archive:
        count = sum(name.endswith(".glb") for name in archive.namelist())
    print(f"{destination} ({destination.stat().st_size:,} bytes, {count} GLBs, {len(embedded)} lazy scripts, {len(tracks)} English takes)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--http-only", action="store_true", help="Serve regular GLBs from HTTP instead of file:// scripts")
    mode.add_argument("--update-only", action="store_true", help="Replace an older web distribution with the full live game")
    mode.add_argument("--tripo", type=Path, metavar="DIRECTORY", help="Package a separate Tripo reference book")
    args = parser.parse_args()
    if args.update_only:
        package(http_only=True, update=True)
    elif args.tripo:
        package_tripo(args.tripo)
    else:
        package(args.http_only)
