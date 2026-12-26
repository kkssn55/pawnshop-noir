"""Create a deterministic, self-contained game archive with index.html at its root."""

import argparse
import base64
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SLOTS = json.loads((ROOT / "src/slots.json").read_text(encoding="utf-8"))
INTERIOR = json.loads((ROOT / "src/interior-slots.json").read_text(encoding="utf-8"))
MOVIES = json.loads((ROOT / "src/movies.json").read_text(encoding="utf-8"))
MEDIA = [f"assets/video/{slug}{ext}" for slug in dict.fromkeys(MOVIES.values()) for ext in (".mp4", "-poster.jpg")]
INTERIOR_FILES = [f"assets/interior/{slot}.glb" for slot in INTERIOR if (ROOT / f"assets/interior/{slot}.glb").is_file()]
PWA = ["manifest.webmanifest", "assets/icons/apple-touch-icon.png",
       "assets/icons/icon-192.png", "assets/icons/icon-512.png"]
FILES = [
    *MEDIA, *PWA,
    "index.html", "style.css", "assets/game.min.js", "assets/model-worker.js",
    "assets/rainy-district.png", "assets/night-shift.png", "assets/emblem.svg",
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
    """Changed runtime, home screen assets, 3D interior GLBs, films and posters."""
    DIST.mkdir(exist_ok=True)
    destination = DIST / "Pawnshop-Noir-v3.0-update.zip"
    with ZipFile(destination, "w") as archive:
        for name in ("assets/game.min.js", "index.html", "style.css", *MEDIA, *PWA, *INTERIOR_FILES):
            write(archive, name, (ROOT / name).read_bytes())
    print(f"{destination} ({destination.stat().st_size:,} bytes, requires Chapter Zero v2.1)")


def package(http_only=False):
    DIST.mkdir(exist_ok=True)
    suffix = "-web" if http_only else ""
    destination = DIST / f"Pawnshop-Noir-Chapter-Zero-v3.0{suffix}.zip"
    embedded = []
    with ZipFile(destination, "w") as archive:
        for name in FILES:
            write(archive, name, (ROOT / name).read_bytes())
        write(archive, "assets/interior/", b"")
        for name in INTERIOR_FILES:
            write(archive, name, (ROOT / name).read_bytes())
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
    print(f"{destination} ({destination.stat().st_size:,} bytes, {len(embedded)} embedded GLBs)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--http-only", action="store_true", help="Omit duplicate offline GLB data for large uploads")
    mode.add_argument("--update-only", action="store_true", help="Build the v3.0 code and video update for existing v2.1 games")
    args = parser.parse_args()
    if args.update_only:
        package_update()
    else:
        package(args.http_only)
