"""Same pose, geometry and coverage. The material may change inside the body."""
import csv
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image


before, after = map(Path,sys.argv[1:])
old, now = [json.loads((p/"fabric.json").read_text()) for p in (before,after)]
assert not old["errors"] and not now["errors"]
assert old["setup"] == now["setup"] and old["views"] == now["views"]
assert len(old["views"]) == 14
rows = []
for entry in old["views"]:
    if entry["mask"]:
        continue
    name=entry["name"]
    def read(suffix):
        data=[]
        for p in [before,after]:
            with Image.open(p/(name+suffix+".png")) as im:
                assert list(im.size)==old["setup"]["pixels"]
                data.append(np.asarray(im.convert("RGB"),np.int16))
        return data
    a,b=read("")
    white,matte=read("-mask")
    assert (white==matte).all()
    inside=matte.max(axis=2)>0
    assert inside.any() and not inside.all()
    diff=np.abs(a-b).max(axis=2)
    changed=diff>0
    outside=int(changed[~inside].sum())
    print(name,int(inside.sum()), int(changed.sum()),outside)
    assert outside==0, "Different pixels outside the costumed model"
    assert changed[inside].any()
    rows.append(dict(pose=name,canvas=inside.size,covered=int(inside.sum()),
        changed=int(changed.sum()),outside=outside,peak=int(diff.max())))
with (after/'fabric.csv').open('w',encoding='utf-8-sig',newline='') as f:
    table=csv.DictWriter(f,fieldnames=rows[0].keys())
    table.writeheader()
    table.writerows(rows)
print('Covered',sum(r['covered']for r in rows),'of',sum(r['canvas']for r in rows))
