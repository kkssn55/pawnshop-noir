// Exercise the actual moving table without the HUD or the film overlay.
// A valid inspector's table is made from identifiable decoded Tripo scans.
import * as T from 'three'
import { Balance, GOODS, REVIEW } from '../src/game/balance.js'
import { loadModel } from '../src/scene/models.js'
import { reflectionMap } from '../src/scene/craft.js'
import { Pawnshop } from '../src/scene/set.js'
import { ScaleBout } from '../src/scene/scale-bout.js'
import { dressOwner } from '../src/scene/wardrobe.js'
import { externalScale } from '../src/scene/scale.js'
import salon from '../src/salon.json'

const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.info.autoReset=renderer.autoClear=false
renderer.setSize(innerWidth,innerHeight)
document.body.appendChild(renderer.domElement)
const env=reflectionMap()
const sources=new Map()
const check=(condition,message)=>{if(!condition)throw Error(message)}
const record=(name,object)=>object.traverse(n=>{
  if(n.isMesh)sources.set(n.geometry.uuid,name)
})
const id=mesh=>sources.get(mesh.geometry.userData.source||mesh.geometry.uuid)
const set=new Pawnshop(renderer,env)
const counter={renderer,env,w:innerWidth/innerHeight*10,venue:{set},turn:0,reveal:1}
const snapshot=[]
let bout

window.stage=(async()=>{
  const [boss,scale,...pieces]=await Promise.all(['boss','scale',...GOODS].map(loadModel))
  dressOwner(boss)
  counter.performer=boss
  counter.scale=externalScale(scale,true)
  counter.goods=Object.fromEntries(GOODS.map((key,i)=>[key,pieces[i]]))
  check(await set.prepareSalon(),'The counter could not be loaded')
  for(const [name,root] of Object.entries({...set.library,boss,scale,...counter.goods})){
    record(name,root)
    root.traverse(n=>{
      if(n.isMesh)snapshot.push([n,n.geometry,n.material,n.geometry.index?.count,n.geometry.drawRange.count])
    })
  }
  return Object.keys(set.library).length
})()

window.setTable=optional=>{
  bout?.close()
  for(const [n,geometry,material,indices,draw] of snapshot){
    check(n.geometry===geometry && n.material===material,'A gallery asset was replaced')
    check(geometry.index?.count===indices && geometry.drawRange.count===draw,'A cut leaked into the original')
  }
  // Repeat on the exact same source objects with all six new scans absent.
  const library={...set.library}
  if(!optional)for(const key of Object.keys(salon))delete library[key.slice(3)]
  counter.venue.set={library,lens:set.lens,nodes:set.nodes}
  bout=new ScaleBout(counter)
  return bout.jewellery.trays?.length || 0
}

const world=node=>node.getWorldPosition(new T.Vector3())
const down=new T.Vector3(0,-1,0)
function stampContact(stamp,ticket) {
  const from=world(stamp)
  const die=from.y+stamp.geometry.boundingBox.min.y
  from.y=.27
  const hit=new T.Raycaster(from,down).intersectObject(ticket)[0]
  check(hit,'The seal missed the ticket')
  return die-hit.point.y
}

// Probe the lowest corners of a settled item against the real dish.
// Include an offset sample near the rim, even for a perfectly flat base.
function contact(item,plate) {
  const points=[]
  item.traverse(n=>{
    if(!n.isMesh)return
    const p=n.geometry.attributes.position
    for(const i of n.geometry.index ? new Set(n.geometry.index.array) : Array.from({length:p.count},(_,i)=>i)){
      points.push(new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(n.matrixWorld))
    }
  })
  points.sort((a,b)=>a.y-b.y)
  const ray=new T.Raycaster()
  let clearance=Infinity
  const side=plate.material.side
  plate.material.side=T.DoubleSide
  for(const pt of points.slice(0,15)){
    const from=pt.clone()
    from.y+=.028
    ray.set(from,down)
    const hit=ray.intersectObject(plate)[0]
    if(hit)clearance=Math.min(clearance,pt.y-hit.point.y)
  }
  plate.material.side=side
  return clearance
}

window.frame=({name,round=2,status='playing',angle=0,turn=0,age=2,cover=0,
                goods=['gilt_bar','scrap_iron','broken_watch','fake_gem']})=>{
  counter.turn=turn
  const state=Object.assign(new Balance(()=>.87),{round,status,goods,angle,age,cover,running:7})
  renderer.info.reset()
  bout.draw(state,7)
  const viewed=new Set()
  let ticket,stamp,paw
  bout.scene.traverseVisible(n=>{
    if(!n.isMesh)return
    check(id(n),'Unknown mesh '+n.name)
    viewed.add(id(n))
    if(n.name.endsWith('_bill'))ticket=n
    if(n.name.endsWith('_inkStamp'))stamp=n
    if(n.name.endsWith('_cashier') && !paw)paw=n
  })
  const {trays}=bout.jewellery
  const {cargo,dish}=bout.rig
  if(status==='playing'){
    const {x,y,width}=counter.dishPoint
    const p=world(dish).project(bout.camera)
    check(Math.abs((p.x+1)/2-x)<1e-6 && Math.abs((1-p.y)/2-y)<1e-6,
      'Drop target moved off the pan')
    check(x-width/2>0 && x+width/2<1 && y>0 && y<1,'Drop target out of reach '+JSON.stringify(counter.dishPoint))
  }
  const gaps=[]
  if(name==='level' && trays){
    for(const piece of bout.loot.rack.children)gaps.push(contact(piece,trays[1]))
    for(const stone of bout.loot.lot)gaps.push(contact(stone,trays[0]))
  }
  if(name==='stamp')check(stamp && ticket && age>REVIEW-.276,'Missing stamp')
  const {triangles,calls}=renderer.info.render
  return {
    name, sources:[...viewed], gaps, triangles, calls, turn:bout.head.rotation.y,
    left:world(cargo).y, right:world(dish).y, paw:paw && world(paw).toArray(),
    seal:stamp?stampContact(stamp,ticket):null, stamp:stamp && id(stamp),
    image:renderer.domElement.toDataURL('image/jpeg',.94)
  }
}
