import { activeAt, filmPrint, timeline } from '../direction/timeline.js'
import { filmCue } from '../voice/lines.js'
import { preference } from './display.js'
import movies from '../movies.json'
import subtitles from '../subtitles.json'
import { icon } from './icons.js'
import { $ } from './markup.js'

const STALL_MS = 4500
const STILL_MS = 2000

// One decoder for the chosen ending, created only after the phone call.
// Keep the Three.js canvas at the counter, even when replaying a film.
export class Cinema {
  constructor(hud, sound, mute) {
    this.root = $('cinema')
    Object.assign(this, { hud, sound, mute })
  }

  get active() { return !this.root.hidden }

  play(id, next) {
    if (this.active || !Object.hasOwn(movies, id)) return
    const { root, hud, sound } = this
    const suspended = () => document.hidden || hud.game.inert
    const voice = hud.voice
    voice?.stop()
    const board = $('board')
    const l = hud.pick
    const base = './assets/video/' + movies[id]
    const poster = base + '-poster.jpg'
    const { rate, cues } = filmPrint(id, subtitles[id] || [], voice?.available && voice.enabled)
    for (const cue of cues) {
      if (!cue.rate) continue
      const take = filmCue(voice.take, id, cue)
      if (take) cue.print = timeline(take)
    }
    const label = l('결말','Epilogue')
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    root.setAttribute('aria-label', label)
    root.dataset.film = id
    root.dataset.state = 'loading'
    root.innerHTML = `
      <video playsinline webkit-playsinline preload="metadata" poster="${poster}" disablepictureinpicture></video>
      <div class="film-cover" style="background-image:url('${poster}')"></div>
      <div class="film-sub"></div>
      <span role="status"></span>
      <button data-action="film-sound"></button>
      <button data-action="skip-film">${l('건너뛰기', 'Skip')}${icon('skip')}</button>
      <button data-action="captions" aria-label="${l('자막', 'Captions')}">CC</button>
      <button data-action="hold-frame" hidden></button>
      <input type="range" step="any" min="0" hidden aria-label="${l('장면 탐색','Scrub scene')}">`
    const video = root.querySelector('video')
    const sub = root.querySelector('.film-sub')
    const [volume, skip, cc, hold] = root.querySelectorAll('button')
    const seek = root.querySelector('input')
    let done = false, still = false, held = false, attempt = 0, position = 0
    let watchdog, sampling, retryTimer, recovery, localURL, shown = null
    let captions = preference('captions') !== 'false'
    board.inert = true
    hud.game.dataset.phase = 'cinema'
    root.hidden = false
    sound.pause(true)
    skip.focus({ preventScroll: true })

    const caption = () => {
      const t = video.currentTime
      const line = cues.find(c => t >= c.in && t < c.out)
      voice?.follow(video, id, line, held)
      if (!held && !video.paused && !video.muted && !video.seeking) {
        voice?.prime(id, cues.find(c => c.in > t && c.in - t < 1.5))
      }
      // During a performance the actor, including every written silence,
      // sets the subtitle clock. Under mute or scrub use the same cut sheet.
      const live = line && voice?.film === line && voice.current && voice.matches() && !video.seeking
      const seconds = live ? voice.player.currentTime : (t - line?.in) / rate
      const cue = captions && (line?.print ? activeAt(line.print.captions, seconds) : line) || null
      if (cue === shown) return
      shown = cue
      sub.textContent = cue ? l(cue.ko, cue.en) : ''
    }
    const showVolume = () => {
      const on = !video.muted
      volume.setAttribute('aria-pressed', String(on))
      volume.innerHTML = icon(on ? 'sound' : 'mute') +
        (on ? l('소리 켜짐', 'Sound On') : l('소리 꺼짐', 'Sound Off'))
    }
    const displayHold = () => {
      hold.innerHTML = icon(held ? 'play' : 'pause')
      const text = held ? l('계속 재생','Resume') : l('일시 정지 및 장면 탐색','Pause and scrub')
      hold.setAttribute('aria-label', text)
      hold.title = text + ' (P)'
      seek.hidden = !held
      root.toggleAttribute('data-held', held)
    }
    const stop = () => {
      ++attempt
      clearInterval(sampling)
      clearTimeout(watchdog)
      clearTimeout(retryTimer)
      recovery?.abort()
      video.onwaiting = video.onstalled = video.onloadedmetadata = null
      video.ontimeupdate = video.onseeked = video.ondurationchange = null
      video.onended = video.onerror = video.onpause = video.onseeking = null
      voice?.stop()
      video.pause()
      sub.textContent = ''
    }
    const unload = () => {
      if (!video.hasAttribute('src')) return
      video.removeAttribute('src')
      video.load()
      if (localURL) URL.revokeObjectURL(localURL)
    }
    let deferredEnd = false
    const finish = () => {
      if (done) return
      if (suspended()) { deferredEnd = true; return }
      done = true
      stop()
      this.visibility = null
      const release = () => {
        if (!root.contains(video)) return
        clearTimeout(watchdog)
        root.onanimationend = null
        root.hidden = true
        root.replaceChildren()
        for (const name of ['held','film','state']) delete root.dataset[name]
        unload()
        sound.pause(suspended())
        next()
        board.inert = !!hud.active
        board.querySelector('#ending:not([hidden]) button')?.focus({ preventScroll: true })
      }
      root.onanimationend = e => { if (e.animationName === 'film-out') release() }
      root.dataset.state = 'leaving'
      // An interrupted CSS animation must never lock the results screen.
      watchdog = setTimeout(release, reduce ? 0 : 850)
    }

    const fallback = () => {
      if (done || still) return
      still = true
      stop()
      unload()
      cc.hidden = hold.hidden = seek.hidden = volume.hidden = true
      skip.focus({ preventScroll: true })
      root.dataset.state = 'poster'
      root.querySelector('[role=status]').textContent = l('잠시 후 계속됩니다', 'Continuing shortly')
      const image = new Image()
      image.alt = label
      image.onerror = finish
      root.prepend(image)
      image.src = poster
      watchdog = setTimeout(finish, STILL_MS)
    }
    const watch = () => {
      clearTimeout(watchdog)
      if (!suspended() && !held) watchdog = setTimeout(() => {
        if (done || still || held || suspended()) return
        if (video.ended) return finish()
        if (!progress()) fallback()
      }, STALL_MS)
    }
    const progress = () => {
      if (done || still || suspended() || video.readyState < 2 || !video.videoWidth) return false
      caption()
      if (held || video.currentTime <= position) return false
      position = video.currentTime
      if (root.dataset.state === 'loading') {
        root.dataset.state = 'playing'
        hold.hidden = false
      }
      watch()
      return true
    }
    const start = async () => {
      video.defaultPlaybackRate = video.playbackRate = rate
      const request = ++attempt
      try {
        await video.play()
      } catch {
        if (done || still || request !== attempt || held || suspended()) return
        if (video.muted || video.error) return fallback()
        // An autoplay-policy mute is local to this one clip.
        video.muted = true
        showVolume()
        start()
      }
    }

    cc.setAttribute('aria-pressed', String(captions))
    cc.onclick = () => {
      if (done || still) return
      captions = !captions
      cc.setAttribute('aria-pressed', String(captions))
      preference('captions', String(captions))
      caption()
    }
    volume.onclick = () => {
      if (done || still) return
      video.muted = !video.muted
      this.mute(video.muted)
      showVolume()
      caption()
      if (!held && video.paused) start()
    }
    skip.onclick = finish
    hold.onclick = () => {
      if (done || still || hold.hidden) return
      held = !held
      displayHold()
      if (held) {
        ++attempt
        video.pause()
        clearTimeout(watchdog)
        seek.value = video.currentTime
        voice?.stop()
      } else {
        position = video.currentTime
        watch()
        start()
      }
    }
    video.ondurationchange = () => {
      if (Number.isFinite(video.duration)) seek.max = Math.max(0, video.duration - .04)
    }
    seek.oninput = () => {
      if (!held || done || still) return
      voice?.stop()
      position = video.currentTime = seek.valueAsNumber
      caption()
    }
    // A WebKit decoder can report "waiting" with the whole range already
    // buffered. Retry only that freeze, once, from the local HTTP cache
    // when available. A slow transfer keeps its original stall deadline.
    video.onwaiting = video.onstalled = () => {
      // Preserve the prepared URL and the current syllable across stalls.
      // Only an actual seek, skip or mute should discard the decoder.
      if (video.readyState < 3 && voice?.current) voice.pause()
      if (done || still || held || recovery || !/^https?:$/.test(location.protocol)) return
      const at = video.currentTime
      if (!at || !Number.isFinite(video.duration)) return
      const frozen = () => !done && !still && !held && !suspended() && !video.paused &&
        !video.ended && video.currentTime === at && video.buffered.length &&
        video.buffered.end(video.buffered.length - 1) >= video.duration - .15
      clearTimeout(retryTimer)
      retryTimer = setTimeout(async () => {
        if (!frozen() || recovery) return
        recovery = new AbortController()
        try {
          const response = await fetch(base + '.mp4', { signal: recovery.signal, cache: 'force-cache' })
          if (!response.ok) return
          const bytes = await response.blob()
          if (!frozen()) return
          localURL = URL.createObjectURL(bytes)
          ++attempt
          position = 0
          hold.hidden = true
          root.dataset.state = 'loading'
          video.onloadedmetadata = () => { if (at > .25) video.currentTime = at }
          video.src = localURL
          start()
        } catch { /* The same watchdog still advances to the result. */ }
      }, 400)
    }
    video.onpause = video.onseeking = () => voice?.stop()
    video.onended = finish
    video.onerror = fallback
    video.ontimeupdate = video.onseeked = progress
    this.visibility = () => {
      if (done) return
      if (deferredEnd && !suspended()) return finish()
      if (still) return
      watch()
      if (suspended()) {
        voice?.stop()
        ++attempt
        video.pause()
      } else if (!held) start()
    }
    video.muted = sound.muted
    showVolume()
    displayHold()
    watch()
    // WebKit can defer timeupdate even while video advances. A small
    // clock check keeps captions and the stall guard independent of it.
    sampling = setInterval(progress, 50)
    video.src = base + '.mp4'
    if (!video.muted) voice?.prime(id, cues[0])
    if (!suspended()) start()
  }

  key(e) {
    if (e.key === 'Escape') this.root.querySelector('[data-action=skip-film]').click()
    else if (e.key.toLowerCase() === 'p' && !e.repeat) this.root.querySelector('[data-action=hold-frame]')?.click()
    else if (e.key === 'Tab') {
      const buttons = [...this.root.querySelectorAll('button,input')].filter(el=>el.offsetWidth)
      const i = buttons.indexOf(document.activeElement)
      buttons[(i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus({ preventScroll: true })
    } else return
    e.preventDefault()
  }
}
