import { traffic } from './traffic.js'
import { preparePackets } from '../live/packets.js'
import { retakeRevision, matchesRetake } from '../retakes.js'
import { firstSurface } from './surface.js'
import * as T from 'three'
import { touchDevice } from '../device.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import dracoWrapper from 'decoder:draco_wasm_wrapper.js'
import dracoWasm from 'decoder:draco_decoder.wasm'
import { disposeObject, vec } from './craft.js'
import slots from '../slots.json'
import { bounded } from './arrival.js'
import { GOODS } from '../game/balance.js'
import { calibrate, calibratedProbe, repairTangents, visitorFit } from './tripo.js'
import { useAppleTextures, hasScanColors } from './apple-textures.js'

let draco
function decoder(privateHeap) {
  if (draco && !privateHeap) return draco
  const manager = new T.LoadingManager()
  const urls = new Map()
  manager.setURLModifier(path => {
    if (!urls.has(path)) {
      const data = path.endsWith('wasm') ? dracoWasm : dracoWrapper
      urls.set(path, URL.createObjectURL(new Blob([data])))
    }
    return urls.get(path)
  })
  // Prime the embedded decoder before GLTFLoader starts any image work.
  // Safari can revoke blob access during navigation. Avoid starting new
  // decoder workers for a model whose textures have already been cancelled.
  const loader = new DRACOLoader(manager).setWorkerLimit(touchDevice() ? 1 : 2)
  const init = new Promise((resolve, reject) => {
    manager.onLoad = () => {
      for (const url of urls.values()) URL.revokeObjectURL(url)
      urls.clear()
      resolve(loader)
    }
    manager.onError = reject
    loader.preload()
  })
  if (!privateHeap) draco = init
  return init
}

// Keep one worker per active transfer and reuse it for the next prop.
// Starting a fresh worker for every GLB costs 30 script loads at the
// counter and races WebKit's document teardown on a quick reload.
const idle = []
export function requestSlot(slot, directory = 'models') {
  // A 29 MB scan at 1.5 Mbit/s takes over two minutes. Loading gates a
  // camera move, never the customer's patience clock.
  const limit = directory === 'distance' ? 60000 : 210000
  return bounded(transfer(slot,limit,directory), limit + 3000)
}

async function transfer(slot,limit,directory) {
  const names = directory === 'models' ? [slot, ...(slots[slot] || [])] : [slot]
  const key = directory === 'models' ? slot : 'distance_' + slot
  // A tiny deferred index loads before the game. A direct-open ZIP
  // contains only individual script payloads, even when served on HTTP.
  const embedded = globalThis.PawnshopModels
  if (embedded?.length) {
    if (!embedded.includes(key)) return null
    const encoded = await new Promise(resolve => {
      const script = document.createElement('script')
      script.src = `./assets/offline/${key}.js`
      script.onload = script.onerror = () => {
        resolve(script.modelBytes)
        script.remove()
      }
      document.head.append(script)
    })
    if (!encoded) return null
    if (Uint8Array.fromBase64) {
      const data=Uint8Array.fromBase64(encoded).buffer
      traffic?.add(slot,directory,data)
      return data
    }
    const decoded = atob(encoded)
    const data = new Uint8Array(decoded.length)
    for (let i = 0; i < decoded.length; i++) data[i] = decoded.charCodeAt(i)
    traffic?.add(slot,directory,data)
    return data.buffer
  }
  if (!/^https?:$/.test(location.protocol) || !window.Worker) return null
  // A visibility change or a cancelled decode can resolve a pending
  // Promise before pagehide. Only advance the queue on a living page.
  if (idle.length || document.hidden) await new Promise(requestAnimationFrame)
  return new Promise(resolve => {
    const revision = retakeRevision || '4.3.0'
    const worker = idle.pop() || new Worker('./assets/model-worker.js?v=' + revision)
    const deadline = setTimeout(() => finish(null), limit)
    function finish(data, reuse = false) {
      clearTimeout(deadline)
      worker.onmessage = worker.onmessageerror = worker.onerror = null
      if (reuse && idle.length < 3) idle.push(worker)
      else worker.terminate()
      resolve(data)
    }
    worker.onmessage = ({data}) => {
      const buffer=data?.glb ?? data
      traffic?.add(slot,directory,buffer,data?.timing)
      finish(buffer,true)
    }
    worker.onerror = event => {
      event.preventDefault()
      finish(null)
    }
    worker.onmessageerror = () => finish(null)
    worker.postMessage({slots: names, directory, revision, measure:!!traffic})
  })
}

