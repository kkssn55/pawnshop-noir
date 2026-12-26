"""Verify both distributions and the updates from v2.1, v3.0, v3.1, and v3.2."""

import base64
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "docs/model-manifest.json").read_text(encoding="utf-8"))
slots = json.loads((root / "src/slots.json").read_text(encoding="utf-8"))
assert len(slots) == 17 and set(manifest) == {key + ".glb" for key in slots}
dressing = json.loads((root / "src/dressing.json").read_text(encoding="utf-8"))
extra = json.loads((root / "docs/dressing-manifest.json").read_text(encoding="utf-8"))
assert len(dressing) == 28 and set(extra) == {key + ".glb" for key in dressing}
assert not manifest.keys() & extra.keys()
slots.update(dressing)
manifest.update(extra)
app = {"assets/props/swindler.png", "manifest.webmanifest", "assets/icons/icon-192.png", "assets/icons/icon-512.png",
       "assets/icons/apple-touch-icon.png", "assets/lobby.webp", "assets/lobby-tall.webp", "assets/counter.webp"}
media = {f"assets/video/{slug}{ext}" for slug in (
    "ending-clean-exit", "ending-on-the-hook", "ending-marked", "ending-ledger", "teaser-scales"
) for ext in (".mp4", "-poster.jpg")}
for offline, suffix in [(True, ""), (False, "-web")]:
    path = root / "dist" / ("Pawnshop-Noir-Chapter-Zero-v3.4" + suffix + ".zip")
    with ZipFile(path) as archive:
        files = set(archive.namelist())
        assert len(archive.namelist()) == len(files)
        assert [entry.filename for entry in archive.infolist() if entry.is_dir()] == ["assets/models/"]
        assert {n for n in files if n.startswith("assets/video/")} == media
        assert {"index.html", "style.css", "assets/game.min.js", "assets/model-worker.js"} <= files
        version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
        for asset in ("style.css", "assets/game.min.js"):
            assert f'./{asset}?v={version}"'.encode() in archive.read("index.html")
        assert {n for n in files if n.endswith(".glb")} == {"assets/models/" + n for n in manifest}
        assert all(n.startswith("assets/") or n in {"index.html", "style.css", "manifest.webmanifest"} for n in files)
        assert app <= files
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
        print(path.name, len(files) - 1, "files + 1 directory", hashlib.sha256(path.read_bytes()).hexdigest())

update = root / "dist/Pawnshop-Noir-v3.4-update.zip"
with ZipFile(update) as patch:
    additions = app | media | {"assets/models/" + n for n in extra}
    assert len(patch.namelist()) == len(additions) + 4
    assert set(patch.namelist()) == additions | {"assets/game.min.js", "assets/model-worker.js", "index.html", "style.css"}
    for name in patch.namelist():
        assert patch.read(name) == (root / name).read_bytes()
    print(update.name, len(patch.namelist()), "entries", hashlib.sha256(update.read_bytes()).hexdigest())
    # A development checkout usually has no historical archives. When
    # they are present, check the actual overlay, including unchanged files.
    for previous in ("2.1", "3.0", "3.1"):
        baseline = root / "dist" / f"Pawnshop-Noir-Chapter-Zero-v{previous}-web.zip"
        if not baseline.exists():
            continue
        with ZipFile(baseline) as old, ZipFile(root / "dist/Pawnshop-Noir-Chapter-Zero-v3.4-web.zip") as web:
            for name in web.namelist():
                source = patch if name in patch.namelist() else old
                assert source.read(name) == web.read(name), (previous, name)
            print(f"v{previous} + update matches all {len(web.namelist())} web ZIP entries")

compact = root / "dist/Pawnshop-Noir-v3.4-from-v3.2.zip"
with ZipFile(compact) as patch:
    assert sorted(patch.namelist()) == ["assets/game.min.js", "assets/model-worker.js", "assets/video/ending-ledger-poster.jpg",
                                           "assets/video/ending-ledger.mp4", "index.html", "manifest.webmanifest", "style.css"]
    for name in patch.namelist():
        assert patch.read(name) == (root / name).read_bytes()
    print(compact.name, len(patch.namelist()), "entries", hashlib.sha256(compact.read_bytes()).hexdigest())
    for suffix in ("", "-web"):
        previous = root / "dist" / f"Pawnshop-Noir-Chapter-Zero-v3.2{suffix}.zip"
        if previous.exists():
            with ZipFile(previous) as baseline, ZipFile(root / "dist" / previous.name.replace("3.2", "3.4")) as current:
                assert set(baseline.namelist()) | set(patch.namelist()) == set(current.namelist())
                for name in current.namelist():
                    source = patch if name in patch.namelist() else baseline
                    assert source.read(name) == current.read(name), name
                print(previous.name, "+ compact patch matches", len(current.namelist()), "entries")
