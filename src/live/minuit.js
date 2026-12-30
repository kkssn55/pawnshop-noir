import { painted, seeded } from '../scene/craft.js'

// Registered in the d5ab9f73 bottle's *unscaled* coordinates. The three
// channels are the face's gold, its enamel, and the back's gold. There
// is deliberately no three-point crest, pier number or serial in the
// artwork. Those are the projected clues, with their own exposure rules.
export function minuit() {
  return painted(1024,1024,c=>{
    c.fillStyle='#000'
    c.fillRect(0,0,1024,1024)
    c.translate(512,512)
    c.lineJoin='round'
    c.globalCompositeOperation='lighter'
    c.textAlign='center'
    c.textBaseline='middle'
    const brush=color=>{ c.strokeStyle=c.fillStyle=color }
    const rule=(d,t=4)=>{
      c.lineWidth=t
      c.stroke(new Path2D(d))
    }
    const type=(word,y,size,step)=>{
      c.font='bold '+size+'px serif'
      for(let i=0;i<word.length;i++)c.fillText(word[i],step*(i-(word.length-1)*.5),y,step)
    }
    const jewel=(x,y,r)=>{
      c.save()
      c.translate(x,y)
      c.scale(r,r)
      c.fill(new Path2D('M0 -1 L.61 0 0 1 -.61 0 Z'))
      c.restore()
    }
    const arc=(r,width)=>{
      c.lineWidth=width
      c.beginPath()
      c.arc(0,0,r,0,2*Math.PI)
      c.stroke()
    }
    const border='M0 -463 L252 -406 V-368 L366 -315 V312 L310 367 H259 V411 H96 L0 449 L-96 411 H-259 V367 H-310 L-366 312 V-315 L-252 -368 V-406 Z'
    brush('#00e800')
    c.fill(new Path2D(border))
    brush('#f00')
    rule(border,8)
    c.save()
    c.scale(.957,.961)
    rule(border,3)
    c.restore()
    for(let j=0;j<2;j++){
      c.save()
      c.scale(j?-1:1,1)
      rule('M339 -188 V153 M320 -156 V116 L292 144 M85 -392 L218 -366 V-332 L324 -284 V-212')
      rule('M82 -380 L197 -357 V-319 L305 -274 V-239 M266 -237 V-196 L295 -171',3)
      jewel(339,-181,23)
      jewel(339,169,19)
      for(let i=0;i<3;i++)rule('M'+(38+i*5)+' '+(376+i*8)+'h'+(174-i*14),3)
      c.restore()
    }
    for(let i=0;i<64;i++){
      if(Math.abs(Math.cos(i*Math.PI/32))<.81){
        c.fill(new Path2D('M-4 -245 H4 L0 '+(i%2?-267:-292)+' Z'))
      }
      c.rotate(Math.PI/32)
    }
    arc(229,6)
    arc(215,2.8)
    for(let i=0;i<48;i++){
      if(i%6===0)jewel(0,-218,12)
      c.rotate(Math.PI/24)
    }
    jewel(0,-389,26)
    jewel(0,382,16)
    type('PARFUM',-300,44,65)
    type('MINUIT',296,95,92)
    // The filed-down maker's five points should be almost gone, even
    // under a magnifier. Let the UV overprint stand out against the seal.
    brush('#450000')
    rule('M-133 64 L-163 -60 L-99 -14 L-83 -98 L-48 -24 L0 -127 L48 -24 L83 -98 L99 -14 L163 -60 L133 64 Z M-111 84 H111 M-79 102 H79',9)
    const random=seeded(27)
    c.save()
    c.beginPath()
    c.arc(0,0,177,0,Math.PI*2)
    c.clip()
    c.globalCompositeOperation='source-over'
    brush('#00b000')
    for(let i=0;i<68;i++)rule('M-190 '+(random()*340-141)+'l368 -'+(random()*42),.5+random()*4.1)
    c.restore()
    // The rear cartouche keeps the rubbing and ordinary batch number
    // inside a clear space. A dealer never prints a second numerical ID.
    brush('#00f')
    rule('M-323 -212 L-290 -245 H-118 M118 -245 H290 L323 -212 V212 L290 245 H-290 L-323 212 V-212',6)
    rule('M-306 -201 L-278 -229 H-118 M118 -229 H278 L306 -201 V201 L278 229 H-278 L-306 201 V-201',3)
    type('LOT',-237,56,60)
    for(const side of [-1,1])jewel(324*side,0,28)
  },false)
}
