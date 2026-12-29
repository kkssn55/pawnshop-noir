import { DataTexture } from 'three'
import { touchDevice } from '../device.js'
import { GOODS } from '../game/balance.js'

// WebKit can accept an ImageBitmap upload without a GL error and sample black
// for every channel. A black normal map plus zero roughness looks like chrome.
// Decode each embedded image separately, then upload explicit RGBA bytes.
// Keep GLTFLoader in charge of UVs, colour space, filtering and texture reuse.
let decoded = Promise.resolve()

async function pixels(url, maxSide) {
  const image = new Image()
  const canvas = document.createElement('canvas')
  try {
    // WebKit can fire load while drawImage() still returns only black.
    // Prefer decode(), with a short grace period for a JPEG that loaded
    // but never settles its decode promise. Bound the no-event case too.
    await new Promise((resolve, reject) => {
      let settled = false, grace
      const timer = setTimeout(() => finish(image.complete), 2400)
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

function hasColor(rgba) {
  for (let i = 0; i < rgba.length; i += 4 * 257) {
    if (rgba[i] || rgba[i + 1] || rgba[i + 2]) return true
  }
  return false
}

async function decode(url, maxSide) {
  try {
    const texture = await pixels(url, maxSide)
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
  return pixels(url, maxSide)
}

// Preserve the close-up colour resolution on touch devices. The packed
// metal and normal maps rarely cover more than a few hundred screen pixels.
const foreground = new Set(['hd_counter','hd_ledger','hd_hand_closeup','hd_ashtray_cigar','hd_desk_lamp',
  'hd_window_rain','hd_key_board','hd_telephone','hd_loupe_tools','hd_receipt_paw','cash_bundle',
  'hd_balance_scale','hd_contract_set','hd_treasure_pile'])
const distant = new Set(['hd_wall_panel','hd_floor','hd_rug','hd_fan','hd_back_shelf',
  'hd_safe','hd_street_exterior','hd_rain_props'])

const closeups = new Set(['hd_safe','hd_telephone','hd_receipt_paw','cash_bundle','vito'])

export function mobileSide(slot, albedo = true, gallery = false) {
  // A touch gallery owns just one detailed scan. Keep the smaller background
  // allocation when the very same prop sits behind a customer.
  if (gallery && closeups.has(slot)) return albedo ? 1536 : 1024
  if (slot.startsWith('hd_') || slot === 'cash_bundle') {
    const size = foreground.has(slot) ? 768 : distant.has(slot) ? 384 : 512
    return albedo ? size : size/2
  }
  if (GOODS.includes(slot)) return 512
  const guest = ['luca','mara','vito','boss','scale'].includes(slot)
  if (albedo) return guest ? 1024 : 1536
  return guest ? 768 : 1024
}

export function useAppleTextures(loader, slot, gallery = false) {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  const touch = ios || touchDevice()
  if (!touch && !navigator.vendor?.startsWith('Apple')) return
  const pixelLoader = maxSide => ({
    load(url, done, progress, fail) {
      // The five-model scene can request fifteen JPEG decodes at once.
      const image = decoded.then(() => decode(url, maxSide))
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
      const base = parser.json.materials?.some(m => m.pbrMetallicRoughness?.baseColorTexture?.index === index)
      return parser.loadTextureImage(index, source, pixelLoader(touch ? mobileSide(slot,base,gallery) : Infinity))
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
