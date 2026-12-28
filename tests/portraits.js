import * as T from 'three'
import { requestSlot, readModel } from '../src/scene/models.js'
import { drawOrbit, prepareOrbit } from '../src/scene/orbit.js'
import { motionDetail } from '../src/scene/motion.js'
import { reflectionMap, disposeObject } from '../src/scene/craft.js'
import { dressVito, dressOwner } from '../src/scene/wardrobe.js'

// Inspect a second, unrigged decode of each delivered GLB. Check every
// vertex above the collar (including whiskers, ears and spectacles) in
// head space, after skinning and after moving the whole character.
const actors = {
  luca: { min: .785, x: -.014, y: .862, size: .352 },
  mara: { min: .8, x: -.037, y: .87, size: .324 },
  vito: { min: .764, y: .684, x: -.032, size: .439, gain: 1.044, dress: dressVito },
  boss: { min: .824, y: .681, size: .477, gain: 1.183, dress: dressOwner }
}
const turns = { front: [0,0], quarter: [-.613,.057], side: [1.147,-.063], reset: [0,0] }
const render = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
render.setSize(640,640)
render.setClearColor(0x212127)
const scene = new T.Scene()
scene.environment = reflectionMap()
const key = new T.DirectionalLight(0xffdebc, 3.07)
const rim = new T.DirectionalLight(0xffe9cf, 1.92)
key.position.set(-3,5,5)
rim.position.set(3,2,-5)
scene.add(key, rim, new T.AmbientLight(0xe8f1ff,1.53))

function closeup(root, target, size) {
  const w = size/2
  const camera = new T.OrthographicCamera(-w,w,w,-w,.02,20)
  camera.position.copy(target).z += 3
  camera.lookAt(target)
  scene.add(root)
  render.render(scene,camera)
  root.removeFromParent()
  return render.domElement.toDataURL('image/jpeg', .98)
}

// Simulate a stale GLB supplied under a current URL without putting the
// discarded art back in the repository. Change only the fixed-width node ID
// in the JSON chunk. The real geometry and textures remain valid.
async function staleScans(id,bytes) {
  const length=new DataView(bytes).getUint32(12,true)
  const info=new TextDecoder().decode(new Uint8Array(bytes,20,length))
  const current={luca:'ae1643f9',mara:'3093bbc3',vito:'1e907e6f',boss:'f63a0eca'}[id]
  if (!info.includes('tripo_node_'+current)) throw Error('Unexpected actor in '+id+'.glb')
  const retired=['c1034588','9853e587','ab313a3b','e97b1002','3171517f','f663a18b']
  for(const key of retired) {
    const fake=bytes.slice(0)
    const json=info.replaceAll('tripo_node_'+current,'tripo_node_'+key)
    new Uint8Array(fake,20,length).set(new TextEncoder().encode(json))
    if (await readModel(id,fake)) throw Error(id+' accepted an obsolete scan '+key)
  }
  return retired.length
}

