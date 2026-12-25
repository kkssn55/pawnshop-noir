import * as T from 'three'
import { box, group, mesh, surface, unlit, disposeObject } from './craft.js'
import { loadInteriorModel } from './models.js'
import interiorSlots from '../interior-slots.json'

const Y_FLOOR = -5.95
const DEFAULT_COUNTER_TOP = -2.31
const SLOT_NAMES = Object.keys(interiorSlots)

// Distance thresholds (squared world units) for switching LOD0 -> LOD1 (noirLod).
const LOD_DIST_SQ = {
  hero: 18.5 * 18.5,
  mid: 15.5 * 15.5,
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

  const bounds = new T.Box3().setFromObject(pivot, true)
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
  const worldSize = new T.Box3().setFromObject(holder, true).getSize(new T.Vector3())
  return { root: holder, size: worldSize }
}

function cloneInstance(template) {
  // Share BufferGeometry & Materials across tiled floor/wall/lamp instances for zero extra VRAM.
  return template.clone(true)
}

function makeFallbackShell(parent) {
  const shell = group(parent)
  const darkWood = surface(0x1b110d, 0.82, 0.04)
  const emeraldWall = surface(0x0f201e, 0.88, 0.03)
  const wainscoting = surface(0x28160f, 0.72, 0.06)
  const ceilingMat = surface(0x0a0e0f, 0.94, 0.02)

  const floor = mesh(shell, new T.PlaneGeometry(34, 38), darkWood, 0, Y_FLOOR, 4)
  floor.rotation.x = -Math.PI / 2

  const ceiling = mesh(shell, new T.PlaneGeometry(34, 38), ceilingMat, 0, 6.9, 4)
  ceiling.rotation.x = Math.PI / 2

  // Back wall panels flanking the rainy window opening so #district/#rain remain visible in fallback.
  box(shell, emeraldWall, -9.4, 0.6, -9.5, 11.2, 13.2, 0.35)
  box(shell, emeraldWall, 10.2, 0.6, -9.5, 8.4, 13.2, 0.35)
  box(shell, wainscoting, 0, -4.3, -9.35, 30, 3.4, 0.4)

  // Left & right walls framing the entrance dolly corridor.
  box(shell, emeraldWall, -13.2, 0.6, 4, 0.4, 13.2, 32)
  box(shell, emeraldWall, 13.2, 0.6, 4, 0.4, 13.2, 32)
  box(shell, wainscoting, -12.95, -4.3, 4, 0.45, 3.4, 32)
  box(shell, wainscoting, 12.95, -4.3, 4, 0.45, 3.4, 32)

  const neonGlow = mesh(shell, new T.PlaneGeometry(3.2, 1.8), unlit(0x2be4b8, {
    transparent: true, opacity: 0.12, depthWrite: false, blending: T.AdditiveBlending
  }), 2.8, 1.5, -8.8)

  return { shell, floor, ceiling, neonGlow }
}

