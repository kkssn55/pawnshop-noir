import * as T from 'three'
import { fitBuffer, touchDevice } from '../device.js'
import { clamp, group, reflectionMap, disposeObject, halo } from './craft.js'
import { drawOrbit } from './orbit.js'
import { VisitorLayer } from './visitor-layer.js'
import { InkLayer } from './ink-layer.js'
import { waitForGPU } from './preflight.js'
import { EvidenceWindow } from './evidence-window.js'
import { SettledLot } from './settled-lot.js'
import { TurnLayer } from './turn-layer.js'
import { TurnQuality } from './turn-quality.js'
import { Venue } from './venue.js'
import { counterLightMap } from './exposure.js'
import { dressOwner, dressVito } from './wardrobe.js'
import { makeDesk } from './desk.js'
import { makeLamp } from './lamp.js'
import { makeCustomer } from './customer.js'
import { makeChain } from './watch.js'
import { pieces } from './collection.js'
import { makeMark } from './clues.js'
import { collect } from './arrival.js'
import { loadModel } from './models.js'
import { cases } from '../game/cases.js'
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

export class Counter {
  constructor(canvas, background, load = loadModel, venue = null, startup) {
    this.startup = startup
    this.load = load
    this.renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
    this.renderer.autoClear = false
    this.renderer.setClearColor(0x000000, 0)
    this.background = background
    this.layer = new VisitorLayer()
    if (startup?.prerender) this.mat = new EvidenceWindow(this.renderer)
    this.touch = touchDevice()
    const gl = this.renderer.getContext()
    const label = gl.getParameter(gl.RENDERER)
    const debug = label === 'WebKit WebGL' && gl.getExtension('WEBGL_debug_renderer_info')
    this.economy = /SwiftShader|llvmpipe|software|lavapipe/i.test(debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : label)
    // A slow frame alone is no reason to change the hardware colour path.
    // Query this alongside the other capabilities, before any work is
    // queued. Its lazy first use during texture upload is a driver sync.
    if (startup?.prerender) this.renderer.capabilities.getMaxAnisotropy()
    this.samples = gl.getParameter(gl.SAMPLES)
    this.turnQuality = new TurnQuality(this.economy)
    this.softwareAA = this.economy && !!gl.getContextAttributes()?.antialias
    canvas.addEventListener('webglcontextrestored', () => {
      this.venue?.invalidate()
      this.invalidate()
    })
    this.env = startup ? counterLightMap() : reflectionMap()
    this.camera = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 60)
    this.camera.position.z = 24
    this.room = new T.Scene()
    this.room.environment = this.env
    this.room.environmentIntensity = 0.36
    this.room.add(new T.HemisphereLight(0xc2d6ff, 0x814932, 0.28))
    this.key = light(this.room, 0xffc480, 2.1, 5, 4, 3)
    this.fill = light(this.room, 0x59deed, 2.8, -4, 2, -3)
    this.edge = light(this.room, 0xff622f, 1.4, 4, 3, -4)
    this.company = group(this.room)
    this.visitor = group(this.company)
    this.venue = venue ? new Venue(this, venue) : null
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
    this.ledgerFloor = -Infinity
    this.clearance = 0
    this.mood = 0
    this.reveal = 1
    this.uv = 0
    this.zoom = 1
    this.lift = 1
    this.enter = 1
    this.shadow = halo(this.evidence,0,0,-3,4.1,.51,0x090408,.84)
    this.resize()
  }

  invalidate() {
    this.exhibit = null
    this.inkLayer?.release()
    this.settled?.release()
    this.layer.invalidate()
    this.lastFrame = null
  }

  warm(guest, lot) {
    // Queue shader compilation on the title, once the two real materials
    // are known. No draw, new scene or wait for the compiler on this path.
    const r = this.renderer
    if (!lot || this.projecting) return
    const queue = [this.env]
    for (const object of [guest,lot]) object?.traverse(node=>{
      const m = node.material
      if (m) for (const map of [m.map,m.normalMap,m.metalnessMap]) if (map?.image) queue.push(map)
    })
    const version = this.version
    const gl = r.getContext()
    const live = () => this.version === version && !this.projecting && !document.hidden &&
      !gl.isContextLost() && !r.domElement.closest('[inert]')
    // Give the start button a paint between transfers. A large ImageBitmap
    // upload can otherwise block on the previous upload or shader link.
    const prepare = async () => {
      for (const map of queue) {
        if (!live()) return
        await waitForGPU(gl, live)
        if (!live()) return
        r.initTexture(map)
      }
    }
    if (r.extensions.has('KHR_parallel_shader_compile')) {
      if (guest) r.compile(guest,this.camera,this.room)
      r.compile(lot,this.camera,this.evidence)
      r.compile(this.shadow,this.camera,this.evidence)
    }
    requestAnimationFrame(prepare)
  }

  clear() {
    this.invalidate()
    this.version++
    this.flight?.finish()
    this.flight = this.receiving = null
    this.quick = this.still = false
    if (this.photo) {
      this.photo.presentation?.hide(this.renderer.domElement)
      this.photo.refresh = null
    }
    this.photo = null
    this.mat?.clear()
    delete this.renderer.domElement.dataset.actor
    delete this.renderer.domElement.dataset.backdrop
    this.bout?.close()
    this.bout = null
    delete this.renderer.domElement.dataset.balance
    if (this.enforcer) disposeObject(this.enforcer)
    this.enforcer = this.performer = null
    this.updatePile?.([], this.goods)
    this.cargo = this.updatePile = this.goods = this.dishPoint = this.bossHead = null
    this.panDetail = null
    this.turn = 0
    this.reveal = 1
    this.acting = this.reaction = this.assay = this.kit = this.subject = this.sites = this.sitePoints = null
    this.camera.zoom = 1
    this.camera.position.set(0, 0, 24)
    this.focus.rotation.set(0, 0, 0)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    for (const node of [...this.visitor.children, ...this.focus.children]) disposeObject(node)
    this.pivot = group(this.focus)
    this.cat = this.scale = this.chain = null
    this.marks = []
    this.zoom = 1
    this.uv = 0
    this.mood = 0
    this.enter = this.lift = 1
    this.renderer.domElement.dataset.models = ''
    delete this.renderer.domElement.dataset.portrait
  }

  // Install a scene atomically. A stale load (restart, next visit, exit
  // from the boss's dialogue) can neither change a clue nor start a clock.
  async install(slots, show, backdrop = this.venue?.entrance, upgrade) {
    const version = this.version
    const current = () => version === this.version
    const flight = this.flight = collect(slots, slot => slot && this.load(slot), backdrop, {
      // The interactive counter has a shorter deadline than the gallery.
      limit: this.startup ? (slots.length === 2 ? 6000 : 10000) : 30000,
      release: disposeObject,
      progress: (done, total) => { if (current()) this.startup?.progress(done, total) },
      late: (model,i) => {
        if (!current() || !upgrade || !this.receiving) return false
        // Never swap geometry, clue sockets or the selected tool under a
        // player's fingers. A delayed scan can still join the conversation.
        upgrade(model,i)
        models[i] = model
        this.record(slots,models)
        return true
      }
    })
    const { models, backdrop:ready } = await flight.ready
    if (!current()) {
      for (const model of models) if (model) disposeObject(model)
      return
    }
    this.flight = null
    this.still = !!this.startup && !models[0]
    this.tripo = !this.still && !!(ready || this.venue?.set.available)
    this.quick = !this.tripo && !!this.startup
    if (!this.tripo && !this.quick && !this.alternate) {
      this.alternate = group(this.room)
      this.desk = makeDesk(this.alternate)
      this.lamp = makeLamp(this.alternate)
      this.resize()
    }
    if (this.alternate) this.alternate.visible = !this.tripo && !this.quick
    this.receiving = !!upgrade
    show(...models)
    // A late room may join the conversation on desktop. Once the lot is
    // on the mat, keep the active backdrop as well as the clue sockets
    // fixed. A full room redraw must never spend the player's minute.
    if (this.venue && !this.tripo && !this.startup?.priority) this.venue.ready.then(ok => {
      if (!ok || !current() || this.still || (upgrade && !this.receiving)) return
      this.tripo = true
      this.quick = false
      if (this.alternate) this.alternate.visible = false
      if (this.venue.index === 2) dressVito(this.performer,this.venue.set.library.coat_rack)
      if (this.venue.index === 3) dressOwner(this.performer,this.venue.set.library.coat_rack)
      this.record(slots,models)
    })
    this.record(slots,models)
  }

  record(slots,models) {
    this.invalidate()
    const data = this.renderer.domElement.dataset
    data.models = slots.filter((_, i) => models[i]).join(' ')
    data.backdrop = this.still ? 'portrait' : this.quick ? 'cached' : this.tripo ? 'live' : 'standalone'
  }

  addCustomer(index, model) {
    if (index === 2 && (this.tripo || this.quick)) dressVito(model, this.venue.set.library.coat_rack)
    if (index === 3 && (this.tripo || this.quick)) dressOwner(model,this.venue.set.library.coat_rack)
    if (!model && this.still) return
    this.performer = model
    // Tip the existing key towards the new eyes under the brim. This
    // changes neither the light on the lot nor the other visitors.
    if (model?.userData.calibrated && index < 2) this.key.position.set(4.2,3.9,5.2)
    else this.key.position.set(5,4,3)
    if (model?.userData.portrait) this.renderer.domElement.dataset.portrait = model.userData.portrait
    if (model) this.visitor.add(model)
    else {
      this.cat = makeCustomer(index)
      this.visitor.add(this.cat.root)
    }
    if (index < 3) this.acting = actor(index, this.visitor, model, this.cat)
  }

  showCase(index, current = cases[index], photo = null) {
    this.clear()
    if (photo && photo.name === current.character) {
      this.photo = photo
      this.renderer.domElement.dataset.actor = photo.name
      photo.refresh = () => { this.exhibit = null }
    }
    this.venue?.visit(index)
    this.itemScale = ({ dagger: 0.877, mask: 0.934, chalice: 0.973, camera: 0.96 })[current.model] || 1
    this.renderer.domElement.dataset.item = current.model
    const exhibit = item => {
      if (this.subject) {
        disposeObject(this.pivot)
        if (this.chain) disposeObject(this.chain.root)
        this.chain = null
        this.pivot = group(this.focus)
      }
      const model = item || pieces[current.model]()
      this.subject = model
      this.siteSpecs = testimony[current.model].sites
      this.marks = current.clues.map(c => makeMark(this.pivot, model, c, !!item))
      const bottom = model.userData.bounds?.[1] ?? 0
      const box = model.userData.bounds
      const spread = box ? Math.hypot(...[0,1,2].map(i=>Math.max(Math.abs(box[i]),Math.abs(box[3+i])))) : 2
      this.itemRadius = (spread+.1)*1.685*this.itemScale
      // Only the matching scan and pose have a measured pivot radius.
      // Replacements keep the general bounds and their own clue anchors.
      const measured = item && this.photo?.presentation?.radius
      this.turnRadius = measured > 0 ? measured*1.685*this.itemScale : this.itemRadius
      this.clearance = Math.max(1.1, -bottom, ...this.marks.map(mark => mark.ink.position.length()))
      this.pivot.add(model)
      if (!item && current.model === 'watch') {
        this.chain = makeChain()
        this.focus.add(this.chain.root)
      }
      this.pivot.rotation.set(...current.pose)
    }
    return this.install([this.photo ? null : current.character, current.model], (visitor, item) => {
      this.addCustomer(index, visitor)
      exhibit(item)
    }, this.venue?.entrance, this.startup && ((model, i) => {
      if (i === 1) return exhibit(model)
      this.still = false
      this.addCustomer(index, model)
    }))
  }

  react(kind, reduced = false) {
    this.reaction = { kind, reduced, time: 0, duration: kind === 'wait' ? 2 : 1.65 }
    // Photo reactions update the room independently. The framing signature
    // already tracks a real camera push, including its return to neutral.
    if (!this.photo) this.lastFrame = null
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
    this.kit ??= instruments(this.pivot, this.venue?.set.library.loupe_tools)
    this.kit.root.visible = index >= 0
  }

  advanceFX(dt) {
    if (this.reaction) {
      this.reaction.time += dt
      if (this.reaction.time >= this.reaction.duration) {
        this.reaction = null
        if (!this.photo) this.lastFrame = null
      }
    }
    this.reveal = Math.min(1, this.reveal + dt / 1.18)
  }

  resize() {
    if (this.projecting) return
    const canvas = this.renderer.domElement
    const { clientWidth: width, clientHeight: height } = this.mat ? canvas.parentElement : canvas
    if (!width || !height) return
    this.invalidate()
    this.venue?.invalidate()
    this.w = width * 10 / height
    const w = this.w
    this.compact = w <= 11
    const compact = this.compact
    const factor = compact ? Math.min(0.615, w / 7.6) : clamp(w / 16.5, 0.79, 1.08)
    const y = compact ? 0.87 : -0.853
    const center = compact ? 0 : 0.018 * w
    const budget = this.startup?.light ? 550000 : this.touch ? 1000000 : 2200000
    this.canvasWidth = width
    this.canvasHeight = height
    this.fullRatio = Math.min(2, devicePixelRatio, Math.sqrt(budget / (width * height)))
    // A sustained run of slow frames can switch profiles without resizing.
    // Keep the resting camera sharp and select a turn budget at draw time.
    this.motionRatio = Math.min(this.fullRatio, Math.sqrt(410000 / (width * height)))
    this.economyRatio = Math.min(this.fullRatio, Math.sqrt(224000 / (width * height)))
    if (this.mat) this.mat.clear()
    else this.setResolution(this.fullRatio)
    this.camera.left = -w / 2
    this.camera.right = w / 2
    this.camera.updateProjectionMatrix()
    this.desk?.layout(w, y, center, factor, compact)
    this.lamp?.layout(w, factor, compact)
    this.home = new T.Vector3((compact ? -0.237 : -0.252) * w, y + 0.27, -1.48)
    this.visitor.scale.setScalar(factor * 1.041)
    const deskCenter = 0.085 + clamp((height - 555) / 270, 0, 1) * (w >= 6.5 ? 0.238 : 0.399)
    this.itemHome = new T.Vector3(center, compact ? -deskCenter : -0.952, 0)
    this.baseSize = compact ? Math.min(w * 0.276, clamp(1.038 + (height - 540) * 0.0015, 1.03, 1.32)) : Math.min(1.685, w * 0.105)
  }

  fitLedger(top) {
    const height = this.canvasHeight
    // Map the top of the ledger to the orthographic camera. Leave enough
    // room for the glint at any angle, including the bottom of a long grip.
    const floor = this.compact && top && height ? 5 - 10 * (top - 14) / height : -Infinity
    if (floor !== this.ledgerFloor) {
      this.ledgerFloor = floor
      this.lastFrame = null
    }
  }

  setResolution(ratio) {
    fitBuffer(this.renderer, this.canvasWidth, this.canvasHeight, ratio)
  }

  drawVisitor(compact) {
    drawOrbit(this.performer,compact,() => this.renderer.render(this.room,this.visitorCamera))
  }

  // Re-stage a recorded exhibit in the free space between the two controls.
  // The player's inspection target, orbit, zoom and lamp setting stay intact.
  review(t, view, region, develop = false) {
    const { clue, test, pose } = view
    const mark = this.marks.find(m => m.id === clue?.id)
    const original = this.pivot.rotation.clone()
    if (mark) {
      const [x, y, z] = mark.normal
      this.pivot.rotation.set(Math.asin(clamp(y, -1, 1)), Math.atan2(-x, z), 0)
    } else if (test) this.pivot.rotation.set(0, 0, 0)
    else this.pivot.rotation.set(...pose)
    if (this.kit) this.kit.root.visible = !!test
    try {
      if (develop) return this.settled.step(this)
      const points = this.render(t, null, false, { ...view, ...region, mark, exhibit:view })
      return points?.[this.marks.indexOf(mark)]
    } finally {
      this.pivot.rotation.copy(original)
      if (this.kit) this.kit.root.visible = false
    }
  }

  compileMat() {
    const r = this.renderer
    const parallel = r.extensions.has('KHR_parallel_shader_compile')
    // Include hidden ink and both fullscreen resolves. A first draw would
    // otherwise ask for link diagnostics before the driver has finished.
    // Poll only programs still owned by this renderer, even after a reset.
    this.turnLayer ??= new TurnLayer()
    this.settled ??= new SettledLot()
    r.compile(this.evidence,this.camera)
    r.compile(this.mat ? this.turnLayer.probe : this.turnLayer.quad,this.turnLayer.camera)
    r.compile(this.settled.quad,this.settled.camera)
    if (parallel) return () => r.info.programs.every(program => program.isReady())
  }

  materialLocations() {
    // Resolve idle links before the expensive surface draw. Even a
    // completed program query can wait for unrelated GL work queued
    // ahead of it on a different thread. Leave shader error checks on.
    for (const program of this.renderer.info.programs)
      if (program.isReady()) program.getUniforms()
  }

  rehearse(pass) {
    const { lift,uv,pivot,beam } = this
    const pose = pivot.rotation.clone()
    try {
      this.lift = 1
      this.uv = Number(pass==='uv')
      this.beam = null
      if (this.uv) pivot.rotation.y += Math.PI
      this.lastFrame = null
      this.render(0,null,pass==='turn',null,true)
    } finally {
      this.lift = lift
      this.uv = uv
      this.beam = beam
      pivot.rotation.copy(pose)
      this.lastFrame = null
    }
  }

  render(t, balance, dragging, review = null, rehearsal = false) {
    this.exhibit = null
    if (balance && this.bout) return this.bout.present(balance,t,this.reducedMotion,dragging)
    const act = review ? null : this.reaction
    const age = act ? act.time / act.duration : 0
    const pose = act && this.economy && !this.photo ? age < .58 ? .23 : .81 : age
    const reveal = this.economy ? Math.floor(this.reveal * 6) / 6 : this.reveal
    // The owner looks down as he puts the scale on the mat. Hold one
    // transient nod on slower GPUs, then restore the normal gaze exactly.
    const nod = reveal < 1 ? (this.economy ? .19 : .27 * Math.sin(Math.PI * reveal)) : 0
    const light = review ? Number(!!review.clue?.uv) : this.uv
    const closeUp = act?.kind === 'lie' && !act.reduced
    let push = this.photo && closeUp ? .18*Math.min(1,age*8,(1-age)*3.8) : 0
    // A change of facial expression is independent of the evidence
    // pass. Only a camera move can change the player's projection.
    if (this.photo && !rehearsal) this.venue.block(light,push,review)
    const active = act && (!this.photo || push)
    const motion = review ? 'review' : active ? act.kind + (this.photo ? push : pose) : nod ? 'nod' : ''
    const test = review ? review.test : this.assay
    const moving = dragging || !!active || (!review && !!test?.result) || reveal < 1 || (balance && Math.abs(balance.speed) > 0.08)
    const reducePan = balance && (this.economy || moving || balance.goods.length > 3)
    const changing = this.uv > 0 && this.uv < 1
    const placing = this.lift > 0 && this.lift < 1
    const orbit = !review && !balance && this.startup && (moving || placing || this.inMotion || changing)
    // A handoff lasts just 450 ms. Keep the backing store at rest size
    // and reduce only the moving mesh. Reallocating twice during this
    // short animation stalls WebKit when the detailed lot comes to rest.
    const turning = this.economy ? this.economyRatio : this.motionRatio
    const resolution = moving || (orbit && !placing) ? turning : this.fullRatio
    // Rain and the meter live on separate layers. Even a desktop GPU
    // can leave a motionless counter intact between pointer events.
    // Allow the UV shimmer, experiments and reaction cameras to animate.
    const still = !this.uv && !orbit && !motion && !test && this.enter === 1
    const reuse = this.photo || this.economy || (this.startup && !balance && !this.cat && (this.touch || still))
    let relight = false
    let samePose = false
    if (reuse) {
      const r = this.pivot.rotation
      const signature = balance
        ? [Math.round(balance.angle * 1000), balance.goods.join(), balance.round, this.turn, resolution, reveal].join('/')
        : [r.x, r.y, r.z, this.uv, this.zoom, this.lift, this.enter, resolution, !!orbit, motion, test?.progress].join('/')
      // The lamp circle moves on its own CSS layer. A new beam centre
      // only needs a GL pass when it changes ink on the visible side.
      const sameBeam = this.lastBeam === this.beam
      this.lastBeam = this.beam
      if (!review && this.lastFrame === signature) {
        if (sameBeam || !this.marks.some(mark => mark.relit(this.beam))) {
          if (this.settled?.pending) this.settled.step(this)
          return null
        }
        samePose = true
        // Only a change in ink on an already stationary, fully lit scan.
        // Initial frames, memory recovery and replacement models stay direct.
        relight = this.economy && !this.startup?.light && !motion && !balance && !test && !orbit &&
          this.uv === 1 && this.lift === 1 && this.enter === 1 &&
          this.subject?.userData.calibrated && !!this.subject.userData.bounds
      }
      this.lastFrame = signature
    } else this.lastFrame = null
    // The instrument moves over a fixed, front-facing scan. Preserve
    // the full surface while choosing a site or animating the tool.
    const fixedTest = this.settled?.valid && this.settled.assay &&
      test && !review && !motion && !light && this.lift===1
    if (!samePose && !fixedTest) this.settled?.cancel()
    if (this.inkLayer && !relight) this.inkLayer.valid = false
    this.visitor.position.copy(this.home)
    if (review && !this.compact) this.visitor.position.x = -.312 * this.w
    this.visitor.position.y -= (1 - this.enter) * 0.48
    this.visitor.position.x -= (1 - this.enter) * 1.9
    this.cat?.update(t, this.mood, this.turn)
    // A cached portrait has no skeleton. Keep its reaction camera finite
    // so exposing a lie cannot hide the live lot or its clue markers.
    if (!this.photo) {
      const weight = this.acting?.(act?.kind, pose, act?.reduced) ?? 0
      if (closeUp) push = weight * .18
    }
    if (this.camera.zoom !== 1 + push) {
      this.camera.zoom = 1 + push
      this.camera.position.x = this.home.x * push * .63
      this.camera.position.y = (this.compact ? 2.45 : 1.2) * push
      this.camera.updateProjectionMatrix()
      this.camera.updateMatrixWorld()
    }
    if (this.bossHead) {
      this.bossHead.rotation.y = this.restAngle + this.turnArc * this.turn
      this.bossHead.rotation.x = this.restPitch + nod
    }
    if (!this.photo && !this.cat) {
      this.visitor.position.z = -2.58
      this.visitor.rotation.y = Math.sin(t * 0.67) * 0.034 + (this.bossHead ? 0 : 0.079)
      this.visitor.position.y += Math.sin(t * 1.69) * 0.016 + this.mood * 0.048
    } else this.visitor.rotation.y = 0
    const guestLight = this.touch ? Number(light>=.5) : light
    const visit = this.tripo || this.quick ? this.venue.index : 0
    if (!this.photo) {
      this.key.color.set([0xffc480,0xffdfb0,0xffaf7c,0xffd99f][visit]).lerp(violet, guestLight)
      this.fill.color.set([0x59deed,0x81c2ff,0x46bace,0x72ded9][visit])
      this.fill.intensity = visit === 1 ? 3.4 : 2.8
      this.edge.color.set(visit === 2 ? 0xff2716 : 0xff622f)
      this.edge.intensity = visit === 2 ? 4.19 : 1.4
      this.key.intensity = (visit === 2 ? 2.12 : 2.42) - guestLight * 1.36
      this.visitorCamera = this.tripo || this.quick ? this.venue.block(light,push) : this.camera
    }
    if (!this.tripo && !this.quick) {
      this.desk.update(light, this.lift)
      this.lamp.update(t, light)
    }
    if (this.scale) {
      this.panDetail(reducePan)
      this.scale.update(balance)
      this.cargo?.(balance.round)
      this.updatePile(balance.goods.map(id=>id==='gilt_bar'?'scrap_iron':id), this.goods)
      this.focus.position.set(this.compact ? 0 : this.w * 0.068, this.compact ? -0.36 : -0.09, 0)
      this.focus.scale.setScalar(this.compact ? Math.min(this.w * 0.212, 1.33) : Math.min(this.w * 0.128, 1.69))
      const travel = (1 - reveal) ** 3
      this.focus.position.x += travel * (this.home.x * .7)
      this.focus.position.y += travel * 1.28 - Math.sin(reveal * Math.PI * 2) * .14
      this.focus.scale.multiplyScalar(1 - travel * .68)
      this.focus.rotation.y = -travel * .7
    } else {
      this.chain?.update(this.pivot.quaternion)
      this.focus.position.copy(this.itemHome)
      this.focus.position.y += (this.zoom - 1) * 0.85 + (1 - this.lift) * 0.94
      this.focus.position.x -= (1 - this.lift) * 1.29
      this.focus.scale.setScalar(this.baseSize * this.itemScale * this.zoom * (0.48 + this.lift * 0.52))
      const minY = this.ledgerFloor + this.clearance * this.focus.scale.y
      this.focus.position.y = Math.max(this.focus.position.y, minY)
      if (review) {
        let size = review.size * this.itemScale
        let offset = 0
        if (test) {
          // A dropper over the chalice lip or a magnet above the perfume
          // stopper also needs to fit beneath the dialogue on small phones.
          const top = this.sites[test.index].position.y + (test.tool === 'magnet' ? .88 : 1.37)
          const bottom = this.subject.userData.bounds?.[1] ?? -1.11
          size = Math.min(size, review.roomHeight / (top - bottom + .17))
          offset = Math.min(0, review.roomHeight / 2 - (top + .08) * size)
        }
        this.focus.position.set(review.x, review.y + offset, 0)
        this.focus.scale.setScalar(size)
      }
      this.focus.visible = this.lift > 0
      if (test?.index >= 0) this.kit.place(this.sites[test.index].position, test.tool, test.result, test.progress)
    }
    this.shadow.visible = !!((this.tripo || this.quick) && !review && !this.scale && this.lift > 0)
    if (this.shadow.visible) {
      const y = this.focus.position.y-this.focus.scale.y*1.12
      this.shadow.position.set(this.focus.position.x, Math.max(y,this.ledgerFloor-.04), -3)
      this.shadow.scale.setScalar(this.baseSize*.65)
    }
    this.itemKey.color.set(0xffdfb6).lerp(uvLamp, light)
    this.itemKey.intensity = 2.53 - 0.66 * light
    this.evidence.environmentIntensity = 1.47 - 1.07 * light
    this.evidence.updateMatrixWorld(true)
    if (this.scale) {
      const pt = this.scale.dish.getWorldPosition(new T.Vector3()).project(this.camera)
      this.dishPoint = { x: (pt.x + 1) / 2, y: (1 - pt.y) / 2, width: this.focus.scale.x * 1.38 / this.w }
    }
    const marks = this.marks.map(mark => {
      const point = mark.update(this.camera, light, t, review ? null : this.beam)
      // Upload the less visible side as well, behind the opaque arrival.
      // The first visible pass recomputes visibility, opacity and sockets.
      if (rehearsal && mark.uv === !!light) mark.ink.visible = true
      if (review && mark !== review.mark) mark.ink.visible = false
      return point
    })
    if (test) {
      for (const mark of this.marks) mark.ink.visible = false
      this.sitePoints = this.kit.points(this.sites, this.camera)
    }
    if (!rehearsal && this.photo?.presentation?.place(this,review,light,test,dragging)) {
      if (review) this.exhibit = review.exhibit
      return marks
    }
    const cropped = this.mat && this.photo && !this.compact && this.subject?.userData.calibrated
    const lens = cropped ? this.mat.frame(this,review,test,closeUp) : this.camera
    if (!cropped && (this.renderer.getPixelRatio() !== resolution ||
        this.renderer.domElement.width !== Math.floor(this.canvasWidth*resolution) ||
        this.renderer.domElement.height !== Math.floor(this.canvasHeight*resolution))) {
      this.mat?.clear()
      this.setResolution(resolution)
    }
    if (fixedTest) {
      this.settled.show(this)
      return marks
    }
    let previewLot = false
    if (this.photo) {
      this.renderer.clear()
      if (!this.focus.visible) return marks
    } else if (this.economy || (this.startup && (orbit || this.touch))) {
      const softwareDesktop = this.softwareAA && !this.touch && !!this.startup
      // The negotiation camera moves the guest further left. It must
      // never overwrite either of the two inspection poses.
      const table = review && softwareDesktop && guestLight === 0 && this.performer?.userData.calibrated
      const settled = (!motion || table) && !balance && !this.cat && this.enter === 1 &&
        (guestLight === 0 || guestLight === 1)
      // Other camera setups, replacement rigs and narrow windows keep
      // the whole view. Only these three idle poses have measured bounds.
      const crop = this.w >= 14 && (this.tripo || this.quick) && visit < 3 && !!this.performer?.userData.calibrated
      const index = !settled ? -1 : table ? 2 : guestLight
      const captured = this.layer.paint(this.renderer, index, () => this.drawVisitor(!!this.startup), crop)
      // Let a cold UV or negotiation shot present the new camera before
      // submitting ~200k lot triangles. Keep full display resolution.
      // Specific clues, tests, mobile and warm lights use one pass.
      previewLot = captured && softwareDesktop && (index === 1 || (table && !review.clue)) &&
        !orbit && !test && this.lift === 1
    } else {
      this.renderer.clear()
      this.drawVisitor(false)
      this.renderer.clearDepth()
    }
    // Do not spend the next gesture on one expensive sharp draw. Freeze
    // only the colour and depth of this pose. The UV ink remains live.
    const refine = cropped && !this.startup.light && (this.economy || this.touch || this.slow) &&
      (review || (!orbit && this.lift===1 && !motion))
    if (refine && !rehearsal) {
      this.settled ??= new SettledLot()
      if (this.settled.valid) {
        this.settled.show(this)
        return marks
      }
      if (!this.settled.pending) this.settled.start(this,lens)
    }
    if (refine && rehearsal && !light) {
      // Prime the original vertex buffers, persistent target and resolve
      // shader here. No fragment of this warm-up reaches a visible frame.
      this.settled ??= new SettledLot()
      this.settled.start(this,lens)
      if (this.settled.pending) {
        this.settled.step(this)
        this.settled.show(this)
        this.settled.cancel()
      }
    }
    const turn = orbit && !motion && !test && this.lift === 1 && this.subject?.userData.calibrated
    const liveTurn = cropped && turn && !rehearsal
    const quality = this.turnQuality
    if (liveTurn) quality.submitted = true
    const level = liveTurn ? quality.geometry :
      orbit || previewLot || (refine && (this.settled?.pending || rehearsal) && 'desk')
    const paint = compact => {
      if (previewLot && compact) this.lastFrame = null
      else if (review) this.exhibit = review.exhibit
      if (relight && !refine) {
        this.inkLayer ??= new InkLayer(this.samples)
        this.inkLayer.draw(this.renderer,this.evidence,lens,this.subject,this.marks,this.shadow)
      } else if (turn && (cropped ? rehearsal || quality.level === 2 : this.softwareAA)) {
        this.turnLayer ??= new TurnLayer()
        if (cropped) this.turnLayer.expose(this,lens,quality.previewScale(turning,this.fullRatio))
        else this.turnLayer.draw(this.renderer,this.evidence,lens)
      } else this.renderer.render(this.evidence,lens)
    }
    drawOrbit(this.subject,level,(compact,geometry) => {
      if (!compact) {
        this.settled?.cancel()
        return paint(false)
      }
      try {
        for (const mark of this.marks) mark.detail(geometry)
        paint(true)
      } finally {
        for (const mark of this.marks) mark.restore()
      }
    })
    return marks
  }
}