window.check = async id => {
  prepareOrbit(id)
  const bytes = await requestSlot(id)
  const rejected = await staleScans(id,bytes)
  const source = await readModel('reference', bytes.slice(0))
  const fitted = await readModel(id, bytes)
  const rack = id === 'vito' ? await readModel('hd_coat_rack') : null
  for (const model of [source,fitted]) {
    model.scale.setScalar(1)
    model.children[0].position.set(0,0,0)
  }
  const { min, gain = 1, dress, x = 0, y, size } = actors[id]
  dress?.(fitted,rack)
  const mesh = fitted.children[0].children[0]
  const head = fitted.getObjectByName('Head')
  const jacket = fitted.getObjectByName('Jacket')
  const gaze = fitted.getObjectByName('Gaze')
  const from = source.children[0].children[0].geometry.attributes
  const to = mesh.geometry.attributes
  const ref = new T.Vector3()
  const posed = new T.Vector3()
  const diff = new T.Vector3()
  const inverse = new T.Matrix4()
  const vertices = []
  const issues = { weights:0, uv:0, normal:0 }
  for (let i=0; i<from.position.count; ++i) {
    const p = ref.fromBufferAttribute(from.position,i)
    if (p.y < min && !(id==='boss' && p.y>.787 && Math.abs(p.x)<.088 && p.z>.10)) continue
    vertices.push(i)
    const joint=mesh.skeleton.bones[to.skinIndex.getX(i)]
    if (joint!==head || to.skinWeight.getX(i)!==1) issues.weights++
    if (to.uv.getX(i)!==from.uv.getX(i) || to.uv.getY(i)!==from.uv.getY(i)) issues.uv++
    if (!posed.fromBufferAttribute(to.normal,i).equals(diff.fromBufferAttribute(from.normal,i))) issues.normal++
  }
  // Translation from the scan origin to the collar is allowed. Anisotropic
  // scale, shear, micro-offsets, stray ears and an extra eye layer are not.
  const first=vertices[0]
  const offset = posed.fromBufferAttribute(to.position,first).clone()
    .addScaledVector(ref.fromBufferAttribute(from.position,first),-gain)
  const center = new T.Vector3(x,y,.045)
  const raw = center.clone().sub(offset).divideScalar(gain)
  const images = { source: closeup(source,raw,size/gain) }
  let error = 0, movingTriangles = 0, orbitTriangles = 0
  for (const [label,[yaw,pitch]] of Object.entries(turns)) {
    head.rotation.set(pitch,yaw,-.06*yaw)
    jacket.rotation.set(.038*yaw,-.08*yaw,.02*yaw)
    gaze.position.x=.01*yaw
    fitted.updateMatrixWorld(true)
    images[label] = closeup(fitted,center,size)
    // Also exercise the actual mobile counter path. The artist's camera
    // and the in-game turntable use different index streams.
    if (id==='luca' || id==='mara') {
      const original = mesh.geometry
      const until = performance.now() + 5000
      do {
        drawOrbit(fitted,true,()=>{
          if (mesh.geometry === original) return
          orbitTriangles = mesh.geometry.index.count/3
          if (label !== 'reset') images['turn-'+label] = closeup(fitted,center,size)
        })
        if (mesh.geometry !== original) throw Error('Turntable mesh persisted on '+id)
        if (orbitTriangles) break
        await new Promise(resolve=>requestAnimationFrame(resolve))
      } while (performance.now() < until)
      if (!orbitTriangles) throw Error('Turntable stream missing on '+id)
    }
    if (label==='quarter') {
      const still = mesh.geometry
      const undo = motionDetail(fitted)
      if (mesh.geometry !== still) throw Error('Reduced facial geometry in motion on '+id)
      movingTriangles=mesh.geometry.index.count/3
      images.motion=closeup(fitted,center,size)
      undo()
    }
    inverse.copy(head.matrixWorld).invert().multiply(mesh.matrixWorld)
    const bind=mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(head)]
    for (const i of vertices) {
      const actual = mesh.getVertexPosition(i,posed).applyMatrix4(inverse)
      const expected = ref.fromBufferAttribute(from.position,i).multiplyScalar(gain).add(offset)
      // The head origin in bind space is fixed across all four samples.
      expected.applyMatrix4(bind)
      error = Math.max(error, actual.distanceTo(expected))
    }
  }
  let overlays = 0
  head.traverse(child => {
    if (child.isMesh && !child.name.endsWith('_fedora')) overlays++
  })
  const rgba = !!mesh.material.map.isDataTexture
  const name = mesh.name
  const stable = images.reset === images.front
  delete images.reset
  disposeObject(source)
  disposeObject(fitted)
  if (rack) disposeObject(rack)
  return { id, name, rejected, movingTriangles, orbitTriangles, vertices:vertices.length, overlays, rgba, error, issues, stable, images }
}
