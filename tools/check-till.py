"""Compare the new print and brass finish on the same Tripo props.

The timeline samples use the same motion clock for both builds. A changing
caption or an animation in a different phase would contaminate the test.
"""

import csv
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image

contact = sys.argv[1] == "--contact"
before, after = map(Path, sys.argv[2:] if contact else sys.argv[1:])
a, b = (json.loads((p / "till.json").read_text()) for p in [before, after])
assert not a["errors"] and not a["warnings"]
if contact:
    assert not b["errors"] and not b["warnings"]
    assert a["setup"]["cast"] == 0 and b["setup"]["cast"] == 192 * 192 * 2
    for key in ("streams", "size", "plate"):
        assert a["setup"][key] == b["setup"][key], key
    assert a["frames"].keys() == b["frames"].keys()
    for name, view in a["frames"].items():
        other = b["frames"][name]
        for key in ("error", "eye", "lens", "visible", "collect", "triangles", "calls"):
            assert view[key] == other[key], (name, key)
        for i, (old, new) in enumerate(zip(view["prop"], other["prop"], strict=True)):
            # Only the vertical translation of the banknotes and shop key
            # may change, including on the moving rail between inserts.
            different = [k for k, (x, y) in enumerate(zip(old, new, strict=True)) if x != y]
            assert different == ([13] if i in (0, 3) else []), (name, i, different)
        assert len(other["contact"]) == 2
else:
    assert a == b, "Object and camera transforms must match"
records = []
for shot, view in a["frames"].items():
    values = []
    for p in (before, after):
        with Image.open(p / (shot + ".png")) as im:
            assert list(im.size) == a["setup"]["size"]
            values.append(np.asarray(im.convert("RGB"), dtype=np.int16))
    absolute = np.max(np.abs(values[0] - values[1]), axis=2)
    delta = int(np.count_nonzero(absolute))
    print(shot, view["triangles"], delta, flush=True)
    if contact:
        if shot in ("at-rest", "hold", "cash"):
            assert delta > absolute.size / 50
        if not view["visible"][0] and not view["visible"][3]:
            assert delta == 0
    else:
        if shot in ("approach", "cash", "leave"):
            assert delta > absolute.size / 20
        if shot in ("safe", "lock"):
            assert delta > absolute.size / 30
        if not any(view['visible'][:2]) or shot in ('telephone', 'receiver'):
            assert delta == 0
    records.append(dict(shot=shot, submitted=view["triangles"], pixels=absolute.size,
                        changed=delta, mean=float(absolute.mean())))
with (after / "till.csv").open("w", encoding="utf-8-sig", newline="") as report:
    writer = csv.DictWriter(report, fieldnames=list(records[0]))
    writer.writeheader()
    writer.writerows(records)
