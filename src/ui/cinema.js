import { preference } from './display.js'
import movies from '../movies.json'
import subtitles from '../subtitles.json'
import { icon } from './icons.js'
import { $ } from './markup.js'

// Each ending retains its own frame even when video playback is blocked.
export const posterFor = id => './assets/video/' + movies[id] + '-poster.jpg'

const STALL_MS = 4500
const STILL_MS = 2000
const FADE_GUARD_MS = 2500

// A fresh element per clip prevents late play promises and decoder events
// from touching a later ending. No media requests before the first handoff.
export class Cinema {
  constructor(hud, sound, mute, project) {
    this.root = $('cinema')
    Object.assign(this, { hud, sound, mute, project })
  }

  get active() { return !this.root.hidden }

  play(id, next) {
    if (this.active) return
    const { root, hud, sound } = this
    const l = hud.pick
    const base = './assets/video/' + movies[id]
    const poster = posterFor(id)
    const label = id === 'teaser' ? l('사기꾼의 저울', 'Scales of the Swindler') : l('결말', 'Epilogue')
    const reduce = hud.game?.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches
    root.setAttribute('aria-label', label)
    root.dataset.film = id
    const slug = {
      teaser: l('자정 직전  ·  마지막 거래', 'BEFORE MIDNIGHT  ·  THE LAST DEAL'),
      hook: l('자정  ·  계약서', 'MIDNIGHT  ·  THE CONTRACT'),
      marked: l('자정  ·  닫힌 셔터', 'MIDNIGHT  ·  SHUTTERS DOWN'),
      clean: l('새벽  ·  첫 전차', 'DAWN  ·  FIRST TRAM'),
      ledger: l('새벽  ·  장부 사본', 'DAWN  ·  THE CARBON COPY')
    }[id]
    root.style.setProperty('--film-poster', 'url("' + poster + '")')
    root.dataset.state = 'loading'
    root.innerHTML = `
      <div class="film-heading" aria-hidden="true">${slug}</div>
      <video playsinline webkit-playsinline preload="metadata" poster="${poster}" disablepictureinpicture></video>
      <div class="film-sub"></div>
      <div class="film-drag">${icon('rotate')}${l('드래그로 시점 이동','Drag to move the camera')}</div>
      <span role="status"></span>
      <button data-action="film-sound"></button>
      <button data-action="skip-film">${l('건너뛰기', 'Skip')}${icon('skip')}</button>
      <button data-action="film-mode" hidden></button>
      <button data-action="captions" aria-label="${l('자막', 'Captions')}">CC</button>
      <button data-action="hold-frame" hidden></button>
      <input type="range" step=".04" min="0" max="14.8" hidden
        aria-label="${l('장면 탐색','Scrub scene')}">
      <div class="film-lens" hidden>
        <time></time>
        <button data-action="lens" title="${l('확대 배율','Zoom')}"></button>
        <button data-action="reframe" title="${l('시점 초기화','Reset camera')}">${icon('retry')}</button>
        <button data-action="photo" title="${l('사진 저장','Save photo')}">${icon('camera')} JPG</button>
      </div>`
    const video = root.querySelector('video')
    const status = root.querySelector('[role=status]')
    const sub = root.querySelector('.film-sub')
    const cues = subtitles[id] || []
    const [volume, skip, mode, cc, hold, zoom, reset, save] = root.querySelectorAll('button')
    const tools = root.querySelector('.film-lens')
    const clock = tools.querySelector('time')
    const seek = root.querySelector('input')
    const projection = this.project?.(id)
    let captions = preference('captions') !== 'false'
    let live = false, animation
    root.dataset.mode = 'film'
    cc.setAttribute('aria-pressed',String(captions))
    const board = $('board')
    board.inert = true
    hud.game.dataset.phase = 'cinema'
    root.hidden = false
    sound.pause(true)
    skip.focus({ preventScroll: true })

    let done = false, still = false, held = false, watchdog, attempt = 0, position = 0
    let recovery, retryTimer, localURL, shown = null
    let feedback
    const markTime = () => { clock.textContent = video.currentTime.toFixed(2).padStart(5,'0')+'s' }
    const magnification = value => {
      zoom.textContent = Number(value.toFixed(2))+'×'
      zoom.setAttribute('aria-label',zoom.title+' '+zoom.textContent)
    }
    const lens = () => {
      tools.hidden = !live || !held || still
      if (!live) return
      projection.inspect(held)
      if (!held) return
      projection.onZoom = magnification
      magnification(projection.orbit.zoom)
      markTime()
    }
    reset.setAttribute('aria-label',reset.title)
    save.setAttribute('aria-label',save.title)
    zoom.onclick = () => {
      const n = projection.orbit.zoom
      projection.magnify([1.5,2,2.5].find(x=>x>n+.01) || 1)
    }
    reset.onclick = () => {
      projection.orbit.x = projection.orbit.y = 0
      projection.magnify(1)
    }
    save.onclick = () => {
      if (!held || !live || done || still) return
      try {
        const a = document.createElement('a')
        const src = projection.photo(video.currentTime)
        if (!src?.startsWith('data:image/jpeg')) throw Error()
        a.download = 'pawnshop-'+id+'-'+video.currentTime.toFixed(2)+'.jpg'
        a.href = src
        a.click()
        save.innerHTML = icon('tick')+' JPG'
      } catch {
        save.textContent = l('저장 실패','Failed')
      }
      clearTimeout(feedback)
      feedback = setTimeout(()=>{save.innerHTML = icon('camera')+' JPG'},1350)
    }
    const caption = () => {
      const t = video.currentTime
      const cue = captions && cues.find(c => t >= c.in && t < c.out) || null
      if (cue === shown) return
      shown = cue
      sub.textContent = cue ? hud.pick(cue.ko, cue.en) : ''
    }
    cc.onclick = () => {
      if (done || still) return
      captions = !captions
      cc.setAttribute('aria-pressed',String(captions))
      preference('captions', String(captions))
      caption()
    }
    const displayHold = () => {
      hold.innerHTML = icon(held ? 'play' : 'pause')
      const label = held ? l('계속 재생','Resume') : l('일시 정지 및 장면 탐색','Pause and inspect')
      hold.setAttribute('aria-label',label)
      hold.title = label + ' (P)'
      seek.hidden = !held
      root.toggleAttribute('data-held',held)
      lens()
    }
    displayHold()
    hold.onclick = () => {
      if (done || still || hold.hidden) return
      held = !held
      displayHold()
      if (held) {
        ++attempt
        video.pause()
        clearTimeout(watchdog)
        clearTimeout(retryTimer)
        seek.value = video.currentTime
      } else {
        position = video.currentTime
        watch()
        start()
      }
    }
    seek.oninput = () => {
      if (!held || done || still) return
      if (projection) projection.moved = performance.now()
      position = video.currentTime = seek.valueAsNumber
      markTime()
      caption()
    }
    const original = () => {
      live = false
      root.dataset.mode = 'film'
      mode.hidden = true
      tools.hidden = true
      projection?.close()
    }
    const show = useSet => {
      live = useSet
      root.dataset.mode = live ? '3d' : 'film'
      mode.setAttribute('aria-pressed',String(live))
      mode.textContent = live ? l('원본 영상','Film') : '3D'
      mode.setAttribute('aria-label',live ? l('원본 영상 보기','Show original film') : l('실시간 3D 보기','Show live 3D'))
      if (live) {
        try {
          projection.attach(sub)
          lens()
          // Let the media clock and controls paint first. Compiling the
          // first skinned shader can otherwise stall play() on software GL.
          if (video.currentTime > .2 && video.readyState >= 2) projection.draw(video.currentTime,reduce,true,held)
        } catch { original() }
      } else lens()
    }
    mode.onclick = () => {
      if (!done && !still) {
        show(!live)
        preference('projection',root.dataset.mode)
      }
    }
    // The video supplies the artist's original soundtrack and media clock.
    // Both views share exactly the same captions, sound policy and Skip.
    const frame = () => {
      if (still || done) return
      animation = requestAnimationFrame(frame)
      if (document.hidden || video.readyState < 2) return
      caption()
      // A media pipeline can defer timeupdate while the first WebGL shot
      // compiles. Sample the media time independently, at most four times
      // a second once playback starts. Paused frames never rearm the guard.
      if (video.currentTime - position >= .25) progress()
      if (live && (held || video.currentTime > .16) && root.dataset.state === 'playing') {
        try { projection.draw(video.currentTime,reduce,false,held) }
        catch { original() }
      }
    }
    projection?.ready.then(ok => {
      if (done || still || !ok) return
      mode.hidden = false
      // Do not compile an entire live film over the Skip button on a CPU
      // renderer. An explicit view choice still wins on the following reel.
      const selected = preference('projection')
      show(selected ? selected === '3d' : !reduce && !projection.counter?.economy)
    }).catch(original)
    animation = requestAnimationFrame(frame)
    const stop = () => {
      cancelAnimationFrame(animation)
      clearTimeout(feedback)
      clearTimeout(watchdog)
      clearTimeout(retryTimer)
      recovery?.abort()
      video.pause()
    }
    const finish = () => {
      if (done) return
      done = true
      sub.textContent = ''
      stop()
      const release = () => {
        clearTimeout(watchdog)
        root.onanimationend = this.visibility = null
        projection?.close()
        root.hidden = true
        root.replaceChildren()
        delete root.dataset.held
        delete root.dataset.mode
        root.style.removeProperty('--film-poster')
        delete root.dataset.film
        delete root.dataset.state
        video.onwaiting = video.onstalled = video.onloadedmetadata = null
        video.ontimeupdate = video.onerror = video.onended = null
        video.removeAttribute('src')
        video.load()
        if (localURL) URL.revokeObjectURL(localURL)
        // Begin rendering only after the film fades to black. Submitting
        // a large first WebGL frame here any earlier can starve the fade.
        sound.pause(document.hidden)
        next()
        board.inert = !!hud.active
        board.querySelector('#ending:not([hidden]) button, #balance:not([hidden]) [data-action=talk]')?.focus({ preventScroll: true })
      }
      root.onanimationend = e => { if (e.animationName === 'film-out') release() }
      root.dataset.state = 'leaving'
      // A backgrounded tab can lose its CSS animation event.
      watchdog = setTimeout(release, reduce ? 0 : FADE_GUARD_MS)
    }

    const fallback = () => {
      if (done || still) return
      still = true
      sub.textContent = ''
      stop()
      original()
      cc.hidden = hold.hidden = seek.hidden = true
      root.dataset.state = 'poster'
      status.textContent = l('잠시 후 계속됩니다', 'Continuing shortly')
      const image = new Image()
      image.alt = label
      image.onerror = finish
      root.prepend(image)
      image.src = poster
      watchdog = setTimeout(finish, STILL_MS)
    }

    const watch = () => {
      clearTimeout(watchdog)
      if (!document.hidden && !held) watchdog = setTimeout(() => {
        if (done || still || held || document.hidden) return
        // Timer tasks may run ahead of queued video or animation events.
        // Check decoded media time before interrupting a healthy film.
        if (video.ended) return finish()
        if (video.paused || !progress()) fallback()
      }, STALL_MS)
    }
    const progress = () => {
      if (held || done || still || document.hidden || video.readyState < 2 ||
          !video.videoWidth || video.currentTime <= position) return false
      position = video.currentTime
      if (root.dataset.state !== 'playing') {
        root.dataset.state = 'playing'
        hold.hidden = false
      }
      watch()
      return true
    }
    const showVolume = () => {
      const on = !video.muted
      volume.setAttribute('aria-pressed', String(on))
      volume.innerHTML = icon(on ? 'sound' : 'mute') +
        (on ? l('소리 켜짐', 'Sound On') : l('소리 꺼짐', 'Sound Off'))
    }
    const start = async () => {
      const request = ++attempt
      try {
        await video.play()
      } catch {
        if (done || still || request !== attempt || document.hidden) return
        if (video.muted || video.error) return fallback()
        // A browser policy mute is local to this clip. Only a deliberate
        // click changes the player's saved game-wide sound preference.
        video.muted = true
        showVolume()
        start()
      }
    }

    // A stalled connection might never issue "error" or reject play().
    // Rearm only for actual advances, including after playback has begun.
    video.ontimeupdate = () => {
      if (done || still) return
      caption()
      progress()
    }
    // Some WebKit media pipelines can stop at the first frames even
    // with the entire MP4 buffered. Retry a fully downloaded clip once as
    // a local Blob. A slow network still gets the original 4.5s deadline.
    video.onwaiting = video.onstalled = () => {
      if (done || still || held || recovery || !/^https?:$/.test(location.protocol)) return
      const at = video.currentTime
      if (!at || video.ended || !Number.isFinite(video.duration)) return
      clearTimeout(retryTimer)
      retryTimer = setTimeout(async () => {
        const ranges = video.buffered
        if (done || still || document.hidden || video.paused || video.currentTime > at + .04 ||
            !ranges.length || ranges.end(ranges.length - 1) < video.duration - .15) return
        recovery = new AbortController()
        try {
          const response = await fetch(base + '.mp4', { signal: recovery.signal })
          if (!response.ok) return fallback()
          const bytes = await response.blob()
          if (done || still || held || video.currentTime > at + .04) return
          localURL = URL.createObjectURL(bytes)
          ++attempt
          hold.hidden = true
          root.dataset.state = 'loading'
          // The replacement source briefly has zero dimensions. Do not
          // advertise playback again until this decoder advances the clock.
          position = 0
          video.onloadedmetadata = () => { if (at > .5) video.currentTime = at }
          video.src = localURL
          if (!document.hidden) start()
        } catch { fallback() }
      }, 360)
    }
    video.onended = finish
    video.onerror = fallback
    volume.onclick = () => {
      if (done) return
      video.muted = !video.muted
      this.mute(video.muted)
      showVolume()
      if (!still && !held && video.paused) start()
    }
    skip.onclick = finish
    this.visibility = () => {
      if (done || still) return
      watch()
      if (document.hidden || held) video.pause()
      else start()
    }
    video.muted = sound.muted
    showVolume()
    watch()
    video.src = base + '.mp4'
    start()
  }

  key(e) {
    if (e.key === 'Escape') this.root.querySelector('[data-action=skip-film]').click()
    else if (e.key.toLowerCase() === 'p' && !e.repeat) this.root.querySelector('[data-action=hold-frame]').click()
    else if (e.key === 'Tab') {
      const buttons = [...this.root.querySelectorAll('button,input')].filter(el=>el.offsetWidth)
      const i = buttons.indexOf(document.activeElement)
      buttons[(i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus({ preventScroll: true })
    }
    else return
    e.preventDefault()
  }
}
