import * as T from 'three'
import { Pawnshop } from '../src/scene/set.js'
import { loadModel, prepareModels } from '../src/scene/models.js'
import { reflectionMap } from '../src/scene/craft.js'
import { Reels, cast } from '../src/scene/shots.js'
import { dressOwner, dressVito } from '../src/scene/wardrobe.js'

const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
renderer.autoClear = false
renderer.setSize(innerWidth, innerHeight)
renderer.info.autoReset = false
document.body.appendChild(renderer.domElement)
const set = new Pawnshop(renderer,reflectionMap())
const counter = { venue: { set } }
const prep = ['scale','boss','fake_gem']
const originals = new Set()
const record = root => root.traverse(n => {
  if (n.isMesh && n.name.startsWith('tripo_node_')) originals.add(n.geometry.uuid)
})
let ranges, reels
window.stage = (async () => {
  if (!await set.prepareSalon()) throw Error('The GLB set did not load')
  Object.values(set.library).forEach(record)
  prepareModels(prep)
  counter.enforcer = await loadModel('vito')
  if (!dressVito(counter.enforcer,set.library.coat_rack)) throw Error('Missing fedora')
  record(counter.enforcer)
  const castForTeaser = await cast(counter,'teaser')
  Object.values(castForTeaser).forEach(record)
  dressOwner(castForTeaser.boss)
  counter.performer = castForTeaser.boss
  counter.scale = {root:castForTeaser.scale}
  counter.goods = {fake_gem:castForTeaser.jewel}
  // Replaying from the ledger must reuse precisely the models from the
  // first handoff, including the stone before its red finish is applied.
  const replay = await cast(counter,'teaser')
  for (const key of ['boss','scale','jewel']) {
    if (replay?.[key] !== castForTeaser[key]) throw Error('Replay changed '+key)
  }
  ranges = new Map()
  for (const root of Object.values(castForTeaser)) root.traverse(n => {
    if (n.geometry) ranges.set(n.geometry,{ ...n.geometry.drawRange })
  })
  return Object.keys(set.library).length
})()

window.strike = () => {
  reels?.close()
  if (set.props.children.length) throw Error('Cast left on stage')
  for (const [geo,range] of ranges) {
    if (geo.drawRange.start !== range.start || geo.drawRange.count !== range.count) {
      throw Error('Reduced draw range persisted after Skip')
    }
  }
  reels = null
}

window.frame = async ({id,time,orbit,economy}) => {
  if (reels?.id !== id) {
    window.strike()
    reels = new Reels(set,id,await cast(counter,id),economy)
    renderer.shadowMap.autoUpdate = !economy
  }
  if (reels.id !== id) throw Error('Wrong reel ' + reels.id)
  if (id === 'ledger' || id === 'clean') {
    if (set.nodes.slip.value !== set.receipts[id === 'ledger' ? 2 : 1]) throw Error('Wrong receipt')
  }
  renderer.info.reset()
  const at = performance.now()
  reels.draw(time,false,orbit)
  const meshes = []
  set.scene.traverseVisible(n => {
    if (!n.isMesh) return
    if (!originals.has(n.geometry.userData.source || n.geometry.uuid)) throw Error('Non-Tripo mesh on set: '+n.name)
    meshes.push(n.name)
  })
  const image = renderer.domElement.toDataURL('image/jpeg',.94)
  const ms = Math.round(performance.now()-at)
  const {triangles,calls} = renderer.info.render
  const stones = reels.gems.filter(g=>g.visible).length
  const coins = reels.tokens.filter(g=>g.visible).length
  const notes = reels.cash?.count ?? 0
  const latch = !!reels.key?.visible
  const signed = !!set.nodes.hand_closeup.visible
  const paws = reels.paws?.length ?? 0
  const ledger = set.nodes.ledger.position.toArray()
  return {id,time,ms,triangles,calls,meshes:meshes.length,stones,coins,notes,latch,signed,paws,ledger,
    shadow:renderer.shadowMap.autoUpdate, eye:set.camera.position.toArray(), image}
}

// Check the real cover, not its projected rectangle. A hand can appear
// over the ledger in a still while passing behind it in world space.
window.grip=()=>{
  const ray=new T.Raycaster()
  const down=new T.Vector3(0,-1,0)
  const {counter,ledger}=set.nodes
  const contact=(paw,surface)=>{
    const {part,position}=paw.geometry.attributes
    const tips=[]
    for(let i=0;i<position.count;i++) {
      if(part.getX(i)===2) tips.push(new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(paw.matrixWorld))
    }
    tips.sort((a,b)=>a.y-b.y)
    const local=surface.worldToLocal(tips[0].clone()).toArray()
    let clearance=Infinity,hits=0
    // Use the lowest point plus a sample across the other three claws.
    for(let i=0;i<tips.length;i+=9) {
      const point=tips[i]
      ray.set(new T.Vector3(point.x,1.25,point.z),down)
      const face=ray.intersectObject(surface,true)[0]
      if(!face) continue
      hits++
      clearance=Math.min(clearance,point.y-face.point.y)
    }
    return {hits,clearance,local}
  }
  return [2.28,7.78,8.06,8.4,8.74,9,9.25,11.4].map(time=>{
    reels.hook(time)
    set.scene.updateMatrixWorld(true)
    const moving=time>=7.78 && time<=9.25
    return {
      time, moving, right:contact(reels.paws[0],moving?ledger:counter),
      left:contact(reels.paws[1],counter)
    }
  })
}
