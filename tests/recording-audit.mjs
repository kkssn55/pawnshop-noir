import assert from 'node:assert/strict'
import { breaths } from '../src/direction/cadence.js'
import { timeline } from '../src/direction/timeline.js'

// WebKit requests manifest.webmanifest relative to the page. Its first
// five characters after the dot do not identify a WebM movie.
export function isMovie(path) {
  return /\.(?:mp4|webm)$/i.test(path.split(/[?#]/,1)[0])
}

// Use the same checks on the saved log and the live browser capture.
// No page, playback, test clock or mocks are required to replay the audit.
export function checkWalk(data, { rolling=true, webkit=false }={}) {
  if(rolling) assert.equal(data.phase,'inspect')
  assert.deepEqual(data.requests.filter(([,path])=>isMovie(path)),[],'Movie requested by the game')
  assert.deepEqual(data.errors,[])
  const moving=data.frames.filter(f=>f.phase!=='inspect')
  assert.ok(moving.some(f=>f.take))
  assert.ok(moving.some(f=>f.door>.98))
  assert.ok(moving.some(f=>f.hero>.96))
  assert.ok(moving.every(f=>f.live && f.prepared<=f.ms))
  assert.equal(new Set(moving.map(f=>f.assets.join('/'))).size,1)
  assert.deepEqual(data.uploads.filter(e=>e.phase!=='inspect'),[],'Unexpected uploads before interactive control')
  assert.equal(new Set(moving.map(f=>f.actor)).size,1)
  assert.equal(new Set(moving.map(f=>f.lot)).size,1)
  const ids=new Set(moving.map(f=>f.take).filter(Boolean))
  if(data.initial.voiced) {
    if(webkit) {
      assert.deepEqual(data.media.errors,[])
      for(const id of ids) assert.ok(data.media.heard.includes(id),'No playing time sample '+id)
    }
    assert.deepEqual(data.fallbacks,[],'An English take went silent before the next phrase')
    const heard=data.audio.filter(e=>e.ev==='playing')
    for(const id of ids) {
      const parts=heard.filter(e=>e.id===id)
      assert.ok(parts.length,'Missing voice '+id)
      if(data.initial.guard) {
        const expected=breaths(timeline({id,text:{ko:'',en:''}}))
        assert.deepEqual([...new Set(parts.map(e=>e.phrase))],expected.map((_,i)=>i),id)
      }
    }
  }
  return { moving:moving.length, ids:[...ids], requests:data.requests.length }
}
