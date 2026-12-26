import { DataTexture } from 'three'
import { GOODS } from '../game/balance.js'
import { within } from './patience.js'

// WebKit can accept an ImageBitmap upload without a GL error and sample black
// for every channel. A black normal map plus zero roughness looks like chrome.
// Decode each embedded image separately, then upload explicit RGBA bytes.
// Keep GLTFLoader in charge of UVs, colour space, filtering and texture reuse.
let decoded = Promise.resolve()

// Older Safari never answers for an image that it fails to decode. The queue
// would wait for it, and so would every later model. Wait once. After that rely
// on the load event, which always comes, and let drawImage() decode.
let mute = false
const ready = image => mute
  ? new Promise((resolve, reject) => Object.assign(image, { onload: resolve, onerror: reject }))
  : within(5, image.decode(), () => { mute = true })

async function pixels(url, maxSide) {
  const image = new Image()
  const canvas = document.createElement('canvas')
  try {
    image.src = url
    await ready(image)
    const factor = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
    const width = canvas.width = Math.max(1, Math.round(image.naturalWidth * factor))
    const height = canvas.height = Math.max(1, Math.round(image.naturalHeight * factor))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, width, height)
    const { data } = ctx.getImageData(0, 0, width, height)
    const texture = new DataTexture(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), width, height)
    texture.needsUpdate = true
    return texture
  } finally {
    // Release the scratch backing store immediately on memory-limited phones.
    canvas.width = canvas.height = 0
    image.removeAttribute('src')
  }
}

async function decode(url, maxSide) {
  try {
    return await pixels(url, maxSide)
  } catch (error) {
    // WebKit cancels in-flight decode() calls when navigating away,
    // before pagehide. Retry once after a paint if this document survives.
    // Keep the queue serial and propagate persistent errors to GLTFLoader.
    if (error.name !== 'EncodingError') throw error
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return pixels(url, maxSide)
  }
}

export function useAppleTextures(loader, slot) {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  if (!ios && !navigator.vendor?.startsWith('Apple')) return
  const touch = ios || navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
  const prop = GOODS.includes(slot)
  const interior = slot.startsWith('hd_')
  const heroInterior = slot === 'hd_counter' || slot === 'hd_desk_lamp'
  const fixed = ['luca', 'mara', 'vito', 'boss', 'scale'].includes(slot)
  const maxSide = !touch ? Infinity : prop ? 512 : interior ? (heroInterior ? 768 : 512) : fixed ? 1024 : 1536
  const pixelLoader = {
    load(url, done, progress, fail) {
      // The five-model scene can request fifteen JPEG decodes at once.
      const image = decoded.then(() => decode(url, maxSide))
      decoded = image.then(done, fail)
    }
  }
  loader.register(parser => ({
    name: 'PawnshopPixelTextures',
    loadTexture(index) {
      const source = parser.json.textures[index].source
      const image = parser.json.images?.[source]
      if (image?.bufferView === undefined || !['image/jpeg', 'image/png'].includes(image.mimeType)) return null
      return parser.loadTextureImage(index, source, pixelLoader)
    }
  }))
}

// Only apply the sanity check to our known scans. Replacements may intentionally
// use solid black, incomplete or untextured materials.
export function hasScanColors(material) {
  return [material.map, material.normalMap, material.metalnessMap].every(texture => {
    if (!texture?.image?.width) return false
    if (!texture.isDataTexture) return true
    const rgba = texture.image.data
    for (let i = 0; i < rgba.length; i += 4 * 257) {
      if (rgba[i] || rgba[i + 1] || rgba[i + 2]) return true
    }
    return false
  })
}
