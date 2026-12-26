import * as T from 'three'
import { clamp, group, reflectionMap, disposeObject, halo } from './craft.js'
import { faded, repaint, watch } from './pictures.js'
import { makeDesk } from './desk.js'
import { makeLamp } from './lamp.js'
import { makeInterior } from './interior.js'
import { CameraRig } from './camera-rig.js'
import { makeCustomer } from './customer.js'
import { makeChain } from './watch.js'
import { pieces } from './collection.js'
import { makeMark } from './clues.js'
import { makeScale, externalScale } from './scale.js'
import { loadModel, panDetail } from './models.js'
import { cases } from '../game/cases.js'
import { GOODS } from '../game/balance.js'
import { makeGood, pile } from './goods.js'
import { actor } from './acting.js'
import { contacts, instruments } from './assay.js'
import { testimony } from '../game/testimony.js'

const violet = new T.Color(0xb796ff)
const uvLamp = new T.Color(0x9c78ff)

function light(scene, color, intensity, x, y, z) {
  const sun = new T.DirectionalLight(color, intensity)
  sun.position.set(x, y, z)
  scene.add(sun)
  return sun
}

export function createRenderer(canvas) {
  if (!globalThis.WebGL2RenderingContext) throw new Error('WebGL 2 unavailable')
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  // A lost 3D context takes everything with it that was made there. Three.js
  // still deletes those things later, for example when a visitor leaves, and
  // Safari reports an error for each of them. Delete only what is still there.
  const gl = renderer.getContext()
  let made = new WeakSet()
  canvas.addEventListener('webglcontextlost', () => { made = new WeakSet() })
  for (const type of ['Buffer', 'Framebuffer', 'Program', 'Renderbuffer', 'Shader', 'Texture', 'VertexArray']) {
    const create = gl['create' + type], remove = gl['delete' + type]
    gl['create' + type] = (...options) => {
      const thing = create.apply(gl, options)
      if (thing) made.add(thing)
      return thing
    }
    gl['delete' + type] = thing => { if (made.has(thing)) remove.call(gl, thing) }
  }
  return renderer
}

export class Counter {
  constructor(renderer, background) {
    this.renderer = renderer
    this.renderer.autoClear = false
    this.renderer.setClearColor(0x000000, 0)
    this.background = background
    this.cache = new Map()
    const gl = this.renderer.getContext()
    const label = gl.getParameter(gl.RENDERER)
    const debug = label === 'WebKit WebGL' && gl.getExtension('WEBGL_debug_renderer_info')
    this.economy = /SwiftShader|llvmpipe|software|lavapipe/i.test(debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : label)
    watch(renderer.domElement, 'webglcontextrestored')
    watch(background)
    this.env = reflectionMap()
    this.rig = new CameraRig()
    this.camera = this.rig.camera
    this.room = new T.Scene()
    this.room.environment = this.env
    this.room.environmentIntensity = 0.44
    this.room.add(new T.HemisphereLight(0x9ee8dc, 0x7a462f, 0.42))
    this.key = light(this.room, 0xffc682, 2.08, 4.6, 5.2, 4.2)
    this.windowRim = light(this.room, 0x3cf0d0, 2.65, 2.2, 2.4, -6.4)
    light(this.room, 0xff7a3d, 1.18, -4.8, 3.2, 2.4)
    this.desk = makeDesk(this.room)
    this.lamp = makeLamp(this.room)
    this.interior = makeInterior(this.room, this.desk, this.lamp)
    this.visitor = group(this.room)
    this.evidence = new T.Scene()
    this.evidence.environment = this.env
    this.evidence.environmentIntensity = 1.48
    this.evidenceHemi = new T.HemisphereLight(0xffebda, 0x916754, 0.53)
    this.evidence.add(this.evidenceHemi)
    this.itemKey = light(this.evidence, 0xffdd9f, 2.53, 3, 6, 5)
    this.itemFill = light(this.evidence, 0x94e1e6, 1.24, -4, 1, 1)
    this.itemRim = light(this.evidence, 0xffc877, 2.14, 3, 2, -5)
    this.focus = group(this.evidence)
    this.pivot = group(this.focus)
    this.version = 0
    this.marks = []
    this.baseHome = new T.Vector3()
    this.home = new T.Vector3()
    this.localBoxCenter = new T.Vector3()
    this.localBoxHalf = new T.Vector3(0.8, 0.8, 0.4)
    this.visitorBaseScale = 1
    this.ledgerFloor = -Infinity
    this.clearance = 0
    this.mood = 0
    this.reveal = 1
    this.uv = 0
    this.zoom = 1
    this.lift = 1
    this.enter = 1
    this.resize()
  }

