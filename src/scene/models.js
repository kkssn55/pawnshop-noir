import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import dracoWrapper from 'decoder:draco_wasm_wrapper.js'
import dracoWasm from 'decoder:draco_decoder.wasm'
import { disposeObject, vec } from './craft.js'
import slots from '../slots.json'
import { GOODS } from '../game/balance.js'
import { calibrate, calibratedProbe, repairTangents } from './tripo.js'
import { useAppleTextures, hasScanColors } from './apple-textures.js'
import { within } from './patience.js'

// Three.js never hears of a decoder that fails to start and would wait for it
// forever. That happens without WebAssembly, under a strict content policy or
// when a phone runs out of memory. Report it, so that the waiting models can
// give way to the built-in ones.
class Decoder extends DRACOLoader {
  failed = new Promise((_, reject) => { this.fail = reject })

  async _getWorker(...task) {
    const worker = await super._getWorker(...task)
    worker.onerror = event => {
      event.preventDefault()
      this.fail(event)
    }
    return worker
  }

  // Silence proves nothing, a slow phone may still answer. Until it does, the
  // next models do not wait for it.
  async decodeGeometry(...task) {
    if (this.overdue) throw new Error('Still no answer')
    const answer = super.decodeGeometry(...task)
    const late = () => {
      const over = () => { this.overdue = false }
      this.overdue = true
      answer.then(over, over)
    }
    // Race without the geometry. A decoder that never fails keeps its promise
    // open, and older browsers would keep every result of a race along with it.
    await Promise.race([this.failed, within(10, answer, late).then(() => {})])
    return answer
  }
}

// A failed promise inside the worker is silent. Turn it into an error event.
const alarm = "addEventListener('unhandledrejection', event => { throw event.reason })\n"

let draco
function decoder() {
  if (draco) return draco
  const manager = new T.LoadingManager()
  const urls = new Map()
  manager.setURLModifier(path => {
    if (!urls.has(path)) {
      const data = path.endsWith('wasm') ? [dracoWasm] : [alarm, dracoWrapper]
      urls.set(path, URL.createObjectURL(new Blob(data)))
    }
    return urls.get(path)
  })
  const release = () => {
    for (const url of urls.values()) URL.revokeObjectURL(url)
    urls.clear()
  }
  // Prime the embedded decoder before GLTFLoader starts any image work.
  // Safari can revoke blob access during navigation. Avoid starting new
  // decoder workers for a model whose textures have already been cancelled.
  const workers = Math.min(4, Math.max(2, globalThis.navigator?.hardwareConcurrency || 2))
  const loader = new Decoder(manager).setWorkerLimit(workers)
  // One failure is not final. The next model starts over with a new decoder.
  loader.failed.catch(() => {
    release()
    loader.dispose()
    draco = null
  })
  draco = Promise.race([loader.failed, new Promise(resolve => {
    manager.onLoad = () => {
      release()
      resolve(loader)
    }
    manager.onError = loader.fail
    loader.preload()
  })])
  return draco
}

let offlineSlots
async function requestSlot(slot) {
  const names = [slot, ...slots[slot]]
  if (location.protocol === 'file:') {
    // Skip the potentially large embedded data on ordinary HTTP hosts.
    offlineSlots ??= new Promise(resolve => {
      const script = document.createElement('script')
      script.src = './assets/offline-models.js'
      script.onload = () => resolve(globalThis.PawnshopModels)
      script.onerror = () => resolve([])
      document.head.append(script)
    })
    const embedded = await offlineSlots
    if (!embedded.includes(slot)) return null
    const encoded = await new Promise(resolve => {
      const script = document.createElement('script')
      script.src = `./assets/offline/${slot}.js`
      script.onload = script.onerror = () => {
        resolve(script.modelBytes)
        script.remove()
      }
      document.head.append(script)
    })
    if (!encoded) return null
    const decoded = atob(encoded)
    const data = new Uint8Array(decoded.length)
    for (let i = 0; i < decoded.length; i++) data[i] = decoded.charCodeAt(i)
    return data.buffer
  }
  if (!/^https?:$/.test(location.protocol) || !window.Worker) return null
  return new Promise(resolve => {
    const worker = new Worker('./assets/model-worker.js')
    const deadline = setTimeout(() => finish(null), 15000)
    function finish(data) {
      clearTimeout(deadline)
      worker.terminate()
      resolve(data)
    }
    worker.onmessage = event => finish(event.data)
    worker.onerror = () => finish(null)
    worker.postMessage(names)
  })
}

