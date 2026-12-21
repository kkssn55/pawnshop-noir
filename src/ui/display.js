// All game geometry lives in the same coordinate space, even on phones
// where the browser won't rotate its viewport or enter native fullscreen.
export function preference(key, value) {
  try {
    if (value !== undefined) localStorage.setItem('pawnshop.' + key, value)
    return localStorage.getItem('pawnshop.' + key)
  } catch {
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
    this.active = this.native = this.turned = false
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

  sync() {
    this.turned = this.active && this.mobile && innerHeight > innerWidth
    if (this.active || innerWidth >= innerHeight) this.hint.hidden = true
    this.game.classList.toggle('turned', this.turned)
    this.game.dataset.screen = this.active ? this.native ? 'native' : 'fit' : 'window'
    this.resize()
  }

  async enter() {
    if (this.active) return
    this.active = true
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
    if (this.mobile) {
      try { await screen.orientation?.lock?.('landscape') } catch { /* CSS rotates the entire game */ }
    }
    if (generation === this.generation) this.sync()
  }

  reset() {
    this.generation++
    this.native = this.active = false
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
