// Keep speculative graphics work off an active drag. Transfer starts
// immediately. Once a frame settles, service one waiting part at a time.
// Never compete with a requested transition, or wait on a retired visit.
export function postpone(counter, job, now) {
  if(job.urgent || counter.next!==job || job.index<=counter.index ||
     counter.phase!=='inspect')return false
  // A finger down is a hard barrier, even at the end of the minute.
  // The next deal can still promote the job to urgent at any time.
  return counter.inMotion || !!counter.occupied?.() ||
    now-job.timing.begin<750 || now-(counter.lastGesture??-Infinity)<320
}

// Warn immediately via the HUD. Keep the visitor in the last displayed
// pose while the hand moves, and don't stretch two seconds of impatience
// over eight slow draws on a saturated GPU.
export function reactionStep(act, dt, occupied) {
  if (act.kind !== 'wait') return Math.min(.28, dt)
  if (occupied) return 0
  return act.time ? dt : Math.min(.28, dt)
}
