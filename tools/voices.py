"""Install an English-only recording session and check the complete release inventory."""

import argparse
import csv
import hashlib
import io
import json
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZipFile

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
AUDIO = ASSETS / "voice"
PACK = ASSETS / "voice.js"
PREFIX = "globalThis.PawnshopVoice = "
# SHA-256 of the canonical five columns in the f0bc6fe session, not of the audio.
SCRIPT = "8eced244afb1a86df044029ce974d34db8bf36e2159d5f0e493e027c70bdd5be"
# Approved English v2, ordered by id. Reject v1 even though the filenames are identical.
MASTER = "d5a78da21604e37f"
IDS = [f"pn{n:04}" for n in range(1, 691)]
TRACKS = [f"assets/voice/en/{key}_en.mp3" for key in IDS]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def signature(speaker, text):
    """Same 32-bit FNV-1a label as src/voice/lines.js. Not an integrity check."""
    value = 2166136261
    for char in speaker + "|" + " ".join(text.split()):
        value = ((value ^ ord(char)) * 16777619) & 0xffffffff
    return value


def sheet(data):
    rows = sorted(({k: r[k] for k in ("id", "speaker", "context", "ko", "en")} for r in data),
                  key=lambda r: r["id"])
    if [r["id"] for r in rows] != IDS:
        raise ValueError("Expected pn0001–pn0690 exactly once")
    if digest(json.dumps(rows, sort_keys=True, ensure_ascii=False).encode()) != SCRIPT:
        raise ValueError("Speaker, context or subtitle changed since f0bc6fe. Review the cue sheet before installing.")
    return rows


def render(rows, revision):
    if revision != MASTER:
        raise ValueError("The audio differs from the approved English v2. Do not mix sessions.")
    # Index by take number to avoid shipping a second copy of the entire story.
    keys = [signature(r["speaker"], r["en"]) for r in rows]
    if len(keys) != len(set(keys)):
        raise ValueError("Two different takes share a cue key")
    return PREFIX + json.dumps({"revision": revision, "keys": keys}, separators=(",", ":")) + "\n"


def revision(files):
    return digest(b"".join(hashlib.sha256(p.read_bytes()).digest() for p in files))[:16]


def installed():
    """Fail closed on an incomplete session. Never put unused files in a game ZIP."""
    js = PACK.read_text(encoding="utf-8")
    if not AUDIO.exists() and json.loads(js.removeprefix(PREFIX))["revision"] is None:
        return []
    files = [ROOT / name for name in TRACKS]
    if set(files) != set(AUDIO.rglob("*.mp3")) or any(p.is_symlink() for p in files):
        raise ValueError("Install 690 English clips and keep other packs outside assets/voice")
    rows = sheet(json.loads((AUDIO / "dialogue.json").read_text(encoding="utf-8")))
    if render(rows, revision(files)) != js:
        raise ValueError("Installed audio and cue index differ. Reinstall from the English ZIP.")
    return TRACKS


def install(path):
    # Never extract paths supplied by the ZIP, and never execute its documents.
    # Verify even the last take before touching an existing recording session.
    with ZipFile(path) as z, TemporaryDirectory(dir=ASSETS) as temp:
        entries = z.infolist()
        if len(entries) > 2000 or sum(p.file_size for p in entries) > 200_000_000:
            raise ValueError("Unexpected pack size")
        selected = {}
        for info in entries:
            name = Path(info.filename).name
            if name in ("dialogue.json", "dialogue.csv") or re.fullmatch(r"pn\d{4}_en\.mp3", name):
                if name in selected or info.file_size > 2_000_000:
                    raise ValueError("Duplicate or oversized entry " + name)
                selected[name] = info
        rows = sheet(json.loads(z.read(selected["dialogue.json"])))
        if "dialogue.csv" in selected:
            csv_file = io.StringIO(z.read(selected["dialogue.csv"]).decode("utf-8-sig"))
            if rows != sheet(csv.DictReader(csv_file)):
                raise ValueError("CSV and JSON disagree")
        if {s for s in selected if s.endswith(".mp3")} != {Path(p).name for p in TRACKS}:
            raise ValueError("Missing or unexpected English take")
        temp = Path(temp)
        folder = temp / "voice"
        (folder / "en").mkdir(parents=True)
        files = []
        for track in TRACKS:
            name = Path(track).name
            data = z.read(selected[name])
            if len(data) < 512 or not (data.startswith(b"ID3") or data[0] == 255 and data[1] & 224 == 224):
                raise ValueError("Invalid MP3 " + name)
            file = folder / "en" / name
            file.write_bytes(data)
            files.append(file)
        (folder / "dialogue.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        index = temp / "voice.js"
        index.write_text(render(rows, revision(files)), encoding="utf-8")
        if AUDIO.exists():
            allowed = {ROOT / n for n in TRACKS} | {AUDIO / "dialogue.json", AUDIO / "en"}
            if AUDIO.is_symlink() or any(p not in allowed or p.is_symlink() for p in AUDIO.rglob("*")):
                raise ValueError("Unexpected local files in assets/voice. Leave them untouched.")
            AUDIO.rename(temp / "previous")
        try:
            folder.rename(AUDIO)
            index.replace(PACK)
        except OSError:
            if AUDIO.exists():
                AUDIO.rename(folder)
            if (temp / "previous").exists():
                (temp / "previous").rename(AUDIO)
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pack", nargs="?", type=Path, help="English Cartesia ZIP, or omit to verify the installation")
    args = parser.parse_args()
    try:
        if args.pack:
            install(args.pack)
        inventory = installed()
    except (BadZipFile, OSError, ValueError, KeyError) as error:
        parser.error(f"Cannot use this voice pack. {error}")
    print(f"{len(inventory)} English takes, {sum((ROOT / n).stat().st_size for n in inventory):,} bytes")
