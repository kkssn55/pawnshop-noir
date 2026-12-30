import { opening } from '../live/rail.js'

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

// Use the same path and optical axis as the 3D stage. A long render at
// the sharp turn around the receiver must not cost a whole pan. In a
// straighter stretch, use the extra travel to catch the recorded breath.
// These limits apply to a *late* presentation only, never a fixed rate.
const cone=Math.cos(7*Math.PI/180)
// The receiver and the book are at opposite edges of a very shallow
// field. Reserve the intervening views of the cash, even if the browser
// coalesces two presentations near the end of a spoken phrase.
const counterCone=Math.cos(2.3*Math.PI/180)
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
function near(a,b,limit) {
  if(distance(a.view,b.view)>.47 || distance(a.guest,b.guest)>.34 ||
     Math.abs(a.door-b.door)>.29 || Math.abs(a.outside-b.outside)>.15 ||
     Math.abs(a.view[6]-b.view[6])>.93 ||
     Math.abs(a.guest[3]+a.guest[4]-b.guest[3]-b.guest[4])>.21)return false
  const p=a.view, q=b.view
  const x=p[3]-p[0], y=p[4]-p[1], z=p[5]-p[2]
  const u=q[3]-q[0], v=q[4]-q[1], w=q[5]-q[2]
  return x*u+y*v+z*w >= limit*Math.hypot(x,y,z)*Math.hypot(u,v,w)
}

export function trackTime(current,target,entrance) {
  if(target<=current)return current
  let hi=Math.min(target,current+.38)
  if(!entrance || hi-current<=.09)return hi
  const limit=current>=11.38 && current<16.25 ? counterCone : cone
  const last=opening(current)
  if(near(last,opening(hi),limit))return hi
  let lo=current
  for(let i=0;i<6;i++) {
    const mid=(lo+hi)*.5
    if(near(last,opening(mid),limit))lo=mid
    else hi=mid
  }
  return lo
}

export function cueTime(seconds,media,part) {
  const track=Math.max(seconds,part.from)
  if(media<part.from || track>=part.end) return track
  // Even if the driver blocked until the breath, display the line on its
  // own shot. Never traverse into the next actor's line on a late event.
  return Math.max(track,Math.min(part.end-.001,media))
}
