import { $ } from '../ui/markup.js'
import plan from './key-scenes.json' with { type: 'json' }
import { preference } from '../ui/display.js'
import { actors, cueSheet, exchange, filmCue } from './lines.js'

// A newly opened decoder can trail the video by a few frames. Within
// that tolerance let the MP3 reach its own ended event, including the last
// consonant. A scrub past the take must never start it from the beginning.
export function alignTake(audio, offset, windowSeconds) {
  if (!Number.isFinite(audio.duration)) return true
  // A late frame need not chop off the first syllable when the cue has
  // spare room. Cap that allowance so a real scrub still aligns promptly.
  const tolerance = Math.max(.24, Math.min(.32, windowSeconds - audio.duration - .08))
  const rate = Math.max(1, Math.min(1.25, audio.duration / windowSeconds))
  if (audio.playbackRate !== rate) audio.playbackRate = rate
  const at = Math.max(0, offset * rate)
  if (at >= audio.duration) return audio.currentTime > 0 && audio.duration - audio.currentTime <= tolerance
  if (!audio.seeking && Math.abs(audio.currentTime - at) > tolerance) audio.currentTime = at
  return true
}

// Reuse the element activated by the player's gesture, including on file://.
// No microphone, speech service, preload sweep, or timer to advance the game.
export class Dialogue {
  constructor(hud, sound, pack = globalThis.PawnshopVoice) {
    this.hud = hud
    this.sound = sound
    this.take = cueSheet(pack)
    // A stale full-dub index must never mix old voices into the new cast.
    this.revision = pack?.revision === plan.revision ? plan.revision : null
    this.enabled = preference('voice') !== 'false'
    this.player = $('voice')
    this.caption = $('voice-sub')
    this.queue = []
    this.attempt = 0
    this.holds = new Set()
    // WebKit may dispatch a queued event for the previous source while
    // resolving the next URL. Advertise a take only after it owns the decoder.
    this.player.onloadedmetadata = () => this.identify()
    this.player.onplaying = () => this.playing()
    this.player.onwaiting = () => {
      if (this.matches() && !this.paused && !this.player.paused) this.watch()
    }
    this.player.onended = () => {
      if (this.matches() && this.player.ended) this.next()
    }
    this.player.onerror = () => {
      if (this.current && this.player.error) this.next()
    }
  }

  get available() { return !!this.revision }
  get audible() { return this.available && this.enabled && !this.sound.muted && !this.sound.unavailable }
  get paused() { return document.hidden || this.holds.size > 0 }

  toggle() {
    this.enabled = !this.enabled
    preference('voice', String(this.enabled))
    if (!this.enabled) this.stop()
  }

  canReplay(session) {
    return this.available && exchange(this.take, session).length > 0
  }

  scene(session, event, clue) {
    this.stop()
    if (!this.audible) return
    this.queue = exchange(this.take, session, event, clue)
    this.next()
  }

  path(cue) {
    return `./assets/voice/en/${cue.id}_en.mp3?v=${this.revision}`
  }

  // Reserve just the next line of the selected film on the same element.
  // It stays paused and unlabelled until the caption's media clock starts.
  prime(film, subtitle) {
    const audio = this.player
    if (!subtitle || this.current || !this.audible || this.paused || audio.hasAttribute('src')) return
    const cue = filmCue(this.take, film, subtitle)
    if (!cue) return
    audio.preload = 'auto'
    audio.src = this.path(cue)
  }

  next() {
    if (this.current) this.release()
    const cue = this.queue.shift()
    if (!cue || !this.audible) return
    const audio = this.player
    this.current = cue
    const src = this.path(cue)
    if (audio.getAttribute('src') !== src || audio.error) audio.src = src
    else this.identify()
    this.resume()
  }

  matches() {
    return this.current && this.player.currentSrc === this.player.src
  }

  identify() {
    if (!this.matches() || this.player.readyState < 1) return
    this.player.dataset.take = this.current.id
    this.player.dataset.actor = this.current.speaker
  }

