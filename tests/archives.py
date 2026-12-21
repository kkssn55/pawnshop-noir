"""Verify both distribution archives against the checked-in web asset manifest."""

import base64
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "docs/model-manifest.json").read_text(encoding="utf-8"))
slots = json.loads((root / "src/slots.json").read_text(encoding="utf-8"))
assert len(slots) == 17 and set(manifest) == {key + ".glb" for key in slots}
for offline, suffix in [(True, ""), (False, "-web")]:
    path = root / "dist" / ("Pawnshop-Noir-Chapter-Zero-v2" + suffix + ".zip")
    with ZipFile(path) as archive:
        files = set(archive.namelist())
        assert len(archive.namelist()) == len(files)
        assert {"index.html", "style.css", "assets/game.min.js", "assets/model-worker.js"} <= files
        assert {n for n in files if n.endswith(".glb")} == {"assets/models/" + n for n in manifest}
        assert all(n.startswith("assets/") or n in {"index.html", "style.css"} for n in files)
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
