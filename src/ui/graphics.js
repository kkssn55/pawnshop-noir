import { $ } from './markup.js'

// iOS can discard a WebContent process under memory pressure. It may then
// restore the URL without delivering pagehide. Never initiate a reload.
// A normal navigation clears the marker, including an ordinary refresh.
const key = 'pawnshop.rendering.3.3.2'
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
    const scene = $('scene')
    scene.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      this.problem(true)
    })
    scene.addEventListener('webglcontextrestored', () => {
      if (!this.lost) return
      this.lost = this.paused = false
      $('recovery').hidden = true
      this.onRestore?.()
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
      : l('이 장면을 열 수 없습니다. 가벼운 모드로 다시 시작할 수 있습니다.', 'This scene could not open. You can restart in light mode.')
    $('lighter-version').textContent = l('가벼운 모드로 다시 시작', 'Restart in light mode')
    $('recovery').hidden = false
  }
}
