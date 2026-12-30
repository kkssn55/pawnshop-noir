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

before, after = map(Path, sys.argv[1:])
a, b = (json.loads((p / "till.json").read_text()) for p in [before, after])
assert not a["errors"] and not a["warnings"]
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
    if shot in ("approach", "cash", "leave"):
        assert delta > absolute.size / 20
    if shot in ('safe', 'lock'):
        assert delta > absolute.size / 30
    if not any(view['visible'][:2]) or shot in ('telephone', 'receiver'):
        assert delta == 0
    records.append(dict(shot=shot, submitted=view["triangles"], pixels=absolute.size,
                        changed=delta, mean=float(absolute.mean())))
with (after / "till.csv").open("w", encoding="utf-8-sig", newline="") as report:
    writer = csv.DictWriter(report, fieldnames=list(records[0]))
    writer.writeheader()
    writer.writerows(records)
