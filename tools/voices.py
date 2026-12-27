"""Install an English-only recording session and check the complete release inventory."""

import argparse
import csv
import hashlib
import io
import json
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
BASE = 690
TOTAL = 726
MASTERS = {BASE: "d5a78da21604e37f", TOTAL: "ed197b012741a9e7"}
# The pickup CSV also assigns a specific voice to each actor.
PICKUP_SCRIPT = "bb85a493ab8aacc153931b4dcc09cfeb5a4fb3e2314e843496bbff8bec1da52a"
PICKUP_CSV = "pawnshop_noir_pickup_candidates.csv"
IDS = [f"pn{n:04}" for n in range(1, TOTAL + 1)]
TRACKS = [f"assets/voice/en/{key}_en.mp3" for key in IDS]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def signature(speaker, text):
    """Same 32-bit FNV-1a label as src/voice/lines.js. Not an integrity check."""
    value = 2166136261
    for char in speaker + "|" + " ".join(text.split()):
        value = ((value ^ ord(char)) * 16777619) & 0xffffffff
    return value


def sheet(data, pickups=False):
    columns = ("id", "speaker", "context", "ko", "en") + (("voice",) if pickups else ())
    rows = sorted(({k: r[k] for k in columns} for r in data), key=lambda r: r["id"])
    ids = IDS[BASE:] if pickups else IDS[:BASE]
    if [r["id"] for r in rows] != ids:
        raise ValueError(f"Expected {ids[0]}–{ids[-1]} exactly once")
    expected = PICKUP_SCRIPT if pickups else SCRIPT
    if digest(json.dumps(rows, sort_keys=True, ensure_ascii=False).encode()) != expected:
        raise ValueError("Speaker, voice, context or subtitle changed. Review the cue sheet before installing.")
    return rows


def render(rows, revision):
    if len(rows) not in MASTERS or revision != MASTERS[len(rows)]:
        raise ValueError("The audio differs from the approved English v2. Do not mix sessions.")
    # Index by take number to avoid shipping a second copy of the entire story.
    keys = [signature(r["speaker"], r["en"]) for r in rows]
    if len(keys) != len(set(keys)):
        raise ValueError("Two different takes share a cue key")
    return PREFIX + json.dumps({"revision": revision, "keys": keys}, separators=(",", ":")) + "\n"


def revision(files):
    return digest(b"".join(hashlib.sha256(p.read_bytes()).digest() for p in files))[:16]


def installed():
    """Require a complete, verified session before packaging its English files."""
    js = PACK.read_text(encoding="utf-8")
    if not AUDIO.exists() and json.loads(js.removeprefix(PREFIX))["revision"] is None:
        return []
    data = json.loads((AUDIO / "dialogue.json").read_text(encoding="utf-8"))
    rows = sheet(data[:BASE])
    if len(data) > BASE:
        rows.extend(sheet(data[BASE:], pickups=True))
    tracks = TRACKS[:len(rows)]
    files = [ROOT / name for name in tracks]
    if set(files) != set(AUDIO.rglob("*.mp3")) or any(p.is_symlink() for p in files):
        raise ValueError(f"Expected exactly {len(tracks)} English clips in assets/voice")
    if render(rows, revision(files)) != js:
        raise ValueError("Installed audio and cue index differ. Reinstall from the English ZIP.")
    return tracks


def read_pack(path, folder, pickups=False):
    # Never extract paths supplied by the ZIP or execute its documents.
    tracks = TRACKS[BASE:] if pickups else TRACKS[:BASE]
    with ZipFile(path) as z:
        entries = z.infolist()
        if len(entries) > 2000 or sum(p.file_size for p in entries) > 200_000_000:
            raise ValueError("Unexpected pack size")
        selected = {}
        for info in entries:
            name = Path(info.filename).name
            if name in ("dialogue.json", "dialogue.csv", PICKUP_CSV) or name.lower().endswith(".mp3"):
                if name in selected or info.file_size > 2_000_000:
                    raise ValueError("Duplicate or oversized entry " + name)
                selected[name] = info
        if {s for s in selected if s.lower().endswith(".mp3")} != {Path(p).name for p in tracks}:
            raise ValueError("Missing or unexpected English take")

        def csv_rows(name):
            return csv.DictReader(io.StringIO(z.read(selected[name]).decode("utf-8-sig")))

        if pickups:
            data = list(csv_rows(PICKUP_CSV))
            for row in data:
                row["id"] = row.pop("proposed_id")
            rows = sheet(data, pickups=True)
        else:
            rows = sheet(json.loads(z.read(selected["dialogue.json"])))
            if "dialogue.csv" in selected and rows != sheet(csv_rows("dialogue.csv")):
                raise ValueError("CSV and JSON disagree")
        for track in tracks:
            name = Path(track).name
            data = z.read(selected[name])
            if len(data) < 512 or not (data.startswith(b"ID3") or data[0] == 255 and data[1] & 224 == 224):
                raise ValueError("Invalid MP3 " + name)
            (folder / "en" / name).write_bytes(data)
        return rows


def install(path, pickups=None):
    # Verify both sessions before replacing any local recording or the index.
    with TemporaryDirectory(dir=ASSETS) as temp:
        temp = Path(temp)
        folder = temp / "voice"
        (folder / "en").mkdir(parents=True)
        rows = read_pack(path, folder)
        if pickups:
            rows.extend(read_pack(pickups, folder, pickups=True))
        tracks = TRACKS[:len(rows)]
        files = [folder / "en" / Path(track).name for track in tracks]
        (folder / "dialogue.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        index = temp / "voice.js"
        index.write_text(render(rows, revision(files)), encoding="utf-8")
        if AUDIO.exists():
            if not pickups and any((ROOT / n).exists() for n in TRACKS[BASE:]):
                raise ValueError("Pickups are installed. Supply both English ZIPs to avoid losing them.")
            allowed = {ROOT / n for n in tracks} | {AUDIO / "dialogue.json", AUDIO / "en"}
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
    parser.add_argument("pickups", nargs="?", type=Path, help="Additional English pn0691–pn0726 ZIP")
    args = parser.parse_args()
    try:
        if args.pack:
            install(args.pack, args.pickups)
        inventory = installed()
    except (BadZipFile, OSError, ValueError, KeyError) as error:
        parser.error(f"Cannot use this voice pack. {error}")
    print(f"{len(inventory)} English takes, {sum((ROOT / n).stat().st_size for n in inventory):,} bytes")
