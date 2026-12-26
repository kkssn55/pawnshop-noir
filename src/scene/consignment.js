import * as T from 'three'
import { panFit } from './pan-fit.js'
import { jewel, mint } from './loot.js'

// A small stake travels down with the scales. When the camera reaches the
// plate the dealer tips in a second handful. The handoff stays deterministic
// when scrubbing, including the frame where two falling coins cross paths.
// Impact time, ruby, pan centre (x,z), size, and the three resting angles.
const order=[
  [0,0, .000, .000,.87,.024,-.27,.017],
  [0,0,-.178,-.178,.84,.183,.04,-.21],
  [0,0, .072,-.259,.89,.231,.144,.063],
  [0,0, .227,-.005,.76,-.006,-.26,.234],
  [0,0, .109, .214,.82,-.196,.149,.13],
  [0,0,-.116, .233,.794,-.237,-.04,-.137],
  [0,1,-.251, .038,.425,.398,1.04,.58],
  [0,1, .272,-.112,.379,.13,-1.231,.637],
  [5.48,0, .213, .181,.76,-.104,-.24,.284],
  [5.69,0,-.039,-.184,.772,.214,.187,-.129],
  [5.89,1,-.098,-.236,.416,.289,2.63,.784],
  [6.08,0,-.038, .057,.794,-.111,-.33,.016],
  [6.22,1, .024, .299,.417,.299,-.597,-.84],
  [6.43,1,-.219, .182,.402,.363,-.34,.44],
  [6.57,0, .263, .116,.755,-.243,.066,.188],
  [6.73,0,-.041, .099,.847,.292,-.121,.198]
]
const tau=2*Math.PI

export function consignment(reels,template,kit) {
  const socket=reels.balance.cargo
  const stone=jewel(template,true,reels.materials)
  const coin=mint(kit)
  const seat=panFit(socket,reels.gilt?.trays?.[0],.183)
  if(coin)reels.materials.push(coin.geometry,coin.material)
  const landings=[]
  for(const [at,red,x,z,size,rx,ry,rz] of order){
    if(!red&&!coin)continue
    const piece=(red?stone:coin).clone()
    const collection=red ? reels.gems : reels.tokens
    collection.push(piece)
    piece.scale.multiplyScalar(size)
    piece.rotation.set(rx,ry,rz)
    piece.position.set(x,0,z)
    socket.add(piece)
    const estimate=.042+(red?.026:0)+landings.length*.0041
    const y=seat?.place(piece,estimate) ?? estimate
    landings.push({at,red,x,y,z,rx,ry,rz,piece})
  }
  return time=>{
    let angle=.047
    for(const {at,red,x,y,z,rx,ry,rz,piece} of landings){
      const duration=red?.471:.387
      const t=time-at
      const before=at?T.MathUtils.clamp(-t/duration,0,1):0
      const since=Math.max(0,t)
      const rebound=at?Math.sin(since*19.)*Math.exp(-since*6.3):0
      const fall=before*(1.72-.72*before)
      piece.visible=before<1
      piece.position.set(x*(1-.79*fall),y+2.3*fall+Math.abs(rebound)*.242,z*(1-.83*fall))
      piece.rotation.set(rx+tau*before,ry-4.23*before,rz+.433*rebound)
      if(at&&t>=0)angle+=(red?.022:.009)*(1-Math.cos(since*16)*Math.exp(-since*4.2))
    }
    return angle
  }
}


// Follow the metal down, drift left along the rim and settle on the pile.
// These lens marks drive the same continuous dolly as Vito's contract.
export const reveal=[
  [0,   -.43, .438,1.949,-.076,.459,32.08],
  [1.61,-.293,.461,1.789,-.062,.474,29.72],
  [2.81,-.208,.408,1.456,-.099,.459,32.51],
  [4.33,-.372,.411,1.009,-.171,.401,37.09],
  [5.37,-.584,.401,.759, -.234,.347,37.84],
  [6.72,-.679,.396,.61,  -.29,.315,37.21],
  [8.18,-.724,.38,.539,  -.329,.306,36.33],
  [12.1,-.778,.371,.49,  -.373,.307,33.77],
  [15,  -.799,.365,.48,  -.394,.31,32.52]
]
