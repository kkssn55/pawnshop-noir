"""Check screenshots from tests/continuity.mjs or tests/record.mjs.

Usage: python3 tools/check-frames.py test-results/rail (Pillow, numpy).
Arrival frames are exact poses in a stepped run. For a real capture the
cameras are the last JS samples before the compositor timestamp. This can
differ from the visible frame when the GPU is behind. Always look at the
images around spikes; a bright lamp passing the eye is not a lighting cut.
"""

import bisect
import csv
import itertools
import json
import math
import statistics as stats
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from capture_size import capture_size, scaled

base = Path(sys.argv[1])
raw = base / "raw"
wall = (raw / "timing.json").exists()
if wall:
    log = json.loads((base / "trace.json").read_text())
    stamps = json.loads((raw / "timing.json").read_text())
    assert not stamps["errors"]
    order = sorted(range(len(stamps["stamps"])), key=stamps["stamps"].__getitem__)
    times = [(stamps["stamps"][n] - stamps["origin"]) * 1000 for n in order]
    offset = times[0]
    frames = log["frames"]
    errors, warnings = log["errors"], log["warnings"]
    files = [raw / (str(n) + ".jpg") for n in order]
    clock = [r["ms"] for r in frames]
    assert clock == sorted(clock)
    poses = [frames[max(0, bisect.bisect_right(clock, t) - 1)] for t in times]
else:
    log = json.loads((base / "launch.json").read_text())
    frames = [json.loads(s) for s in (base / "frames.jsonl").read_text().splitlines()]
    poses = frames
    files = [base / r["filename"] for r in frames]
    errors, warnings = [], []
    if (base / "diag.json").exists():
        results = json.loads((base / "diag.json").read_text())
        errors, warnings = results["errors"], results["warnings"]
    times = [r["ms"] for r in frames]
    offset = times[0]


# Early stepped captures stored projected coordinates under "shot",
# shadowing the director cue. Keep these sessions inspectable without
# inferring a named camera move from the coordinates.
def cue(p):
    return p["shot"] if isinstance(p.get("shot"), str) else ""


def framing(p):
    return p.get("framing", p.get("shot"))


def stage(p):
    phase = p["phase"]
    take = p.get("take", p.get("voice"))
    t = p.get("time", p.get("play"))
    if phase == "opening":
        return "title"
    if take == "pn0626":
        return [
            "title-to-alley",
            "open-door",
            "follow-through",
            "telephone",
            "ledger",
            "meet",
        ][bisect.bisect([3.75, 5.3, 9.91, 12.8, 16.2], t)]
    if phase == "arrival":
        return "handoff"
    if phase == "inspect":
        return "play"
    if take:
        return take + "-" + (cue(p) or phase)
    return "dialogue"


def asset(frame):
    return frame.get("assets") or [
        frame.get(k) for k in ("textures", "nearMaps", "programs", "near")
    ]


def angle(x, y):
    def axis(p):
        d = np.array(p[3:6]) - np.array(p[:3])
        return d / np.linalg.norm(d)

    return math.degrees(math.acos(float(np.clip((axis(x) * axis(y)).sum(), -1.0, 1.0))))


