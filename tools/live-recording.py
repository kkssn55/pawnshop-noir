"""Mux the live Chromium tab recording without speeding up slow frames.

Run from the repository root with the folder produced by tests/record.mjs.
Requires ffmpeg. A timestamp gap remains a held image in the MP4. The final
duplicate only sets the hold length of the last image before capture stops.
"""

import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image

from capture_size import capture_size, scaled


def record(folder):
    raw = folder / "raw"
    stamp = json.loads((raw / "timing.json").read_text())
    if stamp["errors"]:
        raise ValueError(stamp["errors"])
    times = stamp["stamps"]
    order = sorted(range(len(times)), key=times.__getitem__)
    zero = times[order[0]]
    # Rounding absolute timestamps keeps cumulative error under one ms.
    points = [round((times[n] - zero) * 1000) for n in order]
    offset = stamp["start"] - zero
    length = round((stamp["end"] - zero) * 1000)
    if min(points) < 0 or length <= points[-1]:
        raise ValueError("Invalid capture clock")
    size, sizes = capture_size(raw / f"{n}.jpg" for n in order)
    print(f"CDP sizes {sizes}. Output {size}.")
    paths = []
    for idx, current, after in zip(order, points, points[1:] + [length]):
        shot = raw / f"{idx}.jpg"
        if not shot.is_file() or after <= current:
            raise ValueError(f"Invalid frame {idx}")
        paths.extend(
            [
                f"file '../{idx}.jpg'",
                "option framerate 1000",
                f"duration {(after - current) / 1000:.3f}",
            ]
        )
    paths.extend([f"file '../{order[-1]}.jpg'", "option framerate 1000"])
    with TemporaryDirectory(dir=raw) as temporary:
        if len(sizes) > 1:
            # Keep the source data and timestamps. Use lossless intermediates
            # so that FFmpeg's concat demuxer sees one constant-size stream.
            for idx in order:
                with Image.open(raw / f"{idx}.jpg") as image:
                    scaled(image, size).save(
                        Path(temporary) / f"{idx}.png", compress_level=1
                    )
            paths = [
                path.replace("../", "").replace(".jpg", ".png") for path in paths
            ]
        files = Path(temporary) / "pts.ffconcat"
        files.write_text("ffconcat version 1.0\n" + "\n".join(paths) + "\n")
        audio = f"aresample=async=1:min_hard_comp=0.06:first_pts=0,asetpts=PTS+({offset:.6f})/TB"
        subprocess.run(
            [
                "ffmpeg",
                "-nostdin",
                "-nostats",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                files,
                "-i",
                raw / "live.webm",
                "-map",
                "0:v",
                "-map",
                "1:a",
                "-af",
                audio,
                "-vf",
                "scale=out_range=tv:out_color_matrix=bt709,format=yuv420p",
                "-fps_mode",
                "vfr",
                "-enc_time_base",
                "1:1000",
                "-c:v",
                "libx264",
                "-colorspace",
                "bt709",
                "-color_primaries",
                "bt709",
                "-color_trc",
                "bt709",
                "-crf",
                "15",
                "-threads",
                "2",
                "-preset",
                "veryfast",
                "-force_key_frames",
                "expr:gte(t,n_forced*3)",
                "-bf",
                "0",
                "-video_track_timescale",
                "1000",
                "-movflags",
                "+faststart",
                "-metadata",
                "title=Pawnshop Noir / Real-time WebGL / Original frame timing",
                "-c:a",
                "aac",
                "-b:a",
                "160k",
                folder / "realplay.mp4",
            ],
            check=True,
        )
    print(
        f"{len(order)} compositor frames, {length / 1000:.3f} s, audio offset {offset:.3f} s"
    )


if __name__ == "__main__":
    record(Path(sys.argv[1]))
