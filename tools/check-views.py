"""Measure artist and Draco gallery renders at identical lens settings.
Run after tests/master-views.mjs. Never align or resample either frame.
"""
import csv
import hashlib
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image


def load(folder):
    record = json.loads((folder / "views.json").read_text())
    assert not record["errors"] and len(record["report"]) == 64
    assert len({entry["slot"] for entry in record["report"]}) == 51
    return record["report"]


def compare(root, a, b):
    file = a["file"]
    for key in ("slot", "view", "file", "triangles", "maps", "normalAxes", "raster", "angles",
                "exposure", "antialias", "projection"):
        assert a[key] == b[key], (file, key, a[key], b[key])
    # Any difference in the automatic framing (measured bounds of each
    # version) stays in the result. Do not fit the second image to the first.
    drift = np.max(np.abs(np.array(a["object"]) - np.array(b["object"])))
    paths = [root / mode / file for mode in ("artist", "master")]
    pixels = []
    for path in paths:
        with Image.open(path) as im:
            assert list(im.size) == a["raster"]
            pixels.append(np.asarray(im.convert("RGBA"), dtype=np.int16))
    left, right = pixels
    x, y = [p[:, :, 3] >= 128 for p in pixels]
    intersection = int(np.count_nonzero(x & y))
    union = int(np.count_nonzero(x | y))
    assert intersection > 1000, (file, intersection, union)
    region = (left[:, :, 3] == 255) & (right[:, :, 3] == 255)
    delta = np.abs(left[region, :3] - right[region, :3])
    assert len(delta) > 1000
    peak = np.max(delta, axis=1)
    # GPU readbacks are exact integers. All channels count, including
    # one-code differences. No alignment, padding or transparent black.
    return dict(slot=a["slot"], view=a["view"], file=file, triangles=a["triangles"],
                resolution="x".join(map(str, a["raster"])), opaque=len(delta),
                mean_abs_rgb=round(float(delta.mean()), 6),
                same_rgb=int((peak == 0).sum()), over_10=int((peak > 10).sum()),
                p99_peak=int(np.percentile(peak, 99, method="higher")),
                peak=int(peak.max()), shape_union=union, shape_xor=union-intersection,
                shape_iou=round(intersection / union, 8), transform_delta=float(drift),
                normal_axes=";".join(a["normalAxes"]),
                artist_png=hashlib.sha256(paths[0].read_bytes()).hexdigest(),
                master_png=hashlib.sha256(paths[1].read_bytes()).hexdigest())


def main(root):
    ledger = json.loads((Path(__file__).resolve().parents[1] / "docs/masters.json").read_text())
    pairs = []
    for a, b in zip(load(root / "artist"), load(root / "master"), strict=True):
        source = ledger[a["slot"] + ".glb"]
        for side, record in [("artist", a), ("master", b)]:
            assert source[side]["sha256"] == record["sha256"]
            assert source["geometry"]["triangles"] == record["triangles"]
        pairs.append(compare(root, a, b))
    with (root / "views.csv").open("w", encoding="utf-8-sig", newline="") as out:
        writer = csv.DictWriter(out, fieldnames=list(pairs[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(pairs)
    print(len(pairs), "views", sum(p["opaque"] for p in pairs), "opaque pixels",
          sum(p["same_rgb"] for p in pairs), "identical", sum(p["over_10"] for p in pairs), "over 10")
    print("min shape IoU", min((p["shape_iou"], p["file"]) for p in pairs))
    print("max mean absolute RGB", max((p["mean_abs_rgb"], p["file"]) for p in pairs))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