  watch() {
    const request = this.attempt
    clearTimeout(this.timeout)
    this.timeout = setTimeout(() => {
      if (request === this.attempt && !this.paused) this.next()
    }, 6000)
  }

  resume() {
    if (!this.current || this.paused || !this.audible) return
    const request = ++this.attempt
    this.watch()
    try {
      this.player.play()?.catch(() => {
        if (request === this.attempt) this.next()
      })
    } catch {
      if (request === this.attempt) this.next()
    }
  }

  playing() {
    if (!this.matches() || this.paused || this.player.paused || this.player.readyState < 2) return
    this.identify()
    clearTimeout(this.timeout)
    this.sound.duck(true)
    this.highlight()
  }

  highlight() {
    this.clearCaption()
    if (!this.current || this.paused || this.player.paused || this.film) return
    const { speaker, text, target } = this.current
    this.node = target ? document.querySelector(target) : null
    if (this.node?.getClientRects().length) {
      this.node.classList.add('speaking')
    } else {
      // A compact layout can hide the normal dialogue panel.
      const t = this.hud.translate
      this.caption.querySelector('b').textContent = t(actors[speaker])
      this.caption.querySelector('span').textContent = t(text)
      this.caption.hidden = false
    }
    this.hud.game.dataset.speaking = speaker
    this.listenState(true)
  }

  listenState(active) {
    for (const button of document.querySelectorAll('.listen')) {
      if (!button.dataset.label) button.dataset.label = button.title
      button.title = active ? this.hud.pick('대사 건너뛰기', 'Skip dialogue') : button.dataset.label
      button.setAttribute('aria-label', button.title)
      button.setAttribute('aria-pressed', String(active))
    }
  }

  clearCaption() {
    this.node?.classList.remove('speaking')
    this.node = null
    this.caption.hidden = true
    delete this.hud.game.dataset.speaking
    this.listenState(false)
  }

  pause() {
    ++this.attempt
    clearTimeout(this.timeout)
    this.player.pause()
    this.sound.duck(false)
    this.clearCaption()
  }

  hold(reason, on) {
    const was = this.holds.size
    if (on) this.holds.add(reason)
    else this.holds.delete(reason)
    if (!this.current) return
    if (!was && on) this.pause()
    if (was && !this.paused) this.resume()
  }

  release() {
    const audio = this.player
    if (!this.current && !audio.hasAttribute('src')) return
    this.pause()
    this.current = null
    audio.preload = 'none'
    audio.playbackRate = 1
    delete audio.dataset.take
    delete audio.dataset.actor
    if (audio.hasAttribute('src')) {
      audio.removeAttribute('src')
      audio.load()
    }
  }

  stop() {
    this.queue.length = 0
    this.film = null
    this.release()
  }

  // Use the film's media clock, not elapsed wall time. The CC button only
  // changes visible subtitles. Seeking, muting and buffering follow the film.
  follow(video, film, cue, held) {
    if (!this.audible || video.muted) {
      this.stop()
      return
    }
    if (!cue) {
      // Keep a paused, prepared line through the gap between captions.
      if (this.current) this.stop()
      else this.film = null
      return
    }
    if (held || video.paused || video.seeking || video.readyState < 2 || document.hidden) {
      if (this.current && !this.player.paused) this.pause()
      return
    }
    const offset = video.currentTime - cue.in
    if (cue !== this.film) {
      if (this.current) this.stop()
      this.film = cue
      const line = filmCue(this.take, film, cue)
      if (!line) return // Sound-only caption, e.g. the gunshot.
      this.queue.push(line)
      this.next()
    }
    const audio = this.player
    if (!this.current) return
    if (this.matches() && audio.readyState >= 1 && !alignTake(audio, offset, cue.out - cue.in)) {
      return this.release()
    }
    if (audio.paused && !audio.ended && !this.paused) this.resume()
  }
}
