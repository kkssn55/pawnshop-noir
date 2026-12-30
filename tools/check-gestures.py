"""Audit real pointer traces from HANDS=1 COMPLETE=1 ROUTE=clean playthroughs."""
import json
import csv
import sys
from pathlib import Path
from math import acos, degrees, isfinite


def measure(directory):
    def read(name):
        return json.loads((directory / (name + '.json')).read_text(encoding='utf-8'))
    result = read('result')
    trace = read('gestures')
    stages = trace['scale']
    assert not result['errors'] and result['full'] and not result['warnings'], directory
    assert result['discovered'] == 24 == len(trace['lot']) + 6
    assert len(stages) == trace['rubbings'] == 3
    assert trace['other'] == 0
    mode = 'touch' if trace['touch'] else 'mouse'
    events = trace['events']
    moves = events[mode+'pointermove']
    assert moves >= len(trace['turns']) and events.get('keydown', 0) == 0
    assert events.get('wheel', 0) == (0 if trace['touch'] else 3)
    for stage, item in enumerate(stages, 1):
        slot = item['model']
        probes = [c for c in trace['lot'] if c['model'] == slot]
        assert len(set(c['clue'] for c in probes)) == 4+stage
        assert probes[-1]['clue'] == 'registry' and probes[-1]['uv']
        for probe in probes:
            w, h = result['width'], result['height']
            x, y = probe['x'], probe['y']
            facing = probe['angle']
            assert probe['phase'] == 'inspect' and probe['reachable']
            assert not probe['micro'] or probe['zoom'] >= 1.14
            assert 0 <= x < w and 0 <= y < h and probe['seconds'] > 0
            assert isfinite(facing) and .8 <= facing < 1.001
            count = sum(t['model'] == slot and t['clue'] == probe['clue'] for t in trace['turns'])
            yield dict(run=directory.name, engine=result['engine'], css_px=f'{w}x{h}',
                       input=mode, stage=stage, model=slot, clue=probe['clue'], uv=int(probe['uv']),
                       magnifier_required=int(probe['micro']), zoom=round(probe['zoom'], 4),
                       swipes=count, tilt_deg=round(degrees(acos(min(facing, 1))), 3),
                       x_css=round(x, 1), y_css=round(y, 1), hit=probe['top'], seconds_before=round(probe['seconds'], 2),
                       trusted_moves_per_night=moves, keyboard=0, console_errors=len(result['errors']),
                       console_warnings=result['warnings'], ending=result['end'])


def write(out, folders):
    rows = [r for folder in folders for r in measure(folder)]
    with out.open('w', encoding='utf-8-sig', newline='') as file:
        table = csv.DictWriter(file, fieldnames=list(rows[0]))
        table.writeheader()
        table.writerows(rows)
    print(len(rows), 'centres', sum(r['swipes'] for r in rows), 'rotations',
          max(r['tilt_deg'] for r in rows), 'degrees off axis',
          sum(r['hit'] != r['clue'] for r in rows), 'overlapping touch margins')


if __name__ == '__main__':
    write(Path(sys.argv[1]), [Path(f) for f in sys.argv[2:]])
