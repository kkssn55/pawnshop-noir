import { touchDevice } from '../device.js'

export function preference(key, value) {
  try {
    if (value !== undefined) localStorage.setItem('pawnshop.' + key, value)
    return localStorage.getItem('pawnshop.' + key)
  } catch {
    return null
  }
}

export function localPoint(x, y, rect) {
  return { x: x - rect.left, y: y - rect.top }
}

const nativeElement = () => document.fullscreenElement || document.webkitFullscreenElement ||
  document.webkitCurrentFullScreenElement
const root = () => document.documentElement
const appleMobile = () => /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

// Nothing is rotated with CSS. In split views the actual playable rectangle
// takes precedence over the physical screen's orientation.
export class Display {
  constructor() {
    this.game = document.getElementById('game')
    this.guide = document.getElementById('orientation')
    this.rotate = document.getElementById('rotate-fullscreen')
    this.help = document.getElementById('screen-help')
    this.mobile = touchDevice() || appleMobile()
    this.standalone = matchMedia('(display-mode: standalone)')
    this.installed = !!navigator.standalone || this.standalone.matches ||
      (this.mobile && matchMedia('(display-mode: fullscreen)').matches && !nativeElement())
    this.native = !!nativeElement()
    // A page without a Fullscreen API can still offer a real swipe on
    // the title, before the player is busy turning an object or watching.
    this.fit = this.mobile && !this.installed && !this.native && !this.method
    this.sync = this.sync.bind(this)
    for (const type of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(type,this.sync)
    for (const type of ['fullscreenerror','webkitfullscreenerror']) {
      document.addEventListener(type, () => { if (this.pending) this.fallback() })
    }
    for (const type of ['resize','orientationchange','pageshow']) window.addEventListener(type,this.sync)
    matchMedia('(orientation: portrait)').addEventListener?.('change',this.sync)
    window.visualViewport?.addEventListener('resize', this.sync)
    this.rotate.onclick = () => this.native ? this.exit() : this.enter()
    this.help.querySelector('button').onclick = () => this.hideHelp()
    for (const type of ['contextmenu','selectstart','dragstart','dblclick','gesturestart','gesturechange','gestureend']) {
      document.addEventListener(type, e => e.preventDefault(), { passive:false })
    }
    document.addEventListener('touchmove', e => {
      if (e.touches.length > 1 && e.cancelable) e.preventDefault()
    }, { passive:false })
  }

  point = event => localPoint(event.clientX, event.clientY, this.game.getBoundingClientRect())

  get method() {
    if (document.fullscreenEnabled !== false && root().requestFullscreen) return 'requestFullscreen'
    if (document.webkitFullscreenEnabled !== false) {
      if (root().webkitRequestFullscreen) return 'webkitRequestFullscreen'
      if (root().webkitRequestFullScreen) return 'webkitRequestFullScreen'
    }
  }

  get mode() {
    return this.native ? 'native' : this.installed ? 'standalone' : this.fit ? 'fit' : 'window'
  }

  sync() {
    const wasBlocked = this.blocked
    const blocked = this.blocked = this.mobile && innerWidth <= innerHeight
    const native = !!nativeElement()
    if (native !== this.native) {
      this.native = native
      this.resetRequest()
      this.fit = false
      this.hideHelp()
      if (native) this.lock()
      else {
        this.dismissed = true
        this.unlock()
      }
    }
    this.guide.hidden = !blocked
    if (this.mobile) {
      root().toggleAttribute('data-portrait',blocked)
      root().toggleAttribute('data-fit',!blocked && this.mode === 'fit')
      this.game.inert = blocked
      if (blocked) {
        this.hideHelp()
        const ko = root().lang === 'ko'
        this.rotate.hidden = this.installed || (!native && (!this.method || this.denied))
        this.rotate.textContent = native ? (ko ? '전체화면 종료' : 'Exit fullscreen')
          : (ko ? '가로 전체화면 열기' : 'Open in landscape')
      }
    }
    this.game.dataset.screen = this.mode
    const changed = wasBlocked !== blocked
    if (changed && blocked) {
      this.previous = document.activeElement
      this.guide.focus({preventScroll:true})
    }
    this.change?.(changed)
    if (changed && !blocked) {
      this.previous?.focus({preventScroll:true})
      this.previous = null
      this.resume?.()
      this.resume = this.landscape = null
    }
  }

  visible() {
    if (!this.blocked) return
    return this.landscape ??= new Promise(resolve => { this.resume = resolve })
  }

  lock() {
    if (!this.mobile || !screen.orientation?.lock) return
    try {
      screen.orientation.lock('landscape')?.catch(() => {})
    } catch { /* A denied orientation request leaves the physical guide active. */ }
  }

  unlock() {
    if (this.mobile) {
      try { screen.orientation?.unlock?.() } catch { /* The browser released it. */ }
    }
  }

  resetRequest() {
    clearTimeout(this.timer)
    this.pending = null
  }

  enter({automatic=false} = {}) {
    if (this.native || this.pending || (automatic && this.dismissed)) return
    if (this.installed) return this.lock()
    const method = this.method
    const attempt = this.pending = { automatic }
    // Request in the original button event. Waiting for audio, models or the
    // viewport resize consumes the transient activation on mobile browsers.
    if (!method) return this.fallback()
    const failed = () => {
      if (attempt === this.pending) this.fallback()
    }
    this.timer = setTimeout(failed,1600)
    try {
      let result
      if (method === 'requestFullscreen') {
        try { result = root().requestFullscreen({navigationUI:'hide'}) }
        catch (e) {
          if (e.name !== 'TypeError') throw e
          result = root().requestFullscreen()
        }
      } else result = root()[method]()
      // Some versions of WebKit return void and notify by event only.
      if (result?.then) result.then(this.sync,failed)
      else if (nativeElement()) this.sync()
    } catch { failed() }
  }

  fallback() {
    const manual = !this.pending?.automatic
    this.resetRequest()
    if (nativeElement()) return this.sync()
    this.denied = true
    this.fit = this.mobile
    this.sync()
    if (this.blocked) return
    if (this.fit && !scrollY) window.scrollTo(0,1)
    if (manual) this.showHelp()
  }

  showHelp() {
    this.hideHelp()
    const ko = root().lang === 'ko'
    const hint = this.help.firstElementChild
    if (this.mobile) {
      hint.textContent = appleMobile()
        ? ko ? '여기서 위로 쓸어 올리거나 Safari 페이지 메뉴에서 ‘도구 막대 가리기’를 선택하세요. 주소창 없이 열려면 공유 → 홈 화면에 추가를 사용하세요.'
          : 'Swipe up here or choose Hide Toolbar in Safari’s page menu. For a full-screen app, use Share → Add to Home Screen.'
        : ko ? '여기서 위로 쓸어 주소창을 접으세요. 전체화면이 차단되면 브라우저의 새 탭에서 여세요.'
          : 'Swipe up here to hide the address bar. If fullscreen is blocked, open the game in a browser tab.'
    } else hint.textContent = ko ? '브라우저 메뉴에서 전체화면을 선택하세요.' : 'Choose Full Screen in the browser menu.'
    this.help.hidden = false
    this.hideTimer = setTimeout(() => this.hideHelp(),8500)
  }

  hideHelp() {
    clearTimeout(this.hideTimer)
    this.help.hidden = true
  }

  exit() {
    this.hideHelp()
    if (!nativeElement()) return
    const legacyExit = document.webkitExitFullscreen || document.webkitCancelFullScreen
    const exit = document.fullscreenElement ? document.exitFullscreen || legacyExit : legacyExit || document.exitFullscreen
    try { exit?.call(document)?.then(this.sync,this.sync) }
    catch { this.sync() }
  }
}
