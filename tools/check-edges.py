"""Compare the actual native foreground coverage at both room resolutions.

Read the untimed EDGES=1 run of tests/room-ab.mjs. The substitute colours
are confined to that diagnostic run. They never enter the timed pictures.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

path = Path(sys.argv[1])
probe = json.loads((path / "probe.json").read_text())
assert probe["errors"] == [] and probe["warnings"] == []
assert probe["header"]["device"] == probe["header"]["full"]
result = {}


def load(tag):
    with Image.open(path / (tag + ".png")) as pic:
        assert list(pic.size) == probe["header"]["full"]
        return np.asarray(pic.convert("RGB"), dtype=np.int16)


def surround(mask):
    # 8-connected one-native-pixel neighbours. Do not wrap the edges.
    pad = np.pad(mask, 1, mode="edge")
    return np.logical_or.reduce([pad[y:y + mask.shape[0], x:x + mask.shape[1]]
                                 for x in range(3) for y in range(3)])


def data(x):
    return dict(samples=int(x.size), peak=int(x.max(initial=0)), changed=int((x > 0).sum()),
                over_ten=int((x > 10).sum()), mean=round(float(np.mean(x)), 4) if x.size else None)


for view in ("street", "portal", "phone", "luca", "counter"):
    full, half = [view + "-" + k for k in ("full", "half")]
    masks = []
    for stem in (full, half):
        difference = load(stem + "-matte1") - load(stem + "-matte0")
        # Transparent layers can attenuate a channel: retain the maximum.
        masks.append(np.max(np.abs(difference), axis=2))
    bg1, bg2 = masks
    assert all(mask.max() > 127 and mask.min() == 0 for mask in masks), view
    shift = np.abs(bg1 - bg2)
    common = (bg1 == 0) & (bg2 == 0)
    mixed = surround(common) & ~common
    inside = common & surround(~common)
    rgb = np.max(np.abs(load(full) - load(half)), axis=2)
    different = int(np.count_nonzero((bg1 == 0) ^ (bg2 == 0)))
    y, x = np.unravel_index(shift.argmax(), shift.shape)
    info = result[view] = dict(height=int(rgb.shape[0]), width=int(rgb.shape[1]),
                              independent_rgb=data(rgb[common]), inside_edge_rgb=data(rgb[inside]),
                              outer_edge_rgb=data(rgb[mixed]), background_response=data(shift),
                              changed_class=different, max_shift_xy=[int(x), int(y)] if shift[y, x] else None)
    print(view, "opaque", int(common.sum()), "RGB changes", info["independent_rgb"]["changed"],
          "interior edge", info["inside_edge_rgb"]["samples"], "class changes", different,
          "peak", shift.max(), "at", info["max_shift_xy"])
(path / "edges.json").write_text(json.dumps(result, indent=2) + "\n")
for name, view in result.items():
    assert not view["changed_class"], (name, "foreground coverage", view["changed_class"])
    assert not view["background_response"]["changed"], (name, "background contribution", view["max_shift_xy"])
    for region in ("independent_rgb", "inside_edge_rgb"):
        assert view[region]["samples"] > 0 and not view[region]["changed"], (name, region, view[region])