function fit(scene, slot) {
  // Keep the original transforms and node names intact for meshes with rigs.
  const scan = calibrate(scene, slot)
  const bounds = new T.Box3().setFromObject(scene, true)
  const size = bounds.getSize(new T.Vector3())
  const center = bounds.getCenter(new T.Vector3())
  let scale
  if (scan?.height) {
    scale = scan.height
    center.y = scan.crop
  } else if (['luca', 'mara', 'vito', 'boss'].includes(slot)) {
    scale = Math.min(4.56 / size.y, 5.18 / size.x, 3.4 / size.z)
    center.y = bounds.min.y + 0.25 / scale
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
const upcoming = new Map()
export function prepareModels(slots) {
  for (const [id, promise] of upcoming) {
    if (slots.includes(id)) continue
    upcoming.delete(id)
    promise.then(model => { if (model) disposeObject(model) })
  }
  for (const id of slots) if (!upcoming.has(id)) upcoming.set(id, readModel(id))
}

export function waitUpcoming() {
  return Promise.allSettled([...upcoming.values()])
}

export function loadModel(slot) {
  const pending = upcoming.get(slot)
  upcoming.delete(slot)
  return pending || readModel(slot)
}

// The optional second index stream addresses the same vertices and materials.
// Keeping both ranges in one GPU buffer makes a detail change allocation-free,
// including when multiple copies of the same prop share a single geometry.
async function attachSecondaryIndices(geometry, data, key) {
  if (!data || !geometry?.index || !MeshoptDecoder.supported) return
  const full = geometry.index.count
  const { count, vertices, indices } = data
  if (vertices !== geometry.attributes.position.count || !Number.isInteger(count) ||
      count < 3 || count % 3 || count >= full || typeof indices !== 'string') return
  try {
    await MeshoptDecoder.ready
    const bin = atob(indices)
    const source = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) source[i] = bin.charCodeAt(i)
    const merged = new Uint32Array(full + count)
    merged.set(geometry.index.array)
    const reduced = merged.subarray(full)
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(merged.buffer, reduced.byteOffset), count, 4, source)
    for (let i = 0; i < count; i++) if (reduced[i] >= vertices) return
    geometry.setIndex(new T.BufferAttribute(merged, 1))
    geometry.setDrawRange(0, full)
    geometry.userData[key] = { full, count }
  } catch { /* A replacement without a valid second stream keeps full detail. */ }
}

async function attachPanDetail(root, data) {
  if (!root?.userData.calibrated) return
  await attachSecondaryIndices(root.children[0]?.children[0]?.geometry, data, 'pan')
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

function validateGlb(data) {
  if (!data || data.byteLength < 20) return null
  const view = new DataView(data)
  if (view.getUint32(0, true) !== 0x46546c67 ||
      view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== data.byteLength ||
      view.getUint32(16, true) !== 0x4e4f534a) return null
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, view.getUint32(12, true))))
  const resources = [...(meta.buffers || []), ...(meta.images || [])]
  if (!meta.meshes?.length || resources.some(r => r.uri && !r.uri.startsWith('data:'))) return null
  if (meta.extensionsRequired?.includes('KHR_texture_basisu')) return null
  return meta
}

