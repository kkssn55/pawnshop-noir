"""Measure a real turn from ORBIT=1 node tests/record.mjs, including input lag.

Keep the time from the automation's first grip request to the first changed
pose separate from inter-draw times. The latter alone can hide a long stall.
"""
from pathlib import Path
from statistics import mean
import json
import math
import sys


def measure(folder):
    trace = json.loads((folder / "trace.json").read_text())
    orbit = json.loads((folder / "orbit.json").read_text())
    samples = orbit["samples"]
    start, finish = samples[0], samples[-1]
    state = trace["frames"]
    assert trace["phase"] == "inspect" and not trace["errors"]
    assert not trace["fallbacks"]
    assert all(all(s[k] == start[k] for k in ("lot", "model", "triangles", "pixels")) for s in samples)
    assert all(s["yaw"] >= a["yaw"] - .001 for a, s in zip(samples, samples[1:]))
    yaw = math.degrees(finish["yaw"] - start["yaw"])
    assert abs(yaw - 360) < 1.5, yaw
    movement = []
    previous = start["yaw"]
    for f in state:
        if not start["at"] <= f["ms"] <= finish["at"] or f["phase"] != "inspect":
            continue
        if f["handling"]["down"] != 1 or abs(f["turn"][1] - previous) < .0001:
            continue
        assert f["turn"][1] > previous
        previous = f["turn"][1]
        movement.append(f)
    assert len(movement) > 1 and abs(previous - finish["yaw"]) < .027
    draw, end = movement[0]["ms"], movement[-1]["ms"]
    last = next(f for f in reversed(state) if f["ms"] < draw)
    intervals = [b["ms"] - a["ms"] for a, b in zip(movement, movement[1:])]
    upload = [e["ms"] for e in trace["uploads"]]
    return dict(run=folder.name, input=orbit["input"], pixels=start["pixels"],
                model=start["lot"], triangles=start["triangles"], turn_deg=round(yaw, 4),
                event_round_trip_ms=round(orbit["gripMs"], 2) if "gripMs" in orbit else None,
                initial_wait_ms=round(draw - start["at"], 2),
                elapsed_ms=round(finish["at"] - start["at"], 2),
                active_ms=round(end - draw, 2),
                seconds_left=round(finish["remaining"], 2),
                pre_turn_uploads=sum(start["at"] <= t < draw for t in upload),
                pre_turn_room=last["venue"] - start["room"],
                during=sum(draw <= t <= end for t in upload),
                frames=[f["n"] for f in movement],
                intervals_ms=[round(x, 2) for x in intervals],
                room_draws=movement[-1]["venue"] - last["venue"],
                lot_draws=movement[-1]["item"] - last["item"],
                frame_rate_avg=round(1000 / mean(intervals), 2),
                frame_rate_min=round(1000 / max(intervals), 2),
                errors=trace["errors"], warnings=trace["warnings"])


if __name__ == "__main__":
    for arg in sys.argv[1:]:
        root = Path(arg)
        result = measure(root)
        (root / "turn.json").write_text(json.dumps(result, indent=2) + "\n")
        print(root.name, result["input"], result["initial_wait_ms"], "ms to start,",
              result["elapsed_ms"], "ms total,", result["lot_draws"], "lot draws,",
              result["room_draws"], "venue draws", result["frame_rate_avg"], result["frame_rate_min"])
