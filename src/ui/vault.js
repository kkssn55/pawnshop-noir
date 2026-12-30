import * as T from 'three'
import { categories, exhibits } from '../game/exhibits.js'
import { fitBuffer } from '../device.js'
import { readModel } from '../scene/models.js'
import { disposeObject } from '../scene/craft.js'
import { count } from './markup.js'
import { icon } from './icons.js'
import { finishLot, titleDeed, directory } from '../live/finish.js'
import { detailHardware } from '../live/hardware.js'
import { installPackets } from '../live/packets.js'
import { sharpen } from '../live/stage.js'

// Heights in the four delivered scans, centred on their calibrated gaze
// pivots. The zoom and drag now orbit the muzzle instead of the belt.
const portraits = { luca:.337, mara:.31, vito:.327, boss:.344 }

// Browse the actual web GLBs in the game's only WebGL context. Ownership
// matters: scenery and the first customer's reserved lot must survive a visit.
export class Vault {
  constructor(hud,counter,point) {
    this.hud = hud
    this.counter = counter
    this.point = point
    this.renderer = counter.renderer
    this.canvas = this.renderer.domElement
    this.version = 0
    this.scene = new T.Scene()
    this.scene.environment = counter.env
    this.scene.environmentIntensity = 1.01
    this.scene.add(new T.HemisphereLight(0xc2edea,0xffb76a,.4))
    for (const [color,strength,x,y,z] of [
      [0xffdfb1,2.41,3,4,5], [0x5fe1ee,2.51,-3,2,-2], [0xff452f,1.84,2,1,-3]
    ]) {
      const light = new T.DirectionalLight(color,strength)
      light.position.set(x,y,z)
      this.scene.add(light)
    }
    this.pivot = new T.Group()
    this.scene.add(this.pivot)
    this.camera = new T.PerspectiveCamera(32,1,.05,30)
    this.camera.position.z = 4.4
    this.observer = new ResizeObserver(() => this.paint())
  }

  open() {
    const l = this.hud.pick
    this.hud.open('vault',`
      <header class="vault-head"><h2 id="modal-title">${l('야간 진열장','The night collection')}</h2>
        <b>Tripo 3D</b></header>
      <nav class="vault-shelves" aria-label="${l('진열장 분류','Shelves')}">
        ${categories.map((title,i)=>`<button data-action="shelf" data-i="${i}">${l(...title)}</button>`).join('')}
      </nav>
      <div class="vault-stage">
        <div class="turntable" aria-busy="true">
          <small role="status"></small>
          <div class="vault-tools">
            ${[['smaller','−',l('축소','Zoom out')], ['recenter',icon('retry'),l('초기화','Reset view')],
               ['larger','+',l('확대','Zoom in')]].map(([action,label,help])=>
              `<button class="round" data-action="${action}" aria-label="${help}">${label}</button>`).join('')}
          </div>
          <button class="vault-portrait" data-action="portrait" hidden></button>
          <div class="orbit-note">${icon('rotate')}${l('드래그하여 회전','Drag to rotate')}</div>
        </div>
        <div class="vault-caption">
          <button class="round" data-action="earlier" aria-label="${l('이전 모델','Previous model')}">${icon('chevron')}</button>
          <div aria-live="polite"><b></b><h3></h3><p></p></div>
          <button class="round" data-action="later" aria-label="${l('다음 모델','Next model')}">${icon('chevron')}</button>
        </div>
      </div>
      <div class="vault-index" aria-label="${l('진열품','Exhibits')}"></div>`)
    this.root = this.hud.modal
    this.table = this.root.querySelector('.turntable')
    this.list = this.root.querySelector('.vault-index')
    this.view = this.table.querySelector('.vault-portrait')
    this.closeUp = false
    this.home = this.canvas.nextSibling
    this.counter.projecting = true
    this.table.prepend(this.canvas)
    this.observer.observe(this.table)
    this.events = new AbortController()
    const on = (type,method) => this.canvas.addEventListener(type,method,{signal:this.events.signal})
    on('pointerdown',e => {
      if (this.pointer || e.button !== 0) return
      this.pointer = { id:e.pointerId, ...this.point(e) }
      this.canvas.setPointerCapture(e.pointerId)
    })
    on('pointermove',e => {
      if (this.pointer?.id !== e.pointerId) return
      const p = this.point(e)
      this.yaw += (p.x-this.pointer.x)*.012
      this.pitch = T.MathUtils.clamp(this.pitch + (p.y-this.pointer.y)*.012,-Math.PI/2,Math.PI/2)
      Object.assign(this.pointer,p)
      this.draw()
    })
    on('lostpointercapture',() => { this.pointer = null; this.draw() })
    on('wheel',e => { e.preventDefault(); this.zoom(Math.sign(-e.deltaY)*.125) })
    this.select(this.index || 0)
  }