async function requestInterior(slot) {
  if (!/^hd_[a-z0-9_]+$/.test(slot)) return null
  if (location.protocol === 'file:') {
    offlineSlots ??= new Promise(resolve => {
      const script = document.createElement('script')
      script.src = './assets/offline-models.js'
      script.onload = () => resolve(globalThis.PawnshopModels)
      script.onerror = () => resolve([])
      document.head.append(script)
    })
    const embedded = await offlineSlots
    if (!embedded?.includes(slot)) return null
    const encoded = await new Promise(resolve => {
      const script = document.createElement('script')
      script.src = `./assets/offline/${slot}.js`
      script.onload = script.onerror = () => {
        resolve(script.modelBytes)
        script.remove()
      }
      document.head.append(script)
    })
    if (!encoded) return null
    const decoded = atob(encoded)
    const bytes = new Uint8Array(decoded.length)
    for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i)
    return bytes.buffer
  }
  if (!/^https?:$/.test(location.protocol)) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12000)
  try {
    const response = await fetch(`./assets/interior/${slot}.glb`, {
      cache: 'force-cache', signal: controller.signal
    })
    if (!response.ok || response.status === 204) return null
    return await response.arrayBuffer()
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function parseInteriorModel(slot) {
  try {
    const data = await requestInterior(slot)
    const meta = validateGlb(data)
    if (!meta) return null
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    useAppleTextures(loader, slot)
    if (meta.extensionsUsed?.includes('KHR_draco_mesh_compression')) loader.setDRACOLoader(await decoder())
    const { scene } = await loader.parseAsync(data, '')
    repairTangents(scene)
    const lights = []
    scene.traverse(child => { if (child.isLight) lights.push(child) })
    lights.forEach(l => l.removeFromParent())
    const primary = scene.children[0]
    const lod = primary?.userData?.noirLod
    if (lod) delete primary.userData.noirLod
    let mesh = null
    scene.traverse(node => { if (!mesh && node.isMesh) mesh = node })
    if (!mesh) {
      disposeObject(scene)
      return null
    }
    if (lod) await attachSecondaryIndices(mesh.geometry, lod, 'lod')
    scene.name = slot
    return scene
  } catch {
    return null
  }
}

const interiorUpcoming = new Map()
let interiorWarming = false

export function prepareInterior(slots) {
  if (interiorWarming || location.protocol === 'file:') return
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.vendor?.startsWith('Apple')
  if (apple) return
  interiorWarming = true
  ;(async () => {
    const settled = await waitUpcoming()
    if (settled.length && !settled.some(r => r.status === 'fulfilled' && r.value)) return
    const queue = slots.filter(slot => !interiorUpcoming.has(slot))
    let cursor = 0
    const worker = async () => {
      while (cursor < queue.length) {
        const slot = queue[cursor++]
        if (interiorUpcoming.has(slot)) continue
        const p = parseInteriorModel(slot)
        interiorUpcoming.set(slot, p)
        await p
      }
    }
    await Promise.all(Array.from({ length: 6 }, worker))
  })().finally(() => { interiorWarming = false })
}

export function loadInteriorModel(slot) {
  const pending = interiorUpcoming.get(slot)
  interiorUpcoming.delete(slot)
  return pending || parseInteriorModel(slot)
}

async function readModel(slot) {
  try {
    const data = await requestSlot(slot)
    const meta = validateGlb(data)
    if (!meta) return null
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    useAppleTextures(loader, slot)
    if (meta.extensionsUsed?.includes('KHR_draco_mesh_compression')) loader.setDRACOLoader(await decoder())
    const { scene } = await loader.parseAsync(data, '')
    repairTangents(scene)
    const lights = []
    scene.traverse(child => { if (child.isLight) lights.push(child) })
    lights.forEach(l => l.removeFromParent())
    const extra = scene.children[0]?.userData
    const pan = extra?.noirPan
    if (pan) delete extra.noirPan
    const root = fit(scene, slot)
    if (root?.userData.calibrated && !hasScanColors(scene.children[0].material)) {
      disposeObject(root)
      return null
    }
    if (slot === 'scale' || GOODS.includes(slot)) await attachPanDetail(root, pan)
    if (!root) disposeObject(scene)
    return root
  } catch {
    return null
  }
}

// Cast onto the replacement in its normalized, unrotated pose. An artist can
// override this projection by placing an empty named clue_<id>, local +Z out.
export function locateClue(model, clue) {
  const socket = model.getObjectByName('clue_' + clue.id)
  if (socket) {
    return {
      point: socket.getWorldPosition(new T.Vector3()),
      normal: socket.getWorldDirection(new T.Vector3()).normalize()
    }
  }
  const box = new T.Box3()
  if (model.userData.bounds) box.setFromArray(model.userData.bounds)
  else box.setFromObject(model)
  const size = box.getSize(new T.Vector3())
  const probe = calibratedProbe(model, clue.id, box)
  const normal = vec(...(probe?.n || clue.n)).normalize()
  const center = box.getCenter(new T.Vector3())
  const sample = probe ? probe.point.sub(center) : vec(...clue.p).multiply(size).multiplyScalar(0.42)
  sample.addScaledVector(normal, -sample.dot(normal))
  const ray = new T.Raycaster()
  for (const coefficient of [1, 0.65, 0.25, 0]) {
    const origin = center.clone().addScaledVector(sample, coefficient).addScaledVector(normal, 3)
    ray.set(origin, normal.clone().negate())
    const hit = ray.intersectObject(model, true)[0]
    if (hit) return {
      point: hit.point.addScaledVector(normal, 0.019), normal, size: probe?.size,
      surface: probe && hit.object.geometry.index ? hit.object : null
    }
  }
  return { point: center.add(sample).addScaledVector(normal, size.length() * 0.4), normal }
}
