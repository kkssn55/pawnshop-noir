import * as T from 'three'
import { box, group, halo, mesh, surface, unlit, disposeObject } from './craft.js'
import { loadInteriorModel } from './models.js'
import { createDecorTextures, buildArchitecturalDecor } from './pawnshop-decor.js'
import interiorSlots from '../interior-slots.json'

const Y_FLOOR = -5.95
const Y_CEILING = 6.25
const DEFAULT_COUNTER_TOP = -2.00
const COMPACT_LIFT_Y = 1.48
const SLOT_NAMES = Object.keys(interiorSlots)

// Distance thresholds (squared world units) for switching LOD0 -> LOD1 (noirLod).
const LOD_DIST_SQ = {
  hero: 19.5 * 19.5,
  mid: 16.0 * 16.0,
  accent: 13.5 * 13.5
}

// Normalize a loaded Tripo interior mesh to a deterministic anchor ('bottom', 'center', or 'top')
// and uniform target span (or explicit [sx, sy, sz] box dimensions).
function normalizeProp(source, { preRotate, anchor = 'bottom', span = 2, boxSize } = {}) {
  const holder = new T.Group()
  const pivot = new T.Group()
  if (preRotate) pivot.rotation.set(...preRotate)
  pivot.add(source)
  pivot.updateMatrixWorld(true)

  const bounds = new T.Box3().setFromObject(pivot)
  const size = bounds.getSize(new T.Vector3())
  const center = bounds.getCenter(new T.Vector3())
  if (bounds.isEmpty() || !size.lengthSq()) return { root: holder, size: new T.Vector3(1, 1, 1) }

  const anchorY = anchor === 'top' ? bounds.max.y : anchor === 'center' ? center.y : bounds.min.y
  pivot.position.set(-center.x, -anchorY, -center.z)
  holder.add(pivot)

  if (boxSize) {
    holder.scale.set(
      boxSize[0] / Math.max(size.x, 1e-4),
      boxSize[1] / Math.max(size.y, 1e-4),
      boxSize[2] / Math.max(size.z, 1e-4)
    )
  } else {
    const s = span / Math.max(size.x, size.y, size.z)
    holder.scale.setScalar(s)
  }
  holder.updateMatrixWorld(true)
  const worldSize = new T.Vector3(size.x * holder.scale.x, size.y * holder.scale.y, size.z * holder.scale.z)
  return { root: holder, size: worldSize }
}

function cloneInstance(template) {
  return template.clone(true)
}

function makeFallbackShell(parent) {
  const shell = group(parent)
  const darkWood = surface(0x1b110d, 0.82, 0.04)
  const emeraldWall = surface(0x0f201e, 0.88, 0.03)
  const wainscoting = surface(0x28160f, 0.72, 0.06)
  const ceilingMat = surface(0x130d0b, 0.9, 0.02)

  const floor = mesh(shell, new T.PlaneGeometry(34, 38), darkWood, 0, Y_FLOOR, 4)
  floor.rotation.x = -Math.PI / 2

  const ceiling = mesh(shell, new T.PlaneGeometry(34, 38), ceilingMat, 0, Y_CEILING, 4)
  ceiling.rotation.x = Math.PI / 2

  // Back wall panels framing the storefront window opening so #district/#rain show outside.
  box(shell, emeraldWall, -6.8, 0.2, -9.3, 10.9, 12.6, 0.35)
  box(shell, emeraldWall, 9.2, 0.2, -9.3, 6.7, 12.6, 0.35)
  box(shell, emeraldWall, 2.25, 5.4, -9.3, 7.6, 1.8, 0.35)
  box(shell, wainscoting, 0, -4.1, -9.2, 26, 3.8, 0.4)

  // Left & right corridor walls.
  box(shell, emeraldWall, -11.9, 0.2, 4, 0.4, 12.6, 32)
  box(shell, emeraldWall, 11.9, 0.2, 4, 0.4, 12.6, 32)
  box(shell, wainscoting, -11.7, -4.1, 4, 0.45, 3.8, 32)
  box(shell, wainscoting, 11.7, -4.1, 4, 0.45, 3.8, 32)

  const neonGlow = mesh(shell, new T.PlaneGeometry(3.4, 2.0), unlit(0x2be4b8, {
    transparent: true, opacity: 0.14, depthWrite: false, blending: T.AdditiveBlending
  }), 2.25, 1.1, -10.2)

  return { shell, floor, ceiling, neonGlow }
}

