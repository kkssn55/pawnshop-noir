"""Verify the distributions and the web updates from v2.1, v3.0, v3.1, v3.2, v3.3.x, v4.0, v4.1.x and v4.2.x against the checked-in files."""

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
salon = json.loads((root / "src/salon.json").read_text(encoding="utf-8"))
salon_scans = json.loads((root / "docs/salon-manifest.json").read_text(encoding="utf-8"))
assert len(salon) == 6 and set(salon_scans) == {key + ".glb" for key in salon}
assert not dressing.keys() & salon.keys()
dressing.update(salon)
extra.update(salon_scans)
assert not manifest.keys() & extra.keys()
slots.update(dressing)
manifest.update(extra)
retakes = root / "docs/retakes-manifest.json"
if retakes.is_file():
    batch = json.loads(retakes.read_text(encoding="utf-8"))
    assert set(batch) == {name + ".glb" for name in ("vito", "hd_safe", "hd_telephone", "cash_bundle", "hd_receipt_paw")}
    manifest.update(batch)
    for slot in ("cash_bundle", "hd_receipt_paw"):
        slots[slot] = []
        extra[slot + ".glb"] = batch[slot + ".glb"]
app = {"manifest.webmanifest", "assets/icons/icon-192.png", "assets/icons/icon-512.png",
       "assets/icons/apple-touch-icon.png", "assets/lobby.webp", "assets/lobby-tall.webp", "assets/counter.webp"}
plates = {f"assets/night-{name}.webp" for name in ("luca", "mara", "phone", "duel")}
app.update(plates)
subjects = ("luca", "mara") if retakes.is_file() else ("luca", "mara", "vito")
app.update(f"assets/actors/{name}{suffix}.webp" for name in subjects for suffix in ("", "-wait", "-lie", "-caught", "-wait-uv", "-lie-uv", "-caught-uv"))
app.update(f"assets/present/{name}.webp" for name in ("watch", "lighter", "camera", "jewel_box", "dagger", "perfume", "chalice", "ring", "mask"))
if not retakes.is_file():
    app.update(f"assets/plates-hd/{i}{light}.webp" for i in range(3) for light in ("", "-uv"))
app.update(f"assets/plates/{index}{light}.webp" for index in range(3) for light in ("", "-uv"))
app.update(f"assets/detail/{name}.js" for name in ("luca", "mara", "watch", "lighter", "camera",
           "jewel_box", "dagger", "perfume", "chalice", "ring", "mask"))
app.add("assets/voice.js")
app.add("assets/fflate-LICENSE.txt")
footage = json.loads((root / 'src/direction/footage.json').read_text(encoding="utf-8"))
inserts = {f'assets/cuts/{k}.{ext}' for k in footage for ext in ['mp4', 'webp']}
app.update(inserts)
version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
revision = "hd-" + hashlib.sha256(retakes.read_bytes()).hexdigest()[:20] if retakes.is_file() else version


def expected_file(name):
    data = (root / name).read_bytes()
    if name in ("index.html", "style.css"):
        return data.replace(f"?v={version}".encode(), f"?v={revision}".encode())
    return data


