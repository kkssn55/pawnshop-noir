// Measure the vertical section of a full-body Tripo scan at intake. Store
// one set of camera/skin marks for both the dense negative and the web LOD.
// Only a new, explicitly imported Vito receives these marks.
export function markVito(pos) {
  const lo = [Infinity,Infinity,Infinity], hi = [-Infinity,-Infinity,-Infinity]
  for (let i=0;i<pos.length;i+=3) for(let k=0;k<3;k++) {
    lo[k]=Math.min(lo[k],pos[i+k])
    hi[k]=Math.max(hi[k],pos[i+k])
  }
  const height=hi[1]-lo[1]
  if (!(height>.25 && height<3)) throw Error('Check the units and Y axis of hd_vito.glb')
  const n=160
  const rows=Array.from({length:n},()=>[[],[]])
  const step=Math.max(1,Math.floor(pos.length/3/140000))*3
  for (let i=0;i<pos.length;i+=step) {
    const row=Math.min(n-1,Math.floor(n*(pos[i+1]-lo[1])/height))
    rows[row][0].push(pos[i])
    rows[row][1].push(pos[i+2])
  }
  const slice=(level,span=2)=>{
    const region=rows.slice(Math.max(0,level-span),level+span+1)
    const marks=region.map(row=>row[0].length).reduce((x,y)=>x+y,0)
    if (!marks) return null
    const quantiles=axis=>{
      const coords=region.flatMap(row=>row[axis]).sort((a,b)=>a-b)
      return [.018,.982].map(f=>coords[Math.floor(f*marks)])
    }
    const [left,right]=quantiles(0)
    const [back,front]=quantiles(1)
    return {width:right-left, x:(left+right)/2, z:(back+front)/2, front}
  }
  const bins=(a,b)=>Array.from({length:b-a},(_,i)=>({...slice(a+i),level:a+i})).filter(r=>r.width)
  const arms=bins(86,126).sort((a,b)=>b.width-a.width)[0]
  const extended=arms.width>.63*height
  const shoulder=extended ? arms.level : 104
  const neck=bins(Math.max(110,shoulder+6),137).sort((a,b)=>a.width-b.width)[0]
  const face=slice(140,6)
  if (!neck || !face || !Number.isFinite(face.front)) throw Error('Missing collar or face profile')
  const level=t=>lo[1]+height*t/n
  const x=face.x, z=neck.z
  const eye=level(neck.level+(n-neck.level)*.41)
  const scale=Math.max(7.45,Math.min(12.7,1.88/(1-neck.level/n)))/height
  const mark={x,z,height:scale,crop:eye-2.08/scale,neck:level(neck.level),
    chin:level(neck.level+3),shoulder:level(shoulder),eyes:[eye,face.front],
    span:height,arms:extended ? Math.min(.163*height,Math.max(.088*height,neck.width*.83)) : 0}
  return JSON.parse(JSON.stringify(mark,(k,v)=>typeof v==='number' ? +v.toFixed(7) : v))
}
