import { observeDelivery } from '../scene/delivery.js'
import { $ } from './markup.js'

// The seal is shown only while opening the shop. The button becomes active
// after all material programs, the first visitor and lot and their maps are resident.
export class Arrival {
  constructor(hud) {
    this.hud=hud
    this.badge=$('preparing')
    this.label=$('preparing-text')
  }
  begin(index) {
    this.unwatch?.()
    const sizes=new Map()
    this.received=0
    this.streaming=false
    this.unwatch=observeDelivery((key,bytes,partial)=>{
      this.received+=bytes-(sizes.get(key)||0)
      sizes.set(key,bytes)
      if (partial && this.mode) {
        this.streaming=true
        this.translate()
      }
    })
    this.index=index
    this.hud.loading(true)
    this.mode=true
    this.progress(0,28,'')
    this.badge.hidden=false
    this.hud.game.toggleAttribute('data-warming',index===0)
  }
  progress=(done,total,step)=>{
    this.done=done
    this.total=total
    this.step=step
    this.translate()
  }
  translate() {
    const l=this.hud.pick
    const button=this.hud.opening.querySelector('[data-action=start]')
    if(button) button.disabled=!!this.mode
    const label=this.step==='upload'?l('감정대 준비 중','Setting the counter'):
      this.step==='shaders'?l('조명을 켜는 중','Focusing the lamp'):
      this.streaming && this.done<this.total
        ? l('원본 수신 중','Loading HD')+'  ·  '+(this.received/1e6).toFixed(1)+' MB'
        : l('영업 준비 중','Opening the shop')+'  ·  '+this.done+' / '+this.total
    this.label.textContent=label
    const loaded=(this.step==='upload'?98:this.step==='shaders'?94:this.done/this.total*88)+'%'
    this.badge.style.setProperty('--loaded',loaded)
    if(button){
      button.dataset.progress=label
      button.style.setProperty('--loaded',loaded)
    }
    for(const n of this.hud.opening.querySelectorAll('.vault-open,.listen'))n.disabled=!!this.mode
  }
  clear() {
    this.unwatch?.()
    this.unwatch=null
    this.mode=false
    this.hud.loading(false)
    this.badge.hidden=true
    this.hud.game.removeAttribute('data-warming')
    const button=this.hud.opening.querySelector('[data-action=start]')
    if (button) {
      button.disabled=false
      delete button.dataset.progress
      button.style.removeProperty('--loaded')
    }
    for(const n of this.hud.opening.querySelectorAll('.vault-open,.listen'))n.disabled=false
  }
}