voice = json.loads((root / "assets/voice.js").read_text(encoding="utf-8").split("=", 1)[1])
plan = json.loads((root / "src/voice/key-scenes.json").read_text(encoding="utf-8"))
assert len(voice["keys"]) == 726
assert voice["revision"] in (None, plan["revision"])
ids = [take for group in plan["scenes"].values() for take in group]
assert len(set(ids)) == len(ids) == 94
tracks = {f"assets/voice/en/{take}_en.mp3" for take in ids} if voice["revision"] else set()
app.update(tracks)
media = {f"assets/video/{slug}{ext}" for slug in (
    "ending-clean-exit", "ending-on-the-hook", "ending-marked", "ending-arrested", "ending-silenced"
) for ext in (".mp4", "-poster.jpg")}
for offline, suffix in [(True, ""), (False, "-web")]:
    path = root / "dist" / f"Pawnshop-Noir-Chapter-Zero-v{version}{suffix}.zip"
    with ZipFile(path) as archive:
        files = set(archive.namelist())
        assert len(archive.namelist()) == len(files)
        assert [entry.filename for entry in archive.infolist() if entry.is_dir()] == ["assets/models/"]
        assert {n for n in files if n.startswith("assets/video/")} == media
        assert {n for n in files if n.startswith("assets/voice/") or n.endswith(".mp3")} == tracks
        assert {"index.html", "style.css", "assets/game.min.js", "assets/model-worker.js"} <= files
        for asset in ("style.css", "assets/voice.js", "assets/game.min.js"):
            assert f'./{asset}?v={revision}"'.encode() in archive.read("index.html")
        for name in plates:
            assert f"./{name}?v={revision}".encode() in archive.read("style.css")
            data = archive.read(name)
            assert data[:4] == b"RIFF" and data[8:12] == b"WEBP"
        assert not any("teaser" in n or "swindler" in n for n in files)
        for name in ("index.html", "style.css", "assets/game.min.js"):
            assert b"teaser-scales" not in archive.read(name)
            assert b"Scales of the Swindler" not in archive.read(name)
        assert {n for n in files if n.endswith(".glb")} == {"assets/models/" + n for n in manifest}
        assert all(n.startswith("assets/") or n in {"index.html", "style.css", "manifest.webmanifest"} for n in files)
        assert {n for n in files if n.startswith("assets/cuts/")} == inserts
        for name, seconds in footage.items():
            still = archive.read(f"assets/cuts/{name}.webp")
            assert still[:4] == b"RIFF" and still[8:12] == b"WEBP"
            clip = archive.read(f"assets/cuts/{name}.mp4")
            # Our fast-start H.264 exports have one silent picture track.
            # Reject an audition mix or a low-frame-rate storyboard.
            header = clip[:clip.index(b"mdat")]
            assert clip[4:8] == b"ftyp" and b"moov" in header
            assert b"vide" in header and b"avc1" in header and b"soun" not in header
            count = header.index(b"stsz") + 12
            assert int.from_bytes(header[count:count+4], "big") == 24 * seconds, name
        assert app <= files
        assert "assets/motion.js" not in files
        assert {n for n in files if n.startswith("assets/night-")} == plates
        assert not any(".." in Path(n).parts for n in files)
        assert {n for n in files if n.endswith(("LICENSE.txt", "OFL.txt"))} == {
            "assets/Three-LICENSE.txt", "assets/Draco-LICENSE.txt",
            "assets/Meshoptimizer-LICENSE.txt", "assets/fflate-LICENSE.txt",
            "assets/fonts/Cinzel-OFL.txt", "assets/fonts/NotoSansKR-OFL.txt",
            "assets/fonts/NotoSerifKR-OFL.txt",
        }
        embedded = json.loads(archive.read("assets/offline-models.js").split(b"=", 1)[1])
        assert embedded == (list(slots) if offline else [])
        assert {n for n in files if n.startswith("assets/offline/")} == {
            f"assets/offline/{s}.js" for s in embedded}
        for name in files:
            if name.endswith("/") or name.startswith(("assets/offline/", "assets/offline-models.js")):
                continue
            data = archive.read(name)
            assert expected_file(name) == data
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

update = root / f"dist/Pawnshop-Noir-v{version}-update.zip"
with ZipFile(update) as patch:
    additions = app | media | {"assets/models/" + n for n in (*extra, "boss.glb", "vito.glb", "luca.glb", "mara.glb")}
    assert len(patch.namelist()) == len(additions) + 4
    assert set(patch.namelist()) == additions | {"assets/game.min.js", "assets/model-worker.js", "index.html", "style.css"}
    for name in patch.namelist():
        assert patch.read(name) == expected_file(name)
    print(update.name, len(patch.namelist()), "entries", hashlib.sha256(update.read_bytes()).hexdigest())
    # A development checkout usually has no historical archives. When
    # they are present, check the actual overlay, including unchanged files.
    for previous in ("2.1", "3.0", "3.1", "3.2", "3.3", "3.3.2", "4.0", "4.1", "4.1.1", "4.1.2", "4.1.4", "4.2.0", "4.2.1", "4.2.2"):
        baseline = root / "dist" / f"Pawnshop-Noir-Chapter-Zero-v{previous}-web.zip"
        if not baseline.exists():
            continue
        with ZipFile(baseline) as old, ZipFile(root / f"dist/Pawnshop-Noir-Chapter-Zero-v{version}-web.zip") as web:
            for name in web.namelist():
                source = patch if name in patch.namelist() else old
                assert source.read(name) == web.read(name), (previous, name)
            print(f"v{previous} + update matches all {len(web.namelist())} web ZIP entries")
