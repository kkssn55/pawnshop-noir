"""Normalise only the QA recording when CDP mixes CSS and device pixels.

In mobile emulation a screenshot request can cause an individual screencast
frame to be delivered at native scale. The original JPEGs stay untouched.
"""

from collections import Counter

from PIL import Image


def capture_size(files):
    sizes = Counter()
    for f in files:
        with Image.open(f) as frame:
            sizes[frame.size] += 1
    w, h = min(sizes, key=lambda size: size[0] * size[1])
    if any(a * h != b * w for a, b in sizes):
        raise ValueError(f"Capture aspect changed: {sizes}")
    return (w, h), {f"{a}x{b}": n for (a, b), n in sizes.items()}


def scaled(frame, size):
    if frame.size == size:
        return frame
    return frame.resize(size, Image.Resampling.LANCZOS)