  invalidate() {
    this.cache.clear()
    this.lastFrame = null
    this.cachedLight = -1
    this.outdated = true
  }

  get ready() {
    return this.renderer.domElement.clientWidth > 0 && !this.renderer.getContext().isContextLost()
  }

  // The graphics memory was taken away, and the 3D context is back.
  get torn() { return faded && this.ready }

  // The picture on the page is gone, or belongs to another size or visitor.
  get stale() { return (this.outdated || faded) && this.ready }

  mend() {
    repaint()
    this.invalidate()
    // Three.js starts over with an opaque black, which would hide the window.
    this.renderer.setClearColor(0x000000, 0)
    // Chrome copies an empty picture from a restored 3D canvas until its size
    // is set again. The room behind the canvas is such a copy.
    this.setResolution(this.renderer.getPixelRatio())
  }

  clear() {
    this.invalidate()
    this.version++
    this.updatePile?.([], this.goods)
    this.updatePile = this.goods = this.dishPoint = this.bossHead = null
    this.panDetail = null
    this.turn = 0
    this.reveal = 1
    this.acting = this.reaction = this.assay = this.kit = this.subject = this.sites = this.sitePoints = null
    this.rig.snapToAnchor()
    this.focus.rotation.set(0, 0, 0)
    for (const node of [...this.visitor.children, ...this.focus.children]) disposeObject(node)
    this.pivot = group(this.focus)
    this.cat = this.scale = this.chain = this.deal = null
    this.marks = []
    this.zoom = 1
    this.uv = 0
    this.mood = 0
    this.enter = this.lift = 1
    this.renderer.domElement.dataset.models = ''
    this.renderer.domElement.dataset.camera = this.rig.stage
  }

  // Install a scene atomically. A stale load (restart, next visit, exit
  // from the boss's dialogue) can neither change a clue nor start a clock.
  async install(slots, show, onProgress) {
    const version = this.version
    onProgress?.(0.08)
    let slotDone = 0
    const models = await Promise.all(slots.map(async slot => {
      const model = await loadModel(slot)
      slotDone++
      onProgress?.(this.interior.ready ? slotDone / slots.length : 0.08 + 0.17 * (slotDone / slots.length))
      return model
    }))
    // Decode visitor and relic slots first so decoder fault recovery never stalls;
    // when the GLB pipeline is active, hydrate the 28-prop 3D interior once for the session.
    if (models.some(Boolean) && !this.interior.ready) {
      await this.interior.ensure(pct => onProgress?.(0.25 + 0.75 * pct))
    } else {
      onProgress?.(1)
    }
    if (version !== this.version) {
      for (const model of models) if (model) disposeObject(model)
      return
    }
    show(...models)
    this.invalidate()
    this.renderer.domElement.dataset.models = slots.filter((_, i) => models[i]).join(' ')
    this.renderer.domElement.dataset.interior = String(this.interior.slots.length)
  }

  addCustomer(index, model) {
    if (model) this.visitor.add(model)
    else {
      this.cat = makeCustomer(index)
      this.visitor.add(this.cat.root)
    }
    if (index < 3) this.acting = actor(index, this.visitor, model, this.cat)
  }

