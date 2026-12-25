import * as T from 'three'
import { clamp } from './craft.js'

export const BASE_FOV = 35
// At z = 0 from ANCHOR_Z with 35° vertical FOV, visible height is 10 units [-5, 5],
// preserving exact screen-space framing for clue decals, assay contacts, and the scale pan.
export const ANCHOR_Z = 5 / Math.tan(T.MathUtils.degToRad(BASE_FOV / 2))

const smoother = t => {
  const u = clamp(t, 0, 1)
  return u * u * u * (u * (u * 6 - 15) + 10)
}

const easeOutCubic = t => 1 - (1 - clamp(t, 0, 1)) ** 3

function lerpPose(out, a, b, t) {
  out.pos.lerpVectors(a.pos, b.pos, t)
  out.look.lerpVectors(a.look, b.look, t)
  out.fov = a.fov + (b.fov - a.fov) * t
  return out
}

function makePose(px, py, pz, lx, ly, lz, fov) {
  return { pos: new T.Vector3(px, py, pz), look: new T.Vector3(lx, ly, lz), fov }
}

function clonePose(pose) {
  return { pos: pose.pos.clone(), look: pose.look.clone(), fov: pose.fov }
}

export class CameraRig {
  constructor() {
    this.camera = new T.PerspectiveCamera(BASE_FOV, 1.6, 0.25, 95)
    this.anchor = makePose(0, 0, ANCHOR_Z, 0, 0, 0, BASE_FOV)
    this.current = clonePose(this.anchor)
    this.from = clonePose(this.anchor)
    this.stage = 'gameplay-anchor'
    this.mode = 'anchor'
    this.time = 0
    this.caseIndex = 0
    this.compact = false
    this.moving = false
    this.pushOffset = new T.Vector3()
    this.apply()
  }

  depthScale(z) {
    return (ANCHOR_Z - z) / ANCHOR_Z
  }

  setAspect(aspect, compact) {
    this.compact = compact
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
  }

  poses(itemHome) {
    const c = this.compact
    const first = this.caseIndex === 0
    const entrance = c
      ? makePose(first ? 1.35 : 0.6, first ? 1.85 : 1.05, first ? 28.4 : 19.8, 0.05, -0.75, -2.0, first ? 47 : 39)
      : makePose(first ? 3.15 : 1.45, first ? 1.95 : 0.9, first ? 31.8 : 20.8, 0.15, -1.25, -2.0, first ? 51 : 40)
    const counter = c
      ? makePose(-0.16, 0.44, 13.75, -0.12, 0.14, -0.85, 33.8)
      : makePose(-0.56, 0.24, 12.95, -0.58, -0.42, -1.05, 33.2)
    const hx = itemHome?.x ?? 0
    const hy = itemHome?.y ?? (c ? -0.25 : -0.952)
    const zoom = c
      ? makePose(hx + 0.08, hy + 0.34, 11.15, hx, hy - 0.04, 0, 29.2)
      : makePose(hx + 0.16, hy + 0.42, 10.15, hx, hy - 0.06, 0, 27.8)
    return { entrance, counter, zoom, anchor: this.anchor }
  }

  // Stage 1 (입장 돌리) → Stage 2 (카운터 클로즈업)
  beginIntro(caseIndex = 0, reduced = false) {
    this.caseIndex = caseIndex
    this.time = 0
    if (reduced) {
      this.snapToAnchor()
      return
    }
    const { entrance } = this.poses()
    this.mode = 'intro'
    this.stage = 'entrance-dolly'
    this.moving = true
    this.current = clonePose(entrance)
    this.from = clonePose(entrance)
    this.apply()
  }

  // Hold or glide smoothly into Stage 2 (카운터 클로즈업) when addressing the visitor
  focusCounter(reduced = false) {
    if (reduced) {
      this.snapToAnchor()
      return
    }
    if (this.mode === 'intro' && this.stage === 'counter-closeup') return
    this.from = clonePose(this.current)
    this.mode = 'counter-hold'
    this.stage = 'counter-closeup'
    this.time = 0
    this.moving = true
  }

