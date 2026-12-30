import { seeded } from '../scene/craft.js'

// Fictional harbor scrip. One print plate for the original Tripo paper
// instances. Draw at fitting time, not while the camera crosses the till.
const ink='#193f3c', ivory='#ebdab0', sea='#38645a', rust='#823426'
const tau=Math.PI*2

function oval(c,x,y,rx,ry,fill,stroke,width=3) {
  c.beginPath()
  c.ellipse(x,y,rx,ry,0,0,tau)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}

function type(c,words,x,y,font,colour,width) {
  c.fillStyle=colour
  c.font=font
  c.fillText(words,x,y,width)
}

function medallion(c,x,rx) {
  c.save()
  c.translate(x,503)
  c.scale(rx/243,1)
  for(const [r,fill,stroke,d] of [[251,ivory,sea,5],[239,ink,ink,4],[175,ivory,ivory,3]]) {
    oval(c,0,0,r,r,fill,stroke,d)
  }
  c.lineWidth=2.8
  c.strokeStyle=ivory
  for(let i=0;i<58;i++) {
    c.rotate(tau/58)
    c.beginPath()
    c.ellipse(0,201,15,31,.37,0,tau)
    c.stroke()
  }
  c.restore()
}

// A lighthouse above the breakwater, set against the same rainy skyline
// as the shop. Use broad silhouettes that still read on the counter.
function harbor(c,x) {
  c.save()
  c.translate(x,504)
  oval(c,0,0,215,195,ivory,ink,6)
  c.clip()
  c.fillStyle=sea
  for(let y=-196;y<88;y+=8)c.fillRect(-215,y,430,3)
  oval(c,-78,-77,73,73,ivory)
  c.fillStyle=ink
  const quay=[77,48,116,91,109,44,103,73,49,32,77,120,81,34,31]
  for(let i=0;i<quay.length;i++){
    const left=i*30-225,h=quay[i]
    c.fillRect(left,92-h,30,h)
    c.fillStyle=ivory
    for(let j=0;j<(i*7)%4;j++)c.fillRect(left+8,102-h+j*18,7,9)
    c.fillStyle=ink
  }
  c.fill(new Path2D('M-205 95L-70 62 7 52 27-91 69-91 89 49 145 64 220 91ZM11-122L48-157 86-122ZM17-105H79V-85H17Z'))
  c.fillRect(25,-128,46,33)
  oval(c,48,-111,11,10,ivory)
  c.fillStyle=ivory
  c.fill(new Path2D('M45-86L34 38 13 42 30-86ZM14-111L-235-62-230-99Z'))
  for(let j=0;j<10;j++) {
    const y=98+j*10
    c.fillStyle=ink
    c.fillRect(-214,y,430,5)
    c.fillStyle=ivory
    c.fillRect(4+Math.sin(j*1.7)*32,y,59,6)
  }
  c.restore()
}

// The shop's diamond and cat, pressed into the binding strip at an angle.
function seal(c) {
  c.save()
  c.translate(931,804)
  c.rotate(-.22)
  c.globalCompositeOperation='multiply'
  c.globalAlpha=.86
  oval(c,0,0,111,111,null,'#a43329',8)
  oval(c,0,0,96,96,null,'#a43329',3)
  c.scale(2.22,2.22)
  c.translate(-40,-40)
  c.lineJoin=c.lineCap='round'
  c.lineWidth=2.4
  c.stroke(new Path2D('M40 2 5 36l35 41 35-41Z M18 40 14 13l15 10 M62 40l4-27-15 10 M14 42l7 14 19 10 19-10 7-14 M19 32 25 14l14 3 13-5 9 20 M40 58l-4 3m4-3 4 3 M4 50l21 4M7 58l18-1m51-7-21 4m18 4-18-1'))
  c.fillStyle='#a43329'
  c.fill(new Path2D('M23 44l12 4-5 4ZM57 44l-12 4 5 4ZM35 54h10l-5 5ZM20 28q20 7 40-2l2 8q-20 6-44 0ZM3 32q37 8 74 0-4 9-37 10Q7 40 3 32Z'))
  c.restore()
}