  showCase(index, current = cases[index], onProgress) {
    this.clear()
    this.interior.setSecret(false)
    this.itemScale = ({
      ring: 0.78, watch: 0.86, lighter: 0.85, perfume: 0.89,
      dagger: 0.92, mask: 0.94, camera: 0.95, chalice: 0.98, jewel_box: 0.98
    })[current.model] || 0.94
    this.renderer.domElement.dataset.item = current.model
    return this.install([current.character, current.model], (visitor, item) => {
      this.addCustomer(index, visitor)
      const model = item || pieces[current.model]()
      this.subject = model
      this.siteSpecs = testimony[current.model].sites
      this.marks = current.clues.map(c => makeMark(this.pivot, model, c, !!item))
      const rawBox = new T.Box3()
      if (model.userData.bounds) rawBox.setFromArray(model.userData.bounds)
      else rawBox.setFromObject(model)
      if (!rawBox.isEmpty()) {
        rawBox.getCenter(this.localBoxCenter)
        rawBox.getSize(this.localBoxHalf).multiplyScalar(0.5)
      } else {
        this.localBoxCenter.set(0, 0, 0)
        this.localBoxHalf.set(0.8, 0.8, 0.4)
      }
      // Subsample actual mesh vertices in model space so curved round items (pocket watch, ring, chalice)
      // touch the velvet cushion with their true rim rather than an overestimated bounding-box corner.
      const samples = []
      const vTmp = new T.Vector3()
      model.updateMatrixWorld(true)
      const invModel = model.matrixWorld.clone().invert()
      model.traverse(node => {
        const pos = node.isMesh && node.geometry?.getAttribute('position')
        if (!pos) return
        const mat = invModel.clone().multiply(node.matrixWorld)
        const stride = Math.max(1, Math.floor(pos.count / 180))
        for (let i = 0; i < pos.count; i += stride) {
          vTmp.fromBufferAttribute(pos, i).applyMatrix4(mat).multiply(model.scale)
          samples.push(vTmp.x, vTmp.y, vTmp.z)
        }
      })
      this.hullPoints = samples.length >= 12 ? new Float32Array(samples) : null
      const bottom = model.userData.bounds?.[1] ?? rawBox.min.y ?? 0
      this.clearance = Math.max(1.05, -bottom, ...this.marks.map(mark => mark.ink.position.length()))
      this.pivot.add(model)
      if (!item && current.model === 'watch') {
        this.chain = makeChain()
        this.focus.add(this.chain.root)
      }
      this.pivot.rotation.set(...current.pose)
    }, onProgress)
  }

  react(kind, reduced = false) {
    this.reaction = { kind, reduced, time: 0, duration: kind === 'wait' ? 2 : 1.65 }
    this.lastFrame = null
  }

  assayMode(tool, index = -1, result = null) {
    this.lastFrame = null
    this.assay = tool ? { tool, index, result, progress: 0 } : null
    if (!tool) {
      if (this.kit) this.kit.root.visible = false
      return
    }
    if (!this.sites) {
      // Cast with the prop at its original calibrated pose. Restore the
      // player's orbit afterwards without mutating the mesh or its UVs.
      this.subject.removeFromParent()
      this.sites = contacts(this.subject, this.siteSpecs)
      this.pivot.add(this.subject)
    }
    this.kit ??= instruments(this.pivot)
    this.kit.root.visible = index >= 0
  }

  advanceFX(dt) {
    if (this.reaction) {
      this.reaction.time += dt
      if (this.reaction.time >= this.reaction.duration) {
        this.reaction = null
        this.lastFrame = null
      }
    }
    this.reveal = Math.min(1, this.reveal + dt / 1.18)
  }

