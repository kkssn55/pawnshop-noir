"""Summarize logical WebGL requests, not operating system or device memory."""
from collections import Counter
import json
from pathlib import Path
import sys


def profile(folder):
    raw = json.loads((folder / "allocations.json").read_text())
    live, buckets, count = {}, Counter(), Counter()
    peaks, records = {}, []
    points = {}
    for mark in raw["milestones"]:
        points.setdefault(mark["events"], []).append(mark)

    def snapshot(n):
        for entry in points.get(n, []):
            assert entry["used"] == sum(buckets.values()), entry
            records.append({**entry, **buckets})

    snapshot(0)
    for k, event in enumerate(raw["events"], 1):
        name, part, i = event["ctx"], event["kind"], event["id"]
        assert event["before"] == live.get(i, 0)
        change = event["bytes"] - event["before"]
        if event["bytes"]:
            live[i] = event["bytes"]
        else:
            del live[i]
        buckets[part] += change
        assert buckets[part] >= 0
        if change > 0:
            count[part] += change
        used = sum(buckets.values())
        for key in ("overall", str(event["stage"])):
            if used > peaks.get(key, {}).get("used", 0):
                peaks[key] = dict(at=event["at"], stage=event["stage"], shot=event["shot"],
                                  phase=event["phase"], ctx=name, used=used, **buckets)
        snapshot(k)
    assert len(records) == len(raw["milestones"])
    for label, peak in peaks.items():
        print(folder.name, label, peak["phase"], peak["shot"], "slots" if not label.isdigit() else "visit",
              *(f'{peak.get(key,0) / 1048576:.1f} MiB' for key in ("texture", "buffer", "render", "used")))
    print(len(records), "milestones", len(raw["events"]), "requests", raw["unknown"])
    out = {"peaks": peaks, "milestones": records, "received": count, "final": buckets, "unknown": raw["unknown"]}
    (folder / "requested.json").write_text(json.dumps(out, indent=2) + "\n")
    if raw["unknown"]:
        raise ValueError("Unsupported format or missing binding")


if __name__ == "__main__":
    for directory in sys.argv[1:]:
        profile(Path(directory))
