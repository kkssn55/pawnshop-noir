import { watchLifetime } from '../live/context.js'
import { $ } from './markup.js'

// iOS can discard a WebContent process under memory pressure. It may then
// restore the URL without delivering pagehide. Never initiate a reload.
// A normal navigation clears the marker, including an ordinary refresh.
const key = 'pawnshop.rendering.4.0.0'
function marker(value) {
  try {
    if (value === undefined) return sessionStorage.getItem(key)
    if (value) sessionStorage.setItem(key, '1')
    else sessionStorage.removeItem(key)
  } catch { /* Storage is optional, e.g. in an embedded contest player. */ }
}

export class Graphics {
  constructor(hud, mobile) {
    this.hud = hud
    const url = new URL(location.href)
    const mode = url.searchParams.get('lite')
    this.light = mode === '1' || (mode === null && mobile && !!marker())
    this.mobile = mobile
    hud.game.dataset.quality = this.light ? 'light' : 'standard'
    url.searchParams.set('lite','1')
    $('lighter-version').href = url.href
    this.arm()
    window.addEventListener('pagehide', () => marker(false))
    window.addEventListener('pageshow', e => { if (e.persisted) this.arm() })
    this.lostContexts=new Set()
  }

  watch(canvas) {
    watchLifetime(canvas)
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault()
      this.lostContexts.add(canvas)
      this.problem(true)
      this.onLost?.()
    })
    canvas.addEventListener('webglcontextrestored',async()=>{
      if(!this.lostContexts.has(canvas))return
      try {
        await this.recover?.(canvas)
        this.lostContexts.delete(canvas)
        if(this.lostContexts.size)return
        this.lost=this.paused=false
        $('recovery').hidden=true
        this.onRestore?.()
      } catch { this.problem(false) }
    })
  }

  arm() {
    if (this.mobile) marker(true)
  }

  problem(lost) {
    this.paused = true
    this.lost = lost
    const l = this.hud.pick
    $('recovery').querySelector('p').textContent = lost
      ? l('3D 화면을 복구하고 있습니다. 게임 시간은 멈춰 있습니다.', 'Restoring the 3D view. Your clock is paused.')
      : l('장면을 준비하지 못했습니다. 연결이나 압축 해제 상태를 확인하고 다시 시도하세요.', 'Scene unavailable. Check your connection or extract the full ZIP and try again.')
    $('lighter-version').textContent = l('장면 다시 불러오기', 'Reload the shop')
    $('recovery').hidden = false
  }
}
