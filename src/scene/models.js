import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import dracoWrapper from 'decoder:draco_wasm_wrapper.js'
import dracoWasm from 'decoder:draco_decoder.wasm'
import { disposeObject, vec } from './craft.js'

let draco
function decoder() {
  if (draco) return draco
  const manager = new T.LoadingManager()
  const urls = new Map()
  manager.setURLModifier(path => {
    if (!urls.has(path)) {
      const data = path.endsWith('wasm') ? dracoWasm : dracoWrapper
      urls.set(path, URL.createObjectURL(new Blob([data])))
    }
    return urls.get(path)
  })
  manager.onLoad = () => {
    for (const url of urls.values()) URL.revokeObjectURL(url)
    urls.clear()
  }
  draco = new DRACOLoader(manager).setWorkerLimit(2)
  return draco
}

let offlineSlots
async function requestSlot(slot) {
  if (location.protocol === 'file:') {
    // Skip the potentially large embedded data on ordinary HTTP hosts.
    offlineSlots ??= new Promise(resolve => {
      const script = document.createElement('script')
      script.src = './assets/offline-models.js'
      script.onload = () => resolve(globalThis.PawnshopModels)
      script.onerror = () => resolve({})
      document.head.append(script)
    })
    const encoded = (await offlineSlots)?.[slot]
    if (!encoded) return null
    const decoded = atob(encoded)
    const data = new Uint8Array(decoded.length)
    for (let i = 0; i < decoded.length; i++) data[i] = decoded.charCodeAt(i)
    return data.buffer
  }
  if (!/^https?:$/.test(location.protocol) || !window.Worker) return null
  return new Promise(resolve => {
    const worker = new Worker('./assets/model-worker.js')
    const deadline = setTimeout(() => finish(null), 30000)
    function finish(data) {
      clearTimeout(deadline)
      worker.terminate()
      resolve(data)
    }
    worker.onmessage = event => finish(event.data)
    worker.onerror = () => finish(null)
    worker.postMessage(slot)
  })
}

function fit(scene, slot) {
  // Keep the original transforms and node names intact for meshes with rigs.
  const bounds = new T.Box3().setFromObject(scene, true)
  const size = bounds.getSize(new T.Vector3())
  const center = bounds.getCenter(new T.Vector3())
  let scale
  if (slot.startsWith('cat_')) {
    scale = Math.min(4.56 / size.y, 5.18 / size.x, 3.4 / size.z)
    center.y = bounds.min.y + 0.25 / scale
  } else if (slot === 'scale') {
    scale = Math.min(4.1 / size.x, 2.93 / size.y)
  } else {
    scale = 2.21 / Math.max(size.x, size.y, size.z)
  }
  if (!Number.isFinite(scale) || scale <= 0 || bounds.isEmpty() || !size.lengthSq()) return null
  const root = new T.Group()
  root.name = slot
  root.add(scene)
  scene.position.sub(center)
  root.scale.setScalar(scale)
  root.updateMatrixWorld(true)
  return root
}

export async function loadModel(slot) {
  try {
    const data = await requestSlot(slot)
    if (!data) return null
    const view = new DataView(data)
    if (data.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67 ||
        view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== data.byteLength ||
        view.getUint32(16, true) !== 0x4e4f534a) return null
    const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, view.getUint32(12, true))))
    // Avoid broken sidecar URLs and keep user-provided models self-contained.
    const resources = [...(meta.buffers || []), ...(meta.images || [])]
    if (!meta.meshes?.length || resources.some(r => r.uri && !r.uri.startsWith('data:'))) return null
    if (meta.extensionsRequired?.includes('KHR_texture_basisu')) return null
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    if (meta.extensionsUsed?.includes('KHR_draco_mesh_compression')) loader.setDRACOLoader(decoder())
    const { scene } = await loader.parseAsync(data, '')
    const lights = []
    scene.traverse(child => { if (child.isLight) lights.push(child) })
    lights.forEach(l => l.removeFromParent())
    const root = fit(scene, slot)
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
  const box = new T.Box3().setFromObject(model)
  const size = box.getSize(new T.Vector3())
  const normal = vec(...clue.n)
  const center = box.getCenter(new T.Vector3())
  const sample = vec(...clue.p).multiply(size).multiplyScalar(0.42)
  sample.addScaledVector(normal, -sample.dot(normal))
  const ray = new T.Raycaster()
  for (const coefficient of [1, 0.65, 0.25, 0]) {
    const origin = center.clone().addScaledVector(sample, coefficient).addScaledVector(normal, 3)
    ray.set(origin, normal.clone().negate())
    const hit = ray.intersectObject(model, true)[0]
    if (hit) return { point: hit.point.addScaledVector(normal, 0.025), normal }
  }
  return { point: center.add(sample).addScaledVector(normal, size.length() * 0.4), normal }
}
