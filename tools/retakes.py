"""Stage the five Tripo retakes outside the game. Never overwrite an artist's GLB."""

import argparse
import hashlib
import json
import os
from functools import lru_cache
from pathlib import Path, PurePosixPath
import shutil
import struct
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / "tools/retake-slots.json").read_text(encoding="utf-8"))
SLOTS = {name: (slot, shots) for name, (slot, _, _, shots) in CONFIG["models"].items()}
# Tripo node identities survive texture recompression and Draco repacking.
PREVIOUS = set(CONFIG["retired"])


@lru_cache(maxsize=1)
def stock_nodes():
    """A different old model is still a mismatch, even if the filename fits."""
    ids = set(PREVIOUS)
    for path in (ROOT / "assets/models").glob("*.glb"):
        with path.open("rb") as source:
            header = source.read(20)
            if header[:4] != b"glTF":
                continue
            meta = json.loads(source.read(struct.unpack_from("<I", header, 12)[0]))
        for node in meta.get("nodes", []):
            name = node.get("name", "")
            if "mesh" in node and name.startswith("tripo_node_"):
                ids.add(name[11:19])
    return ids


def check_delivery(name, data, report):
    """Check the actual web PBR channels and index count against the intake."""
    length = struct.unpack_from("<I", data, 12)[0]
    meta = json.loads(data[20:20 + length])
    base = 28 + length
    p = meta["meshes"][0]["primitives"][0]
    material = meta["materials"][p["material"]]
    pbr = material["pbrMetallicRoughness"]
    hashes = []
    for channel in (pbr["baseColorTexture"], material["normalTexture"], pbr["metallicRoughnessTexture"]):
        image = meta["images"][meta["textures"][channel["index"]]["source"]]
        view = meta["bufferViews"][image["bufferView"]]
        start = base + view.get("byteOffset", 0)
        hashes.append(hashlib.sha256(memoryview(data)[start:start + view["byteLength"]]).hexdigest())
    if hashes != report.get("imageDigests"):
        raise ValueError(f"Retake changed source textures in {name}")
    count = meta["accessors"][p["indices"]]["count"]
    if (count != 3 * report["sourceTriangles"] or report["error"] != 0
            or report["sourceTriangles"] != report["triangles"]
            or report["sourceTriangles"] != report["draco"]["triangles"]):
        raise ValueError(f"Retake lost source faces in {name}")


def describe(path):
    total = path.stat().st_size
    with path.open("rb") as source:
        if total < 28:
            raise ValueError(f"{path.name} is not a complete binary glTF 2 file")
        magic, version, size, length, chunk = struct.unpack("<4sIII4s", source.read(20))
        if (magic, version, size, chunk) != (b"glTF", 2, total, b"JSON") or not 0 < length < size - 28:
            raise ValueError(f"{path.name} is not a complete binary glTF 2 file")
        meta = json.loads(source.read(length))
        binary, kind = struct.unpack("<I4s", source.read(8))
        if kind != b"BIN\0" or binary + source.tell() != total:
            raise ValueError(f"{path.name} has a truncated geometry buffer")
        if len(meta["buffers"]) != 1 or not 0 <= binary - meta["buffers"][0]["byteLength"] < 4:
            raise ValueError(f"{path.name} has invalid buffer lengths")
        if any("uri" in r for r in meta["buffers"] + meta.get("images", [])):
            raise ValueError(f"{path.name} needs embedded materials and geometry")
        names = [n.get("name", "") for n in meta["nodes"] if "mesh" in n]
        if len(names) != 1 or not names[0].startswith("tripo_node_"):
            raise ValueError(f"Inspect Tripo export hierarchy in {path.name}")
        if names[0][11:19] in stock_nodes():
            raise ValueError(f"{path.name} matches the previous cast or props ({names[0]})")
        if len(meta["meshes"]) != 1 or len(meta["meshes"][0]["primitives"]) != 1 or len(meta["materials"]) != 1:
            raise ValueError(f"{path.name} needs a single Tripo mesh and PBR material")
        triangles = 0
        maps = []
        base = source.tell()
        for mesh in meta["meshes"]:
            for p in mesh["primitives"]:
                indices = meta["accessors"][p["indices"]]["count"]
                if p.get("mode", 4) != 4 or indices <= 0 or indices % 3:
                    raise ValueError(f"{path.name} needs indexed triangles")
                triangles += indices // 3
                if not {"POSITION", "NORMAL", "TEXCOORD_0"} <= p["attributes"].keys():
                    raise ValueError(f"{path.name} lacks normals or UVs")
                mat = meta["materials"][p["material"]]
                pbr = mat["pbrMetallicRoughness"]
                for channel in (pbr["baseColorTexture"], mat["normalTexture"], pbr["metallicRoughnessTexture"]):
                    image = meta["images"][meta["textures"][channel["index"]]["source"]]
                    view = meta["bufferViews"][image["bufferView"]]
                    if not 0 < view["byteLength"] <= binary - view.get("byteOffset", 0):
                        raise ValueError(f"{path.name} has missing embedded PBR data")
                    source.seek(base + view.get("byteOffset", 0))
                    maps.append(hashlib.sha256(source.read(view["byteLength"])).hexdigest())
        source.seek(0)
        checksum = hashlib.sha256()
        for block in iter(lambda: source.read(1024 * 1024), b""):
            checksum.update(block)
        digest = checksum.hexdigest()
    slot, shots = SLOTS[path.name]
    return dict(node=names[0], slot=slot, shots=shots, triangles=triangles, bytes=total,
                sha256=digest, imageDigests=maps)


