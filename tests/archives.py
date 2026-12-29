"""Verify both live distributions, including every lazy model and optional spoken line."""

import base64
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]


def config(name):
    return json.loads((root / name).read_text(encoding="utf-8"))


def digest(data):
    return hashlib.sha256(data).hexdigest()


def fingerprint(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


version = config("package.json")["version"]
masters = {k: v["master"] for k, v in config("docs/masters.json").items()}
slots = set(config("src/slots.json"))
scenery = set(config("src/dressing.json")) | set(config("src/salon.json"))
assert len(slots) == 17 and len(scenery) == 34
assert set(masters) == {k + ".glb" for k in slots | scenery}
retakes = root / "docs/retakes-manifest.json"
revision = version
if retakes.is_file():
    batch = config(retakes)
    assert set(batch) == {name + ".glb" for name in ("vito", "hd_safe", "hd_telephone", "cash_bundle", "hd_receipt_paw")}
    masters.update({k: v["web"] for k, v in batch.items()})
    revision = "hd-" + digest(retakes.read_bytes())[:20]

paths = {"assets/models/" + k: k[:-4] for k in masters}
distance = list((root / "assets/distance").glob("*.glb"))
assert len(distance) == 18
for file in distance:
    assert file.stem in scenery
    paths[file.relative_to(root).as_posix()] = "distance_" + file.stem

voice = json.loads((root / "assets/voice.js").read_text(encoding="utf-8").split("=", 1)[1])
plan = config("src/voice/key-scenes.json")
assert len(voice["keys"]) == 726 and voice["revision"] in (None, plan["revision"])
ids = [take for group in plan["scenes"].values() for take in group]
assert len(set(ids)) == len(ids) == 94
tracks = {f"assets/voice/en/{take}_en.mp3" for take in ids} if voice["revision"] else set()
static = {
    "manifest.webmanifest", "assets/icons/icon-192.png", "assets/icons/icon-512.png",
    "assets/icons/apple-touch-icon.png", "assets/voice.js", "assets/game.min.js",
    "index.html", "style.css", "assets/model-worker.js", "assets/emblem.svg",
    "assets/Three-LICENSE.txt", "assets/Draco-LICENSE.txt", "assets/Meshoptimizer-LICENSE.txt", "assets/fflate-LICENSE.txt",
    *(f"assets/fonts/{face}{suffix}" for face in ("Cinzel", "NotoSansKR", "NotoSerifKR")
      for suffix in (".woff2", "-OFL.txt")),
} | tracks
index = "assets/offline-models.js"
for offline, suffix in [(True, ""), (False, "-web")]:
    path = root / "dist" / f"Pawnshop-Noir-Chapter-Zero-v{version}{suffix}.zip"
    with ZipFile(path) as archive:
        files = set(archive.namelist())
        assert len(files) == len(archive.namelist())
        assets = {f"assets/offline/{key}.js" for key in paths.values()} if offline else set(paths)
        assert files == static | assets | {index}, files ^ (static | assets | {index})
        assert not any(name.endswith((".mp4", ".webm", ".webp", ".jpg")) for name in files)
        assert b"<video" not in archive.read("index.html")
        embedded = json.loads(archive.read(index).decode().removeprefix("globalThis.PawnshopModels = "))
        assert len(embedded) == len(set(embedded))
        assert set(embedded) == (set(paths.values()) if offline else set())
        for name in static:
            data = (root / name).read_bytes()
            if name in ("index.html", "style.css"):
                data = data.replace(f"?v={version}".encode(), f"?v={revision}".encode())
            assert archive.read(name) == data, name
        for name, key in paths.items():
            if offline:
                script = archive.read("assets/offline/" + key + ".js")
                prefix = b'document.currentScript.modelBytes="'
                assert script.startswith(prefix) and script.endswith(b'"\n')
                data = base64.b64decode(script[len(prefix):-2], validate=True)
            else:
                data = archive.read(name)
            assert data[:4] == b"glTF" and int.from_bytes(data[8:12], "little") == len(data), name
            assert digest(data) == fingerprint(root / name), name
            if name.startswith("assets/models/"):
                expected = masters[Path(name).name]
                assert expected["sha256"] == digest(data) and expected["bytes"] == len(data), name
        print(path.name, len(files), "files", len(assets), "models", len(tracks), "lines", fingerprint(path))

update = root / "dist" / f"Pawnshop-Noir-v{version}-update.zip"
if update.exists():
    assert fingerprint(update) == fingerprint(path), "Updates must carry the full web distribution"