function fit(scene, slot, live) {
  // Keep the original transforms and node names intact for meshes with rigs.
  const scan = calibrate(scene, slot, live)
  const bounds = new T.Box3()
  if (scan?.eyes) {
    // This calibrated scan is still at its bind pose. Read the six extents
    // once without applying four bone matrices to each of ~60k vertices.
    const mesh = scene.children[0]
    mesh.updateWorldMatrix(true, false)
    mesh.geometry.computeBoundingBox()
    bounds.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld)
  } else bounds.setFromObject(scene, true)
  const size = bounds.getSize(new T.Vector3())
  const center = bounds.getCenter(new T.Vector3())
  let scale
  if (scan?.height) {
    scale = scan.height
    center.set(scan.x ?? 0, scan.crop, scan.z ?? 0)
  } else if (['luca', 'mara', 'vito', 'boss'].includes(slot)) {
    const portrait = visitorFit(size)
    scale = portrait.scale
    center.y = bounds.max.y - portrait.visible
  } else if (slot === 'scale') {
    scale = Math.min(4.1 / size.x, 2.93 / size.y)
  } else if (GOODS.includes(slot)) {
    scale = Math.min(0.46 / size.x, 0.34 / size.y, 0.46 / size.z)
    center.y = bounds.min.y
  } else {
    scale = (scan?.size || 2.21) / Math.max(size.x, size.y, size.z)
    if (scan?.pivot) center.fromArray(scan.pivot)
  }
  if (!Number.isFinite(scale) || scale <= 0 || bounds.isEmpty() || !size.lengthSq()) return null
  const root = new T.Group()
  root.name = slot
  root.userData.calibrated = !!scan
  if (scan?.portrait) root.userData.portrait = scan.portrait
  if (scan?.retake) {
    root.userData.retake = true
    root.userData.portraitSpan = scan.span
  }
  if (scan) {
    bounds.translate(center.clone().negate()).applyMatrix4(
      new T.Matrix4().makeScale(scale, scale, scale))
    // Object3D clones userData as JSON when the same good is stacked twice.
    root.userData.bounds = [...bounds.min.toArray(), ...bounds.max.toArray()]
  }
  root.add(scene)
  scene.position.sub(center)
  root.scale.setScalar(scale)
  root.updateMatrixWorld(true)
  return root
}

// Only the next scene (visitor and lot or the scale set) can be prefetched.
// Transferring ownership on take prevents disposed meshes leaking into replays.
// Ignore stale exports if a proxy or an old partial update serves them
// under the same filename. Other replacements keep their artist's rig.
const retired = ['ab313a3b','e97b1002','c1034588','9853e587','3171517f','f663a18b']
const upcoming = new Map()
export function prepareModels(slots) {
  for (const [id, promise] of upcoming) {
    if (slots.includes(id)) continue
    upcoming.delete(id)
    promise.then(model => { if (model) disposeObject(model) })
  }
  for (const id of slots) if (!upcoming.has(id)) upcoming.set(id, readModel(id))
  // A scheduler can wait without retaining any resolved scene.
  return Promise.all(slots.map(id => upcoming.get(id))).then(() => {})
}

export function loadModel(slot, options) {
  const pending = upcoming.get(slot)
  upcoming.delete(slot)
  return pending || readModel(slot, undefined, options)
}

// The title and the scale reveal may temporarily stage the next visitor
// before install() takes ownership. Never dispose or alter the borrowed GLB.
export function preparedModel(slot) {
  return upcoming.get(slot)
}

// The optional second index stream addresses the same vertices and materials.
// Keeping both ranges in one GPU buffer makes a detail change allocation-free,
// including when multiple copies of the same prop share a single geometry.
async function attachPanDetail(root, data) {
  if (!data || !root?.userData.calibrated || !MeshoptDecoder.supported) return
  const geometry = root.children[0].children[0].geometry
  const full = geometry.index.count
  const { count, vertices, indices } = data
  if (vertices !== geometry.attributes.position.count || !Number.isInteger(count) ||
      count < 3 || count % 3 || count >= full || typeof indices !== 'string') return
  try {
    await MeshoptDecoder.ready
    const source = Uint8Array.from(atob(indices), ch => ch.charCodeAt(0))
    const merged = new Uint32Array(full + count)
    merged.set(geometry.index.array)
    const reduced = merged.subarray(full)
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(merged.buffer, reduced.byteOffset), count, 4, source)
    if (reduced.some(i => i >= vertices)) return
    geometry.setIndex(new T.BufferAttribute(merged, 1))
    geometry.setDrawRange(0, full)
    geometry.userData.pan = { full, count }
  } catch { /* A replacement without a valid second stream keeps full detail. */ }
}

export function panDetail(roots) {
  const views = []
  for (const root of roots) root?.traverse(node => {
    const pan = node.geometry?.userData.pan
    if (pan) views.push({ geo: node.geometry, ...pan })
  })
  return reduced => {
    for (const { geo, full, count } of views) {
      if (reduced) geo.setDrawRange(full, count)
      else geo.setDrawRange(0, full)
    }
  }
}