assert len(files) > 1 and len(files) == len(times) == len(poses)
(w, h), capture_sizes = capture_size(files)
rows = []
prev = last = im = None
for i, (f, t, p) in enumerate(zip(files, times, poses)):
    with Image.open(f) as src:
        input_w, input_h = src.size
        im = np.asarray(scaled(src, (w, h)).convert("L"), dtype=np.int16)
        # Exclude matte, dialogue and control gutters; count blackouts on the entire frame as well.
        center = im[int(0.14 * h) : int(0.70 * h), int(0.10 * w) : int(0.90 * w)]
        val = float(im.mean())
        l = float(center.mean())
        sharp = float(
            (
                np.abs(np.diff(center, axis=1)).mean()
                + np.abs(np.diff(center, axis=0)).mean()
            )
            * 0.5
        )
        black = bool(im.max() < 25 or (im < 5).mean() > 0.997)
        diff = np.abs(im - prev) if prev is not None else im * 0
        delta = float(diff.mean())
        change = float((diff > 28).mean())
        jump = 0 if i == 0 else abs(l - rows[-1]["center"])
    r = {
        "i": i,
        "image": f.name,
        "captured": f"{input_w}x{input_h}",
        "sec": round((t - offset) / 1000, 4),
        "interval": 0 if last is None else round(t - last, 2),
        "section": stage(p),
        "phase": p["phase"],
        "index": p.get("index"),
        "questions": p.get("questions"),
        "outgoing": p.get("outgoing"),
        "card": p.get("prompt"),
        "computed_opacity": p.get("panel"),
        "actor": p.get("actor"),
        "lot": p.get("lot"),
        "submission": p.get("n", p.get("drawn")),
        "cue": cue(p),
        "beat": p.get("beat"),
        "brightness": round(val, 3),
        "center": round(l, 3),
        "delta_luma": round(jump, 4),
        "edge": round(sharp, 4),
        "mean_delta": round(delta, 4),
        "changed_ratio": round(change, 4),
        "black": int(black),
        "door": round(p.get("door", 0), 3),
        "take": p.get("take", p.get("voice")) or "",
        "guest_step_m": round(math.dist(p["guest"][:3], poses[max(i-1,0)]["guest"][:3]), 6),
        "camera_step_m": round(math.dist(p["view"][:3], poses[max(i-1,0)]["view"][:3]), 6),
        "head_step_deg": round(math.degrees(abs(math.remainder(
            sum(p["guest"][3:5]) - sum(poses[max(i-1,0)]["guest"][3:5]), 2*math.pi
        ))), 5),
        "fov": round(p["view"][6], 5),
        "exposure": round(p["exposure"], 5),
        "eye_deg": round(angle((poses[i - 1] if i else p)["view"], p["view"]), 4),
        "visible": p.get("visible", p.get("held")),
        "hero": round(p.get("hero", 0), 4),
        "residency": "/".join(map(str, asset(p))),
        "triangles": p.get("tri"),
        "line": p.get("subtitle", p.get("line", "")),
    }
    rows.append(r)
    prev = im
    last = t
with (base / "check-frames.csv").open("w", encoding="utf-8-sig", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=list(rows[0]))
    writer.writeheader()
    writer.writerows(rows)

secs = {}
for name in dict.fromkeys(r["section"] for r in rows):
    seg = [r for r in rows if r["section"] == name]
    # Reused labels such as dialogue can occur in disjoint intervals.
    ranges = []
    for r in seg:
        if not ranges or ranges[-1][1] + 1 != r["i"]:
            ranges.append([r["i"], r["i"]])
        else:
            ranges[-1][1] = r["i"]
    secs[name] = {
        "n": len(seg),
        "intervals": " / ".join(f"{a}–{b}" for a, b in ranges),
        "start": seg[0]["i"],
        "end": seg[-1]["i"],
        "mean_luma": round(stats.mean(r["center"] for r in seg), 2),
        "black": sum(r["black"] for r in seg),
        "biggest_delta": max(r["mean_delta"] for r in seg),
        "max_degrees": max(r["eye_deg"] for r in seg),
        "max_fov_step": max(
            abs(a["fov"] - b["fov"])
            for a, b in itertools.pairwise(rows)
            if b["section"] == name
        )
        if seg[-1]["i"]
        else 0,
        "max_gap": max(r["interval"] for r in seg),
        "max_luma_jump": max(r["delta_luma"] for r in seg),
    }
with (base / "check-sections.csv").open("w", encoding="utf-8-sig", newline="") as f:
    wri = csv.DictWriter(f, fieldnames=["section"] + list(next(iter(secs.values()))))
    wri.writeheader()
    wri.writerows([dict(section=k, **v) for k, v in secs.items()])

