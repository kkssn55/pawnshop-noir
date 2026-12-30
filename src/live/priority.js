// Keep speculative graphics work off an active drag. Transfer starts
// immediately. Once a frame settles, service one waiting part at a time.
// Never compete with a requested transition, or wait on a retired visit.
export function postpone(counter, job, now) {
  if(job.urgent || counter.next!==job || job.index<=counter.index ||
     counter.phase!=='inspect')return false
  // A finger down is a hard barrier, even at the end of the minute.
  // The next deal can still promote the job to urgent at any time.
  // Give the hand time to reposition after a pinch. On a backlogged
  // device a single upload between two gestures can outlast the drag.
  const recovery = counter.director?.protect ? 1550 : 320
  return !!counter.exposing || counter.inMotion || !!counter.occupied?.() ||
    now-job.timing.begin<750 || now-(counter.lastGesture??-Infinity)<recovery
}

// Warn immediately via the HUD. Keep the visitor in the last displayed
// pose while the hand moves, and don't stretch two seconds of impatience
// over eight slow draws on a saturated GPU.
export function reactionStep(act, dt, occupied) {
  if (act.kind !== 'wait') return Math.min(.28, dt)
  if (occupied) return 0
  return act.time ? dt : Math.min(.28, dt)
}

// The browser can run several animation callbacks while the two canvases
// are still behind the last few handoff draws. HUD and input remain live.
// The first real action wins immediately, regardless of either fence.
export function expose(counter, fence) {
  counter.exposing=null
  if(!counter.director.protect)return
  const ticket=counter.exposing={}
  const current=()=>counter.exposing===ticket
  const done=()=>{if(current())counter.exposing=null}
  return Promise.allSettled([counter.venue.renderer,counter.renderer].map(async r=>
    fence(r.getContext(),current,12000)
  )).then(done)
}

export function holdFirstFrame(counter,automatic) {
  if (!counter.exposing) return false
  if (automatic && !counter.occupied?.()) return true
  counter.exposing=null
  return false
}