  showScale(balance) {
    this.clear()
    this.interior.setSecret(true)
    this.deal = balance
    this.renderer.domElement.dataset.item = 'scale'
    return this.install(['boss', 'scale', ...GOODS], (boss, scale, ...goods) => {
      this.addCustomer(3, boss)
      if (boss) {
        this.bossHead = boss.getObjectByName('Head') || boss
        this.turnArc = boss.userData.calibrated ? -1.84 : -1.48
        this.restAngle = this.bossHead.rotation.y
        this.restPitch = this.bossHead.rotation.x
      }
      const library = group(this.focus)
      library.visible = false
      this.goods = {}
      for (const [i, id] of GOODS.entries()) {
        this.goods[id] = goods[i] || makeGood(id)
        library.add(this.goods[id])
      }
      this.scale = scale ? externalScale(scale) : makeScale()
      if (scale?.userData.calibrated) this.pivot.rotation.x = 0.153
      halo(this.focus, 0, scale ? -1.44 : -1.27, -0.35, 2.45, 0.42, 0x040304, 0.92)
      this.updatePile = pile(this.scale.dish)
      this.panDetail = panDetail([scale, ...goods])
      this.pivot.add(this.scale.root)
    })
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.renderer.domElement
    if (!width || !height) return
    this.invalidate()
    this.w = width * 10 / height
    const w = this.w
    this.compact = w <= 11
    const compact = this.compact
    const factor = compact ? Math.min(0.615, w / 7.6) : clamp(w / 16.5, 0.79, 1.08)
    const y = compact ? 0.87 : -0.853
    const center = compact ? 0 : 0.018 * w
    this.fullRatio = Math.min(2, devicePixelRatio, Math.sqrt(2200000 / (width * height)))
    this.motionRatio = Math.min(this.fullRatio, Math.sqrt(364000 / (width * height)))
    this.setResolution(this.fullRatio)
    this.rig.setAspect(w / 10, compact)
    this.desk.layout(w, y, center, factor, compact)
    this.lamp.layout(w, factor, compact)
    this.interior.layout(w, compact)
    this.baseHome.set((compact ? -0.232 : -0.246) * w, compact ? 0.48 : -1.12, -1.48)
    this.home.copy(this.baseHome)
    this.visitorBaseScale = factor * 0.865
    const deskCenter = 0.085 + clamp((height - 555) / 270, 0, 1) * (w >= 6.5 ? 0.238 : 0.399)
    this.itemHome = new T.Vector3(center, compact ? -deskCenter : -0.92, 0)
    this.baseSize = compact
      ? Math.min(w * 0.235, clamp(0.88 + (height - 540) * 0.0012, 0.86, 1.12))
      : Math.min(1.22, w * 0.076)
  }

  fitLedger(top) {
    const height = this.renderer.domElement.clientHeight
    // Map the top of the ledger to the z = 0 focal plane of the perspective camera.
    this.ledgerFloor = this.compact && top && height ? 5 - 10 * (top - 14) / height : -Infinity
    this.lastFrame = null
  }

  setResolution(ratio) {
    const canvas = this.renderer.domElement
    this.renderer.setDrawingBufferSize(canvas.clientWidth, canvas.clientHeight, ratio)
    // The buffer rounds down but Three's viewport rounds to nearest. Use
    // the actual buffer so fractional DPI and reduced drag sizes agree.
    this.renderer.setViewport(0, 0, canvas.width / ratio, canvas.height / ratio)
  }

  // On software WebGL, keep a real render of each light setting behind
  // the canvas. Only the manipulated object needs to be drawn while dragging.
  drawRoom(motion) {
    const key = this.uv + '/' + this.turn + '/' + this.rig.stage + '/' + motion
    if (this.cachedLight === key) return
    const canvas = this.renderer.domElement
    const background = this.background
    if (motion) {
      if (this.renderer.getPixelRatio() !== this.motionRatio) this.setResolution(this.motionRatio)
      this.renderer.clear()
      this.renderer.render(this.room, this.camera)
      background.width = canvas.width
      background.height = canvas.height
      background.getContext('2d').drawImage(canvas, 0, 0)
      background.hidden = false
      this.cachedLight = key
      return
    }
    let layer = this.cache.get(key)
    if (!layer) {
      if (this.renderer.getPixelRatio() !== this.fullRatio) this.setResolution(this.fullRatio)
      this.renderer.clear()
      this.renderer.render(this.room, this.camera)
      layer = document.createElement('canvas')
      layer.width = canvas.width
      layer.height = canvas.height
      layer.getContext('2d').drawImage(canvas, 0, 0)
      this.cache.set(key, layer)
    }
    background.width = layer.width
    background.height = layer.height
    background.getContext('2d').drawImage(layer, 0, 0)
    background.hidden = false
    this.cachedLight = key
  }

