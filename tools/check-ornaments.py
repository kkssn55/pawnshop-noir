"""Compare identically lit, rotating inspection surfaces. No backdrop or HUD."""
from pathlib import Path
import json,sys,csv
import numpy as np
from PIL import Image

def readings(folder):
    data=json.loads((folder/'shots.json').read_text())
    assert not data['errors'] and not data['warnings'] and len(data['rows']) in (22,),(folder,data['errors'],len(data['rows']))
    return data['rows']

def compare(before,after):
    for a,b in zip(readings(before),readings(after),strict=True):
        name=a['slot']+'-'+a['name']
        for k in ('slot','name','serial','values','calls','triangles','object','projection','size'):
            assert a[k]==b[k], (k,a[k],b[k],name)
        assert a['maps'][:4]==b['maps'][:4]
        assert b['maps'][4]==['print',1024,1024]
        assert a['visible'] or not b['visible']
        # Only the seized pivot moves. The pierced lid, back, numerals,
        # forensic serial and all the bottle's clues must stay put.
        for m,n in zip(a['visible'],b['visible'],strict=True):
            assert m['id']==n['id']
            if m['id']!='seconds':
                assert m==n,(name,m,n)
        x,y=[np.asarray(Image.open(p/(name+'.png')).convert('RGBA'))for p in (before,after)]
        channels=np.abs(x.astype(np.int16)-y.astype(np.int16))
        assert not channels[:,:,3].max(),name+' alpha changed'
        region=x[:,:,3]>0
        changes=channels[:,:,:3].max(axis=2)
        assert region.sum()>3000
        changed=changes[region]
        # Cabinet lighting can't reach the reverse from the new enamel.
        # Compare every alpha byte exactly. Allow at most one code value
        # of rounding in WebKit's blended UV ink, never an ink shift.
        if name=='watch-batch':
            assert not changed.max(),name
        if name=='watch-register':
            assert changed.max()<=1 and (changed>0).mean()<=.00002,name
        if name in ('perfume-label','perfume-batch','perfume-crest','watch-dial'):
            assert np.sum(changed>15)>500,name
        yield dict(slot=a['slot'],pose=a['name'],frame='x'.join(map(str,a['size'])),
          triangles=a['triangles'],maps='/'.join(str(m[1])for m in a['maps'][:3]),
          submitted_before=a['submitted'],submitted_after=b['submitted'],calls=a['calls'],
          pixels=int(region.sum()),alpha_errors=int((channels[:,:,3]>0).sum()),
          altered_any=int((changed>0).sum()),altered_over_15=int((changed>15).sum()),max_abs=int(changed.max()),
          evidence=' '.join(m['id']for m in b['visible']))

if __name__=='__main__':
    past,now=map(Path,sys.argv[1:3])
    rows=list(compare(past,now))
    with (now/'compare.csv').open('w',encoding='utf-8-sig',newline='')as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(now.name,len(rows),'views',sum(r['pixels'] for r in rows),'covered samples',
          sum(r['alpha_errors']for r in rows),'alpha changes',sum(r['altered_over_15']for r in rows),'changes over 15')
