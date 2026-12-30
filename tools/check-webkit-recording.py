"""Inspect the browser video, without inferring gameplay FPS from the video rate.

Use after BROWSER=webkit node tests/record.mjs. Requires FFmpeg, NumPy and
Pillow. Only this test records VP8. The game never fetches a video. The first
and last stills are found by content instead of assuming a shared media clock.
"""
import csv
import json
import itertools
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image


root = Path(sys.argv[1])
log = json.loads((root / "trace.json").read_text())
webm = root / "live.webm"
meta = json.loads(subprocess.check_output([
    "ffprobe", "-loglevel", "error", "-show_entries",
    "stream=width,height,codec_name:frame=best_effort_timestamp_time", "-of", "json", webm,
]))
stamps = [float(f["best_effort_timestamp_time"]) for f in meta["frames"]]
assert stamps and all(b > a for a,b in zip(stamps,stamps[1:]))
stream, = meta["streams"]
assert stream["codec_name"] == "vp8"
w, h = stream["width"], stream["height"]
assert (w,h) == (log["initial"]["w"], log["initial"]["h"])
# A proxy only for visual comparisons. The linked screencast and PNGs
# stay at their original sizes, with no interpolation or frame removal.
width, height = math.ceil(w/8), math.ceil(h/8)
marks = [k for k,t in log["marks"] if (root/(k+".png")).is_file()]
assert len(marks)>=4
ref = []
for mark in marks:
    with Image.open(root/(mark+".png")) as image:
        assert image.size == (w,h)
        ref.append(np.asarray(image.convert("L").resize((width,height),Image.Resampling.BOX),dtype=np.int16))
reference = np.stack(ref)
proc = subprocess.Popen([
    "ffmpeg","-loglevel","error","-threads","2","-i",webm,
    "-vf",f"scale={width}:{height}:flags=area,format=gray",
    "-fps_mode","passthrough","-f","rawvideo","-"
],stdout=subprocess.PIPE)
frames = []
thumbs = []
errors = []
previous = None
try:
    for i,sec in enumerate(stamps):
        buf=proc.stdout.read(width*height)
        assert len(buf)==width*height, i
        lum=np.frombuffer(buf,dtype=np.uint8).reshape(height,width).astype(np.int16)
        diff=np.abs(lum-previous) if previous is not None else None
        frames.append(dict(i=i,sec=sec,black=int(lum.max()<25 or (lum<5).mean()>.997),
                           luma=round(float(lum.mean()),4),
                           delta=round(float(diff.mean()),4) if diff is not None else 0))
        errors.append(np.abs(reference-lum).mean(axis=(1,2)))
        previous=lum
    assert not proc.stdout.read(1)
finally:
    proc.stdout.close()
    assert proc.wait()==0
scores = np.stack(errors)
for i,frame in enumerate(frames):
    for j,mark in enumerate(marks):
        frame[mark]=round(float(scores[i,j]),4)
with (root/"webkit-frames.csv").open("w",encoding="utf-8-sig",newline="") as fp:
    writer=csv.DictWriter(fp,fieldnames=list(frames[0]))
    writer.writeheader()
    writer.writerows(frames)
matches={mark:frames[int(scores[:,j].argmin())]for j,mark in enumerate(marks)}
first=matches[marks[0]]["i"]
focus=frames[first:]
actors={row["actor"]for row in log["frames"]}
objects={row["lot"]for row in log["frames"]}
narration=[e for e in log["audio"] if e["ev"]=="playing"]
# VP8 repeats frames while WebGL is busy. Measure actual scene draws
# against the game's performance.now clock, retaining stalls and skipping
# subtitle-only events. Only compare time stamps on that one clock.
approach=[f for f in log["frames"] if f["phase"]!="inspect"]
presented=[f for prev,f in itertools.pairwise(approach) if prev["venue"]!=f["venue"]]
intervals=[b["ms"]-a["ms"] for a,b in itertools.pairwise(presented)]
assert intervals and min(intervals)>0
arrival={
    "intervals":len(intervals),"mean_fps":round(1000*len(intervals)/sum(intervals),4),
    "lowest_fps":round(1000/max(intervals),4),"gap_ms":round(max(intervals),2),
    "start_ready_ms":log["initial"]["boot"],
    "max_exposure_delta":round(max(abs(g["exposure"]-f["exposure"]) for f,g in itertools.pairwise(approach)),6),
    "max_fov_delta":round(max(abs(g["view"][6]-f["view"][6]) for f,g in itertools.pairwise(approach)),6),
    "resource_sets":len({tuple(f["assets"]) for f in approach}),
}
assert arrival["resource_sets"]==1
data={
    "arrival":arrival,
    "engine":"Linux WebKit", "recorded_pixels":[w,h],"audio_track":False,
    "source":"Playwright VP8 incl. repeated images. This is not a frame rate measurement.",
    "images":len(frames),"seconds":stamps[-1],"verified_title":first,
    "black_from_title":sum(row["black"]for row in focus),
    "peak_delta":max(focus,key=lambda r:r["delta"]),
    "matches":{k:dict(i=r["i"],sec=r["sec"],mae=r[k])for k,r in matches.items()},
    "visitors":len(actors),"objects":len(objects),
    "before_inspection":[u for u in log["uploads"]if u["phase"]!="inspect"],
    "voices":log["media"]["heard"],"phrases":sorted({(e["id"],e["phrase"]) for e in narration}),
    "fallbacks":log["fallbacks"],"errors":log["errors"],"warnings":log["warnings"]
}
(root/"webkit-review.json").write_text(json.dumps(data,indent=2,ensure_ascii=False)+"\n")
print(data["images"],data["seconds"],"s",data["black_from_title"],"black")
print(data["matches"])
print(data["voices"],len(data["phrases"]),"phrases")
assert not data["errors"] and not data["black_from_title"]
assert not data["before_inspection"] and not data["fallbacks"]
assert len(actors)==len(objects)==1
assert max(m["mae"] for m in data["matches"].values()) < 10
assert all(a["i"]<b["i"]for a,b in zip(list(matches.values()),list(matches.values())[1:]))
if log["initial"]["voiced"]:
    assert data["voices"]==["pn0626","pn0096","pn0097"]