function band(c,h) {
  const tint=c.createLinearGradient(744,0,1298,0)
  for(const [stop,value]of [[0,'#180c0200'],[.14,'#180c02c0'],[.22,'#180c0250'],[.81,'#180c02b0'],[1,'#180c0200']]) {
    tint.addColorStop(stop,value)
  }
  c.fillStyle=tint
  c.fillRect(744,0,554,h)
  c.save()
  c.translate(1024,512)
  c.rotate(-Math.PI/2)
  const paper=c.createLinearGradient(0,-193,0,193)
  for(const [stop,value]of [[0,'#ffeabb'],[.04,'#e9c27e'],[.27,'#e3be83'],[.81,'#cba264'],[.986,'#e2bc7c'],[1,'#7c4d28']]) {
    paper.addColorStop(stop,value)
  }
  c.fillStyle=paper
  c.fillRect(-512,-193,1024,386)
  c.fillStyle='#6b422a'
  for(const y of [-168,-154,153,162])c.fillRect(-512,y,1024,4)
  type(c,'COUNTER   •   09',55,-99,'bold 41px serif','#624128',432)
  type(c,'1,500',42,12,'bold 159px serif','#422818',429)
  type(c,'1 5    ×    1 0 0',42,115,'bold 31px monospace','#624128',370)
  for(const x of [-236,327])c.fillRect(x,-126,2,252)
  c.restore()
  seal(c)
}

export function printScrip(c,w,h) {
  const random=seeded(1927)
  c.fillStyle=ivory
  c.fillRect(0,0,w,h)
  c.lineWidth=2
  c.strokeStyle='#8b9d7a'
  for(let y=0;y<h;y+=9) {
    c.beginPath()
    for(let x=0;x<=w;x+=8)c.lineTo(x,y+23*Math.sin(x*.027+y*.045)+34*Math.cos(x*.013-y*.021))
    c.stroke()
  }
  c.textAlign='center'
  c.textBaseline='middle'
  c.strokeStyle=c.fillStyle=ink
  for(const [n,d]of [[44,4],[59,9],[85,22],[107,3]]) {
    c.lineWidth=d
    c.strokeRect(n,n,w-2*n,h-2*n)
  }
  c.fillStyle=ivory
  for(const y of [82,h-87])for(let x=107;x<w-106;x+=21)c.fillRect(x,y,9,5)
  for(const x of [114,w-114])for(const y of [117,h-117]){
    oval(c,x,y,66,66,ink,ivory,6)
    type(c,'100',x,y+4,'bold 59px serif',ivory,121)
  }
  const l=452,r=w-l
  medallion(c,l,304)
  harbor(c,l)
  medallion(c,r,312)
  oval(c,r,503,212,168,ink,ivory,7)
  type(c,'100',r,522,'bold 195px serif',ivory,357)
  type(c,'H A R B O R',r,404,'bold 33px serif',ivory,203)
  for(const x of [l,r]){
    c.fillStyle=ivory
    c.fillRect(x-228,124,456,106)
    type(c,x===l?'NIGHT HARBOR':'ONE HUNDRED',x,181,'bold 60px serif',ink,443)
    type(c,x===l?'C  0 1 5 0 0  A':'N  7 0 1 0 9  P',x,823,'bold 52px monospace',rust,450)
    type(c,'H A R B O R   •   N O T E',x,884,'bold 29px serif',ink,422)
  }
  band(c,h)
  // Two broad folds under the ink and laid fibres fixed in paper space.
  for(const x of [597,1144,1798]) {
    const f=c.createLinearGradient(x-49,0,x+31,13)
    for(const [u,t]of [[0,'#45240600'],[.61,'#5d301622'],[.64,'#fff8dc36'],[1,'#fff7db00']])f.addColorStop(u,t)
    c.fillStyle=f
    c.fillRect(0,0,w,h)
  }
  const fibre=c.createLinearGradient(0,0,0,11)
  fibre.addColorStop(0,'#381d0945')
  fibre.addColorStop(.19,'#fff2c52d')
  fibre.addColorStop(1,'#d2934100')
  for(let y=0;y<h;y+=11) {
    c.save()
    c.translate(0,y)
    c.fillStyle=fibre
    c.fillRect(0,0,w,11)
    c.restore()
  }
  for(const tint of ['#43220142','#fff5df49']) {
    c.fillStyle=tint
    for(let i=0;i<6800;i++)c.fillRect(random()*w,random()*h,random()*4+1,random()*2.8+.5)
  }
}