export function makeInterior(room, desk, lamp) {
  const root = group(room)
  root.name = 'pawnshop-interior'
  const decorTextures = createDecorTextures()
  const fallback = makeFallbackShell(root)
  const hdGroup = group(root)
  hdGroup.name = 'tripo-hd-room'

  // Dynamic window neon -> ultraviolet inspection PointLight.
  // Positioned right at the interior window pane so cyan neon light bleeds inward from outside.
  const neonColor = new T.Color(0x32f5d0)
  const uvColor = new T.Color(0x9d5eff)
  const accentLight = new T.PointLight(0x32f5d0, 11.5, 19, 1.55)
  accentLight.position.set(2.25, 1.15, -8.35)
  root.add(accentLight)

  const rawTemplates = new Map()
  const lodEntries = []
  let loadedSlots = []
  let loadingPromise = null
  let ready = false
  let baseCounterTopY = DEFAULT_COUNTER_TOP
  let counterPlacedFlag = false
  let lampPlacedFlag = false
  let counterPropsGroup = null
  let fanProp = null
  let compactMode = false

  function registerLod(node, slot) {
    const tier = interiorSlots[slot]?.tier || 'mid'
    const thresholdSq = LOD_DIST_SQ[tier]
    node.traverse(child => {
      const lod = child.geometry?.userData?.lod
      if (lod) {
        lodEntries.push({
          slot,
          tier,
          geo: child.geometry,
          target: node,
          full: lod.full,
          count: lod.count,
          thresholdSq
        })
      }
    })
  }

  function addProp(parent, slot, options, placements) {
    const raw = rawTemplates.get(slot)
    if (!raw) return null
    const { root: normalized, size } = normalizeProp(raw, options)
    let primary = null
    for (const [i, p] of placements.entries()) {
      const inst = i === 0 ? normalized : cloneInstance(normalized)
      inst.name = i === 0 ? slot : `${slot}_${i + 1}`
      inst.position.set(p.x, p.y, p.z)
      if (p.ry) inst.rotation.y = p.ry
      if (p.rx) inst.rotation.x = p.rx
      if (p.rz) inst.rotation.z = p.rz
      if (p.scale) inst.scale.multiplyScalar(p.scale)
      parent.add(inst)
      if (i === 0) primary = inst
    }
    if (primary) registerLod(primary, slot)
    return { node: primary, size }
  }

  function syncVerticalAnchor() {
    const liftY = compactMode ? COMPACT_LIFT_Y : 0
    root.position.y = liftY
    const worldTop = baseCounterTopY + liftY
    desk.setHD(counterPlacedFlag, worldTop)
    lamp.setHD(lampPlacedFlag, worldTop)
  }

  function assemble() {
    // 1. Parquet floor tiles across the entire room.
    const floorPlaced = addProp(hdGroup, 'hd_floor', {
      preRotate: [-Math.PI / 2, 0, 0], anchor: 'bottom', boxSize: [10.4, 0.22, 10.4]
    }, [
      { x: -9.8, y: Y_FLOOR - 0.16, z: -4.2 },
      { x: 0,    y: Y_FLOOR - 0.16, z: -4.2 },
      { x: 9.8,  y: Y_FLOOR - 0.16, z: -4.2 },
      { x: -9.8, y: Y_FLOOR - 0.16, z: 6.0 },
      { x: 0,    y: Y_FLOOR - 0.16, z: 6.0 },
      { x: 9.8,  y: Y_FLOOR - 0.16, z: 6.0 },
      { x: -9.8, y: Y_FLOOR - 0.16, z: 16.2 },
      { x: 0,    y: Y_FLOOR - 0.16, z: 16.2 },
      { x: 9.8,  y: Y_FLOOR - 0.16, z: 16.2 }
    ])
    if (floorPlaced) fallback.floor.visible = false

    // 2. Persian crimson & gold rugs on the customer aisle and behind the counter.
    addProp(hdGroup, 'hd_rug', {
      preRotate: [-Math.PI / 2, 0, Math.PI / 2], anchor: 'bottom', span: 8.6
    }, [
      { x: 0.0, y: Y_FLOOR + 0.015, z: 5.5 },
      { x: -0.6, y: Y_FLOOR + 0.015, z: -4.3, scale: 0.84 }
    ])

    // 3. Full-height emerald embossed wallpaper & mahogany wainscoting panels (sealed to Y_CEILING).
    const wallH = Y_CEILING - Y_FLOOR
    const wallsPlaced = addProp(hdGroup, 'hd_wall_panel', {
      anchor: 'bottom', boxSize: [6.25, wallH, 0.72]
    }, [
      // Back wall panels flanking the interior storefront window [-1.35 .. +5.85]
      { x: -9.15, y: Y_FLOOR, z: -9.12 },
      { x: -4.35, y: Y_FLOOR, z: -9.12 },
      { x: 9.05,  y: Y_FLOOR, z: -9.12 },
      // Left corridor wall (x = -11.65)
      { x: -11.65, y: Y_FLOOR, z: -5.8, ry: Math.PI / 2 },
      { x: -11.65, y: Y_FLOOR, z: 0.3,  ry: Math.PI / 2 },
      { x: -11.65, y: Y_FLOOR, z: 6.4,  ry: Math.PI / 2 },
      { x: -11.65, y: Y_FLOOR, z: 12.5, ry: Math.PI / 2 },
      // Right corridor wall (x = +11.65)
      { x: 11.65,  y: Y_FLOOR, z: -5.8, ry: -Math.PI / 2 },
      { x: 11.65,  y: Y_FLOOR, z: 0.3,  ry: -Math.PI / 2 },
      { x: 11.65,  y: Y_FLOOR, z: 6.4,  ry: -Math.PI / 2 },
      { x: 11.65,  y: Y_FLOOR, z: 12.5, ry: -Math.PI / 2 }
    ])
    if (wallsPlaced) fallback.shell.visible = false

    // 4. Exterior Street Scene OUTSIDE the window (z < -9.02):
    // - hd_neon_sign hangs OUTSIDE behind the rain-streaked glass so its glow bleeds in through the window.
    // - Outdoor assets (hd_street_exterior, hd_rain_props, hd_window_rain awning facade) stay strictly outside!
    addProp(hdGroup, 'hd_neon_sign', { anchor: 'center', span: 2.22 }, [
      { x: 1.22, y: 1.08, z: -10.45 }
    ])
    halo(hdGroup, 1.22, 1.08, -10.65, 4.6, 3.8, 0x2df5d0, 0.40, true)

    addProp(hdGroup, 'hd_street_exterior', { anchor: 'bottom', span: 5.8 }, [
      { x: 0.4, y: Y_FLOOR - 0.2, z: -14.2 }
    ])
    addProp(hdGroup, 'hd_rain_props', { anchor: 'bottom', span: 3.1 }, [
      { x: 4.35, y: Y_FLOOR - 0.15, z: -13.2, ry: -0.45 }
    ])
    // Exterior awning shopfront placed across the street outside (never inside the room!).
    addProp(hdGroup, 'hd_window_rain', { anchor: 'bottom', span: 7.4 }, [
      { x: -7.8, y: Y_FLOOR, z: -16.8, ry: 0.25 }
    ])

    // 5. Indoor Shop Entrance Door (flush against back-right wall) & Coat Rack.
    addProp(hdGroup, 'hd_door', { anchor: 'bottom', span: 7.9 }, [
      { x: 8.45, y: Y_FLOOR, z: -8.74, ry: 0 }
    ])
    addProp(hdGroup, 'hd_coat_rack', { anchor: 'bottom', span: 5.3 }, [
      { x: 10.15, y: Y_FLOOR, z: -5.65, ry: -0.42 }
    ])

    // 6. Back & Side Curio Cabinets, Stocked Pawn Shelves (A/B/C), Floor Safe & Key Board.
    addProp(hdGroup, 'hd_back_shelf', {
      preRotate: [0, -Math.PI / 2, 0], anchor: 'bottom', span: 7.75
    }, [
      { x: -7.75, y: Y_FLOOR, z: -8.05, ry: 0.06 },
      { x: -10.55, y: Y_FLOOR, z: 3.65, ry: Math.PI / 2 }
    ])
    addProp(hdGroup, 'hd_shelf_goods_a', { anchor: 'bottom', span: 4.55 }, [
      { x: -4.45, y: Y_FLOOR + 3.55, z: -8.56 }
    ])
    addProp(hdGroup, 'hd_shelf_goods_b', { anchor: 'bottom', span: 4.15 }, [
      { x: -10.72, y: Y_FLOOR + 2.15, z: -2.55, ry: Math.PI / 2 }
    ])
    // Tall stocked cabinet positioned cleanly inside right wall (x = 10.42 < 11.65, zero wall clipping).
    addProp(hdGroup, 'hd_shelf_goods_c', { anchor: 'bottom', span: 5.85 }, [
      { x: 10.42, y: Y_FLOOR, z: 2.95, ry: -Math.PI / 2 }
    ])
    addProp(hdGroup, 'hd_safe', { anchor: 'bottom', span: 3.05 }, [
      { x: -4.65, y: Y_FLOOR, z: -7.55, ry: 0.08 }
    ])
    addProp(hdGroup, 'hd_key_board', { anchor: 'center', span: 1.95 }, [
      { x: -2.15, y: 0.25, z: -8.72 }
    ])

    // 7. Customer Waiting Lounge Nook along the Left Aisle.
    addProp(hdGroup, 'hd_armchair', { anchor: 'bottom', span: 3.65 }, [
      { x: -7.45, y: Y_FLOOR, z: 6.15, ry: 0.68 }
    ])
    addProp(hdGroup, 'hd_cat_bed', { anchor: 'bottom', span: 1.88 }, [
      { x: -5.35, y: Y_FLOOR, z: 7.85, ry: 0.35 }
    ])

    // 8. Three Hanging Green-Enamel & Brass Pendant Ceiling Lamps anchored to ceiling downrods.
    addProp(hdGroup, 'hd_ceiling_lamp', { anchor: 'top', span: 2.22 }, [
      { x: -0.15, y: Y_CEILING - 0.78, z: -2.4 },
      { x: 0.15,  y: Y_CEILING - 0.72, z: 7.2, scale: 0.94 },
      { x: 0.15,  y: Y_CEILING - 0.72, z: 14.6, scale: 0.92 }
    ])

    // 9. Hero Mahogany & Glass Showcase Counter (hd_counter) raised to ergonomic appraisal height.
    const counterPlaced = addProp(hdGroup, 'hd_counter', {
      anchor: 'bottom', boxSize: [15.6, 3.95, 3.55]
    }, [
      { x: 0, y: Y_FLOOR, z: -0.05 }
    ])
    counterPlacedFlag = !!counterPlaced
    baseCounterTopY = counterPlaced ? Y_FLOOR + counterPlaced.size.y : DEFAULT_COUNTER_TOP

    // 10. Architectural finishings: coffered ceiling beams, crown moldings, vents, sconces,
    // interior window mullions/rain glass, wall clock, framed license/posters, instruments,
    // stocked glass showcase treasures, and clean pawn ticket pad (replacing severed hd_hand_closeup).
    buildArchitecturalDecor(hdGroup, decorTextures, {
      floorY: Y_FLOOR,
      ceilingY: Y_CEILING,
      counterTopY: baseCounterTopY
    })

    counterPropsGroup = group(hdGroup)
    counterPropsGroup.name = 'countertop-props'
    const cy = baseCounterTopY - 0.015

    // Left counter wing: rotary telephone, open pawn ledger, crystal cigar ashtray.
    addProp(counterPropsGroup, 'hd_telephone', { anchor: 'bottom', span: 1.15 }, [
      { x: -6.35, y: cy, z: 0.16, ry: 0.44 }
    ])
    addProp(counterPropsGroup, 'hd_ledger', { anchor: 'bottom', span: 1.48 }, [
      { x: -3.45, y: cy, z: -0.18, ry: 0.22 }
    ])
    addProp(counterPropsGroup, 'hd_ashtray_cigar', { anchor: 'bottom', span: 0.82 }, [
      { x: -2.85, y: cy, z: 0.72, ry: -0.45 }
    ])

    // Right counter wing: green banker's desk lamp, tubular UV lamp, brass cash register, oscillating fan, loupe tools.
    const lampPlaced = addProp(counterPropsGroup, 'hd_desk_lamp', { anchor: 'bottom', span: 2.24 }, [
      { x: 3.65, y: cy, z: -0.32, ry: -0.50 }
    ])
    lampPlacedFlag = !!lampPlaced

    addProp(counterPropsGroup, 'hd_uv_lamp', { anchor: 'bottom', span: 1.72 }, [
      { x: 2.48, y: cy, z: -0.54, ry: -0.30 }
    ])
    addProp(counterPropsGroup, 'hd_cash_register', { anchor: 'bottom', span: 1.84 }, [
      { x: 5.35, y: cy, z: -0.32, ry: -0.36 }
    ])
    fanProp = addProp(counterPropsGroup, 'hd_fan', { anchor: 'bottom', span: 1.82 }, [
      { x: 6.82, y: cy, z: 0.22, ry: -0.66 }
    ])?.node || null

    addProp(counterPropsGroup, 'hd_loupe_tools', { anchor: 'bottom', span: 1.38 }, [
      { x: 1.98, y: cy + 0.01, z: 0.78, ry: -0.34 }
    ])

    syncVerticalAnchor()
    applyResponsiveProps()
  }

  function applyResponsiveProps() {
    if (!counterPropsGroup) return
    const spread = compactMode ? 0.66 : 1
    for (const child of counterPropsGroup.children) {
      if (child.userData.baseX === undefined) child.userData.baseX = child.position.x
      child.position.x = child.userData.baseX * spread
    }
  }

  const worldPos = new T.Vector3()
  const lodStats = { lod0: 0, lod1: 0 }

  return {
    root,
    get ready() { return ready },
    get slots() { return loadedSlots },
    get counterTopY() { return baseCounterTopY + (compactMode ? COMPACT_LIFT_Y : 0) },
    get padTopY() { return this.counterTopY + 0.14 },
    get lodStats() { return lodStats },

    async ensure(onProgress) {
      if (ready) {
        onProgress?.(1)
        return loadedSlots
      }
      if (loadingPromise) return loadingPromise
      loadingPromise = (async () => {
        let done = 0
        const total = SLOT_NAMES.length
        const models = await Promise.all(SLOT_NAMES.map(async slot => {
          const model = await loadInteriorModel(slot)
          done++
          onProgress?.(done / total)
          return model
        }))
        const present = []
        for (let i = 0; i < SLOT_NAMES.length; i++) {
          if (models[i]) {
            rawTemplates.set(SLOT_NAMES[i], models[i])
            present.push(SLOT_NAMES[i])
          }
        }
        if (present.length) {
          assemble()
          loadedSlots = present
          ready = true
        }
        loadingPromise = null
        return loadedSlots
      })()
      return loadingPromise
    },

    layout(w, compact) {
      compactMode = compact
      syncVerticalAnchor()
      applyResponsiveProps()
    },

    setSecret() {},

    update(camera, uv, time, lowDetail = false) {
      accentLight.color.copy(neonColor).lerp(uvColor, uv)
      accentLight.intensity = (11.2 + Math.sin(time * 2.1) * 0.4) * (1 - uv * 0.45) + uv * 16.5
      const liftY = compactMode ? COMPACT_LIFT_Y : 0
      accentLight.position.set(2.25 - uv * 0.45, liftY + 1.15 - uv * 1.65, -8.35 + uv * 7.85)
      if (fanProp && !lowDetail) {
        fanProp.rotation.y = -0.66 + Math.sin(time * 0.55) * 0.12
      }

      let lod0 = 0, lod1 = 0
      const camPos = camera.position
      for (const entry of lodEntries) {
        entry.target.getWorldPosition(worldPos)
        const useLow = lowDetail || camPos.distanceToSquared(worldPos) > entry.thresholdSq
        if (useLow) {
          entry.geo.setDrawRange(entry.full, entry.count)
          lod1++
        } else {
          entry.geo.setDrawRange(0, entry.full)
          lod0++
        }
      }
      lodStats.lod0 = lod0
      lodStats.lod1 = lod1
    },

    dispose() {
      disposeObject(hdGroup)
      rawTemplates.clear()
      lodEntries.length = 0
      loadedSlots = []
      ready = false
    }
  }
}
