"""Extract the move into playable appraisal, without retiming any frames.

Run after tests/record.mjs, tools/check-frames.py and tools/live-recording.py:
    python3 tools/transition-reel.py test-results/walkthrough
The default camera case gets individual chapter markers for each return
to the item. FFprobe checks every preserved packet against the source clock.
"""

import csv
import json
import subprocess as sp
import sys
from pathlib import Path


def make(folder):
    with (folder / 'check-frames.csv').open(encoding='utf-8-sig') as f:
        rows = list(csv.DictReader(f))
    timeline = json.loads((folder / 'raw/timing.json').read_text())
    times = sorted(timeline['stamps'])
    if len(times) != len(rows):
        raise ValueError('Frame count and compositor log disagree')
    points = [round((t-times[0])*1000) for t in times]
    marks = {
        'open-door': '루카가 문을 연다',
        'follow-through': '가게 안으로',
        'telephone': '전화기',
        'ledger': '장부',
        'meet': '루카와 대면',
        'pn0096-camera': '첫 제시',
        'pn0096-alibi': '첫 질문',
        'pn0097-camera': '다른 각도에서 본 카메라',
        'pn0097-alibi': '알리바이',
        'handoff': '건네받아 감정하기',
    }
    chapters = [(0, '타이틀에서 가게 밖으로')]
    for i, row in enumerate(rows):
        section = row['section']
        if section == 'play':
            cut = i
            break
        if i and section in marks:
            chapters.append((i, marks.pop(section)))
    else:
        raise ValueError('No playable frames after the handoff')
    if 'handoff' in marks:
        raise ValueError('No recorded handoff')
    size = json.loads((folder / 'check.json').read_text())['size']
    info = [';FFMETADATA1', 'title=Pawnshop Noir / WebGL / 전환 실시간 기록 / '+str(size)]
    for (i,title), (j,_) in zip(chapters, chapters[1:]+[(cut,None)]):
        info.extend(['[CHAPTER]', 'TIMEBASE=1/1000', f'START={points[i]}',
                     f'END={points[j]}', 'title='+title])
    meta = folder / 'chapters.ini'
    meta.write_text('\n'.join(info)+'\n', encoding='utf-8')
    out = folder / 'transitions.mp4'
    sp.run(['ffmpeg','-y','-nostdin','-loglevel','error','-i',folder/'realplay.mp4',
            '-f','ffmetadata','-i',meta,'-map','0:v:0','-map','0:a:0',
            '-t',str(points[cut]/1000),'-map_metadata','1','-map_chapters','1',
            '-c','copy','-movflags','+faststart','-video_track_timescale','1000',out],check=True)
    data = json.loads(sp.check_output([
        'ffprobe','-loglevel','error','-show_chapters','-show_packets','-select_streams','v:0',
        '-show_entries','packet=pts_time,duration_time:chapter=start,end','-of','json',out]))
    packets = data['packets']
    if len(data['chapters']) != len(chapters) or len(packets) != cut:
        raise ValueError('Missing chapters or presentation times')
    if any(round(float(p['pts_time'])*1000)!=points[i] for i,p in enumerate(packets)):
        raise ValueError('Timestamp drift')
    end = round(1000*(float(packets[-1]['pts_time'])+float(packets[-1]['duration_time'])))
    if abs(points[cut]-end)>1:
        raise ValueError('Wrong final frame duration')
    print(f'{cut} compositor frames, {end/1000:.3f} seconds, {len(chapters)} chapters')


if __name__ == '__main__':
    make(Path(sys.argv[1]))
