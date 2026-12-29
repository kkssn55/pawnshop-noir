import { models } from './inputs.js'

const controls=[
  ['size','크기','Size',60,150,100,'%'],
  ['yaw','좌우 회전','Yaw',-180,180,0,'°'],
  ['pitch','상하 회전','Pitch',-180,180,0,'°'],
  ['roll','기울기','Roll',-180,180,0,'°'],
  ['x','좌우','X',-360,360,0,''],
  ['y','높이','Y',-300,300,0,''],
  ['z','앞뒤','Z',-360,360,0,'']
]

// Use the same model coordinates for every take, including the two
// independent subjects that meet over the receipt.
export function frameControls(local,poses,redraw) {
  const select=document.querySelector('#subject')
  const list=document.querySelector('#marks')
  const fields=new Map()
  let shot=''
  function update() {
    for(const [key,{range,out,start,unit}] of fields) {
      range.value=poses[select.value]?.[key]??start
      out.textContent=range.value+unit
    }
  }
  for(const [key,ko,en,min,max,start,unit] of controls) {
    const label=document.createElement('label')
    const range=document.createElement('input')
    const out=document.createElement('output')
    range.type='range'
    range.className='need-idle'
    range.min=min
    range.max=max
    range.dataset.axis=key
    fields.set(key,{range,out,start,unit})
    range.oninput=()=>{
      const mark=poses[select.value]??={}
      mark[key]=+range.value
      out.textContent=range.value+unit
      redraw()
    }
    label.append(local(ko,en),range,out)
    list.append(label)
  }
  select.onchange=update
  document.querySelector('#clear').onclick=()=>{
    delete poses[select.value]
    update()
    redraw()
  }
  return name=>{
    if(name===shot)return
    shot=name
    select.replaceChildren()
    for (const [slot,ko,en,shots] of Object.values(models)) {
      if(shots.includes(name)) select.add(new Option(local(ko,en),slot))
    }
    if(name==='ticket') select.value='hd_receipt_paw'
    update()
  }
}
