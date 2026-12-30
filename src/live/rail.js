// Author the rail in the same right-handed metres as the scanned shop.
// All shots use one eye, look point and lens. Monotone Hermite tangents
// prevent a close lens overshooting a mark into the object it is following.
export const mix = (a,b,u) => a+(b-a)*u
export const clamp01 = x => Math.min(1,Math.max(0,x))
export const smooth = x => (x=clamp01(x), x*x*(3-2*x))
export const between = (x,a,b) => smooth((x-a)/(b-a))
export const blend = (a,b,t) => a.map((x,i)=>mix(x,b[i],t))
const tangent = (a,b) => a*b>0 ? 2*a*b/(a+b) : 0

export function rail(stops) {
  const slopes=stops.map(([t,...values],i) => values.map((v,k)=>{
    if (i===0 || i===stops.length-1) return 0
    const a=stops[i-1], b=stops[i+1]
    return tangent((v-a[k+1])/(t-a[0]),(b[k+1]-v)/(b[0]-t))
  }))
  return time => {
    let i=0
    while(i<stops.length-2 && time>stops[i+1][0]) i++
    const a=stops[i], b=stops[i+1], d=b[0]-a[0], t=clamp01((time-a[0])/d)
    const s=smooth(t)
    return slopes[i].map((v,j)=>mix(a[j+1],b[j+1],s)+
      d*t*(1-t)*((1-t)*v-t*slopes[i+1][j]))
  }
}

export const lens = {
  title:[.88,.816,-5.02, .11,.78,-5.69, 36.7],
  wide:[-.338,.853,1.834, -.288,.308,-1.136,29.61],
  guest:[-.567,.701,.502, -1.033,.469,-1.37,29.74],
  eyes:[-.67,.611,.128, -1.014,.482,-1.379,27.4],
  present:[-.214,.753,1.626, -.546,.284,-.312,29.72],
  inspect:[-.062,1.156,2.74, -.039,.285,-.697,31.18],
  telephone:[-.971,.695,1.735, -1.51,.298,.397,30.15],
  receiver:[-1.218,.598,1.351, -1.543,.361,.408,28.8],
  debt:[.802,.879,1.824, .663,.113,.937,30.6],
  cash:[-.614,.677,1.353, -.309,.041,.672,27.62],
  safe:[.849,.788,-.391, 2.56,.298,-1.84,32.16],
  key:[.31,.518,1.006, .35,.03,.485,30.6],
  take:[.074,.519,1.354, .079,.029,.824,30.9],
  door:[.291,.84,1.558, 1.186,.394,-3.455,30.2],
  street:[-.273,.847,.934, -.972,.739,-3.411,31.8],
  ticket:[.245,.708,1.536, .284,.06,.557,30.54],
  contract:[.303,.874,1.059, .157,.087,.185,31.4],
  dawn:[-.315,.661,1.99, -.444,.828,-3.628,32.41]
}

