"""Compare both Tripo probes and their effects against the old renderer."""

from pathlib import Path
import csv
import json
import sys

before, after = map(Path, sys.argv[1:])
raw, current = [json.loads((p / 'tools.json').read_text()) for p in (before, after)]
assert raw['setup']['viewport'] == current['setup']['viewport']
assert raw['setup']['name'] == current['setup']['name']
assert not raw['setup']['warm'] and current['setup']['warm']
assert not raw['errors'] and not current['errors']
assert not raw['warnings'] and not current['warnings']
print("Native canvas", current['setup']['viewport'])
for check in current['checks']:
    for old, new in zip(raw['checks'][0]['result'], check['result'], strict=True):
        assert new['name'] == old['name']
        assert new['shared'] and old['shared']
        assert new['pieces'] == old['pieces'] and new['triangles'] == old['triangles']
        assert new['vertices'] < old['vertices'] and new['memory'] < old['memory']
        if check['section'] == 'before':
            print(old['name'], "vertices", old['vertices'], new['vertices'],
                  "faces", new['triangles'], "buffer", old['memory'], new['memory'])
start = raw['checks'][0]['maps']
warm = current['setup']['origin']
assert all(a['bytes'] and not b['bytes'] for a, b in zip(start, warm, strict=True))
assert len(warm) == 3
for k in ['width','height','format','k']:
    assert [x[k] for x in warm] == [x[k] for x in start]
assert all(x['uploaded'] == [True,True] for x in warm)
assert all(x['width'] == x['height'] == 4096 for x in warm)
bytes_released = sum(x['bytes'] for x in start)
assert current['setup']['released'] - raw['setup']['released'] == bytes_released
print('Shared staging released once', bytes_released)
rows = []
assert [s['name'] for s in raw['frames']] == [s['name'] for s in current['frames']]
for label, case in [('old',raw), ('new',current)]:
    for shot in case['frames']:
        base = next((f for f in raw['frames'] if f['name'] == shot['name']), None)
        if base:
            assert all(base[k] == shot[k] for k in ['tri','pixel','points'])
        events = shot['log']
        rows.append({'case':label, 'shot':shot['name'], 'triangles':shot['tri'],
                     'uploads':len(events), 'links':sum(q['event']=='linkProgram' for q in events),
                     'storage':sum(q['event']=='texStorage2D' for q in events),
                     'buffers':sum(q['event']=='bufferData' for q in events),
                     'geometry_ms':round(shot['prepare'],2),
                     'submit_ms':round(shot['submitted'],2),
                     'total_ms':round(shot['elapsed'],2), 'pixel_hash':shot['pixel']})
    assert len(case['frames']) >= 4
    assert any(f['log'] for f in case['frames'][:4]) == (label=='old')
    assert not any(f['log'] for f in case['frames'][4:])
with (after/'comparison.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(rows[0]))
    w.writeheader()
    w.writerows(rows)
for a in (r for r in rows if r['shot'].startswith('before')):
    print(a['case'], a['shot'], a['triangles'], a['uploads'], a['total_ms'])
