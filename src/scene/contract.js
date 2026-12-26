import * as T from 'three'

// Camera marks from the brim, chin, scale and window in On the Hook.
// Each row contains time, lens position, target x/y and vertical FOV.
// The camera travels in real space so the foreground sweeps across
// the frame faster than Vito and the street stays behind the shelves.
const marks = [
  [0,    -.895,.82,3.89,-.021,.58,21.31],
  [2.28, -.714,.735,3.215,.004,.575,21.76],
  [4.6,  -.53,.635,2.522,.005,.558,21.72],
  [6.82, -.39,.63,1.97,.061,.556,22.82],
  [9.28, -.256,.623,1.389,.077,.551,23.59],
  [11.4, -.329,.631,1.86,.061,.572,23.71],
  [15,   -.291,.629,1.73,.071,.568,23.65]
]

export function dolly(t,track=marks) {
  const index = track.findIndex(row => row[0] > t)
  if (index < 0) return track.at(-1)
  if (index === 0) return track[0]
  const b = track[index-1], c = track[index]
  const a = track[index-2] ?? b, d = track[index+1] ?? c
  const k = (t-b[0])/(c[0]-b[0])
  return b.map((v,i) => {
    const m = (c[i]-a[i])*.5, n = (d[i]-v)*.5
    return v + k*(m + k*(3*(c[i]-v) - 2*m - n + k*(2*(v-c[i])+m+n)))
  })
}

export function offerLens(set, time) {
  const [,x,y,z,u,v,fov] = dolly(time)
  const focus = set.aim([x,y,z],[u,v,-.92],fov,16/9)
  return {focus:focus-.087,iris:.0117,dust:.063,diffusion:1,warmth:-.039,lift:1.13,neon:null,ember:null}
}
