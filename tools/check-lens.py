"""Validate a before/after pair of tests/lens-ring.mjs runs on one renderer."""
import csv
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def read(path):
    doc = json.loads((path / 'reads.json').read_text())
    assert not doc['errors'] and len(doc['rows']) == 10
    assert len({d['name'] for d in doc['rows']}) == 10
    return doc['rows']


def compare(left, right):
    for before, after in zip(read(left), read(right), strict=True):
        name = before['name']
        for key in ('values', 'name', 'serial', 'submitted', 'calls', 'triangles', 'maps',
                    'projection', 'object', 'size'):
            assert before[key] == after[key], (name, key)
        poses = []
        for p in (left, right):
            with Image.open(p / (name + '.png')) as im:
                assert list(im.size) == before['size']
                poses.append(np.asarray(im.convert('RGBA'), dtype=np.int16))
        a, b = poses
        assert np.array_equal(a[:, :, 3], b[:, :, 3]), name + ' coverage changed'
        visible = a[:, :, 3] > 0
        assert visible.sum() > 1000
        change = np.max(np.abs(a[visible, :3] - b[visible, :3]), axis=1)
        if name in ('close', 'side', 'tilt', 'range'):
            assert (change > 20).sum() > 100, name + ' markings not visible'
        if name == 'ultraviolet':
            assert change.max() == 0, name + ' reverse clue changed'
        yield dict(pose=name, serial=before['serial'], triangles=after['triangles'], calls=after['calls'],
                   submitted=after['submitted'], pixels=visible.sum(),
                   changed_alpha=0, changed_rgb=(change > 0).sum(),
                   over_10=(change > 10).sum(), max_delta=change.max())


if __name__ == '__main__':
    a, b = map(Path, sys.argv[1:3])
    rows = list(compare(a, b))
    out = csv.DictWriter(sys.stdout, fieldnames=list(rows[0]), lineterminator='\n')
    out.writeheader()
    out.writerows(rows)
