// Keep speculative graphics work off an active drag. Transfer starts
// immediately. Once a frame settles, service one waiting part at a time.
// Never compete with a requested transition, or wait on a retired visit.
export function postpone(counter, job, now) {
  if(job.urgent || counter.next!==job || job.index<=counter.index ||
     counter.phase!=='inspect')return false
  const age=now-job.timing.begin
  // Even a continuous examination leaves the second half of the
  // customer's minute for the incoming visitor. A deal bypasses the gate.
  if(age>=30000)return false
  if(age<750)return true
  return counter.inMotion || now-(counter.lastGesture??-Infinity)<320
}
