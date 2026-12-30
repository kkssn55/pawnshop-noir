import { localPoint } from './display.js'
import { WRONG_PRINT } from '../game/ledger.js'
import { icon } from './icons.js'

// Rub the thin tag across all three numerals. Track coverage on a small
// grid, independently from device pixel ratio and frame rate.
const width = 540, height = 198, radius = 40
function readings(code) {
  const n = Number(code)
  return [code, String(n%10===9 ? n-1:n+1), String(Math.floor(n/10)%10===0 ? n+10:n-10)]
    .sort((a,b) => a.localeCompare(b))
}
export class Rubbing {
  constructor(hud, display, sound) {
    Object.assign(this,{hud,display,sound})
  }

  open(s) {
    const {hud} = this, {pick:l} = hud
    const ink = s.current.warrant.ink
    hud.open('rubbing',`<div class="print-head"><span>● UV</span><b id="exposure"></b></div>
      <h2 id="modal-title">${l('지워진 등록 번호','The erased serial')}</h2>
      <p>${l('종이 위를 좌우로 문질러 세 숫자를 복원하세요.', 'Rub across the paper to lift all three digits.')}</p>
      <div class="trace-paper"><canvas tabindex="0" role="button" width="${width}" height="${height}"
        aria-label="${l('탁본 뜨기 · 좌우로 드래그하거나 스페이스 키', 'Make a rubbing · drag or use the space bar')}"></canvas></div>
      <div class="meter"><i></i></div>
      <small role="status"></small>
      <div class="readings">${readings(ink).map(choice=>`<button class="secondary" disabled data-action="read-ink" data-code="${choice}">
        ${icon('lock')}${choice}</button>`).join('')}</div>
      <button class="text-btn" data-action="close">${l('물건으로 돌아가기', 'Return to the item')}</button>`)
    const canvas = this.canvas = hud.modal.querySelector('canvas')
    // A fast stroke can put the browser into fling suppression even when
    // the paper itself has touch-action:none. Own only this drawing gesture
    // so the next tap on a serial still generates a single normal click.
    canvas.addEventListener('touchstart',e=>e.preventDefault(),{passive:false})
    const ctx = this.ctx = canvas.getContext('2d')
    this.selected = null
    this.lines = 0
    this.cells = Array.from({length:3}, () => new Set())
    this.last = null
    this.lastSound = 0
    const paper = document.createElement('canvas')
    paper.width = width
    paper.height = height
    const carbon = paper.getContext('2d')
    const color = carbon.createLinearGradient(0,0,0,height)
    color.addColorStop(0,'#47463a')
    color.addColorStop(.5,'#202823')
    color.addColorStop(1,'#555349')
    carbon.fillStyle = color
    carbon.fillRect(0,0,width,height)
    carbon.textBaseline = 'middle'
    carbon.textAlign = 'center'
    carbon.font = 'bold 155px monospace'
    carbon.fillStyle = '#ffe8b4'
    carbon.lineWidth = 3
    carbon.strokeStyle = '#c9b788'
    for (let i=0;i<3;i++) {
      carbon.fillText(ink[i],110+160*i,110)
      carbon.strokeRect(42+160*i,26,136,146)
    }
    for (let i=0;i<12000;i++) {
      carbon.fillStyle = i%2 ? '#ffefbc44' : '#21140e4c'
      carbon.fillRect(Math.random()*width,Math.random()*height,1+8*Math.random(),Math.random()*2)
    }
    ctx.strokeStyle = ctx.createPattern(paper,'no-repeat')
    ctx.lineWidth = radius*2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const move = e => {
      if (this.selected !== e.pointerId) return
      const rect = canvas.getBoundingClientRect()
      const at = localPoint(e.clientX,e.clientY,rect)
      this.stroke(s,at.x*width/rect.width,at.y*height/rect.height)
    }
    canvas.onpointerdown = e => {
      if (e.button!==0 || this.selected!==null) return
      canvas.setPointerCapture(e.pointerId)
      this.selected = e.pointerId
      this.last = null
      move(e)
    }
    canvas.onpointermove = move
    canvas.onlostpointercapture = () => { this.selected = null }
    this.update(s)
    canvas.focus({preventScroll:true})
    this.clock(s)
  }

  stroke(s,x,y) {
    if (!s.rubbing || !Number.isFinite(x+y)) return
    const {ctx} = this
    const from = this.last || {x,y}
    ctx.beginPath()
    ctx.moveTo(from.x,from.y)
    ctx.lineTo(x,y)
    ctx.stroke()
    this.last = {x,y}
    const distance = Math.hypot(x-from.x,y-from.y)
    if (performance.now()-this.lastSound>120 && distance>2) {
      this.sound.play('pencil')
      this.lastSound = performance.now()
    }
    if (s.rubbing.developed) return
    // Interpolate fast swipes. Coverage requires sampling each digit,
    // including when a phone emits just one move event per stroke.
    const steps = Math.min(60,Math.ceil(distance/16)+1)
    for (let i=0;i<=steps;i++) {
      const cx = from.x + (x-from.x)*i/steps, cy = from.y + (y-from.y)*i/steps
      for (let d=0;d<3;d++) for (let cell=0;cell<35;cell++) {
        const dx = cx-(70+160*d+20*(cell%5))
        const dy = cy-(40+20*Math.floor(cell/5))
        if (dx*dx+dy*dy < radius*radius) this.cells[d].add(cell)
      }
    }
    this.update(s)
  }

  sweep(s) {
    this.last = null
    const y = [65,135,100][this.lines++%3]
    this.stroke(s,15,y)
    this.stroke(s,width-15,y)
  }

  update(s) {
    const {modal,pick:l} = this.hud
    const value = this.cells.reduce((sum,set)=>sum+Math.min(26,set.size),0)/78
    modal.querySelector('.meter i').style.transform = `scaleX(${value})`
    if (value===1) {
      s.rubbing.developed = true
      this.sound.play('click')
      for (const btn of modal.querySelectorAll('.readings button')) {
        btn.disabled = false
        btn.querySelector('svg').remove()
      }
      this.canvas.setAttribute('aria-label',l('복원된 번호 ','Recovered serial ') + s.current.warrant.ink.split('').join(' '))
    }
    modal.querySelector('small').textContent = value===1
      ? l(`탁본과 같은 번호를 고르세요 · 오독 −${WRONG_PRINT}초`,`Copy the serial · wrong reading −${WRONG_PRINT}s`)
      : Math.floor(value*100)+'%  ·  '+l('드래그 또는 스페이스 키', 'Drag or press Space')
  }

  miss() {
    const {modal,pick:l} = this.hud
    modal.querySelector('small').textContent = l('다시 읽으세요 · −5초', 'Read it again · −5s')
    this.sound.play('miss')
  }

  clock(s) {
    const out = document.getElementById('exposure')
    if (out) out.textContent = Math.ceil(s.patience)+'s'
  }
}
