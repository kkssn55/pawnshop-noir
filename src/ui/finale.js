import { $ } from './markup.js'
import { icon } from './icons.js'
import { preference } from './display.js'
import dialogue from '../subtitles.json'

// The call and two new conclusions use the same GL context and real shop
// as inspection. A slow set may join the shot; input never waits for it.
export class FinalAct {
  constructor(cinema,hud,sound,project) {
    Object.assign(this,{cinema,hud,sound,project})
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)')
  }

  // Fetch only the current act's inexpensive plates. Do not block input
  // or prime the other actors, the 3D gallery, or any video on startup.
  prepare(ids) {
    this.plates=ids.map(id=>{
      const image=new Image()
      image.decoding='async'
      image.fetchPriority='low'
      image.src=`./assets/night-${id}.webp`
      return image
    })
  }

  react(id) {
    const take=this.telephone
    if (!take?.shots) return
    take.shots.betrayed=['bribe','betray','shut','walk','quiet'].includes(id)
    take.decision=performance.now()
  }

  ring(id='phone') {
    this.closeLine()
    const root=$('wire')
    root.dataset.scene=id
    root.hidden=false
    const shot=this.telephone=this.project(id)
    const start=performance.now()
    let bell=start
    let live=false
    const draw=now=>{
      if (this.telephone!==shot) return
      this.frame=requestAnimationFrame(draw)
      if (document.hidden) return
      if (this.hud.game.dataset.phase==='midnight' && now-bell>4650) {
        this.sound.play('phone')
        bell=now
      }
      const still=this.reduced.matches || shot.counter.economy
      if (!live || still && shot.count>0 && (!shot.decision || shot.responded)) return
      if (shot.decision) {
        const t=Math.max(0,(now-shot.decision)/1000)
        shot.shots.beat=still ? 1 : Math.min(1,t*2.6)**2*(1-.68*Math.min(1,Math.max(0,t-.8)))
      }
      try {
        const time=shot.decision ? 1+Math.min(12,(shot.decision-start)/1000)+(now-shot.decision)/1000 : Math.min(13,1+(now-start)/1000)
        if (shot.draw(Math.min(time,14.5),this.reduced.matches)) {
          root.dataset.ready=''
          if (shot.decision) shot.responded=true
        }
      } catch {
        live=false
        delete root.dataset.ready
        shot.close()
      }
    }
    shot.ready.then(ok=>{
      if (ok && this.telephone===shot) {
        shot.attach(root.querySelector('i'))
        live=true
      }
    }).catch(()=>shot.close())
    this.frame=requestAnimationFrame(draw)
  }

  closeLine() {
    if (!this.telephone) return
    cancelAnimationFrame(this.frame)
    this.telephone.close()
    this.telephone=null
    $('wire').hidden=true
    delete $('wire').dataset.scene
    delete $('wire').dataset.ready
  }

  play(id,next) {
    if (this.cinema.active) return
    if (id!=='arrested' && id!=='silenced') return this.cinema.play(id,next)
    const {cinema,hud,sound} = this, {root} = cinema
    const {pick:l,translate:t} = hud
    const silent=id==='silenced'
    const projection=this.project(id)
    let done=false, live=false, elapsed=0, previous, frame, playing=false, cut=false
    let captions=preference('captions')!=='false'
    const cues=dialogue[id]
    root.dataset.film=id
    root.dataset.mode='3d'
    root.dataset.state='playing'
    hud.game.dataset.phase='cinema'
    root.setAttribute('aria-label',l('결말','Epilogue'))
    root.hidden=false
    $('board').inert=true
    root.innerHTML=`<div class="final-plate ${id}"></div><div class="shutter"></div><div class="film-sub"></div>
      <button data-action="film-sound"></button>
      <button data-action="skip-film">${l('건너뛰기','Skip')}${icon('skip')}</button>
      <button data-action="captions" aria-label="${l('자막','Captions')}">CC</button>`
    const sub=root.querySelector('.film-sub')
    const blind=root.querySelector('.shutter')
    const [volume,skip,cc]=root.querySelectorAll('button')
    function controls() {
      volume.innerHTML=icon(sound.muted ? 'mute':'sound')+(sound.muted ? l('소리 꺼짐','Sound off'):l('소리 켜짐','Sound on'))
      volume.setAttribute('aria-pressed',String(!sound.muted))
      cc.setAttribute('aria-pressed',String(captions))
    }
    controls()
    volume.onclick=()=>{
      cinema.mute(!sound.muted)
      controls()
    }
    cc.onclick=()=>{
      captions=!captions
      preference('captions',String(captions))
      controls()
    }
    const stop=()=>{
      if (done) return
      done=true
      cancelAnimationFrame(frame)
      root.dataset.state='leaving'
      projection.close()
      cinema.visibility=null
      setTimeout(()=>{
        root.hidden=true
        root.replaceChildren()
        for (const name of ['film','projected','mode','state']) delete root.dataset[name]
        $('board').inert=false
        next()
        $('ending').querySelector('button')?.focus({preventScroll:true})
      },this.reduced.matches ? 0:340)
    }
    skip.onclick=stop
    skip.focus({preventScroll:true})
    cinema.visibility=()=>{
      previous=undefined
      sound.pause(document.hidden)
    }
    const draw=now=>{
      if (done) return
      frame=requestAnimationFrame(draw)
      if (!document.hidden) elapsed+=(now-(previous??now))/1000
      previous=now
      if (document.hidden) return
      if (!playing) {
        playing=true
        sound.play(silent?'clank':'knock')
      }
      if (!cut && elapsed>=(silent ? 6.42:2.78)) {
        cut=true
        sound.play(silent?'shot':'siren')
      }
      if (elapsed>8.25) return stop()
      const cue=cues.find(c=>elapsed>=c.in && elapsed<c.out)
      const msg=captions && cue ? t(cue):''
      if (sub.textContent!==msg) sub.textContent=msg
      if (silent) {
        blind.style.transform=`scaleY(${this.reduced.matches ? Number(elapsed>6.32) : Math.max(0,Math.min(1,(elapsed-5.63)/.7))})`
        if (elapsed>6.34) return
      }
      if (live) {
        try {
          if (projection.draw(elapsed,this.reduced.matches)) root.dataset.projected=''
        } catch {
          projection.close()
          delete root.dataset.projected
          live=false
        }
      }
    }
    projection.ready.then(ok=>{
      if (ok && !done) {
        projection.attach(blind)
        live=true
      }
    }).catch(()=>projection.close())
    frame=requestAnimationFrame(draw)
  }
}