# Keep disjoint answers and later visits separate. Include the interval
# *into* the new shot. A camera cut is easiest to miss at this boundary.
def runs(rows):
    def key(row):
        return row["index"], row["phase"], row["section"], row["take"]

    for (visit, phase, name, take), group in itertools.groupby(rows, key):
        seq = list(group)
        a, b = seq[0], seq[-1]
        moves = dict(visit=visit, phase=phase, section=name, take=take,
                     first=a["i"], last=b["i"], seconds=a["sec"],
                     black=sum(r["black"] for r in seq),
                     ids="/".join(str(len({r[field] for r in seq if r[field] is not None}))
                                  for field in ("actor", "lot")),
                     assets=len({r["residency"] for r in seq}))
        for field in ("interval", "mean_delta", "delta_luma", "eye_deg", "head_step_deg",
                      "guest_step_m", "camera_step_m", "exposure", "fov"):
            def change(r):
                if field in ("exposure", "fov"):
                    previous = rows[max(0, r["i"] - 1)]
                    return round(abs(r[field] - previous[field]), 6)
                return r[field]

            peak = max(seq, key=change)
            moves[field] = change(peak)
            moves[field + "_at"] = peak["i"]
        yield moves


segments = list(runs(rows))
with (base / "check-moves.csv").open("w", encoding="utf-8-sig", newline="") as f:
    wri = csv.DictWriter(f, fieldnames=list(segments[0]))
    wri.writeheader()
    wri.writerows(segments)

moving = [p for p in frames if p["phase"] != "inspect"]
diffs = [
    a["ms"] - b["ms"]
    for b, a in itertools.pairwise(moving)
    if a.get("venue", a.get("drawn")) != b.get("venue", b.get("drawn"))
]
changes = []
for i, p in enumerate(moving):
    if i == 0 or asset(p) != asset(moving[i - 1]):
        changes.append((i, round(p["ms"] - offset), asset(p)))
summary = {
    "mode": "real-time" if wall else "fixed-step",
    "size": [w, h],
    "capture_sizes": capture_sizes,
    "images": len(rows),
    "duration": round((times[-1] - times[0]) * 0.001, 3),
    "samples": len(frames),
    "before_interactive": len(moving),
    "residency": changes,
    "black": sum(r["black"] for r in rows),
    "camera_and_lens_mode": "matched-to-clock" if wall else "per-presented-step",
    "peak_angle": round(
        max(angle(a["view"], b["view"]) for a, b in itertools.pairwise(moving)), 3
    ),
    "peak_fov_delta": round(
        max(abs(a["view"][6] - b["view"][6]) for a, b in itertools.pairwise(moving)), 5
    ),
    "peak_exposure_delta": round(
        max(abs(a["exposure"] - b["exposure"]) for a, b in itertools.pairwise(moving)),
        5,
    ),
    "peak_view_step": round(
        max(
            math.dist(a["view"][:3], b["view"][:3])
            for a, b in itertools.pairwise(moving)
        ),
        6,
    ),
    "peak_guest_step": round(
        max(
            math.dist(a["guest"][:3], b["guest"][:3])
            for a, b in itertools.pairwise(moving)
        ),
        6,
    ),
    "peak_luminance_jump": max(r["delta_luma"] for r in rows),
    "peak_mean_pixel_delta": max(r["mean_delta"] for r in rows),
    "peak_compositor_interval": max(r["interval"] for r in rows),
    "transition_peaks": {
        key: max((r[key], r["i"]) for r in rows if r["phase"] != "inspect")
        for key in ("mean_delta", "delta_luma", "eye_deg", "interval", "changed_ratio")
    },
    "check": sorted([(r["mean_delta"], r["i"]) for r in rows], reverse=True)[:12],
    "max_gap": round(max(diffs), 2) if diffs else None,
    "errors": errors,
    "warnings": warnings,
}
if any("outgoing" in p for p in moving):
    branches = {}
    for phase in ("intro", "arrival"):
        fading = [float(p["outgoing"]) for p in moving
                  if p["phase"] == phase and "outgoing" in p]
        if fading:
            branches[phase] = {
                "intermediate": sum(0 < a < 1 for a in fading),
                "peak_step": round(max(abs(a-b) for a,b in
                                       itertools.pairwise([1.0]+fading+[0.0])), 5),
            }
    summary["prompt_exit"] = branches

if not wall and all("uploads" in p for p in moving):
    summary.update(
        pre_handoff_uploads=sum(len(p["uploads"]) for p in moving),
        distinct_guests=len({p["actor"] for p in moving}),
        distinct_lots=len({p["lot"] for p in moving}),
        peak_light_steps=[
            round(
                max(
                    abs(a["lights"][n] - b["lights"][n])
                    for a, b in itertools.pairwise(moving)
                ),
                6,
            )
            for n in range(len(moving[0]["lights"]))
        ],
    )
