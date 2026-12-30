import { activeAt, filmPrint, timeline } from '../direction/timeline.js'
import { filmCue } from '../voice/lines.js'
import { preference } from './display.js'
import { endings } from '../live/rail.js'
import subtitles from '../subtitles.json'
import { icon } from './icons.js'
import { $ } from './markup.js'

// A clock drives the real set. It implements only the transport that the
// English dialogue follower needs. There is no picture decoder or poster.
export class Cinema {
  constructor(hud,sound,mute) {
    this.root=$('cinema')
    Object.assign(this,{hud,sound,mute})
  }
  get active() { return !this.root.hidden }

  play(id, next) {
    if (this.active || !Object.hasOwn(endings,id)) return
    const { root, hud, sound } = this
    const suspended = () => document.hidden || hud.game.inert || hud.voice?.holds.has('graphics')
    const voice = hud.voice
    voice?.stop()
    const board = $('board')
    const l = hud.pick
    const { rate, cues } = filmPrint(id, subtitles[id] || [], voice?.available && voice.enabled)
    for (const cue of cues) {
      if (!cue.rate) continue
      const take = filmCue(voice.take, id, cue)
      if (take) cue.print = timeline(take)
    }
    const label = l('결말','Epilogue')
    root.setAttribute('aria-label', label)
    root.dataset.film = id
    root.dataset.state = 'playing'
    root.innerHTML = `
      <div class="film-sub"></div>
      <span role="status"></span>
      <button data-action="film-sound"></button>
      <button data-action="skip-film">${l('건너뛰기', 'Skip')}${icon('skip')}</button>
      <button data-action="captions" aria-label="${l('자막', 'Captions')}">CC</button>
      <button data-action="hold-frame"></button>
      <input type="range" step="any" min="0" hidden aria-label="${l('장면 탐색','Scrub scene')}">`
    const duration=endings[id].at(-1)[0]
    const video=this.clock={currentTime:0,muted:sound.muted,seeking:false,paused:false,readyState:4,duration}
    const sub=root.querySelector('.film-sub')
    const [volume,skip,cc,hold]=root.querySelectorAll('button')
    const seek=root.querySelector('input')
    let done=false,held=false,shown=null,handle,last=performance.now()
    let captions=preference('captions')!=='false'
    board.inert=true
    hud.game.dataset.phase='cinema'
    hud.game.classList.add('recording')
    root.hidden=false
    this.director.film(id)
    skip.focus({preventScroll:true})
    seek.max=duration-.03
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
    const finish=()=>{
      if(done)return
      done=true
      cancelAnimationFrame(handle)
      voice?.stop()
      this.visibility=null
      this.clock=null
      root.hidden=true
      root.replaceChildren()
      board.inert=false
      hud.game.classList.remove('recording')
      this.director.sequence=null
      sound.pause(suspended())
      next()
    }
    const draw=()=>{
      const time=video.currentTime
      this.director.roll(time)
      caption()
    }
    const tick=now=>{
      handle=null
      if(done||video.paused)return
      const from=video.currentTime
      // A cold driver can take an entire caption to return a frame.
      // Advance on the same continuous rail, including the shutter flash,
      // rather than dropping the intervening props or the end of the film.
      const dt=Math.max(0,now-last)*.001*rate
      video.currentTime+=Math.min(dt,.25)
      if(id==='silenced' && from<6.5 && video.currentTime>6.5)video.currentTime=6.5
      video.continuous=true
      last=now
      if(id==='silenced'&&from<6.5&&video.currentTime>=6.5) sound.play('shot')
      if(video.currentTime>=duration) {
        video.currentTime=duration
        draw()
        return finish()
      }
      draw()
      handle=requestAnimationFrame(tick)
    }
    this.visibility=()=>{
      if (done) return
      cancelAnimationFrame(handle)
      last=performance.now()
      video.paused=held||suspended()
      sound.pause(video.paused)
      caption()
      if(!video.paused)handle=requestAnimationFrame(tick)
    }
    cc.setAttribute('aria-pressed',String(captions))
    cc.onclick=()=>{
      captions=!captions
      cc.setAttribute('aria-pressed',String(captions))
      preference('captions',String(captions))
      caption()
    }
    volume.onclick=()=>{
      video.muted=!video.muted
      this.mute(video.muted)
      showVolume()
      caption()
    }
    skip.onclick=finish
    hold.onclick=()=>{
      held=!held
      displayHold()
      if(held)seek.value=video.currentTime
      this.visibility()
    }
    seek.oninput=()=>{
      if(!held||done)return
      voice?.stop()
      video.continuous=false
      video.currentTime=seek.valueAsNumber
      draw()
    }
    showVolume()
    displayHold()
    draw()
    this.visibility()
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
