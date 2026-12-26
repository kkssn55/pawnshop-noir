import * as T from 'three'
import { compact } from './motion.js'
import { liftFrom } from './props.js'

// The second Tripo balance has three runs of open links per plate.
// Work up each of the six measured centrelines to reduce wire gauge
// without flattening links or breaking the joins at the pan lip.
const runs=[
  [[-.397,-.039],[-.161,-.039],[-.262,.141]],
  [[.329,-.129],[.159,.032],[.398,.035]]
]
const step=T.MathUtils.smoothstep
const mix=T.MathUtils.lerp

function suspend(geo, side, hinge, dish, play) {
  const p=geo.attributes.position
  const center=side*.343
  const lift=play?.54:.93
  for(let i=0;i<p.count;i++){
    let x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const t=step(y,.272,.319)*(1-step(y,.544,.65))
    const k=(y-.264)/.383
    const hook=side*(side>0?.273:.271)
    if(t){
      let best=1,cx=x,cz=z
      for(const [a,b] of runs[+(side>0)]){
        const u=mix(a,hook,k),v=b*(1-k)
        const d=(u-x)**2+(v-z)**2
        if(d<best){best=d;cx=u;cz=v}
      }
      const gauge=t*(play?.441:.162)
      x=mix(x,cx,gauge)
      z=mix(z,cz,gauge)
    }
    // Turn the left plate so both pairs of front links frame the goods.
    // Match its two sockets to the existing skin bones, down to the
    // floor of the dish. The original texture coordinates travel with it.
    const neck=step(y,.265,.652)
    const dx=x-mix(side*.276,hook,neck)
    const dz=z-.001*(1-neck)
    const r=side*(play?1.123:1.103)
    const turn=side*(play?.104:.356)
    x=center+r*(Math.cos(turn)*dx+Math.sin(turn)*dz)
    z=r*(Math.cos(turn)*dz-Math.sin(turn)*dx)
    const plate=dish+(y-.2093)*lift
    const rim=dish+.055*lift
    const link=mix(rim,hinge,(y-.264)/.392)
    y=mix(plate,link,step(y,.257,.275))
    p.setXYZ(i,x,y,z)
  }
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
}

export function suspension(scan, mesh, beam, dish, play) {
  const source=scan?.children[0]
  if(!source?.name.startsWith('tripo_node_c91a9b7d'))return
  const light=compact(source)
  const stock=light ? {children:[{name:source.name,geometry:light,material:source.material}]}:scan
  const trays=[]
  const hook=play?.004:-.016
  for(const side of [-1,1]){
    const part=liftFrom(stock,'c91a9b7d',(x,y)=>side*x>.112 && y>.168 && y<.659)
    if(!part){
      for(const tray of trays){
        tray.removeFromParent()
        tray.geometry.dispose()
        tray.material.dispose()
      }
      return
    }
    const {geo,mat,name}=part
    suspend(geo,side,beam+hook,dish,play)
    const pan=mesh.getObjectByName(side<0?'Pan_L':'Pan_R')
    const tray=new T.Mesh(geo,mat)
    tray.name=name+(side<0?'_consignment':'_payout')
    tray.position.set(-side*.343,-hook-beam,0)
    tray.receiveShadow=mesh.receiveShadow
    tray.castShadow=mesh.castShadow
    pan.add(tray)
    trays.push(tray)
  }
  // Move the pivots only after both pans have been fitted. A replacement
  // scan with no usable plates retains the untouched four-link rig.
  for(const tray of trays)tray.parent.position.y=hook
  return trays
}

// Remove the old plates and all four original runs. The stem and foot
// remain. Work on a private copy after selecting the camera mesh, so the
// digital scale in the archive keeps all of its original index ranges.
export function removePlates(geo) {
  const skin=geo.attributes.skinIndex
  const old=geo.index.array, indices=[]
  const last=geo.userData.pan?.full || old.length
  for(let i=0;i<last;i+=3){
    const a=old[i],b=old[i+1],c=old[i+2]
    if(skin.getX(a)<2 && skin.getX(b)<2 && skin.getX(c)<2)indices.push(a,b,c)
  }
  geo.setIndex(indices)
  geo.setDrawRange(0,indices.length)
  delete geo.userData.pan
}

// Use the taller scan's turned stem in the teaser. Its lower ferrule is
// wider than the contract scale's. Keep the cabriole feet underneath it.
export function standard(scan,post) {
  const part=liftFrom(scan,'c91a9b7d',(x,y,z)=>y>.139 && y<.696 && Math.abs(x)<.103)
  if(!part)return
  const {geo,mat,name}=part
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)-.003,y=p.getY(i),z=p.getZ(i)
    const a=Math.atan2(x,z)
    const collar=1-step(y,.163,.22)
    const band=step(y,.142,.155)*(1-step(y,.174,.203))
    const fluting=Math.cos(a*22+4*Math.sin(a*8+y*96))
    const shell=.084*fluting*band+.04*Math.cos(24*a)*step(y,.182,.238)*(1-step(y,.286,.314))
    const crest=1-step(y,.678,.697)
    const k=(1.114+.657*collar+shell)*(.581+.419*crest)
    const h=y<.295?.047+(y-.14)*1.247:.24+(y-.295)*1.018
    p.setXYZ(i,x*k,h,z*k)
  }
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  const stem=new T.Mesh(geo,mat)
  stem.name=name+'_baluster'
  stem.castShadow=stem.receiveShadow=true
  post.add(stem)
  return stem
}
