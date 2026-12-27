"""Validate and install the single English key-scene session without publishing it."""

import argparse
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZipFile

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
AUDIO = ASSETS / "voice"
PACK = ASSETS / "voice.js"
PREFIX = "globalThis.PawnshopVoice = "
PLAN = json.loads((ROOT / "src/voice/key-scenes.json").read_text(encoding="utf-8"))
IDS = sorted(key for group in PLAN["scenes"].values() for key in group)
TRACKS = [f"assets/voice/en/{key}_en.mp3" for key in IDS]
# Keep the 726 actor/line signatures for subtitle and pickup audits. The
# approved 94 share their original IDs, but use a new cast and recording set.
INDEX = "712ec5677801935b7681577477374e24af6a25fd763949b187caa8576701c2e9"
SCRIPT = "ec2bce9346a07eb6cf4b86919347b37be96efd77a5e8c22b9c0900027b510993"
FIELDS = ("id", "scene", "speaker", "voice", "context", "ko", "en", "final_seconds")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def signature(speaker, text):
    """Same 32-bit FNV-1a label as src/voice/lines.js. Not an integrity check."""
    value = 2166136261
    for char in speaker + "|" + " ".join(text.split()):
        value = ((value ^ ord(char)) * 16777619) & 0xffffffff
    return value


def index():
    js = PACK.read_text(encoding="utf-8")
    if not js.startswith(PREFIX):
        raise ValueError("Missing game dialogue index")
    data = json.loads(js[len(PREFIX):])
    if digest(json.dumps(data["keys"]).encode()) != INDEX:
        raise ValueError("Unexpected actor/line index. Use the Chapter Zero source index.")
    return data


def sheet(data, keys):
    rows = sorted(({k: r[k] for k in FIELDS} for r in data), key=lambda r: r["id"])
    if len(set(IDS)) != 94 or len(IDS) != 94 or [r["id"] for r in rows] != IDS:
        raise ValueError("Expected the 94 selected IDs once each")
    if digest(json.dumps(rows, sort_keys=True, ensure_ascii=False).encode()) != SCRIPT:
        raise ValueError("Changed dialogue, voice, timing or context in key-scenes.json")
    for row in rows:
        key = row["id"]
        if key not in PLAN["scenes"][row["scene"]] or row["voice"] != PLAN["cast"][row["speaker"]]:
            raise ValueError("Unexpected scene or voice for " + key)
        if keys[int(key[2:]) - 1] != signature(row["speaker"], row["en"]):
            raise ValueError("Recording does not match the game's subtitle index for " + key)
    return rows


def check_audio(folder):
    paths = [folder / "en" / Path(n).name for n in TRACKS]
    if folder.is_symlink() or (folder / "en").is_symlink() or any(p.is_symlink() for p in paths):
        raise ValueError("Recording paths must be ordinary files")
    if set(paths) != set(folder.rglob("*.mp3")):
        raise ValueError("Expected only 94 English key-scene MP3s")
    revision = digest(b"".join(hashlib.sha256(p.read_bytes()).digest() for p in paths))[:16]
    if revision != PLAN["revision"]:
        raise ValueError("The MP3s differ from the approved key-scene session")


def installed():
    """Return the entire release inventory, or none for a source-only build."""
    data = index()
    if not AUDIO.exists() and data["revision"] is None:
        return []
    if data["revision"] != PLAN["revision"]:
        raise ValueError("Use the 94-line session on a clean checkout")
    rows = json.loads((AUDIO / "dialogue.json").read_text(encoding="utf-8"))
    sheet(rows, data["keys"])
    check_audio(AUDIO)
    return TRACKS


def read_pack(path, folder, keys):
    # Read known members only. Metadata paths and generator inputs never
    # become filenames or executable instructions.
    with ZipFile(path) as z:
        names = {"en/" + Path(t).name for t in TRACKS} | {"key-scenes.json"}
        if len(z.infolist()) != len(names) or set(z.namelist()) != names:
            raise ValueError("Expected pawnshop-key-scenes94.zip with exactly 94 MP3s and key-scenes.json")
        if any(i.file_size > 2_000_000 for i in z.infolist()) or sum(i.file_size for i in z.infolist()) > 20_000_000:
            raise ValueError("Unexpected key-scene pack size")
        manifest = json.loads(z.read("key-scenes.json").decode("utf-8-sig"))
        rows = sheet(manifest["lines_detail"], keys)
        for name in TRACKS:
            dest = folder / "en" / Path(name).name
            dest.write_bytes(z.read("en/" + dest.name))
        check_audio(folder)
        return rows


def install(path):
    data = index()
    # Reject a mixed installation before moving any local files. Existing
    # master sessions may contain other recordings the user wants to keep.
    if AUDIO.exists():
        allowed = {ROOT / n for n in TRACKS} | {AUDIO / "dialogue.json", AUDIO / "en"}
        if AUDIO.is_symlink() or any(p not in allowed or p.is_symlink() for p in AUDIO.rglob("*")):
            raise ValueError("Keep the previous recordings outside this checkout before installing")
    with TemporaryDirectory(dir=ASSETS) as temp:
        temp = Path(temp)
        folder = temp / "voice"
        (folder / "en").mkdir(parents=True)
        rows = read_pack(path, folder, data["keys"])
        (folder / "dialogue.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        data["revision"] = PLAN["revision"]
        active = temp / "voice.js"
        active.write_text(PREFIX + json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")
        if AUDIO.exists():
            AUDIO.rename(temp / "previous")
        try:
            folder.rename(AUDIO)
            active.replace(PACK)
        except OSError:
            if AUDIO.exists():
                AUDIO.rename(folder)
            if (temp / "previous").exists():
                (temp / "previous").rename(AUDIO)
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pack", nargs="?", type=Path, help="pawnshop-key-scenes94.zip, or omit to verify the installation")
    args = parser.parse_args()
    try:
        if args.pack:
            install(args.pack)
        inventory = installed()
    except (BadZipFile, OSError, ValueError, KeyError, TypeError) as error:
        parser.error(f"Cannot use this voice pack. {error}")
    print(f"{len(inventory)} English takes, {sum((ROOT / n).stat().st_size for n in inventory):,} bytes")