# During single-frame inspection the pose and the JPEG share one clock.
# World-space head orientation includes the jacket and the walking sway.
# The mask and HUD are measured on the DOM, independently of the WebGL lens.
if not wall and all(p.get("gaze") for p in frames):
    def turn(u, v):
        # q and -q describe the same three-dimensional orientation.
        dot = abs(sum(x * y for x, y in zip(u, v)))
        return round(2 * math.degrees(math.acos(min(1, dot))), 5)

    tracks = []
    for i, p in enumerate(frames):
        prev = frames[max(0, i - 1)]
        shared = prev["held"] and p["held"]
        tracks.append(dict(
            i=i, shot=rows[i]["section"], line=rows[i]["line"], ms=round(p["ms"], 2),
            gaze_deg=turn(prev["gaze"], p["gaze"]),
            outdoor_mix_target=p.get("ambience"), outside=p["outside"],
            matte_y_px=p["matte"], scope=p["scope"], hud=p["hud"],
            held=int(p["held"]), hero=p["hero"],
            object_x_ndc=framing(p)[0] if p["held"] else "",
            object_y_ndc=framing(p)[1] if p["held"] else "",
            object_scale=p["nearScale"] if p["held"] else "",
            scale_ratio=p["nearScale"]/prev["nearScale"] if shared else "",
            **dict(zip(("rim", "key", "street", "portrait", "fill"), p["lights"])),
        ))
    with (base / "check-poses.csv").open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(tracks[0]))
        writer.writeheader()
        writer.writerows(tracks)

    def peak(key):
        return max((round(abs(float(b[key]) - float(a[key])), 5), b["i"])
                   for a, b in itertools.pairwise(tracks))

    hand = next(i for i, p in enumerate(frames) if p["phase"] == "inspect")
    summary.update(
        gaze_step=max((r["gaze_deg"], r["i"]) for r in tracks),
        matte_step_px=peak("matte_y_px"),
        partial_matte_frames=sum(0 < float(t["scope"]) < 1 for t in tracks),
        partial_hud_frames=sum(0 < t["hud"] < 1 for t in tracks),
        handoff=dict(i=hand, scale_ratio=tracks[hand]["scale_ratio"],
                     gaze_deg=tracks[hand]["gaze_deg"],
                     centre_px=round(math.hypot(
                         (framing(frames[hand])[0] - framing(frames[hand-1])[0])*w/2,
                         (framing(frames[hand])[1] - framing(frames[hand-1])[1])*h/2
                     ), 4))
    )

if wall:
    if "uploads" in log:
        entry = list(itertools.takewhile(lambda p: p["phase"] != "inspect", frames))
        summary.update(
            pre_handoff_uploads=sum(e["phase"] != "inspect" and e["ms"] <= entry[-1]["ms"]
                                    for e in log["uploads"]),
            distinct_guests=len({p["actor"] for p in entry}),
            distinct_lots=len({p["lot"] for p in entry}),
            question_levels=sorted({round(float(p["questions"]), 4)
                                    for p in entry if p.get("questions")})
        )
    stamps = [
        p["ms"]
        for i, p in enumerate(moving)
        if p["phase"] != "opening" and (not i or p["venue"] != moving[i - 1]["venue"])
    ]
    summary.update(
        max_gap=round(max(y - x for x, y in itertools.pairwise(stamps)), 2),
        transition_ms=round(stamps[-1] - stamps[0], 1),
        transition_draws=len(stamps),
        average_draw_hz=round((len(stamps) - 1) * 1000 / (stamps[-1] - stamps[0]), 3),
        minimum_draw_hz=round(
            1000 / max(y - x for x, y in itertools.pairwise(stamps)), 3
        ),
        slow_frames=sum(y - x > 100 for x, y in itertools.pairwise(stamps)),
        clock="CDP compositor timestamps, nearest prior render submission. Voice events are logged in trace.json.",
    )
print(json.dumps(summary, ensure_ascii=False))
(base / "check.json").write_text(
    json.dumps(dict(summary, sections=secs), ensure_ascii=False, indent=2)
)
