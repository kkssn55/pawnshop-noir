import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { forget, keep } from './pictures.js'

export const TAU = 2 * Math.PI
export const radians = degrees => degrees * Math.PI / 180
export const clamp = T.MathUtils.clamp
export const vec = (x, y, z) => new T.Vector3(x, y, z)

// Stable noise keeps engraved details and fabric identical on each visit.
export function seeded(seed) {
  let state = seed >>> 0
  return () => ((state = Math.imul(1664525, state) + 1013904223 >>> 0) / 4294967296)
}

export function group(parent, x = 0, y = 0, z = 0) {
  const node = new T.Group()
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

export function surface(color, roughness = 0.65, metalness = 0, extra = {}) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, ...extra })
}
export const metal = (color = 0xd39a43, roughness = 0.27, extra) => surface(color, roughness, 0.88, extra)
export const unlit = (color, extra) => new T.MeshBasicMaterial({ color, ...extra })

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const node = new T.Mesh(geometry, material)
  node.position.set(x, y, z)
  parent.add(node)
  return node
}
export function box(parent, material, x, y, z, w, h, d, bevel = 0) {
  return mesh(parent, bevel ? new RoundedBoxGeometry(w, h, d, 2, bevel) : new T.BoxGeometry(w, h, d),
    material, x, y, z)
}
export function oval(parent, material, x, y, z, rx, ry = rx, rz = rx, detail = 32) {
  const node = mesh(parent, new T.SphereGeometry(1, detail, Math.ceil(detail * 0.7)), material, x, y, z)
  node.scale.set(rx, ry, rz)
  return node
}
export function cylinder(parent, material, x, y, z, top, bottom, h, n = 48) {
  return mesh(parent, new T.CylinderGeometry(top, bottom, h, n), material, x, y, z)
}
export function disc(parent, material, x, y, z, radius, depth, n = 96) {
  const node = cylinder(parent, material, x, y, z, radius, radius, depth, n)
  node.rotation.x = Math.PI / 2
  return node
}
export function ring(parent, material, x, y, z, radius, thickness, n = 72, sections = 10) {
  return mesh(parent, new T.TorusGeometry(radius, thickness, sections, n), material, x, y, z)
}
export function rod(parent, material, from, to, radius, tip = radius, n = 12) {
  const a = vec(...from)
  const b = vec(...to)
  const mid = a.clone().lerp(b, 0.5)
  const node = cylinder(parent, material, ...mid.toArray(), tip, radius, a.distanceTo(b), n)
  node.quaternion.setFromUnitVectors(vec(0, 1, 0), b.sub(a).normalize())
  return node
}
export function thread(parent, material, points, radius, steps = 16, sides = 6, closed = false) {
  const curve = new T.CatmullRomCurve3(points.map(p => vec(...p)), closed)
  return mesh(parent, new T.TubeGeometry(curve, steps, radius, sides, closed), material)
}
export function lathe(parent, material, profile, x = 0, y = 0, z = 0, n = 64) {
  return mesh(parent, new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), n), material, x, y, z)
}
export function plaque(parent, material, points, depth, bevel = 0.01) {
  const path = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  return mesh(parent, new T.ExtrudeGeometry(path, {
    depth, bevelSegments: 2, bevelThickness: bevel, bevelSize: bevel, bevelEnabled: bevel > 0
  }), material)
}

// Bake static ornaments (teeth, chain links, coins, etc.) into one draw per finish.
export function batch(parent) {
  const byMaterial = new Map()
  for (const node of [...parent.children]) {
    if (!node.isMesh || node.material.transparent || Array.isArray(node.material)) continue
    if (!byMaterial.has(node.material)) byMaterial.set(node.material, [])
    byMaterial.get(node.material).push(node)
  }
  for (const [material, nodes] of byMaterial) {
    if (nodes.length < 2) continue
    const geometries = nodes.map(node => {
      node.updateMatrix()
      const geo = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone()
      node.removeFromParent()
      node.geometry.dispose()
      return geo.applyMatrix4(node.matrix)
    })
    mesh(parent, mergeGeometries(geometries), material)
    geometries.forEach(g => g.dispose())
  }
  return parent
}

// The drawing can run again after a loss of graphics memory. Start any random
// sequence inside it, so that every scratch lands where it was.
export function painted(width, height, draw, color = true) {
  const canvas = document.createElement('canvas')
  const texture = new T.CanvasTexture(canvas)
  if (color) texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  keep(canvas, () => {
    canvas.width = width // Also resets what the last drawing left behind.
    canvas.height = height
    draw(canvas.getContext('2d'), width, height)
    // Three.js converts a picture into reflections only once. Release what it
    // made of this one, so that it starts over.
    texture.dispose()
    texture.needsUpdate = true
  })
  return texture
}

export function halo(parent, x, y, z, w, h, color, opacity, additive = false) {
  const map = painted(128, 128, ctx => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.3, '#ffffffaa')
    g.addColorStop(0.64, '#ffffff35')
    g.addColorStop(1, '#ffffff00')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  })
  const mat = unlit(color, {
    map, transparent: true, depthWrite: false, opacity,
    blending: additive ? T.AdditiveBlending : T.NormalBlending
  })
  return mesh(parent, new T.PlaneGeometry(w, h), mat, x, y, z)
}

// A hand-lit environment for the warm shop lights, blue windows and neon
// reflections on the curved metal. No HDRI or network request is needed.
export function reflectionMap() {
  const texture = painted(1024, 512, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h)
    for (const [f, c] of [[0, '#4c4032'], [0.28, '#867260'], [0.52, '#211b14'],
      [0.59, '#493123'], [0.68, '#100e0e'], [0.84, '#724625'], [1, '#0e100f']]) {
      gradient.addColorStop(f, c)
    }
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, w, h)
    for (const x of [40, 156, 510, 768, 810, 972]) {
      ctx.fillStyle = '#152222'
      ctx.fillRect(x - 24, 110, 70, 211)
      ctx.fillStyle = x < 600 ? '#a9e9eb' : '#ffdea5'
      ctx.fillRect(x, 118, 24, 117)
      ctx.fillRect(x + 30, 118, 8, 117)
    }
    ctx.fillStyle = '#ffe8cd'
    ctx.fillRect(245, 73, 176, 111)
    ctx.fillRect(623, 30, 275, 92)
    ctx.fillRect(663, 149, 67, 114)
    ctx.fillRect(865, 259, 84, 11)
    ctx.fillRect(690, 308, 138, 13)
    ctx.fillStyle = '#08090c'
    ctx.fillRect(570, 125, 77, 210)
    ctx.fillRect(398, 70, 35, 245)
  })
  texture.mapping = T.EquirectangularReflectionMapping
  return texture
}

export function disposeObject(root) {
  root.removeFromParent()
  const resources = new Set()
  root.traverse(node => {
    if (node.geometry) resources.add(node.geometry)
    if (node.isInstancedMesh) resources.add(node)
    const materials = Array.isArray(node.material) ? node.material : [node.material]
    for (const m of materials) {
      if (!m) continue
      resources.add(m)
      for (const p of Object.values(m)) if (p?.isTexture) resources.add(p)
    }
    if (node.skeleton) resources.add(node.skeleton)
  })
  for (const resource of resources) {
    resource.dispose()
    if (!resource.isTexture) continue
    forget(resource.image)
    resource.image?.close?.()
  }
}
