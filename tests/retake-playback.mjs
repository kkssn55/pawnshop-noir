// Optional, in a full-night browser run. A loaded MP4, a poster and a
// repeated "playing" event are not evidence that the cut actually advanced.
import assert from 'node:assert/strict'
import config from '../tools/retake-slots.json' with { type:'json' }

export const shots = [...new Set(Object.values(config.models).flatMap(entry=>entry[3]))]

export function watchRetakes(names) {
  const seen = new WeakSet()
  const log = window.retakeFrames = []
  document.addEventListener('playing',event=>{
    const v = event.target
    if (v.tagName !== 'VIDEO' || seen.has(v)) return
    const root = v.closest('#cutscene')
    if (!root || !names.includes(root.dataset.shot)) return
    seen.add(v)
    const url = new URL(v.currentSrc)
    const row = {
      shot:root.dataset.shot, take:root.dataset.take, file:url.pathname.split('/').pop(),
      version:url.searchParams.get('v'), width:v.videoWidth, height:v.videoHeight,
      frames:0, first:null, last:null
    }
    log.push(row)
    function count(_, {mediaTime}) {
      if (!v.isConnected || root.hidden || v.currentSrc !== url.href) return
      if (v.classList.contains('exposed') && (row.last === null || mediaTime > row.last)) {
        if (row.first === null) row.first = mediaTime
        row.last = mediaTime
        row.frames++
      }
      if (!v.ended) v.requestVideoFrameCallback(count)
    }
    v.requestVideoFrameCallback(count)
  },true)
}

export function checkRetakes(log) {
  const versions = new Set()
  for (const shot of shots) {
    const rows = log.filter(x=>x.shot===shot)
    assert.ok(rows.some(x=>x.frames > 1 && x.last > x.first), 'No moving picture for '+shot)
    for (const row of rows) {
      assert.equal(row.file, shot+'.mp4')
      assert.deepEqual([row.width,row.height],[1280,720],shot)
      assert.match(row.version || '',/^hd-[a-f0-9]{20}$/, 'Previous release in '+shot)
      versions.add(row.version)
    }
  }
  assert.equal(versions.size,1,'Mixed retake versions in a single playthrough')
  return versions.values().next().value
}
