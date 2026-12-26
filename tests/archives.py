"""Verify the distribution archives and the v2.1 → 3.0 update against the checked-in files."""

import base64
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "docs/model-manifest.json").read_text(encoding="utf-8"))
slots = json.loads((root / "src/slots.json").read_text(encoding="utf-8"))
assert len(slots) == 17 and set(manifest) == {key + ".glb" for key in slots}
media = {f"assets/video/{slug}{ext}" for slug in (
    "ending-clean-exit", "ending-on-the-hook", "ending-marked", "teaser-scales"
) for ext in (".mp4", "-poster.jpg")}
pwa = {"manifest.webmanifest", "assets/icons/apple-touch-icon.png",
       "assets/icons/icon-192.png", "assets/icons/icon-512.png"}
photos = {f"assets/clues/{path.name}" for path in (root / "assets/clues").iterdir()}
assert len(photos) == 45
for offline, suffix in [(True, ""), (False, "-web")]:
    path = root / "dist" / ("Pawnshop-Noir-Chapter-Zero-v3.0" + suffix + ".zip")
    with ZipFile(path) as archive:
        files = set(archive.namelist())
        assert len(archive.namelist()) == len(files)
        assert {n for n in files if n.startswith("assets/video/")} == media
        assert pwa <= files
        assert {n for n in files if n.startswith("assets/clues/")} == photos
        assert {"index.html", "style.css", "assets/game.min.js", "assets/model-worker.js"} <= files
        version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
        for asset in ("style.css", "assets/game.min.js"):
            assert f'./{asset}?v={version}"'.encode() in archive.read("index.html")
        assert {n for n in files if n.endswith(".glb")} == {"assets/models/" + n for n in manifest}
        assert all(n.startswith("assets/") or n in {"index.html", "style.css", "manifest.webmanifest"} for n in files)
        assert not any(".." in Path(n).parts for n in files)
        assert len([n for n in files if n.endswith(("LICENSE.txt", "OFL.txt"))]) == 6
        embedded = json.loads(archive.read("assets/offline-models.js").split(b"=", 1)[1])
        assert embedded == (list(slots) if offline else [])
        assert {n for n in files if n.startswith("assets/offline/")} == {
            f"assets/offline/{s}.js" for s in embedded}
        for name in files:
            if name.endswith("/") or name.startswith(("assets/offline/", "assets/offline-models.js")):
                continue
            data = archive.read(name)
            assert (root / name).read_bytes() == data
            if not name.endswith(".glb"):
                continue
            expected = manifest[Path(name).name]["web"]
            assert expected["sha256"] == hashlib.sha256(data).hexdigest() and expected["bytes"] == len(data)
            if offline:
                script = archive.read("assets/offline/" + Path(name).stem + ".js")
                prefix = b'document.currentScript.modelBytes="'
                assert script.startswith(prefix) and script.endswith(b'"\n')
                assert base64.b64decode(script[len(prefix):-2], validate=True) == data
        print(path.name, len(files), "entries", hashlib.sha256(path.read_bytes()).hexdigest())

update = root / "dist/Pawnshop-Noir-v3.0-update.zip"
with ZipFile(update) as patch:
    assert len(patch.namelist()) == len(set(patch.namelist()))
    assert set(patch.namelist()) == media | pwa | photos | {"assets/game.min.js", "index.html", "style.css"}
    for name in patch.namelist():
        assert patch.read(name) == (root / name).read_bytes()
    print(update.name, len(patch.namelist()), "entries", hashlib.sha256(update.read_bytes()).hexdigest())
