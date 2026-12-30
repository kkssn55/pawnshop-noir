"""Compare native GPU block encodings with the installed full-resolution maps.

Use Python with Pillow, NumPy, texture2ddecoder 1.0.6 and a local Node runtime.
    python3 tools/optimize/surface/audit.py > surfaces.csv
Append slot names to check a subset. No assets are changed.
"""
import csv
import hashlib
import io
import json
import math
from pathlib import Path
import struct
import subprocess
import sys

import numpy as np
from PIL import Image
import texture2ddecoder as decoder


def compare(source, decoded):
    """RGB channel differences. The decoder returns interleaved BGRA bytes."""
    actual = np.frombuffer(decoded, dtype=np.uint8).reshape(source.shape)
    histogram = np.zeros(256, dtype=np.int64)
    for y in range(0, len(source), 128):
        stripe = actual[y:y+128, :, 2::-1].astype(np.int16)
        delta = np.abs(stripe - source[y:y+128, :, :3])
        histogram += np.bincount(delta.reshape(-1), minlength=256)
    count = histogram.sum()
    assert count == source.shape[0] * source.shape[1] * 3
    mse = (histogram @ (np.arange(256, dtype=np.float64) ** 2)) / count
    psnr = round(-10 * math.log10(mse / 255**2), 3) if mse else 'infinite'
    return psnr, int(histogram.cumsum().searchsorted(count * .99)), np.nonzero(histogram)[0][-1]


def encode(image):
    """Mirror the dimensions and opaque input expected by src/live/texture.js."""
    width, height = image.size
    if width != height or width < 512 or width > 4096 or width & (width - 1):
        return None
    pixels = image.convert('RGBA')
    if pixels.getextrema()[3] != (255, 255):
        return None
    raw = np.asarray(pixels)
    packed = subprocess.run(
        ['node', Path(__file__).with_name('encode-one.mjs')],
        input=pixels.tobytes(), stdout=subprocess.PIPE, check=True,
    ).stdout
    size = width * height
    assert len(packed) == 2 * size
    bc = compare(raw, decoder.decode_bc7(packed[:size], width, height))
    astc = compare(raw, decoder.decode_astc(packed[size:], width, height, 4, 4))
    return 'blocks', *bc, *astc


def sources(file):
    with file.open('rb') as stream:
        start = stream.read(20)
        assert start[:4] == b'glTF' and start[16:20] == b'JSON'
        size = struct.unpack_from('<I', start, 12)[0]
        root = json.loads(stream.read(size))
        offset = size + 28
        labels = {}
        for material in root['materials']:
            pbr = material.get('pbrMetallicRoughness', {})
            roles = [(material.get('normalTexture'), 'normal'),
                     (pbr.get('baseColorTexture'), 'colour'),
                     (pbr.get('metallicRoughnessTexture'), 'metal-rough')]
            for link, role in roles:
                if link:
                    labels[root['textures'][link['index']]['source']] = role
        opaque = all(m.get('alphaMode', 'OPAQUE') == 'OPAQUE' for m in root['materials'])
        single = len(root['nodes']) == 1 and root['nodes'][0].get('name', '').startswith('tripo_node_')
        for index, descriptor in enumerate(root['images']):
            view = root['bufferViews'][descriptor['bufferView']]
            stream.seek(offset + view.get('byteOffset', 0))
            data = stream.read(view['byteLength'])
            with Image.open(io.BytesIO(data)) as image:
                key = [file.name, index, labels.get(index, 'other'), *image.size,
                       hashlib.sha256(data).hexdigest()]
                yield key, image, opaque and single


def audit(file):
    for key, image, supported in sources(file):
        metrics = encode(image) if supported else None
        yield [*key, *(metrics or ['RGBA', '', '', '', '', '', ''])]


def main(names):
    slots = Path(__file__).resolve().parents[3] / 'assets/models'
    files = [slots / f'{name}.glb' for name in names] or sorted(slots.glob('*.glb'))
    sys.stdout.reconfigure(encoding='utf-8-sig', newline='')
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow(['file', 'index', 'map', 'width', 'height', 'source_sha256', 'route',
                     'BC7_PSNR_dB', 'BC7_p99', 'BC7_peak', 'ASTC_PSNR_dB', 'ASTC_p99', 'ASTC_peak'])
    for file in files:
        writer.writerows(audit(file))
        sys.stdout.flush()


if __name__ == '__main__':
    main(sys.argv[1:])
