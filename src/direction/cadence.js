// A recorded breath can absorb a GPU stall. A syllable cannot.
// Keep a single ordinary MP3 on a responsive display. When a complete
// second rendering of the title is slow, build media fragments on the
// *same* file. Use only boundaries inside the supplied silent intervals.
export function breaths(print) {
  const times=[0]
  const {captions,duration}=print
  for(let i=1;i<captions.length;i++){
    const gap=captions[i].start-captions[i-1].end
    if(gap>=.48) times.push(captions[i-1].end+Math.min(.24,gap*.39))
  }
  return times.map((from,index)=>{
    const to=times[index+1]??duration
    return {from,to,tail:index===times.length-1,end:captions.findLast(c=>c.end<=to)?.end??to}
  })
}

// Even a multi-second stall must not jump past the door or the phone.
// Allow a gentler catch-up on almost stationary shots. This is an upper
// limit on distance per frame, never a fixed delay or FPS override.
export function trackTime(current,target,entrance) {
  if(target<=current)return current
  const step=!entrance?.38:
    current<.96?.34:
    current<3.67?.21:
    current<5.15?.32:
    current<10.94?.225:
    current<15.6?.37:.294
  return Math.min(target,current+step)
}

export function cueTime(seconds,media,part) {
  const track=Math.max(seconds,part.from)
  if(media<part.from || track>=part.end) return track
  // Even if the driver blocked until the breath, display the line on its
  // own shot. Never traverse into the next actor's line on a late event.
  return Math.max(track,Math.min(part.end-.001,media))
}
