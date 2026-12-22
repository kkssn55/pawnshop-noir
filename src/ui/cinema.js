import movies from '../movies.json'
import subtitles from '../subtitles.json'
import { icon } from './icons.js'
import { $ } from './markup.js'

const STALL_MS = 4500
const STILL_MS = 2000
const FADE_GUARD_MS = 2500

// A fresh element per clip prevents late play promises and decoder events
// from touching a later ending. No media requests before the first handoff.
export class Cinema {
  constructor(hud, sound, mute) {
    this.root = $('cinema')
    Object.assign(this, { hud, sound, mute })
  }

  get active() { return !this.root.hidden }

  play(id, next) {
    if (this.active) return
    const { root, hud, sound } = this
    const l = hud.pick
    const base = './assets/video/' + movies[id]
    const poster = base + '-poster.jpg'
    const label = id === 'teaser' ? l('사기꾼의 저울', 'Scales of the Swindler') : l('결말', 'Epilogue')
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    root.setAttribute('aria-label', label)
    root.dataset.film = id
    root.dataset.state = 'loading'
    root.innerHTML = `
      <video playsinline webkit-playsinline preload="metadata" poster="${poster}" disablepictureinpicture></video>
      <div class="film-sub"></div>
      <span role="status"></span>
      <button data-action="film-sound"></button>
      <button data-action="skip-film">${l('건너뛰기', 'Skip')}${icon('skip')}</button>`
    const video = root.querySelector('video')
    const status = root.querySelector('[role=status]')
    const sub = root.querySelector('.film-sub')
    const cues = subtitles[id] || []
    const [volume, skip] = root.querySelectorAll('button')
    const board = $('board')
    board.inert = true
    hud.game.dataset.phase = 'cinema'
    root.hidden = false
    sound.pause(true)
    skip.focus({ preventScroll: true })

    let done = false, still = false, watchdog, attempt = 0, position = 0
    let recovery, retryTimer, localURL, reel, shown = null
    // Follow the picture frame by frame. "timeupdate" fires about four times
    // a second, which leaves a line visibly behind the voice that speaks it.
    const caption = () => {
      reel = requestAnimationFrame(caption)
      // A clip being reopened reads zero for a moment. Keep its line up.
      if (video.readyState < video.HAVE_CURRENT_DATA) return
      const t = video.currentTime
      const cue = cues.find(c => t >= c.in && t < c.out) || null
      if (cue === shown) return
      shown = cue
      sub.classList.toggle('off', !cue)
      if (!cue) return
      // A new node per line replays the entrance animation. A line without
      // a speaker is narration: nobody on screen says it.
      const line = document.createElement('p')
      const speaker = subtitles.speakers[cue.by]
      if (speaker) {
        const name = document.createElement('b')
        name.textContent = hud.pick(speaker.ko, speaker.en)
        line.append(name, ' ')
      }
      line.append(hud.pick(cue.ko, cue.en))
      sub.replaceChildren(line)
    }
    const stop = () => {
      cancelAnimationFrame(reel)
      clearTimeout(watchdog)
      clearTimeout(retryTimer)
      recovery?.abort()
      video.pause()
    }
    const finish = () => {
      if (done) return
      done = true
      stop()
      const release = () => {
        clearTimeout(watchdog)
        root.onanimationend = this.visibility = null
        root.hidden = true
        root.replaceChildren()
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
      stop()
      sub.replaceChildren()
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
      if (!document.hidden) watchdog = setTimeout(fallback, STALL_MS)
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
      if (done || still || video.currentTime <= position) return
      position = video.currentTime
      root.dataset.state = 'playing'
      watch()
    }
    // Some WebKit media pipelines can stop at the first frames even
    // with the entire MP4 buffered. Retry a fully downloaded clip once as
    // a local Blob. A slow network still gets the original 4.5s deadline.
    video.onwaiting = video.onstalled = () => {
      if (done || still || recovery || !/^https?:$/.test(location.protocol)) return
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
          if (done || still || video.currentTime > at + .04) return
          localURL = URL.createObjectURL(bytes)
          ++attempt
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
      if (!still && video.paused) start()
    }
    skip.onclick = finish
    this.visibility = () => {
      if (done || still) return
      watch()
      if (document.hidden) video.pause()
      else start()
    }
    video.muted = sound.muted
    showVolume()
    watch()
    video.src = base + '.mp4'
    caption()
    start()
  }

  key(e) {
    const [volume, skip] = this.root.querySelectorAll('button')
    if (e.key === 'Escape') skip.click()
    else if (e.key === 'Tab') (document.activeElement === skip ? volume : skip).focus({ preventScroll: true })
    else return
    e.preventDefault()
  }
}
