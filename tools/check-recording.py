"""Check CDP media timestamps and the independent in-game ambience tap.

Usage: python3 tools/check-recording.py test-results/walkthrough
Run after tools/live-recording.py. Uses ffmpeg and ffprobe.
"""

import itertools
import json
import re
import subprocess as sp
import sys
from pathlib import Path


def inspect(folder):
    raw = folder / "raw"
    stamp = json.loads((raw / "timing.json").read_text())
    zero = min(stamp["stamps"])
    start = stamp["start"] - zero
    before = json.loads(
        sp.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                "a:0",
                "-show_entries",
                "packet=pts_time,duration_time",
                "-of",
                "json",
                raw / "live.webm",
            ]
        )
    )["packets"]
    spans = []
    for a, b in itertools.pairwise(before):
        begin = float(a["pts_time"]) + float(a["duration_time"])
        end = float(b["pts_time"])
        if end - begin > 0.06:
            spans.append([round(begin + start, 4), round(end + start, 4)])
    check = sp.run(
        [
            "ffmpeg",
            "-v",
            "info",
            "-nostdin",
            "-nostats",
            "-threads",
            "1",
            "-i",
            folder / "realplay.mp4",
            "-vn",
            "-map",
            "0:a:0",
            "-af",
            "silencedetect=noise=-60dB:d=0.25",
            "-f",
            "null",
            "-",
        ],
        check=True,
        capture_output=True,
        text=True,
    ).stderr
    silent = [
        [float(a), float(b)]
        for a, b in zip(
            re.findall(r"silence_start: ([0-9.]+)", check),
            re.findall(r"silence_end: ([0-9.]+)", check),
            strict=True,
        )
    ]
    events = json.loads((folder / "trace.json").read_text())["audio"]
    takes = {
        k: [a.get("id") for a in events if a["ev"] == k]
        for k in ("playing", "ended", "stalled", "error")
    }
    result = {
        "voice_events": takes,
        "audio_start": round(start, 4),
        "packet_gaps_over_60ms": spans,
        "quiet_250ms_below_minus60dB": silent,
        "quiet_overlaps_packet_gap": [
            any(min(b, d) > max(a, c) for c, d in spans) for a, b in silent
        ],
        "max_quiet_ms": round(max((b - a for a, b in silent), default=0) * 1000, 1),
    }
    phrases = [
        e for e in events
        if e["ev"] == "playing" and e.get("phrase") is not None and e.get("id")
    ]
    if phrases:
        result["spans"] = {
            id: [e["phrase"] for e in phrases if e["id"] == id]
            for id in dict.fromkeys(e["id"] for e in phrases)
        }
        # A waiting -> playing notification can also occur right at
        # the previous phrase's EOF. Count each recording/phrase pair
        # once and retain any additional starts for manual review.
        seen = {}
        repeated = []
        for e in phrases:
            key = e["id"], e["phrase"]
            if key in seen:
                repeated.append({
                    "id": key[0], "phrase": key[1],
                    "position_s": e["t"], "end_s": e.get("to"),
                    "remaining_ms": round(1000 * (e["to"] - e["t"]), 3)
                })
            else:
                seen[key] = e
        result["bounded_plays"] = sum(e["bounded"] for e in seen.values())
        result["repeat_notifications"] = repeated
        result["peak_late_stop_ms"] = round(1000 * max(
            [0] + [e["t"] - e["to"] for e in events
                   if e.get("to") and e["ev"] in ("pause", "ended")]), 3)
    if (raw / "mix.json").is_file():
        mix = json.loads((raw / "mix.json").read_text())
        rows = mix["samples"]
        # Each 0.1 s peak is from a zero-output worklet connected to the
        # game master bus. This does not measure the speakers or headphones.
        result["ambience"] = {
            "errors": mix["errors"],
            "samples": len(rows),
            "quiet_blocks": sum(peak < 0.001 for _, peak in rows),
            "first_s": rows[0][0] / mix["rate"] if rows else None,
            "last_s": rows[-1][0] / mix["rate"] if rows else None,
            "bus_clock_s": mix["clock"],
            "wall_clock_s": stamp["end"] - stamp["start"],
            "largest_sample_gap_s": max(
                ((b[0] - a[0]) / mix["rate"] for a, b in itertools.pairwise(rows)),
                default=None,
            ),
        }
    (folder / "audio-check.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2)
    )
    print(
        takes,
        len(silent),
        "quiet spans, max",
        result["max_quiet_ms"],
        "ms,",
        sum(result["quiet_overlaps_packet_gap"]),
        "overlap timestamp gaps",
    )
    if "ambience" in result:
        print(result["ambience"])


if __name__ == "__main__":
    inspect(Path(sys.argv[1]))