  release() {
    if (!this.current) return
    if (this.borrowed) {
      this.current.removeFromParent()
      this.current.traverse(n => n.skeleton?.dispose())
    } else disposeObject(this.current)
    this.current = null
  }

  close() {
    this.version++
    this.events.abort()
    this.observer.disconnect()
    delete this.canvas.dataset.exhibit
    this.home.before(this.canvas)
    this.canvas.setAttribute('aria-label',this.hud.pick('3D 전당포 카운터','3D pawnshop counter'))
    this.counter.projecting = false
    this.counter.resize()
    this.pointer = null
    this.release()
    this.home = null
  }

  action(name,data) {
    if (name === 'shelf') this.select(exhibits.findIndex(e => e.group === Number(data.i)))
    if (name === 'exhibit') this.select(Number(data.i))
    if (name === 'earlier') this.select(this.index-1)
    if (name === 'later') this.select(this.index+1)
    if (name === 'larger' || name === 'smaller') this.zoom(name === 'larger' ? .22 : -.22)
    if (name === 'recenter') this.recenter()
    if (name === 'portrait' && this.face && this.current) {
      this.closeUp = !this.closeUp
      this.recenter()
    }
  }

  async select(index) {
    const version = ++this.version
    this.release()
    this.index = (index + exhibits.length) % exhibits.length
    const { name,slot,group,story } = exhibits[this.index]
    const l = this.hud.pick
    this.table.setAttribute('aria-busy','true')
    delete this.canvas.dataset.exhibit
    this.view.hidden = true
    this.face = null
    const status = this.table.querySelector('small')
    status.textContent = l('진열 중…','Unpacking…')
    this.root.querySelector('.vault-caption h3').textContent = l(...name)
    this.root.querySelector('.vault-caption b').textContent = count(this.index+1)+' / '+exhibits.length+'    ·    '+slot+'.glb'
    this.root.querySelector('.vault-caption p').textContent = l(...story)
    this.root.querySelectorAll('[data-action=shelf]').forEach((el,i) => el.setAttribute('aria-pressed',String(i===group)))
    if (this.list.dataset.group !== String(group)) {
      this.list.dataset.group = group
      this.list.innerHTML = exhibits.map((e,i)=> group===e.group
        ? `<button data-action="exhibit" data-i="${i}"><i>${count(i+1)}</i>${l(...e.name)}</button>` : '').join('')
    }
    for (const button of this.list.children) {
      const selected = Number(button.dataset.i) === this.index
      button.setAttribute('aria-pressed',String(selected))
      if (selected) button.scrollIntoView({ block:'nearest',inline:'nearest' })
    }
    this.canvas.setAttribute('aria-label',l(...name))
    // Every shelf item, including distant shop furnishings, opens its own
    // master. A gallery orbit must never borrow the room's distance tier.
    const source = await readModel(slot,null,{gallery:true,live:true})
    if (this.version !== version) {
      if (source) disposeObject(source)
      return
    }
    this.slot = slot
    this.borrowed = false
    this.table.setAttribute('aria-busy','false')
    this.table.dataset.slot = source ? slot : ''
    status.textContent = source ? '' : l('진열품을 불러오지 못했습니다.','Exhibit unavailable.')
    if (!source) return
    this.current = source
    if (!portraits[slot]) finishLot(source)
    if (slot === 'hd_contract_set') titleDeed(source)
    if (slot === 'hd_telephone_book') directory(source)
    if (slot === 'hd_telephone' || slot === 'hd_safe') detailHardware({ [slot.slice(3)]:source })
    source.traverse(node => { if (node.isMesh) sharpen(node,this.renderer) })
    this.pivot.rotation.set(0,0,0)
    this.pivot.scale.setScalar(1)
    this.pivot.add(this.current)
    this.pivot.updateMatrixWorld()
    // fit() already measured the bind pose before adding the gaze socket.
    // The stock orbit traverses millions of vertices again on the UI thread.
    const extents = this.current.userData.bounds
    const bounds = portraits[slot] && extents
      ? new T.Box3(new T.Vector3().fromArray(extents),new T.Vector3().fromArray(extents,3))
      : new T.Box3().setFromObject(this.current,true)
    this.center = this.current.position.sub(bounds.getCenter(new T.Vector3())).clone()
    this.size = bounds.getSize(new T.Vector3())
    const socket = this.current.userData.calibrated && portraits[slot] && this.current.getObjectByName('Gaze')
    if (socket) {
      // Measure the entire scan before hiding off-camera packets. Never
      // apply the counter's occlusion plane to an isolated exhibit.
      this.face = socket.getWorldPosition(new T.Vector3())
      installPackets(source,this.renderer)
      this.view.hidden = false
    } else this.closeUp = false
    this.recenter()
  }

