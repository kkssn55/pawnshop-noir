// Offline art-reference pass. This is only bundled by tools/references.mjs.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { reflectionMap, disposeObject } from '../src/scene/craft.js'
import { makeCustomer } from '../src/scene/customer.js'
import { makeScale } from '../src/scene/scale.js'
import { pieces } from '../src/scene/collection.js'
import { makeGood } from '../src/scene/goods.js'
import { alignScan, calibrate, repairTangents } from '../src/scene/tripo.js'
import { dressCaller, dressOwner, dressVito } from '../src/scene/wardrobe.js'

const studio = new T.Scene()
const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader()).setMeshoptDecoder(MeshoptDecoder)
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 50)
camera.position.z = 12
const background = new T.Color(0x8c9193)
studio.environment = reflectionMap()
studio.environmentIntensity = 1.03
studio.add(new T.HemisphereLight(0xfff5e8, 0xbbc0ce, 0.94))
for (const [x, y, z, power, color] of [
  [4, 6, 4, 2.38, 0xffe8ce], [-4, 1, 3, 1.21, 0xcceaff],
  [-3, 5, -3, 3.28, 0xdfeeff], [3, 3, -3, 2.4, 0xffd5a1]
]) {
  const lamp = new T.DirectionalLight(color, power)
  lamp.position.set(x, y, z)
  studio.add(lamp)
}
const figures = ['luca', 'mara', 'vito', 'boss']
const pivot = new T.Group()
studio.add(pivot)

window.install = async (id, glb, fitted = false) => {
  for (const child of [...pivot.children]) disposeObject(child)
  let object
  if (glb) {
    object = (await loader.loadAsync(glb)).scene
    repairTangents(object)
    if (fitted) {
      const root = new T.Group()
      root.name = id
      const scan=calibrate(object,id)
      if (!figures.includes(id) || !scan) throw Error('Cannot fit ' + id)
      root.userData.calibrated = true
      if(scan.portrait) root.userData.portrait=scan.portrait
      root.add(object)
      if (id === 'vito') {
        const rack = (await loader.loadAsync('hd_coat_rack.glb')).scene
        repairTangents(rack)
        if (!dressVito(root, rack)) throw Error('Missing felt hat')
      } else if (id === 'boss') dressOwner(root)
      else dressCaller(root)
      object = root
    } else alignScan(object, id)
  } else if (figures.includes(id)) {
    object = makeCustomer(figures.indexOf(id)).root
    // Omit the contact shadow intended for the counter, keep facial details.
    object.traverse(node => {
      if (node.geometry?.type === 'PlaneGeometry' && node.geometry.parameters.width > 4) node.visible = false
    })
  } else if (id === 'scale') {
    object = makeScale(true).root
    object.children[0].rotation.x = 0
  } else if (pieces[id]) object = pieces[id]()
  else object = makeGood(id)
  pivot.add(object)
}

window.still = (x, y, pixels, transparent = false, closeup = false) => {
  renderer.setSize(pixels, pixels)
  studio.background = transparent ? null : background
  pivot.rotation.set(x, y, 0)
  pivot.position.set(0, 0, 0)
  pivot.updateMatrixWorld(true)
  const bounds = new T.Box3()
  const point = new T.Vector3()
  pivot.traverseVisible(node => {
    const p = node.geometry?.attributes.position
    if (!p) return
    // The felt hat shares a buffer with the coat stand. Ignore vertices
    // outside the visible index range when measuring the actor's height.
    const indices = closeup && node.geometry.index?.array
    for (let i = 0; i < (indices ? indices.length : p.count); i++) {
      bounds.expandByPoint(point.fromBufferAttribute(p, indices ? indices[i] : i).applyMatrix4(node.matrixWorld))
    }
  })
  const center = bounds.getCenter(new T.Vector3())
  const size = bounds.getSize(new T.Vector3())
  pivot.position.copy(center).negate()
  if (closeup) {
    // Keep eye level, crop and scale stable through the full turn.
    const actor = pivot.children[0]
    const width = { luca: .59, mara: .69, vito: .79, boss: .83 }[actor.name]
    pivot.position.y = width * .424 - bounds.max.y
    camera.zoom = 2 / width
  } else camera.zoom = (transparent ? 1.88 : 1.71) / Math.max(size.x, size.y)
  camera.updateProjectionMatrix()
  renderer.render(studio, camera)
  return renderer.domElement.toDataURL('image/png').split(',')[1]
}