export async function readModel(slot, buffer, {timeout = 90000, gallery = false, live = false, directory = 'models', limit = Infinity, budget} = {}) {
  const data = buffer ?? await requestSlot(slot, directory)
  if (!data) return null
  return bounded(unpack(slot, data, gallery, live, limit, budget), timeout, disposeObject)
}

async function unpack(slot, data, gallery, live, limit, budget) {
  let transient
  try {
    const view = new DataView(data)
    if (data.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67 ||
        view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== data.byteLength ||
        view.getUint32(16, true) !== 0x4e4f534a) return null
    const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, view.getUint32(12, true))))
    if (!matchesRetake(slot, meta.nodes)) return null
    if (['boss','vito','luca','mara'].includes(slot) &&
        retired.some(id=>meta.nodes?.some(n=>n.name?.startsWith('tripo_node_'+id)))) return null
    // Avoid broken sidecar URLs and keep user-provided models self-contained.
    const resources = [...(meta.buffers || []), ...(meta.images || [])]
    if (!meta.meshes?.length || resources.some(r => r.uri && !r.uri.startsWith('data:'))) return null
    if (meta.extensionsRequired?.includes('KHR_texture_basisu')) return null
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    useAppleTextures(loader, slot, gallery, limit, budget)
    if (meta.extensionsUsed?.includes('KHR_draco_mesh_compression')) {
      const large = meta.accessors?.some(a => a.count > 1000000)
      const draco = await decoder(large)
      if (large) transient = draco
      loader.setDRACOLoader(draco)
    }
    const { scene } = await loader.parseAsync(data, '')
    repairTangents(scene)
    const lights = []
    scene.traverse(child => { if (child.isLight) lights.push(child) })
    lights.forEach(l => l.removeFromParent())
    if (slot.startsWith('hd_') || slot === 'cash_bundle') {
      // Set dressing uses the common Tripo metre and bottom pivot. It must
      // not inherit the orbit centre, skeleton or scale of an inspection lot.
      const bounds = new T.Box3().setFromObject(scene)
      if (bounds.isEmpty() || !Number.isFinite(bounds.max.lengthSq())) {
        disposeObject(scene)
        return null
      }
      scene.name = slot
      return scene
    }
    const extra = scene.children[0]?.userData
    const pan = extra?.noirPan
    if (pan) delete extra.noirPan
    const root = fit(scene, slot, live)
    if(root && live && ['luca','mara'].includes(slot)) await preparePackets(root)
    if (root?.userData.calibrated && !hasScanColors(scene.children[0].material)) {
      disposeObject(root)
      return null
    }
    // Historical studio exports may carry a second, simplified turn index.
    // A live counter or gallery must always use the delivered full stream.
    if (!live && (slot === 'scale' || GOODS.includes(slot))) await attachPanDetail(root, pan)
    if (!root) disposeObject(scene)
    return root
  } catch {
    return null
  } finally {
    transient?.dispose()
  }
}

// Cast onto the replacement in its normalized, unrotated pose. An artist can
// override this projection by placing an empty named clue_<id>, local +Z out.
export function locateClue(model, clue) {
  const socket = model.getObjectByName('clue_' + clue.id)
  if (socket) {
    const point = socket.getWorldPosition(new T.Vector3())
    const normal = socket.getWorldDirection(new T.Vector3()).normalize()
    // Keep the artist's chosen centre and orientation. For a nearby
    // indexed surface, wrap the ink over the scanned triangles as well.
    const start = point.clone().addScaledVector(normal, .045)
    const ray = new T.Raycaster(start, normal.clone().negate(), 0, .136)
    const surface = ray.intersectObject(model, true).find(hit =>
      hit.object.isMesh && hit.object.geometry.index && !hit.object.isSkinnedMesh)?.object
    return { point, normal, surface }
  }
  const box = new T.Box3()
  if (model.userData.bounds) box.setFromArray(model.userData.bounds)
  else box.setFromObject(model)
  const size = box.getSize(new T.Vector3())
  const probe = calibratedProbe(model, clue.anchor || clue.id, box)
  const normal = vec(...(probe?.n || clue.n)).normalize()
  const center = box.getCenter(new T.Vector3())
  const sample = probe ? probe.point.sub(center) : vec(...clue.p).multiply(size).multiplyScalar(0.42)
  sample.addScaledVector(normal, -sample.dot(normal))
  const ray = new T.Raycaster()
  for (const coefficient of [1, 0.65, 0.25, 0]) {
    const origin = center.clone().addScaledVector(sample, coefficient).addScaledVector(normal, 3)
    ray.set(origin, normal.clone().negate())
    const hit = firstSurface(model, ray)
    if (hit) return {
      point: hit.point.addScaledVector(normal, 0.019), normal, size: probe?.size,
      surface: probe && hit.object.geometry.index ? hit.object : null
    }
  }
  return { point: center.add(sample).addScaledVector(normal, size.length() * 0.4), normal }
}