  // Stage 3 (감정 줌) → Stage 4 (플레이 고정점 착지)
  beginAppraisal(itemHome, reduced = false) {
    this.itemHome = itemHome ? itemHome.clone() : null
    this.time = 0
    if (reduced) {
      this.snapToAnchor()
      return
    }
    this.from = clonePose(this.current)
    this.mode = 'appraisal'
    this.stage = 'appraisal-zoom'
    this.moving = true
    this.apply()
  }

  snapToAnchor() {
    this.mode = 'anchor'
    this.stage = 'gameplay-anchor'
    this.time = 0
    this.moving = false
    this.current = clonePose(this.anchor)
    this.camera.zoom = 1
    this.apply()
  }

  update(dt, itemHome, reduced = false) {
    if (itemHome) this.itemHome = itemHome
    if (reduced) {
      if (this.mode !== 'anchor' || this.moving) this.snapToAnchor()
      return
    }
    const { entrance, counter, zoom, anchor } = this.poses(this.itemHome)
    this.time += Math.max(0, dt)

    if (this.mode === 'intro') {
      const dollyEnd = this.caseIndex === 0 ? 1.85 : 0.95
      const settleEnd = this.caseIndex === 0 ? 3.00 : 1.65
      if (this.time < dollyEnd) {
        this.stage = 'entrance-dolly'
        const u = smoother(this.time / dollyEnd) * 0.84
        lerpPose(this.current, entrance, counter, u)
        this.moving = true
      } else if (this.time < settleEnd) {
        this.stage = 'counter-closeup'
        const u = 0.84 + 0.16 * easeOutCubic((this.time - dollyEnd) / (settleEnd - dollyEnd))
        lerpPose(this.current, entrance, counter, u)
        this.moving = true
      } else {
        this.stage = 'counter-closeup'
        this.current = clonePose(counter)
        this.moving = false
      }
    } else if (this.mode === 'counter-hold') {
      const duration = 0.55
      if (this.time < duration) {
        this.stage = 'counter-closeup'
        lerpPose(this.current, this.from, counter, smoother(this.time / duration))
        this.moving = true
      } else {
        this.stage = 'counter-closeup'
        this.current = clonePose(counter)
        this.moving = false
      }
    } else if (this.mode === 'appraisal') {
      const zoomPeak = 0.85
      const landEnd = 1.45
      if (this.time < zoomPeak) {
        this.stage = 'appraisal-zoom'
        lerpPose(this.current, this.from, zoom, smoother(this.time / zoomPeak))
        this.moving = true
      } else if (this.time < landEnd) {
        this.stage = 'gameplay-anchor'
        lerpPose(this.current, zoom, anchor, smoother((this.time - zoomPeak) / (landEnd - zoomPeak)))
        this.moving = true
      } else {
        this.snapToAnchor()
        return
      }
    } else {
      this.stage = 'gameplay-anchor'
      this.current = clonePose(anchor)
      this.moving = false
    }
    this.apply()
  }

  apply(push = 0, homeX = 0) {
    const cam = this.camera
    this.pushOffset.set(homeX * push * 0.63, (this.compact ? 2.45 : 1.2) * push, 0)
    cam.position.copy(this.current.pos).add(this.pushOffset)
    cam.lookAt(
      this.current.look.x + this.pushOffset.x * 0.35,
      this.current.look.y + this.pushOffset.y * 0.35,
      this.current.look.z
    )
    const nextZoom = 1 + push
    if (Math.abs(cam.fov - this.current.fov) > 1e-4 || cam.zoom !== nextZoom) {
      cam.fov = this.current.fov
      cam.zoom = nextZoom
      cam.updateProjectionMatrix()
    }
    cam.updateMatrixWorld()
  }
}
