import * as T from 'three'
import { clamp, group, reflectionMap, disposeObject } from './craft.js'
import { makeDesk } from './desk.js'
import { makeLamp } from './lamp.js'
import { makeCustomer } from './customer.js'
import { makeWatch, makeChain } from './watch.js'
import { makeCasket, makeChalice } from './relics.js'
import { makeMark } from './clues.js'
import { makeScale, externalScale } from './scale.js'
import { loadModel } from './models.js'
import { cases } from '../game/cases.js'

const violet = new T.Color(0xb796ff)
const uvLamp = new T.Color(0x9c78ff)

function light(scene, color, intensity, x, y, z) {
  const sun = new T.DirectionalLight(color, intensity)
  sun.position.set(x, y, z)
  scene.add(sun)
  return sun
}

export class Counter {
  constructor(canvas, background) {
    this.renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
    this.renderer.autoClear = false
    this.renderer.setClearColor(0x000000, 0)
    this.background = background
    this.cache = new Map()
    const gl = this.renderer.getContext()
    const label = gl.getParameter(gl.RENDERER)
    const debug = label === 'WebKit WebGL' && gl.getExtension('WEBGL_debug_renderer_info')
    this.economy = /SwiftShader|llvmpipe|software|lavapipe/i.test(debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : label)
    canvas.addEventListener('webglcontextrestored', () => this.invalidate())
    this.env = reflectionMap()
    this.camera = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 60)
    this.camera.position.z = 24
    this.room = new T.Scene()
    this.room.environment = this.env
    this.room.environmentIntensity = 0.36
    this.room.add(new T.HemisphereLight(0xc2d6ff, 0x814932, 0.28))
    this.key = light(this.room, 0xffc480, 2.1, 5, 4, 3)
    light(this.room, 0x59deed, 2.8, -4, 2, -3)
    light(this.room, 0xff622f, 1.4, 4, 3, -4)
    this.desk = makeDesk(this.room)
    this.lamp = makeLamp(this.room)
    this.visitor = group(this.room)
    this.evidence = new T.Scene()
    this.evidence.environment = this.env
    this.evidence.environmentIntensity = 1.48
    this.evidence.add(new T.HemisphereLight(0xffebda, 0x916754, 0.53))
    this.itemKey = light(this.evidence, 0xffdd9f, 2.53, 3, 6, 5)
    light(this.evidence, 0x94e1e6, 1.24, -4, 1, 1)
    light(this.evidence, 0xffc877, 2.14, 3, 2, -5)
    this.focus = group(this.evidence)
    this.pivot = group(this.focus)
    this.version = 0
    this.marks = []
    this.mood = 0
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
  }

  clear() {
    this.invalidate()
    this.version++
    for (const node of [...this.visitor.children, ...this.focus.children]) disposeObject(node)
    this.pivot = group(this.focus)
    this.cat = this.scale = this.chain = null
    this.marks = []
    this.zoom = 1
    this.uv = 0
    this.mood = 0
    this.enter = this.lift = 1
    this.renderer.domElement.dataset.models = ''
  }

  // Start rendering the procedural prop immediately. A GLB arriving late
  // must never replace the next customer's model or invalidate a clue.
  async replace(slot, apply) {
    const version = this.version
    const model = await loadModel(slot)
    if (!model) return
    if (this.version !== version) {
      disposeObject(model)
      return
    }
    apply(model)
    this.invalidate()
    this.renderer.domElement.dataset.models += slot + ' '
  }

  showCase(index) {
    this.clear()
    this.itemScale = index === 2 ? 0.937 : 1
    this.cat = makeCustomer(index)
    this.visitor.add(this.cat.root)
    this.replace('cat_' + (index + 1), model => {
      disposeObject(this.cat.root)
      this.cat = null
      this.visitor.add(model)
    })
    const install = (model, external) => {
      for (const node of [...this.pivot.children]) disposeObject(node)
      this.marks = cases[index].clues.map(c => makeMark(this.pivot, model, c, external))
      this.pivot.add(model)
      if (external && this.chain) {
        disposeObject(this.chain.root)
        this.chain = null
      }
    }
    install([makeWatch, makeCasket, makeChalice][index](), false)
    this.replace('item_' + (index + 1), model => install(model, true))
    if (index === 0) {
      this.chain = makeChain()
      this.focus.add(this.chain.root)
    }
    this.pivot.rotation.set(...cases[index].pose)
  }

  showScale() {
    this.clear()
    this.scale = makeScale()
    this.pivot.add(this.scale.root)
    this.replace('scale', model => {
      disposeObject(this.scale.root)
      this.scale = externalScale(model)
      this.pivot.add(model)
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
    this.camera.left = -w / 2
    this.camera.right = w / 2
    this.camera.updateProjectionMatrix()
    this.desk.layout(w, y, center, factor, compact)
    this.lamp.layout(w, factor, compact)
    this.home = new T.Vector3((compact ? -0.237 : -0.252) * w, y + 0.27, -1.48)
    this.visitor.scale.setScalar(factor * 1.041)
    const deskCenter = 0.085 + clamp((height - 555) / 270, 0, 1) * (w >= 6.5 ? 0.238 : 0.399)
    this.itemHome = new T.Vector3(center, compact ? -deskCenter : -0.952, 0)
    this.baseSize = compact ? Math.min(w * 0.276, clamp(1.038 + (height - 540) * 0.0015, 1.03, 1.32)) : Math.min(1.685, w * 0.105)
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
  drawRoom() {
    if (this.cachedLight === this.uv) return
    const canvas = this.renderer.domElement
    let layer = this.cache.get(this.uv)
    if (!layer) {
      if (this.renderer.getPixelRatio() !== this.fullRatio) this.setResolution(this.fullRatio)
      this.renderer.clear()
      this.renderer.render(this.room, this.camera)
      layer = document.createElement('canvas')
      layer.width = canvas.width
      layer.height = canvas.height
      layer.getContext('2d').drawImage(canvas, 0, 0)
      this.cache.set(this.uv, layer)
    }
    const background = this.background
    background.width = layer.width
    background.height = layer.height
    background.getContext('2d').drawImage(layer, 0, 0)
    background.hidden = false
    this.cachedLight = this.uv
  }

  render(t, balance, dragging) {
    const moving = dragging || (balance && Math.abs(balance.speed) > 0.08)
    const resolution = moving ? this.motionRatio : this.fullRatio
    if (this.economy) {
      const r = this.pivot.rotation
      const signature = balance
        ? [Math.round(balance.angle * 1000), balance.weights.join(), balance.round, resolution].join('/')
        : [r.x, r.y, r.z, this.uv, this.zoom, this.lift, resolution].join('/')
      if (this.lastFrame === signature) return null
      this.lastFrame = signature
    }
    this.visitor.position.copy(this.home)
    this.visitor.position.y -= (1 - this.enter) * 0.48
    this.visitor.position.x -= (1 - this.enter) * 1.9
    this.cat?.update(t, this.mood)
    this.key.color.set(0xffc480).lerp(violet, this.uv)
    this.key.intensity = 2.42 - this.uv * 1.36
    this.desk.update(this.uv, this.lift)
    this.lamp.update(t, this.uv)
    if (this.scale) {
      this.scale.update(balance)
      this.focus.position.set(0, this.compact ? 0.39 : -0.014, 0)
      this.focus.scale.setScalar(Math.min(this.w * 0.217, 1.725))
    } else {
      this.chain?.update(this.pivot.quaternion)
      this.focus.position.copy(this.itemHome)
      this.focus.position.y += (this.zoom - 1) * 0.85 + (1 - this.lift) * 0.94
      this.focus.position.x -= (1 - this.lift) * 1.29
      this.focus.scale.setScalar(this.baseSize * this.itemScale * this.zoom * (0.48 + this.lift * 0.52))
      this.focus.visible = this.lift > 0
    }
    this.itemKey.color.set(0xffdfb6).lerp(uvLamp, this.uv)
    this.itemKey.intensity = 2.53 - 0.66 * this.uv
    this.evidence.environmentIntensity = 1.47 - 1.07 * this.uv
    this.evidence.updateMatrixWorld(true)
    const marks = this.marks.map(mark => mark.update(this.camera, this.uv, t))
    if (this.economy) {
      this.drawRoom()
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
