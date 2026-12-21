"""Create a deterministic, self-contained game archive with index.html at its root."""

import argparse
import base64
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SLOTS = ["cat_1", "cat_2", "cat_3", "item_1", "item_2", "item_3", "scale"]
FILES = [
    "index.html", "style.css", "assets/game.min.js", "assets/model-worker.js",
    "assets/rainy-district.png", "assets/emblem.svg",
    "assets/Three-LICENSE.txt", "assets/Draco-LICENSE.txt", "assets/Meshoptimizer-LICENSE.txt",
    *[f"assets/fonts/{face}.{suffix}" if suffix == "woff2" else f"assets/fonts/{face}-OFL.txt"
      for face in ("Cinzel", "NotoSansKR", "NotoSerifKR") for suffix in ("woff2", "txt")],
]


def write(archive, name, data):
    entry = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
    entry.create_system = 3
    entry.external_attr = (0o40755 if name.endswith("/") else 0o100644) << 16
    archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)


def package(http_only=False):
    DIST.mkdir(exist_ok=True)
    destination = DIST / "Pawnshop-Noir-Chapter-Zero.zip"
    embedded = {}
    with ZipFile(destination, "w") as archive:
        for name in FILES:
            write(archive, name, (ROOT / name).read_bytes())
        write(archive, "assets/models/", b"")
        for slot in SLOTS:
            name = f"assets/models/{slot}.glb"
            path = ROOT / name
            if not path.is_file():
                continue
            if path.is_symlink():
                raise ValueError("Model slots must be regular files: " + name)
            data = path.read_bytes()
            write(archive, name, data)
            if not http_only:
                embedded[slot] = base64.b64encode(data).decode("ascii")
        js = "globalThis.PawnshopModels = " + json.dumps(embedded, separators=(",", ":")) + "\n"
        write(archive, "assets/offline-models.js", js)
    with ZipFile(destination) as archive:
        broken = archive.testzip()
        if broken or "index.html" not in archive.namelist():
            raise RuntimeError(f"Invalid game archive: {broken}")
    print(f"{destination} ({destination.stat().st_size:,} bytes, {len(embedded)} embedded GLBs)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--http-only", action="store_true", help="Omit duplicate offline GLB data for large uploads")
    package(parser.parse_args().http_only)
