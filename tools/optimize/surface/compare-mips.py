"""Check every compressed level against a reference WebAssembly module.

Run from the root with the dependencies of audit.py installed.

    git show fa9521e:src/live/blocks.bin > reference.wasm
    python3 tools/optimize/surface/compare-mips.py reference.wasm > mips.csv
    python3 tools/optimize/surface/compare-mips.py reference.wasm candidate.wasm > trial.csv

This checks CPU-encoded mip bytes, not the source-to-GPU error or device speed.
"""
import csv
import json
from pathlib import Path
import subprocess
import sys

from audit import sources


def compare(image, role, order, reference, candidate):
    width, height = image.size
    if width != height or width < 512 or width > 4096 or width & (width - 1):
        return None
    pixels = image.convert('RGBA')
    if pixels.getextrema()[3] != (255, 255):
        return None
    cmd = ['node', Path(__file__).with_name('levels.mjs'), role, str(order), reference, candidate]
    result = subprocess.run(cmd, input=pixels.tobytes(), stdout=subprocess.PIPE, check=True)
    return ['blocks', *json.loads(result.stdout)]


def main():
    src = Path(__file__).resolve().parents[3]
    if len(sys.argv) not in (2, 3):
        raise SystemExit("compare-mips.py REFERENCE [CANDIDATE]")
    reference = Path(sys.argv[1])
    candidate = Path(sys.argv[2]) if len(sys.argv) == 3 else src / 'src/live/blocks.bin'
    sys.stdout.reconfigure(encoding='utf-8-sig', newline='')
    writer = csv.writer(sys.stdout, lineterminator='\n')
    fields = ['levels', 'bytes', 'chain_sha256', 'before_ms', 'after_ms']
    writer.writerow(['directory', 'file', 'index', 'map', 'width', 'height', 'source_sha256', 'method'] +
                    [fmt + '_' + field for fmt in ('bc7', 'astc') for field in fields])
    order = 1
    for folder in ('models', 'distance'):
        for file in sorted((src / 'assets' / folder).glob('*.glb')):
            for key, image, eligible in sources(file):
                data = compare(image, key[2], order, reference, candidate) if eligible else None
                if data:
                    order ^= 1
                writer.writerow([folder, *key, *(data or ['RGBA'] + [''] * 10)])
            sys.stdout.flush()


if __name__ == '__main__':
    main()
