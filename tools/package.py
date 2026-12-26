"""Create a deterministic, self-contained game archive with index.html at its root."""

import argparse
import base64
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SLOTS = json.loads((ROOT / "src/slots.json").read_text(encoding="utf-8"))
DRESSING = json.loads((ROOT / "src/dressing.json").read_text(encoding="utf-8"))
SALON = json.loads((ROOT / "src/salon.json").read_text(encoding="utf-8"))
DRESSING.update(SALON)
SLOTS.update({slot: [] for slot in DRESSING})
MOVIES = json.loads((ROOT / "src/movies.json").read_text(encoding="utf-8"))
MEDIA = [f"assets/video/{slug}{ext}" for slug in dict.fromkeys(MOVIES.values()) for ext in (".mp4", "-poster.jpg")]
LEDGER = [f"assets/video/{MOVIES['ledger']}{ext}" for ext in (".mp4", "-poster.jpg")]
ADDITIONS = [
    *MEDIA, "assets/props/swindler.png", "manifest.webmanifest", "assets/icons/icon-192.png", "assets/icons/icon-512.png",
    "assets/icons/apple-touch-icon.png", "assets/lobby.webp", "assets/lobby-tall.webp", "assets/counter.webp"
]
FILES = [
    *ADDITIONS,
    "index.html", "style.css", "assets/game.min.js", "assets/model-worker.js",
    "assets/emblem.svg",
    "assets/props/fake_gem.png", "assets/props/broken_watch.png", "assets/props/scrap_iron.png",
    "assets/Three-LICENSE.txt", "assets/Draco-LICENSE.txt", "assets/Meshoptimizer-LICENSE.txt",
    *[f"assets/fonts/{face}{suffix}" for face in ("Cinzel", "NotoSansKR", "NotoSerifKR")
      for suffix in (".woff2", "-OFL.txt")],
]


def write(archive, name, data):
    entry = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
    entry.create_system = 3
    entry.external_attr = (0o40755 if name.endswith("/") else 0o100644) << 16
    archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)


def package_update():
    """Web host update with the Tripo set, app manifest and optional original films."""
    DIST.mkdir(exist_ok=True)
    destination = DIST / "Pawnshop-Noir-v3.4-update.zip"
    with ZipFile(destination, "w") as archive:
        models = [f"assets/models/{slot}.glb" for slot in DRESSING]
        for name in ("assets/game.min.js", "assets/model-worker.js", "index.html", "style.css", *ADDITIONS, *models):
            write(archive, name, (ROOT / name).read_bytes())
    print(f"{destination} ({destination.stat().st_size:,} bytes, requires web v2.1, v3.0 or v3.1)")

    # v3.2 shipped before the six salon scans. Reuse the other 45 GLBs and
    # four films. A file: build also needs the six scripts and updated index.
    for suffix in ("", "-web"):
        compact = DIST / f"Pawnshop-Noir-v3.4-from-v3.2{suffix}.zip"
        with ZipFile(compact, "w") as archive:
            for name in ("index.html", "style.css", "manifest.webmanifest", "assets/game.min.js",
                         "assets/model-worker.js", "assets/props/swindler.png", *LEDGER):
                write(archive, name, (ROOT / name).read_bytes())
            for slot in SALON:
                name = f"assets/models/{slot}.glb"
                data = (ROOT / name).read_bytes()
                write(archive, name, data)
                if not suffix:
                    embed_model(archive, slot, data)
            if not suffix:
                embed_index(archive, list(SLOTS))
        print(f"{compact} ({compact.stat().st_size:,} bytes, requires matching v3.2 distribution)")


def embed_model(archive, slot, data):
    js = b'document.currentScript.modelBytes="' + base64.b64encode(data) + b'"\n'
    write(archive, f"assets/offline/{slot}.js", js)


def embed_index(archive, slots):
    js = "globalThis.PawnshopModels = " + json.dumps(slots, separators=(",", ":")) + "\n"
    write(archive, "assets/offline-models.js", js)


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
    destination = DIST / "Pawnshop-Noir-v3.4-Tripo.zip"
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


def package(http_only=False, file_only=False):
    DIST.mkdir(exist_ok=True)
    suffix = "-web" if http_only else "-local" if file_only else ""
    destination = DIST / f"Pawnshop-Noir-Chapter-Zero-v3.4{suffix}.zip"
    embedded = []
    with ZipFile(destination, "w") as archive:
        for name in FILES:
            write(archive, name, (ROOT / name).read_bytes())
        if not file_only:
            write(archive, "assets/models/", b"")
        for slot, aliases in SLOTS.items():
            name = next((f"assets/models/{s}.glb" for s in [slot, *aliases]
                         if (ROOT / f"assets/models/{s}.glb").is_file()), None)
            if name is None:
                continue
            path = ROOT / name
            if path.is_symlink():
                raise ValueError("Model slots must be regular files: " + name)
            data = path.read_bytes()
            if not file_only:
                write(archive, name, data)
            if not http_only:
                # file:// cannot fetch local GLBs on many browsers. Split the
                # offline payload so unused lots need never be parsed or held.
                embedded.append(slot)
                embed_model(archive, slot, data)
        embed_index(archive, embedded)
    with ZipFile(destination) as archive:
        broken = archive.testzip()
        if broken or "index.html" not in archive.namelist():
            raise RuntimeError(f"Invalid game archive: {broken}")
    with ZipFile(destination) as archive:
        count = sum(name.endswith(".glb") for name in archive.namelist())
    print(f"{destination} ({destination.stat().st_size:,} bytes, {count} GLBs, {len(embedded)} offline copies)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--http-only", action="store_true", help="Omit duplicate offline GLB data for large uploads")
    mode.add_argument("--file-only", action="store_true", help="Keep all embedded scans, omit HTTP copies for a smaller local ZIP")
    mode.add_argument("--update-only", action="store_true", help="Build the web update from 2.1/3.0/3.1 and the compact patch from 3.2")
    mode.add_argument("--tripo", type=Path, metavar="DIRECTORY", help="Package a separate Tripo reference book")
    args = parser.parse_args()
    if args.update_only:
        package_update()
    elif args.tripo:
        package_tripo(args.tripo)
    else:
        package(args.http_only, args.file_only)
