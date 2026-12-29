import { DataTexture, LinearFilter, LinearMipmapLinearFilter } from 'three'
import { blockLoader } from '../live/texture.js'
import { touchDevice } from '../device.js'

// WebKit can accept an ImageBitmap upload without a GL error and sample black
// for every channel. A black normal map plus zero roughness looks like chrome.
// Decode each embedded image separately, then upload explicit RGBA bytes.
// Keep GLTFLoader in charge of UVs, colour space, filtering and texture reuse.
let decoded = Promise.resolve()

async function pixels(url, maxSide, budget) {
  const image = new Image()
  const canvas = document.createElement('canvas')
  try {
    // WebKit can fire load while drawImage() still returns only black.
    // Prefer decode(), with a short grace period for a JPEG that loaded
    // but never settles its decode promise. Bound the no-event case too.
    await new Promise((resolve, reject) => {
      let settled = false, grace
      const timer = setTimeout(() => finish(image.complete), 12000)
      function finish(ok, error) {
        if (settled) return
        settled = true
        clearTimeout(timer)
        clearTimeout(grace)
        image.onload = image.onerror = null
        if (ok && image.naturalWidth && image.naturalHeight) resolve()
        else reject(error || new DOMException('Image did not load', 'EncodingError'))
      }
      image.onload = () => {
        if (!image.decode) finish(true)
        else grace = setTimeout(() => finish(true), 320)
      }
      image.onerror = () => finish(false)
      image.src = url
      image.decode?.().then(() => finish(true), error => finish(false, error))
    })
    // Keep the checked RGBA path on WebKit. A decoded image for the
    // next visitor can wait before its large synchronous canvas read.
    if(budget)await budget()
    const factor = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
    const width = canvas.width = Math.max(1, Math.round(image.naturalWidth * factor))
    const height = canvas.height = Math.max(1, Math.round(image.naturalHeight * factor))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, width, height)
    const { data } = ctx.getImageData(0, 0, width, height)
    const texture = new DataTexture(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), width, height)
    texture.generateMipmaps = true
    texture.magFilter = LinearFilter
    texture.minFilter = LinearMipmapLinearFilter
    texture.needsUpdate = true
    return texture
  } finally {
    // Release the scratch backing store immediately on memory-limited phones.
    canvas.width = canvas.height = 0
    image.removeAttribute('src')
  }
}

function hasColor(rgba) {
  for (let i = 0; i < rgba.length; i += 4 * 257) {
    if (rgba[i] || rgba[i + 1] || rgba[i + 2]) return true
  }
  return false
}

async function decode(url, maxSide, budget) {
  try {
    const texture = await pixels(url, maxSide, budget)
    if (hasColor(texture.image.data)) return texture
    // Retry a blank readback once. Keep a deliberately solid black map
    // on an artist replacement if the second readback is identical.
    texture.dispose()
  } catch (error) {
    // WebKit cancels in-flight decode() calls when navigating away,
    // before pagehide. Retry once after a paint if this document survives.
    // Keep the queue serial and propagate persistent errors to GLTFLoader.
    if (error.name !== 'EncodingError') throw error
  }
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  return pixels(url, maxSide, budget)
}

// The device type must not determine scan fidelity. All three material maps
// retain their encoded dimensions. The distance library is for far décor only.
export function mobileSide() { return Infinity }

export function useAppleTextures(loader, slot, gallery = false, limit = Infinity, budget) {
  const sample=(url,side)=>decode(url,side,budget)
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  const touch = ios || touchDevice()
  const typed=touch||navigator.vendor?.startsWith('Apple')
  const pixelLoader = maxSide => ({
    load(url, done, progress, fail) {
      // The five-model scene can request fifteen JPEG decodes at once.
      const image = decoded.then(() => sample(url, maxSide))
      image.then(done, fail)
      // Keep a rejected image or an exception in a caller from poisoning
      // the independent queue used by the next customer's textures.
      decoded = image.then(() => {}, () => {})
    }
  })
  loader.register(parser => ({
    name: 'PawnshopPixelTextures',
    loadTexture(index) {
      const source = parser.json.textures[index].source
      const image = parser.json.images?.[source]
      if (image?.bufferView === undefined || !['image/jpeg', 'image/png'].includes(image.mimeType)) return null
      const compact=limit===Infinity && blockLoader(parser,index,typed,sample)
      if(!compact && !typed && limit===Infinity)return null
      return parser.loadTextureImage(index, source, compact||pixelLoader(limit))
    }
  }))
}

// Only apply the sanity check to our known scans. Replacements may intentionally
// use solid black, incomplete or untextured materials.
export function hasScanColors(material) {
  return [material.map, material.normalMap, material.metalnessMap].every(texture => {
    if (!texture?.image?.width) return false
    if (!texture.isDataTexture) return true
    return hasColor(texture.image.data)
  })
}