  render(t, balance, dragging) {
    if (this.torn) this.mend()
    this.outdated = false
    // Behind the ending the scale stands as the deal left it.
    this.deal = balance ||= this.deal
    const act = this.reaction
    const age = act ? act.time / act.duration : 0
    const pose = act && this.economy ? age < .58 ? .23 : .81 : age
    const reveal = this.economy ? Math.floor(this.reveal * 6) / 6 : this.reveal
    // The owner looks down as he puts the scale on the mat. Hold one
    // transient nod on slower GPUs, then restore the normal gaze exactly.
    const nod = reveal < 1 ? (this.economy ? .19 : .27 * Math.sin(Math.PI * reveal)) : 0
    const camRate = this.economy ? 10 : 60
    const camStep = this.rig.moving ? 'cam:' + this.rig.stage + ':' + Math.round(this.rig.time * camRate) : ''
    const enterStep = this.enter < 1 ? 'enter:' + Math.round(this.enter * (this.economy ? 10 : 40)) : ''
    const motion = [act ? act.kind + pose : '', nod ? 'nod' : '', camStep, enterStep].filter(Boolean).join('|')
    const test = this.assay
    const moving = dragging || !!motion || !!test?.result || reveal < 1 || (balance && Math.abs(balance.speed) > 0.08)
    const reducePan = balance && (this.economy || moving || balance.goods.length > 3)
    const resolution = moving ? this.motionRatio : this.fullRatio
    if (this.renderer.domElement.dataset.camera !== this.rig.stage) {
      this.renderer.domElement.dataset.camera = this.rig.stage
    }
    if (this.economy) {
      const r = this.pivot.rotation
      const signature = balance
        ? [Math.round(balance.angle * 1000), balance.goods.join(), balance.round, this.turn, resolution, reveal, this.rig.stage, motion].join('/')
        : [r.x, r.y, r.z, this.uv, this.zoom, this.lift, resolution, this.rig.stage, motion, test?.progress].join('/')
      if (this.lastFrame === signature) return null
      this.lastFrame = signature
    }
    const zVisitor = this.cat ? -1.85 : -2.58
    const depth = this.rig.depthScale(zVisitor)
    const vx = this.baseHome.x - (1 - this.enter) * 1.9
    let vy = this.baseHome.y - (1 - this.enter) * 0.48
    this.cat?.update(t, this.mood, this.turn)
    const weight = this.acting?.(act?.kind, pose, act?.reduced)
    const push = act?.kind === 'lie' && !act.reduced ? weight * .18 : 0
    this.rig.apply(push, this.baseHome.x)
    if (this.bossHead) {
      this.bossHead.rotation.y = this.restAngle + this.turnArc * this.turn
      this.bossHead.rotation.x = this.restPitch + nod
    }
    if (!this.cat) {
      this.visitor.rotation.y = Math.sin(t * 0.67) * 0.034 + (this.bossHead ? 0 : 0.079)
      vy += Math.sin(t * 1.69) * 0.016 + this.mood * 0.048
    } else this.visitor.rotation.y = 0
    this.visitor.position.set(vx * depth, vy * depth, zVisitor)
    this.visitor.scale.setScalar(this.visitorBaseScale * depth)
    this.home.set(this.baseHome.x, this.baseHome.y, zVisitor)
    this.key.color.set(0xffc682).lerp(violet, this.uv)
    this.key.intensity = 2.15 - this.uv * 1.25
    this.windowRim.intensity = 2.65 - this.uv * 1.05
    this.lamp.update(t, this.uv)
    this.interior.update(this.camera, this.uv, t, this.economy && moving)
    if (this.scale) {
      this.panDetail(reducePan)
      this.scale.update(balance)
      this.updatePile(balance.goods, this.goods)
      const scaleSize = this.compact ? Math.min(this.w * 0.198, 1.22) : Math.min(this.w * 0.112, 1.38)
      const baseScaleY = this.interior.ready
        ? this.interior.padTopY + 1.42 * scaleSize
        : (this.compact ? -0.36 : -0.09)
      this.focus.position.set(this.compact ? 0 : this.w * 0.068, baseScaleY, 0)
      this.focus.scale.setScalar(scaleSize)
      const travel = (1 - reveal) ** 3
      this.focus.position.x += travel * (this.home.x * .7)
      this.focus.position.y += travel * 1.28 - Math.sin(reveal * Math.PI * 2) * .14
      this.focus.scale.multiplyScalar(1 - travel * .68)
      this.focus.rotation.y = -travel * .7
      this.desk.update(this.uv, reveal, this.focus.position.x, scaleSize * 1.15)
    } else {
      this.chain?.update(this.pivot.quaternion)
      const s = this.baseSize * this.itemScale * this.zoom * (0.48 + this.lift * 0.52)
      this.focus.scale.setScalar(s)
      this.pivot.updateMatrix()
      const e = this.pivot.matrix.elements
      const hx = Math.abs(e[0]) * this.localBoxHalf.x + Math.abs(e[4]) * this.localBoxHalf.y + Math.abs(e[8]) * this.localBoxHalf.z
      let lowestLocalY
      if (this.hullPoints) {
        lowestLocalY = Infinity
        const pts = this.hullPoints
        for (let i = 0; i < pts.length; i += 3) {
          const py = e[1] * pts[i] + e[5] * pts[i + 1] + e[9] * pts[i + 2]
          if (py < lowestLocalY) lowestLocalY = py
        }
      } else {
        const cy = e[1] * this.localBoxCenter.x + e[5] * this.localBoxCenter.y + e[9] * this.localBoxCenter.z
        const hy = Math.abs(e[1]) * this.localBoxHalf.x + Math.abs(e[5]) * this.localBoxHalf.y + Math.abs(e[9]) * this.localBoxHalf.z
        lowestLocalY = cy - hy
      }
      const restY = this.interior.ready
        ? this.interior.padTopY - lowestLocalY * s - 0.024
        : this.itemHome.y
      const zoomLift = this.interior.ready ? 0 : (this.zoom - 1) * 0.68
      this.focus.position.set(
        this.itemHome.x - (1 - this.lift) * 1.29,
        restY + zoomLift + (1 - this.lift) * 1.02,
        0
      )
      const minY = this.ledgerFloor + this.clearance * this.focus.scale.y
      this.focus.position.y = Math.max(this.focus.position.y, minY)
      this.focus.visible = this.lift > 0
      const footprint = clamp(hx * s * 1.05, 0.62, 1.72)
      this.desk.update(this.uv, this.lift, this.focus.position.x, footprint)
      if (test?.index >= 0) this.kit.place(this.sites[test.index].position, test.tool, test.result, test.progress)
    }
    // True blacklight UV shift: dim warm diffuse lights so fluorescent surface decals pop crisply
    this.itemKey.color.set(0xffdfb6).lerp(uvLamp, this.uv)
    this.itemKey.intensity = 2.53 - 1.92 * this.uv
    this.itemFill.intensity = 1.24 - 1.02 * this.uv
    this.itemRim.color.set(0xffc877).lerp(uvLamp, this.uv)
    this.itemRim.intensity = 2.14 - 1.66 * this.uv
    this.evidenceHemi.intensity = 0.53 - 0.41 * this.uv
    this.evidence.environmentIntensity = 1.47 - 1.25 * this.uv
    this.evidence.updateMatrixWorld(true)
    if (this.scale) {
      const pt = this.scale.dish.getWorldPosition(new T.Vector3()).project(this.camera)
      this.dishPoint = { x: (pt.x + 1) / 2, y: (1 - pt.y) / 2, width: this.focus.scale.x * 1.38 / this.w }
    }
    const marks = this.marks.map(mark => mark.update(this.camera, this.uv, t))
    if (test) {
      for (const mark of this.marks) mark.ink.visible = false
      this.sitePoints = this.kit.points(this.sites, this.camera)
    }
    if (this.economy) {
      this.drawRoom(motion)
      if (resolution !== this.renderer.getPixelRatio()) this.setResolution(resolution)
      this.renderer.clear()
    } else {
      this.renderer.clear()
      this.renderer.render(this.room, this.camera)
      this.renderer.clearDepth()
    }
    this.renderer.render(this.evidence, this.camera)
    return marks
  }
}
