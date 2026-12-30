import { breaths,cueTime,trackTime } from '../direction/cadence.js'
import { phraseWave, continuation } from './phrase.js'
import { Cutscene } from '../direction/cutscene.js'
import { activeAt, timeline } from '../direction/timeline.js'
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
  const at = Math.max(0, offset)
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
    this.cut = new Cutscene(this)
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
    this.player.onseeking = () => { this.waitingAt = undefined }
    this.player.ontimeupdate = () => this.progress()
    this.player.onended = () => {
      if (this.matches() && this.player.ended) {
        if (this.segment) {
          this.finishPart()
          // A decoder can reach EOF before a queued playing event
          // is serviced. The camera still needs to finish this beat.
          if(this.clock==null && !this.paused)this.startClock()
        } else this.next()
      }
    }
    this.player.onerror = () => {
      if (this.player.error) this.openFailed(this.player.error)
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
    return (this.available || this.cut.available) && exchange(this.take, session).length > 0
  }

  scene(session, event, clue) {
    this.stop()
    if (!this.audible && !this.cut.available) return
    this.queue = exchange(this.take, session, event, clue)
    if (this.cut.available && event === 'start' && !this.prologueSeen) {
      this.queue.unshift(...exchange(this.take, {phase:'opening'}))
    }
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
    const cue = this.queue.shift()
    if (this.current) this.release(!!cue)
    if (!cue || (!this.audible && (!this.cut.available || this.film))) {
      this.cut.close()
      return
    }
    const audio = this.player
    this.current = cue
    this.print = timeline(cue)
    this.seconds = 0
    this.virtual = !this.audible
    if (cue.id === 'pn0626') this.prologueSeen = true
    if (!this.film && this.cut.available) this.cut.begin(cue, this.print)
    if (this.virtual) return this.resume()
    if(this.cut.active && this.cut.director?.protect && !this.film) {
      this.parts=breaths(this.print)
      if(this.parts.length>1 && this.sound.ctx?.decodeAudioData && /^https?:$/.test(location.protocol)) {
        return this.decodeParts()
      }
      return this.playPart(0)
    }
    const src = this.path(cue)
    if (audio.getAttribute('src') !== src || audio.error) audio.src = src
    else this.identify()
    this.resume()
  }

  async decodeParts() {
    const load=this.loadingParts=new AbortController()
    const deadline=setTimeout(()=>load.abort(),4600)
    try {
      const response=await fetch(this.path(this.current),{signal:load.signal})
      if(!response.ok) throw Error('Voice unavailable')
      const buffer=await this.sound.ctx.decodeAudioData(await response.arrayBuffer())
      if(load===this.loadingParts && buffer.duration>=this.parts.at(-1).end) this.samples=buffer
    } catch {
      // File mode, blocked fetch and unsupported codecs can still use the
      // element's own MP3 decoder and its furthest audible position.
    } finally {
      clearTimeout(deadline)
      if(load===this.loadingParts) {
        this.loadingParts=null
        this.playPart(0)
      }
    }
  }

  // On WebKit an otherwise valid WAV sometimes fails source selection
  // before the first media sample (MEDIA_ERR_SRC_NOT_SUPPORTED). Only
  // reopen a private, decoded segment. Preserve the exact time bounds,
  // never re-fetch the recording or repeat a word already in progress.
  openFailed(error) {
    const part=this.segment
    if(!this.current || this.virtual || part?.done)return
    if(this.samples && this.url && part && !part.started && !part.retried &&
        this.player.readyState===0 && this.player.currentTime<=part.from &&
        (error?.code===4 || error?.name==='NotSupportedError')) {
      return this.playPart(part.i,part.from,true)
    }
    this.unvoiced()
  }

  releasePrevious() {
    if(this.previousURL)URL.revokeObjectURL(this.previousURL)
    this.previousURL=null
  }

  forgetPart() {
    this.releasePrevious()
    if(this.url)URL.revokeObjectURL(this.url)
    this.url=null
    this.loadingParts?.abort()
    this.loadingParts=null
  }

  playPart(i,start=this.parts[i].from,retried=false) {
    // Keep the outgoing blob valid until the same element has opened
    // its successor. Skip and stop still free both handles immediately.
    const previous=this.url
    this.url=null
    this.forgetPart()
    this.previousURL=previous
    const part=this.segment={...this.parts[i],i,from:start,retried}
    ++this.attempt
    cancelAnimationFrame(this.clock)
    this.clock=null
    if(this.samples) {
      try { this.url=URL.createObjectURL(phraseWave(this.samples,start,part.to)) }
      catch { this.samples=null }
    }
    const source=this.url||this.path(this.current)
    this.player.src=source+'#t='+start.toFixed(3)+(this.url||part.tail?'':','+part.to.toFixed(3))
    this.resume()
  }

  matches() {
    return this.current && !this.virtual && this.player.currentSrc.split('#')[0]===this.player.src.split('#')[0]
  }

  identify() {
    if (!this.matches() || this.player.readyState < 1) return
    this.releasePrevious()
    this.player.dataset.take = this.current.id
    this.player.dataset.actor = this.current.speaker
  }

  // After a seek WebKit can resume the MP3 without a second "playing"
  // event. Only two advancing media samples from the same take prove
  // recovery. A seek jump or repeated updates at a stall do not count.
  progress() {
    const audio = this.player
    if (!this.buffering || !this.matches() || this.paused || audio.paused ||
        audio.seeking || audio.ended || audio.readyState < 2) return
    const previous = this.waitingAt
    this.waitingAt = audio.currentTime
    if (previous !== undefined && this.waitingAt > previous) this.playing()
  }

  finishPart() {
    this.segment.done=true
    this.buffering=false
    clearTimeout(this.timeout)
  }

  watch() {
    // At a phrase boundary Chromium can deliver waiting, playing and
    // ended together. The player may already be paused by the time
    // playing runs. The completed decoder cannot time out while we let
    // the camera catch up. A new part starts a fresh watchdog.
    if(this.segment?.done)return
    this.buffering = true
    this.waitingAt = undefined
    const request = this.attempt
    clearTimeout(this.timeout)
    // A cold WebGL upload can block the main thread for longer than
    // the entire grace period, before even the MP3 loadstart event runs.
    // Count separate turns of the event loop. A late callback gets one
    // tick, so queued media events get a chance to cancel the fallback.
    let ticks = 6
    const check = () => {
      if (request !== this.attempt || this.paused || this.segment?.done || !this.buffering) return
      if (--ticks === 0) this.unvoiced()
      else this.timeout = setTimeout(check, 1000)
    }
    this.timeout = setTimeout(check, 1000)
  }

  // An unavailable or intentionally silent voice gets the identical beat
  // sheet. The next choice never depends on decoding a picture or a sound.
  unvoiced() {
    if (!this.cut.active) return this.next()
    const cue = this.current
    const seconds = this.seconds
    this.release()
    this.current = cue
    this.seconds = seconds
    this.virtual = true
    this.resume()
  }

  resume() {
    if (!this.current || this.paused || this.loadingParts) return
    if (this.virtual||this.segment?.done) return this.startClock()
    if (!this.audible) return
    const request = ++this.attempt
    this.watch()
    try {
      this.player.play()?.catch(error => {
        if (request === this.attempt) this.openFailed(error)
      })
    } catch (error) {
      if (request === this.attempt) this.openFailed(error)
    }
  }

  playing() {
    if (!this.matches() || this.paused || this.player.paused || this.player.readyState < 2) return
    this.identify()
    if(this.segment)this.segment.started=true
    clearTimeout(this.timeout)
    this.buffering = false
    if(this.segment && this.player.currentTime<this.segment.from-.03) {
      try {this.player.currentTime=this.segment.from}
      catch {return this.unvoiced()}
    }
    this.sound.duck(true)
    this.highlight()
    if (!this.film) this.startClock()
  }

  // Jump to the supplied onset, never a fixed number of seconds. Keep
  // the same decoder and seek the picture with the very same clock.
  seekBeat(seconds) {
    if (!this.cut.active || this.paused) return
    this.seconds = seconds
    if(this.segment || this.loadingParts){
      this.cut.director?.seek(seconds)
      this.cut.at(seconds,false)
      return this.playPart(this.parts.findLastIndex(p=>p.from<=seconds),seconds)
    }
    if (!this.virtual) {
      try { this.player.currentTime = seconds }
      catch { return this.unvoiced() }
    }
    this.cut.director?.seek(seconds)
    this.cut.at(seconds, false)
  }

  startClock() {
    cancelAnimationFrame(this.clock)
    let previous = performance.now()
    // A segment can start in a media event just before a paint callback.
    // Put each protected entrance pose on its own animation frame. Carry
    // the last view of a breath into the decoder change, including the
    // door frame, before the next "playing" event can advance the rail.
    const entrance = !!(this.segment && this.cut.active &&
      this.cut.director?.welcome && this.cut.director.protect)
    const present = director => {
      const last=director?.time
      this.showFrame()
      if (director && director.time!==last) director.submitted?.()
    }
    const advance = () => {
      if (!this.current || this.paused) return
      const now = performance.now()
      const director=this.cut.active && this.cut.director
      if (director && director.available?.(now)===false) {
        // The image stays on its last mark. A new syllable can still start.
        if (this.segment) this.showFrame()
        this.clock=requestAnimationFrame(advance)
        return
      }
      if (this.virtual) {
        const target=this.seconds+(now-previous)/1000
        this.seconds=this.cut.active ? trackTime(this.seconds,target,this.current.id==='pn0626') : target
        if (this.seconds >= this.print.duration) return this.next()
      } else if (this.segment) {
        const p=this.segment, audio=this.player
        // Current HTML media fragments stop inside the breath. A decoder
        // ignoring the optional end time is explicitly held there as well.
        if(!p.done && !p.tail && audio.currentTime>=p.to-.002) {
          this.finishPart()
          if(!audio.paused) audio.pause()
        }
        if(!p.done && audio.paused && !this.buffering && audio.currentTime>p.to-.11)this.finishPart()
        const position=p.done && !this.url?Math.max(p.to,audio.currentTime):p.to
        const limit=Math.min(position,this.print.duration)
        this.seconds=trackTime(this.seconds,p.done?limit:Math.min(limit,audio.currentTime),this.current.id==='pn0626')
        if(p.done && this.seconds>=limit) {
          const next=continuation(this.parts,p.i,limit)
          if(!next)return this.next()
          if (entrance) present(director)
          return this.playPart(next.i,next.from)
        }
      } else {
        this.seconds = this.player.currentTime
      }
      previous = now
      if (this.cut.active) present(director)
      else this.readAlong(activeAt(this.print.captions, this.seconds))
      this.clock = requestAnimationFrame(advance)
    }
    if (entrance) this.clock=requestAnimationFrame(advance)
    else advance()
  }

  showFrame() {
    // A line can finish during one driver stall. Its caption belongs to
    // the audible syllable. During a breath, retain the last subtitle
    // only until the camera catches up.
    const running=this.virtual || (!this.buffering && !this.player.paused)
    const cue=this.segment ? cueTime(this.seconds,this.player.currentTime,this.segment) : this.seconds
    this.cut.at(this.seconds,running,cue)
  }

  // Reduced motion and the opt-out retain the full, interactive transcript.
  // Light up only the matching words without changing line breaks or markup.
  readAlong(part) {
    if (this.part === part) return
    this.part = part
    const phrase = part && this.hud.translate(part)
    if (this.inline) {
      const at = phrase ? this.inline.indexOf(phrase) : -1
      if (at < 0) this.node.textContent = this.inline
      else {
        const mark = document.createElement('mark')
        mark.textContent = phrase
        this.node.replaceChildren(this.inline.slice(0, at), mark, this.inline.slice(at + phrase.length))
      }
    } else if (!this.node?.getClientRects().length) {
      this.caption.querySelector('span').textContent = phrase || ''
      this.caption.hidden = !phrase
    }
  }

  highlight() {
    this.clearCaption()
    if (!this.current || this.paused || this.player.paused || this.film) return
    const { speaker, target } = this.current
    this.hud.game.dataset.speaking = speaker
    if (this.cut.active) return
    this.node = target ? document.querySelector(target) : null
    if (this.node?.getClientRects().length) {
      this.node.classList.add('speaking')
      if (!this.node.children.length) this.inline = this.node.textContent
    } else {
      // A compact layout can hide the normal dialogue panel.
      const t = this.hud.translate
      this.caption.querySelector('b').textContent = t(actors[speaker])
      this.caption.querySelector('span').textContent = ''
    }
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
    if (this.inline && this.node?.querySelector('mark')) this.node.textContent = this.inline
    this.part = this.inline = null
    this.node?.classList.remove('speaking')
    this.node = null
    this.caption.hidden = true
    delete this.hud.game.dataset.speaking
    this.listenState(false)
  }

  pause(join = false) {
    cancelAnimationFrame(this.clock)
    this.clock=null
    this.cut.freeze()
    ++this.attempt
    clearTimeout(this.timeout)
    this.player.pause()
    if (!join) this.sound.duck(false)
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

  release(join = false) {
    const audio = this.player
    if (!this.current && !audio.hasAttribute('src')) return
    this.pause(join)
    this.current = null
    this.forgetPart()
    this.samples=this.segment=this.parts=null
    this.virtual = false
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
    this.cut.close()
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
    const offset = (video.currentTime - cue.in) / (cue.rate || 1)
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
    // A slow but continuous camera must not rewind a speaking actor every
    // frame. Pause, seek and a genuine restart can still align to the lens.
    const running=video.continuous && !audio.paused && !audio.seeking && audio.currentTime>offset
    if (!running && this.matches() && audio.readyState >= 1 && !alignTake(audio, offset, (cue.out - cue.in) / (cue.rate || 1))) {
      return this.release()
    }
    if (audio.paused && !audio.ended && !this.paused) this.resume()
  }
}
