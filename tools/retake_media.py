"""Recover only the approved GLBs and new photographs from a local HD Studio export."""

import base64
import hashlib
import json
import os
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from retakes import ROOT, SLOTS, check_delivery, intake

DURATIONS = json.loads((ROOT / "src/direction/footage.json").read_text(encoding="utf-8"))
EXTRA = {
    "vito": ["src/arrivals/vito.webp", "src/arrivals/vito-tall.webp", "assets/night-duel.webp"],
    "hd_telephone": ["assets/night-phone.webp", *[
        f"assets/plates/{i}{suffix}.webp" for i in range(3) for suffix in ("", "-uv")
    ]],
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def pictures(slot, shots):
    return sorted([f"assets/cuts/{shot}.{ext}" for shot in shots for ext in ("webp", "mp4")] + EXTRA.get(slot, []))


def verify_pictures(root, entries):
    for slot, shots in SLOTS.values():
        paths = pictures(slot, shots)
        checks = entries[slot + ".glb"].get("pictures", {})
        if sorted(checks) != paths:
            raise ValueError(f"Incomplete shot list for {slot}")
        for name in paths:
            image = root / name
            if not image.is_file() or image.is_symlink() or digest(image.read_bytes()) != checks[name]:
                raise ValueError(f"Wrong retake image or movie {name}")


def check_report(scans, report):
    if (report["width"], report["height"], report["fps"]) != (1280, 720, 24):
        raise ValueError("Expected a 720p24 Studio shoot")
    shots = {shot for slot, names in SLOTS.values() for shot in names}
    allowed = {name for slot, names in SLOTS.values() for name in pictures(slot, names)}
    if set(report["pictures"]) != allowed or set(report["films"]) != shots or set(report["models"]) != set(SLOTS):
        raise ValueError("Incomplete shot report")
    for shot in shots:
        film = report["films"][shot]
        if (film["frames"], film["seconds"]) != (DURATIONS[shot] * 24, DURATIONS[shot]):
            raise ValueError(f"Missing frames in {shot}")
        want = {(s["slot"], s["node"]) for s in scans.values() if shot in s["shots"]}
        seen = {(s["slot"], s["node"]) for s in report["coverage"][shot]["subjects"] if s["pixels"] > 0}
        if want != seen:
            raise ValueError(f"Missing or stale subject in {shot}")
    for file, src in scans.items():
        row = report["models"][file]
        if (row["slot"], row["node"], row["sourceTriangles"], row["original"]) != (
                src["slot"], src["node"], src["triangles"], {"bytes": src["bytes"], "sha256": src["sha256"]}):
            raise ValueError(f"Original does not match {file}")
    return allowed


def read_asset(archive, name):
    info = archive.getinfo(name)
    if info.file_size > 256 * 1024 * 1024:
        raise ValueError(f"Unexpected size of {name}")
    return archive.read(info)


def save(root, name, data):
    path = root / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def unpack_edition(archive, root, scans, report):
    # Never execute or install any script, dialogue, or MP3 from the supplied
    # ZIP. The compressed arrivals are embedded in the JS as WebP data URIs.
    allowed = check_report(scans, report)
    if len(archive.namelist()) != len(set(archive.namelist())):
        raise ValueError("Duplicate path in the web ZIP")
    script = read_asset(archive, "assets/game.min.js")
    if report["version"].encode() not in script:
        raise ValueError("Web ZIP and shot report are from different sessions")
    images = {}
    for encoded in re.findall(rb"data:image/webp;base64,([0-9A-Za-z+/=]+)", script):
        image = base64.b64decode(encoded, validate=True)
        images[digest(image)] = image
    for name in allowed:
        expected = report["pictures"][name]
        data = images.get(expected) if name.startswith("src/") else read_asset(archive, name)
        if not data or digest(data) != expected:
            raise ValueError(f"Unmatched picture {name}")
        if name.endswith(".mp4"):
            if data[4:8] != b"ftyp" or len(data) != report["films"][Path(name).stem]["bytes"]:
                raise ValueError(f"Invalid take {name}")
        elif data[:4] != b"RIFF" or data[8:12] != b"WEBP":
            raise ValueError(f"Invalid still {name}")
        save(root, name, data)
    entries = {}
    for file, (slot, shots) in SLOTS.items():
        row = report["models"][file]
        name = slot + ".glb"
        data = read_asset(archive, "assets/models/" + name)
        if row["web"] != {"bytes": len(data), "sha256": digest(data)} or data[:4] != b"glTF":
            raise ValueError(f"Unmatched web model {name}")
        meta = json.loads(data[20:20 + int.from_bytes(data[12:16], "little")])
        mesh = next(n for n in meta["nodes"] if "mesh" in n)
        if mesh["name"] != row["node"] or (slot == "vito" and mesh["extras"]["noirVito"] != row["marks"]):
            raise ValueError(f"Unmatched node or actor rig in {name}")
        if row.get("imageDigests") != scans[file]["imageDigests"]:
            raise ValueError(f"Retake changed source textures in {name}")
        if row["sourceTriangles"] != row["photography"]["triangles"]:
            raise ValueError(f"Retake lost source faces in {name}")
        entry = {k: row[k] for k in (
            "web", "node", "sourceTriangles", "mapWidths", "imageDigests", "error", "photography"
        )}
        entry.update(original={"file": file, **row["original"]}, draco=row["proof"],
                     triangles=row["proof"]["triangles"],
                     pictures={n: report["pictures"][n] for n in pictures(slot, shots)})
        if slot == "vito":
            entry["marks"] = row["marks"]
        check_delivery(name, data, entry)
        save(root, "assets/models/" + name, data)
        entries[name] = entry
    verify_pictures(root, entries)
    save(root, "docs/retakes-manifest.json", (json.dumps(entries, indent=2) + "\n").encode())


def edition(source, web, report, output):
    """Build an atomic staging tree, never replace files in the user's checkout."""
    if output.exists():
        raise FileExistsError(f"Choose an unused destination, got {output}")
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output.parent) as tmp:
        scans = intake(source, Path(tmp) / "originals")
        staging = Path(tmp) / "edition"
        with ZipFile(web) as archive:
            unpack_edition(archive, staging, scans, json.loads(report.read_text(encoding="utf-8")))
        os.rename(staging, output)


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("source", "web", "report", "output"):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    edition(args.source, args.web, args.report, args.output)
    print("Verified 5 models, 9 films and 19 stills in", args.output)
