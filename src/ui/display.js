// All game geometry lives in the same coordinate space, even on phones
// where the browser won't rotate its viewport or enter native fullscreen.
const transient = new Map()
export function preference(key, value) {
  // Keep settings and the latest checkpoint in this tab when Safari is
  // private or a write hits quota. Return null on failure so the UI warns.
  if (value === undefined && transient.has(key)) return transient.get(key)
  try {
    if (value !== undefined) {
      localStorage.setItem('pawnshop.' + key, value)
      transient.delete(key)
    }
    return localStorage.getItem('pawnshop.' + key)
  } catch {
    if (value !== undefined) transient.set(key, value)
    return null
  }
}

export function localPoint(x, y, rect, turned) {
  return turned ? { x: y - rect.top, y: rect.right - x } : { x: x - rect.left, y: y - rect.top }
}

const nativeElement = () => document.fullscreenElement || document.webkitFullscreenElement

export class Display {
  constructor(resize) {
    this.game = document.getElementById('game')
    this.hint = document.getElementById('orientation')
    this.mobile = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
    this.active = this.native = this.turned = this.manual = false
    this.resize = resize
    this.generation = 0
    for (const type of ['fullscreenchange', 'webkitfullscreenchange']) {
      document.addEventListener(type, () => {
        if (nativeElement()) {
          this.native = this.active = true
        } else if (this.native) {
          // Browser back, native Escape or the system's own exit control.
          this.reset()
        }
        this.sync()
      })
    }
    window.addEventListener('resize', () => this.sync())
    window.visualViewport?.addEventListener('resize', () => this.sync())
    for (const type of ['contextmenu', 'selectstart', 'dragstart', 'dblclick', 'gesturestart', 'gesturechange', 'gestureend']) {
      document.addEventListener(type, e => e.preventDefault(), { passive: false })
    }
    document.addEventListener('touchmove', e => {
      if (e.touches.length > 1 && e.cancelable) e.preventDefault()
    }, { passive: false })
  }

  guide(text) {
    if (!this.mobile || innerWidth >= innerHeight || preference('landscape-guide')) return
    this.hint.querySelector('span').textContent = text
    this.hint.hidden = false
    preference('landscape-guide', 'seen')
    setTimeout(() => { this.hint.hidden = true }, 2100)
  }

  point = event => localPoint(event.clientX, event.clientY, this.game.getBoundingClientRect(), this.turned)

  get rotationButton() {
    return this.turned || (this.mobile && !this.active && innerHeight > innerWidth &&
      !document.fullscreenEnabled && !document.webkitFullscreenEnabled)
  }

  sync() {
    // A portrait browser with visible toolbars must stay upright on start.
    // Only the player's explicit landscape button can rotate the CSS layout.
    this.turned = this.manual && this.active && this.mobile && innerHeight > innerWidth
    if (this.active || innerWidth >= innerHeight) this.hint.hidden = true
    this.game.classList.toggle('turned', this.turned)
    this.game.dataset.screen = this.active ? this.native ? 'native' : 'fit' : 'window'
    this.resize()
  }

  async enter({ automatic = false } = {}) {
    if (this.active) return
    this.active = true
    this.manual = !automatic
    const generation = ++this.generation
    const root = document.documentElement
    // Keep the request synchronous with the user's tap. A denied request
    // (for example an embedded player without allowfullscreen) is optional.
    let request
    try {
      if (document.fullscreenEnabled && root.requestFullscreen) {
        request = root.requestFullscreen({ navigationUI: 'hide' })
      } else if (document.webkitFullscreenEnabled && root.webkitRequestFullscreen) {
        request = root.webkitRequestFullscreen()
      }
    } catch { /* use the full available viewport */ }
    this.sync()
    try { await request } catch { /* use the full available viewport */ }
    if (generation !== this.generation) return
    this.native = !!nativeElement()
    let locked = false
    if (this.mobile) {
      try {
        if (screen.orientation?.lock) {
          await screen.orientation.lock('landscape')
          locked = true
        }
      } catch { /* Natural portrait and landscape are both playable. */ }
    }
    if (generation === this.generation) {
      this.active = this.native || locked || this.manual
      this.sync()
    }
  }

  reset() {
    this.generation++
    this.native = this.active = this.manual = false
    if (this.mobile) {
      try { screen.orientation?.unlock?.() } catch { /* no lock to release */ }
    }
  }

  async exit() {
    this.reset()
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.webkitFullscreenElement) await document.webkitExitFullscreen()
    } catch { /* the OS can already have left fullscreen */ }
    this.sync()
  }
}