export function makeInterior(room, desk, lamp) {
  const root = group(room)
  root.name = 'pawnshop-interior'
  const fallback = makeFallbackShell(root)
  const hdGroup = group(root)
  hdGroup.name = 'tripo-hd-room'

  // One dynamic accent PointLight keeps fragment shader light-loop cost low on mobile and SwiftShader
  // while shifting smoothly from emerald window neon to counter ultraviolet inspection glow.
  const neonColor = new T.Color(0x36f3c8)
  const uvColor = new T.Color(0x9d5eff)
  const accentLight = new T.PointLight(0x36f3c8, 9, 15, 1.7)
  accentLight.position.set(2.85, 1.25, -7.2)
  root.add(accentLight)

  const rawTemplates = new Map()
  const lodEntries = []
  let loadedSlots = []
  let loadingPromise = null
  let ready = false
  let counterTopY = DEFAULT_COUNTER_TOP
  let counterPropsGroup = null
  let handProp = null
  let fanProp = null
  let compactMode = false
  let secretMode = false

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
    // Geometry is shared across clones, so registering the primary covers its BufferGeometry drawRange.
    if (primary) registerLod(primary, slot)
    return { node: primary, size }
  }

  function assemble() {
    // 1. Parquet floor tiles (hd_floor stands in XY -> rotate -PI/2 around X to lie flat on XZ).
    const floorPlaced = addProp(hdGroup, 'hd_floor', {
      preRotate: [-Math.PI / 2, 0, 0], anchor: 'bottom', boxSize: [10.5, 0.22, 10.5]
    }, [
      { x: -10.2, y: Y_FLOOR - 0.16, z: -4.2 },
      { x: 0,     y: Y_FLOOR - 0.16, z: -4.2 },
      { x: 10.2,  y: Y_FLOOR - 0.16, z: -4.2 },
      { x: -10.2, y: Y_FLOOR - 0.16, z: 6.1 },
      { x: 0,     y: Y_FLOOR - 0.16, z: 6.1 },
      { x: 10.2,  y: Y_FLOOR - 0.16, z: 6.1 },
      { x: -10.2, y: Y_FLOOR - 0.16, z: 16.4 },
      { x: 0,     y: Y_FLOOR - 0.16, z: 16.4 },
      { x: 10.2,  y: Y_FLOOR - 0.16, z: 16.4 }
    ])
    if (floorPlaced) fallback.floor.visible = false

    // 2. Persian crimson & gold rugs on the shop aisle and behind the counter (hd_rug stands in XY).
    addProp(hdGroup, 'hd_rug', {
      preRotate: [-Math.PI / 2, 0, Math.PI / 2], anchor: 'bottom', span: 8.6
    }, [
      { x: 0.1, y: Y_FLOOR + 0.01, z: 5.4 },
      { x: -0.6, y: Y_FLOOR + 0.01, z: -4.4, scale: 0.84 }
    ])

    // 3. Emerald embossed wallpaper & mahogany wainscoting wall panels around the shop perimeter.
    const wallsPlaced = addProp(hdGroup, 'hd_wall_panel', {
      anchor: 'bottom', boxSize: [6.2, 11.8, 1.1]
    }, [
      // Back wall panels flanking the rainy storefront window & door
      { x: -9.3,  y: Y_FLOOR, z: -9.15 },
      { x: -3.2,  y: Y_FLOOR, z: -9.15 },
      { x: 10.9,  y: Y_FLOOR, z: -9.15 },
      // Left corridor wall
      { x: -12.3, y: Y_FLOOR, z: -5.2, ry: Math.PI / 2 },
      { x: -12.3, y: Y_FLOOR, z: 0.9,  ry: Math.PI / 2 },
      { x: -12.3, y: Y_FLOOR, z: 7.0,  ry: Math.PI / 2 },
      { x: -12.3, y: Y_FLOOR, z: 13.1, ry: Math.PI / 2 },
      // Right corridor wall
      { x: 12.3,  y: Y_FLOOR, z: -4.2, ry: -Math.PI / 2 },
      { x: 12.3,  y: Y_FLOOR, z: 1.9,  ry: -Math.PI / 2 },
      { x: 12.3,  y: Y_FLOOR, z: 8.0,  ry: -Math.PI / 2 },
      { x: 12.3,  y: Y_FLOOR, z: 14.1, ry: -Math.PI / 2 }
    ])
    if (wallsPlaced) {
      for (const child of fallback.shell.children) {
        if (child !== fallback.ceiling && child !== fallback.floor) child.visible = false
      }
    }

    // 4. Rain-streaked storefront window, glowing diamond-ring neon sign, and rainy street exterior.
    addProp(hdGroup, 'hd_window_rain', { anchor: 'bottom', span: 8.4 }, [
      { x: 2.85, y: Y_FLOOR + 1.45, z: -9.05 }
    ])
    addProp(hdGroup, 'hd_neon_sign', { anchor: 'center', span: 2.15 }, [
      { x: 2.85, y: 0.48, z: -7.55 }
    ])
    addProp(hdGroup, 'hd_street_exterior', { anchor: 'bottom', span: 6.2 }, [
      { x: 3.3, y: Y_FLOOR - 0.1, z: -11.9 }
    ])

    // 5. Shop entrance door with brass entry bell, coat rack with fedora, and wet noir rain props.
    addProp(hdGroup, 'hd_door', { anchor: 'bottom', span: 8.1 }, [
      { x: 8.15, y: Y_FLOOR, z: -8.45, ry: -0.22 }
    ])
    addProp(hdGroup, 'hd_coat_rack', { anchor: 'bottom', span: 5.4 }, [
      { x: 9.25, y: Y_FLOOR, z: -5.45, ry: -0.45 }
    ])
    addProp(hdGroup, 'hd_rain_props', { anchor: 'bottom', span: 3.15 }, [
      { x: 8.65, y: Y_FLOOR, z: 5.35, ry: -0.78 }
    ])

    // 6. Back & side curio cabinets, stocked antique shelves (A/B/C), heavy iron safe, and key board.
    // hd_back_shelf's glass doors face +X natively -> preRotate -PI/2 around Y to face +Z.
    addProp(hdGroup, 'hd_back_shelf', {
      preRotate: [0, -Math.PI / 2, 0], anchor: 'bottom', span: 7.8
    }, [
      { x: -7.75, y: Y_FLOOR, z: -8.05, ry: 0.08 },
      { x: -10.85, y: Y_FLOOR, z: 3.45, ry: Math.PI / 2 }
    ])
    addProp(hdGroup, 'hd_shelf_goods_a', { anchor: 'bottom', span: 5.0 }, [
      { x: -2.55, y: Y_FLOOR + 2.85, z: -8.35 }
    ])
    addProp(hdGroup, 'hd_shelf_goods_b', { anchor: 'bottom', span: 4.35 }, [
      { x: -10.45, y: Y_FLOOR + 1.85, z: -2.15, ry: 1.32 }
    ])
    addProp(hdGroup, 'hd_shelf_goods_c', { anchor: 'bottom', span: 6.1 }, [
      { x: 10.45, y: Y_FLOOR, z: 2.15, ry: -1.28 }
    ])
    addProp(hdGroup, 'hd_safe', { anchor: 'bottom', span: 3.15 }, [
      { x: -2.65, y: Y_FLOOR, z: -7.45, ry: 0.14 }
    ])
    addProp(hdGroup, 'hd_key_board', { anchor: 'center', span: 2.55 }, [
      { x: 0.15, y: 1.15, z: -8.45 }
    ])

    // 7. Customer/broker lounge nook visible prominently along the Entrance Dolly path.
    addProp(hdGroup, 'hd_armchair', { anchor: 'bottom', span: 3.75 }, [
      { x: -7.35, y: Y_FLOOR, z: 5.65, ry: 0.72 }
    ])
    addProp(hdGroup, 'hd_cat_bed', { anchor: 'bottom', span: 1.95 }, [
      { x: -5.15, y: Y_FLOOR, z: 7.45, ry: 0.35 }
    ])

    // 8. Hanging green enamel & brass ceiling lamps overhead.
    addProp(hdGroup, 'hd_ceiling_lamp', { anchor: 'top', span: 2.65 }, [
      { x: -0.2, y: 6.35, z: -2.1 },
      { x: 0.45, y: 6.55, z: 6.6, scale: 0.94 }
    ])

    // 9. Hero Mahogany & Glass Showcase Counter (hd_counter) + all 9 Countertop Appraisal Props.
    const counterPlaced = addProp(hdGroup, 'hd_counter', {
      anchor: 'bottom', boxSize: [15.4, 3.64, 3.35]
    }, [
      { x: 0, y: Y_FLOOR, z: -0.05 }
    ])
    counterTopY = counterPlaced ? Y_FLOOR + counterPlaced.size.y : DEFAULT_COUNTER_TOP
    desk.setHD(!!counterPlaced, counterTopY)

    counterPropsGroup = group(hdGroup)
    counterPropsGroup.name = 'countertop-props'
    const cy = counterTopY - 0.02

    // Keep low-profile props on the left so the visitor standing at x ≈ -4.4 is completely unobstructed,
    // and anchor the tall vintage brass cash register on the right counter wing!
    addProp(counterPropsGroup, 'hd_telephone', { anchor: 'bottom', span: 1.18 }, [
      { x: -6.55, y: cy, z: 0.18, ry: 0.46 }
    ])
    addProp(counterPropsGroup, 'hd_ashtray_cigar', { anchor: 'bottom', span: 0.88 }, [
      { x: -2.72, y: cy, z: 0.74, ry: -0.48 }
    ])
    addProp(counterPropsGroup, 'hd_ledger', { anchor: 'bottom', span: 1.54 }, [
      { x: -3.55, y: cy, z: -0.22, ry: 0.24 }
    ])

    // Right counter cluster: green banker's desk lamp, tubular UV lamp, brass cash register, oscillating fan.
    const lampPlaced = addProp(counterPropsGroup, 'hd_desk_lamp', { anchor: 'bottom', span: 2.32 }, [
      { x: 3.72, y: cy, z: -0.34, ry: -0.52 }
    ])
    lamp.setHD(!!lampPlaced)

    addProp(counterPropsGroup, 'hd_uv_lamp', { anchor: 'bottom', span: 1.76 }, [
      { x: 2.58, y: cy, z: -0.56, ry: -0.32 }
    ])
    addProp(counterPropsGroup, 'hd_cash_register', { anchor: 'bottom', span: 1.88 }, [
      { x: 5.38, y: cy, z: -0.36, ry: -0.38 }
    ])
    fanProp = addProp(counterPropsGroup, 'hd_fan', { anchor: 'bottom', span: 1.86 }, [
      { x: 6.85, y: cy, z: 0.25, ry: -0.68 }
    ])?.node || null

    // Appraisal mat foreground tools: jeweler's loupe/tweezers/vials & broker sleeve hands.
    addProp(counterPropsGroup, 'hd_loupe_tools', { anchor: 'bottom', span: 1.45 }, [
      { x: 2.08, y: cy + 0.01, z: 0.82, ry: -0.36 }
    ])
    handProp = addProp(counterPropsGroup, 'hd_hand_closeup', { anchor: 'bottom', span: 1.28 }, [
      { x: -2.02, y: cy - 0.04, z: 0.96, ry: 2.68 }
    ])?.node || null

    applyResponsiveProps()
  }

  function applyResponsiveProps() {
    if (!counterPropsGroup) return
    // On narrow portrait phones, pull side counter props slightly inward so the banker's lamp,
    // UV lamp, ledger, loupe tools, and telephone remain richly visible around the mat.
    const spread = compactMode ? 0.68 : 1
    for (const child of counterPropsGroup.children) {
      if (child.userData.baseX === undefined) child.userData.baseX = child.position.x
      child.position.x = child.userData.baseX * spread
    }
    if (handProp) handProp.visible = !secretMode
  }

  const worldPos = new T.Vector3()
  const lodStats = { lod0: 0, lod1: 0 }

  return {
    root,
    get ready() { return ready },
    get slots() { return loadedSlots },
    get counterTopY() { return counterTopY },
    get lodStats() { return lodStats },

    async ensure() {
      if (ready) return loadedSlots
      if (loadingPromise) return loadingPromise
      loadingPromise = (async () => {
        const models = await Promise.all(SLOT_NAMES.map(loadInteriorModel))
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
      applyResponsiveProps()
    },

    setSecret(isSecret) {
      secretMode = isSecret
      if (handProp) handProp.visible = !secretMode
    },

    update(camera, uv, time, lowDetail = false) {
      accentLight.color.copy(neonColor).lerp(uvColor, uv)
      accentLight.intensity = (8.8 + Math.sin(time * 2.3) * 0.45) * (1 - uv * 0.35) + uv * 13.5
      accentLight.position.set(2.85 - uv * 0.25, 1.25 - uv * 2.25, -7.2 + uv * 6.7)
      if (fanProp && !lowDetail) {
        fanProp.rotation.y = -0.68 + Math.sin(time * 0.55) * 0.12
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