  recenter() {
    this.yaw = this.slot === 'hd_back_shelf' ? -Math.PI/2 : -.245
    this.pitch = ['cash_bundle','hd_ledger','hd_loupe_tools','hd_ashtray_cigar','hd_cat_bed',
      'hd_contract_set','hd_debt_ledger','hd_telephone_book','hd_treasure_pile','hd_fake_treasure'].includes(this.slot) ? .86 : .112
    if (this.current) {
      this.current.position.copy(this.center)
      if (this.closeUp && this.face) {
        this.current.position.sub(this.face)
        this.yaw = this.pitch = 0
      }
    }
    this.view.textContent = this.closeUp ? this.hud.pick('전신 보기','Full figure') : this.hud.pick('얼굴 보기','Portrait')
    this.table.dataset.view = this.closeUp ? 'portrait' : 'full'
    this.magnification = 1
    this.draw()
  }

  zoom(amount) {
    this.magnification = T.MathUtils.clamp(this.magnification+amount,.6,2.2)
    this.draw()
  }

  draw() {
    if (this.queued || !this.current || !this.home) return
    this.queued = true
    requestAnimationFrame(() => {
      if (this.queued) this.paint()
    })
  }

  // ResizeObserver runs before paint. Reframe during that same delivery
  // so portrait pixels are never stretched across a landscape turntable.
  paint() {
    this.queued = false
    if (!this.home || !this.current || this.hud.game.inert) return
    const { clientWidth:w, clientHeight:h } = this.table
    if (!w || !h) return
    const r = this.renderer
    const ratio = devicePixelRatio || 1
    if (this.canvas.width !== Math.floor(w*ratio) || this.canvas.height !== Math.floor(h*ratio)) {
      fitBuffer(r,w,h,ratio)
    }
    this.camera.aspect = w/h
    this.camera.updateProjectionMatrix()
    const fit = this.closeUp && this.face
      ? portraits[this.slot]*(this.current.userData.portraitSpan || 1)*this.current.scale.x*Math.max(1,1.04/this.camera.aspect)
      : Math.max(this.size.x/this.camera.aspect,this.size.y,this.size.z*.79)
    this.pivot.scale.setScalar(this.magnification * 1.91 / fit)
    this.pivot.rotation.set(this.pitch,this.yaw,0,'XYZ')
    r.clear()
    r.render(this.scene,this.camera)
    this.canvas.dataset.exhibit = this.slot
  }
}