// The visitor approaches the open leaf first. The lens follows on his
// right, over the desk and around the phone, without crossing through him.
export const entry = rail([
  [0,...lens.title],
  [1.33,1.791,.922,-5.272, .284,.769,-5.851,37.7],
  [2.415,2.191,.875,-6.852, -.179,.618,-5.337,40.5],
  [3.93,1.514,.795,-8.26, .083,.476,-3.87,41.02],
  [5.12,1.058,.695,-7.57, .67,.37,-3.81,39.24],
  [6.53,1.052,.691,-4.955, .958,.315,-2.923,37.24],
  [7.37,1.032,.708,-3.466, .562,.386,-1.46,36.80],
  [8.19,.923,.827,-1.915, -.532,.368,-.658,36.56],
  [9.16,.419,.989,-.36, -1.546,.396,-.338,35.7],
  [9.98,-.172,.877,.952, -1.61,.255,.315,33.34],
  [10.91,-.835,.707,1.679, -1.526,.298,.39,30.51],
  [11.91,...lens.telephone],
  [12.52,-.707,.81,1.951, -1.163,.244,.529,30.61],
  [13.73,.318,.918,1.981, .343,.101,.842,31.49],
  [14.67,...lens.debt],
  [15.71,.921,.861,1.747, .724,.108,.94,30.2],
  [16.78,.742,.825,2.115, -.012,.196,.289,31.9],
  [18.15,.219,.912,2.03, -.83,.431,-1.31,33.12],
  [19.53,-.348,.802,1.137, -1.036,.487,-1.38,31.41],
  [20.49,...lens.guest]
])
// x, height of the coat crop, z, root yaw, head yaw and pitch
export const seat=[-1.033,.048,-1.506,.181,.061,-.212]
export const walk = rail([
  [0,.34,.367,-5.84,.764,.073,-.194],
  [2.58,.34,.367,-5.84,.764,.019,-.118],
  [3.76,.594,.367,-5.386,.402,-.09,-.133],
  [5.41,1.018,.367,-3.861,.07,-.074,-.132],
  [6.53,.982,.367,-2.79,-.298,-.232,-.117],
  [7.71,.027,.367,-1.867,-1.042,-.053,-.083],
  [8.91,-.887,.367,-1.507,-.42,.233,-.106],
  [9.71,-1.033,.274,-1.489,.157,.126,-.033],
  [10.51,...seat]
])
export function opening(t) {
  const guest=walk(t)
  const steps=between(t,2.61,3.86)*(1-between(t,8.07,9.46))
  guest[1]+=.022*steps*Math.sin(12.7*t)
  return { view:entry(t), guest, stride:steps*Math.sin(6.35*t),
    door:between(t,3.79,5.27)*(1-between(t,8.12,9.96)),
    outside:1-between(t,6.32,8.53), lift:-1, dusk:0 }
}

export const subject = {
  luca:'guest', mara:'guest', vito:'guest', threat:'eyes', confession:'eyes',
  passage:'guest', alibi:'guest', shutter:'door', street:'street',
  debt:'debt', key:'key', telephone:'telephone', receiver:'receiver',
  safe:'safe', contract:'contract', ticket:'ticket', cash:'cash', dawn:'dawn'
}
export function destination(name,lot) {
  return name===lot?'present':(subject[name] || 'guest')
}

export const endings = {
  clean:[[0,'telephone'],[3.35,'cash'],[6.24,'debt'],[8.16,'key'],[10.46,'take'],[14.82,'dawn']],
  marked:[[0,'telephone'],[3.42,'cash'],[5.16,'debt'],[7.91,'safe'],[10.23,'key'],[12.13,'take'],[15,'guest']],
  arrested:[[0,'telephone'],[2.87,'door'],[5.12,'debt'],[8,'door']],
  silenced:[[0,'telephone'],[3.14,'guest'],[6.27,'eyes'],[7.12,'debt'],[8,'debt']],
  hook:[[0,'telephone'],[3.91,'guest'],[7.13,'eyes'],[9.41,'guest'],[12.1,'contract'],[15,'contract']]
}

// Keep the same eye and glass. Shift the optical centre while the case
// file slides in so the face or the whole rotary dial stays beside it.
// Three's film offset is measured in mm on the near projection plane.
export function filmShift(camera,fov,aspect,share) {
  if (!share) return 0
  return 2*share*aspect*Math.tan(fov*Math.PI/360)*camera.filmGauge*Math.min(aspect,1)
}

// The same dial remains in sight from the ring through the timed answer.
// Match the wider of the two sheets at both stops. A very short viewport
// can leave less than a quarter of the counter visible. Open the angle
// gradually on those screens only. Neither the phone nor the guest moves.
export function dialFit(w,h) {
  const aspect=w/h
  const open=h>510 || w>650 ? .35 : Math.max(.138, .964-Math.max(403/w,.65))
  const safe=open-.024
  const width=.405/Math.max(1.59,aspect)
  const shift=w>=1000 && h>510 ? .24 : Math.max(.286,.5-open/2)
  return {extra:shift-.24, widen:Math.max(0,width/safe-1)}
}