def intake(source, destination):
    if destination.exists():
        raise FileExistsError(f"Choose an unused output directory, got {destination}")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=destination.parent) as work:
        incoming = Path(work) / "originals"
        incoming.mkdir()
        if source.is_dir():
            for name in SLOTS:
                shutil.copyfile(source / name, incoming / name)
        else:
            with ZipFile(source) as archive:
                for info in archive.infolist():
                    path = PurePosixPath(info.filename.replace("\\", "/"))
                    if info.is_dir() or "__MACOSX" in path.parts or path.name not in SLOTS:
                        continue
                    if path.is_absolute() or ".." in path.parts or (incoming / path.name).exists():
                        raise ValueError(f"Ambiguous or unsafe scan path {info.filename}")
                    if info.file_size > 2 ** 30:
                        raise ValueError(f"Check the size of {info.filename} before extraction")
                    # Use a fixed basename only. No scripts or archive paths are extracted.
                    with archive.open(info) as src, (incoming / path.name).open("xb") as dst:
                        shutil.copyfileobj(src, dst, length=1024 * 1024)
        missing = [name for name in SLOTS if not (incoming / name).is_file()]
        if missing:
            raise ValueError("Missing scans " + ", ".join(missing))
        report = {name: describe(incoming / name) for name in SLOTS}
        if len({row["node"] for row in report.values()}) != len(SLOTS):
            raise ValueError("Multiple slots reference the same export")
        (incoming / "retakes.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        os.rename(incoming, destination)
        return report


def add_marks(raw, target, marks):
    """Copy the full-resolution source, changing only its JSON extras, never the BIN chunk."""
    with raw.open("rb") as src, target.open("xb") as out:
        length = struct.unpack("<4sIII4s", src.read(20))[3]
        meta = json.loads(src.read(length))
        node = next(n for n in meta["nodes"] if "mesh" in n)
        node.setdefault("extras", {})["noirVito"] = marks
        block = json.dumps(meta, separators=(",", ":")).encode("utf-8")
        block += b" " * (-len(block) % 4)
        total = raw.stat().st_size - length + len(block)
        out.write(struct.pack("<4sIII4s", b"glTF", 2, total, len(block), b"JSON"))
        out.write(block)
        shutil.copyfileobj(src, out, length=1024 * 1024)


def set_up_camera(source, web, destination):
    scans = json.loads((web / "manifest.json").read_text(encoding="utf-8"))
    incoming = json.loads((source / "retakes.json").read_text(encoding="utf-8"))
    if set(incoming) != set(SLOTS):
        raise ValueError("Incomplete intake")
    assets = destination / "assets"
    models = assets / "models"
    models.mkdir(parents=True)
    shutil.copyfile(ROOT / "assets/model-worker.js", assets / "model-worker.js")
    for path in (ROOT / "assets/models").glob("*.glb"):
        if path.name not in scans:
            shutil.copyfile(path, models / path.name)
    for filename, (slot, _) in SLOTS.items():
        target = models / f"{slot}.glb"
        scan = scans[target.name]
        raw = source / filename
        if scan["original"]["sha256"] != incoming[filename]["sha256"] or describe(raw) != incoming[filename]:
            raise ValueError(f"Source changed since intake for {slot}")
        if slot == "vito":
            add_marks(raw, target, scan["marks"])
        else:
            shutil.copyfile(raw, target)


def stage(source, destination):
    if destination.exists():
        raise FileExistsError(f"Choose an unused output directory, got {destination}")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=destination.parent) as temp:
        folder = Path(temp) / "batch"
        originals = folder / "originals"
        report = intake(source, originals)
        web = folder / "web"
        subprocess.run(["node", str(ROOT / "tools/optimize/retakes.mjs"), str(originals), str(web)], check=True)
        set_up_camera(originals, web, folder / "camera")
        os.rename(folder, destination)
        return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Tripo ZIP or directory")
    parser.add_argument("output", type=Path, help="New directory outside assets/")
    parser.add_argument("--stage", action="store_true", help="Build separate originals, full-resolution web and inspection directories")
    args = parser.parse_args()
    action = stage if args.stage else intake
    for filename, row in action(args.source, args.output).items():
        print(filename, row["node"], row["triangles"], "triangles", row["sha256"][:12])
