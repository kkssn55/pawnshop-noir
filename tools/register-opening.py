"""Cross-check captured first-person views against independent renders.

Use after check-frames.py and tests/opening-references.mjs. We do not smooth
angles, assume monotonic motion or choose candidates by timestamp. This is
an image-retrieval check, not output from a physical monitor or GPU counter.
"""
import csv
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

root = Path(sys.argv[1])
signature = Path(sys.argv[2]) if len(sys.argv) > 2 else root / "references"
info = json.loads((signature / "poses.json").read_text())
source = json.loads((root / "trace.json").read_text())
trace = source["frames"]
poses = info["report"]
canvas = tuple(info["source"]["signature"])
with (root / "check-frames.csv").open(encoding="utf-8-sig") as stream:
    timeline = list(csv.DictReader(stream))
# Include the still at both ends in case compositor and script clocks disagree.
seq = [i for i, r in enumerate(timeline) if r["take"] == "pn0626"]
assert seq and poses and info["errors"] == []
first, last = max(0, seq[0] - 1), min(len(timeline), seq[-1] + 2)
frames = timeline[first:last]
assert all(p["time"] == trace[p["n"]]["time"] for p in poses)


def signature_vector(path):
    with Image.open(path) as original:
        img = original.convert("L").resize(canvas, Image.Resampling.LANCZOS)
    # Crop off subtitles and both animated letterbox bars. Keep independent
    # left/right regions so a bright window cannot dominate the entire score.
    w, h = canvas
    # The shop title overlays the left side. Score a second fixed patch
    # on the right on *all* frames. Never replace the primary result.
    patch = np.asarray(img.crop((round(.567 * w), round(.21 * h),
                                 round(.931 * w), round(.73 * h))), dtype=np.float32)
    patch = patch.ravel() - patch.mean()
    patch /= max(.001, np.linalg.norm(patch))
    img = img.crop((16, int(h * .19), w - 16, int(h * .71)))
    smooth = img.filter(ImageFilter.GaussianBlur(1))
    broad = img.filter(ImageFilter.GaussianBlur(4))
    y = np.asarray(smooth, dtype=np.float32)
    e = y - np.asarray(broad, dtype=np.float32)
    parts = []
    for band in (y, e):
        for half in np.array_split(band, 2, axis=1):
            x = half.ravel() - half.mean()
            parts.append(x / max(.001, np.linalg.norm(x)))
    return np.concatenate(parts) * .5, patch


def direction(idx):
    p = np.array(trace[idx]["view"], dtype=float)
    d = p[3:6] - p[:3]
    return d / np.linalg.norm(d)


def angle(a, b):
    return round(math.degrees(math.acos(np.clip(direction(a) @ direction(b), -1, 1))), 5)


captured, right = map(np.stack, zip(*(signature_vector(root / "raw" / r["image"]) for r in frames)))
reference, compare = map(np.stack, zip(*(signature_vector(signature / p["file"]) for p in poses)))
patches = right @ compare.T
secondary = np.argsort(-patches, axis=1, kind="stable")
corr = captured @ reference.T
best = np.argsort(-corr, axis=1, kind="stable")
observed, supporting = [], []
previous = None
for i, frame in enumerate(frames):
    j, alt = best[i, :2]
    r = poses[j]["n"]
    delta = angle(previous, r) if previous is not None else 0
    view = int(frame["submission"])
    confidence = float(corr[i, j])
    gap = float(confidence - corr[i, alt])
    hit, other = secondary[i, :2]
    face = float(patches[i, hit])
    gap2 = float(face - patches[i, other])
    confirmed = hit == j and face >= .9 and gap2 >= .07
    observed.append(dict(frame=int(frame["i"]), image=frame["image"], sec=frame["sec"],
                         section=frame["section"], time_match=view, image_match=r,
                         score=round(confidence, 5), advantage=round(gap, 5),
                         patch=poses[hit]["n"], patch_score=round(face, 5), patch_lead=round(gap2, 5),
                         region_support=int(confirmed),
                         second=poses[alt]["n"], time_angle=float(frame["eye_deg"]),
                         image_angle=delta, reliable=int(confidence >= .85 and gap >= .015)))
    previous = r

for j, pose in enumerate(poses):
    i = int(np.argmax(corr[:, j]))
    winning = [v for v in observed if v["image_match"] == pose["n"]]
    supporting.append(dict(submission=pose["n"], shot=trace[pose["n"]]["shot"],
                           seconds=pose["time"], venue=pose["venue"], nearest=int(frames[i]["i"]),
                           score=round(float(corr[i, j]), 5), matches=len(winning),
                           confident=sum(x["reliable"] for x in winning),
                           region_support=sum(x["region_support"] for x in winning)))

for filename, table in (("image-matches", observed), ("image-coverage", supporting)):
    with (root / (filename + ".csv")).open("w", encoding="utf-8-sig", newline="") as stream:
        out = csv.DictWriter(stream, fieldnames=table[0].keys())
        out.writeheader()
        out.writerows(table)

sections = {}
for name in ("title-to-alley", "open-door", "follow-through", "telephone", "ledger", "meet"):
    pairs = [(a, b) for a, b in zip(observed, observed[1:]) if b["section"] == name]
    high = [b for a, b in pairs if a["reliable"] and b["reliable"]]
    jump = [b for a, b in pairs if b["time_angle"] > 7]
    sections[name] = dict(count=len(pairs), confident=len(high),
                          time_peak=max((b["time_angle"] for _, b in pairs), default=None),
                          confident_peak=max((b["image_angle"] for b in high), default=None),
                          large_time=len(jump),
                          large_confident=sum(b["image_angle"] > 7 for b in high),
                          resolved=sum(b["time_angle"] > 7 and b["image_angle"] <= 7 for b in high))
summary = dict(poses=len(poses), frames=len(observed),
               high_confidence=sum(v["reliable"] for v in observed),
               supported=sum(v["matches"] > 0 for v in supporting),
               confidently_supported=sum(v["confident"] > 0 for v in supporting),
               including_right=sum(bool(v["confident"] or v["region_support"]) for v in supporting),
               sections=sections, candidates=[r for r in observed if r["time_angle"] > 7 or r["image_angle"] > 7])
(root / "image-coverage.json").write_text(json.dumps(summary, indent=2) + "\n")
print({k: v for k, v in summary.items() if type(v) is int})
for k, d in sections.items():
    print(k, d["confident"], "/", d["count"], d["time_peak"], d["confident_peak"],
          "over 7 degrees", d["large_time"], d["large_confident"])
