// The gap between two triangular surfaces is affine over their common
// projection. Check the vertices AND each projected edge crossing, at
// 101 slide positions. Uses the same GLBs, part selections and stage fit.
import * as T from 'three'
import assert from 'node:assert/strict'
import {readScan} from './scan-probes.mjs'
import {arrangeSlips} from '../../src/live/finish.js'
import {latchKey,payment} from '../../src/scene/props.js'
import {contact,moveKey,onWalnut,placeCash} from '../../src/live/ward.js'

const table=await readScan('hd_counter')
assert.ok(onWalnut(table))
table.position.set(0,-1.213,.48)
table.scale.set(7.6,1.8,9.5)
table.updateMatrixWorld()
const key=latchKey(await readScan('hd_key_board'))
const cash=payment(await readScan('hd_hand_closeup'))
const stamp=contact(key.geometry)
key.scale.setScalar(1.13)
arrangeSlips(cash)
placeCash(cash,true)
assert.equal(key.geometry.index.count,2454*3)
assert.equal(cash.geometry.index.count,10865*3)
assert.equal(cash.count,15)

function triangles(mesh,matrix,visit) {
  const {attributes:{position:pos},index}=mesh.geometry
  const p=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(matrix))
  for(let j=0;j<index.count;j+=3) visit(p[index.getX(j)],p[index.getX(j+1)],p[index.getX(j+2)])
}
const determinant=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
const extent=(a,b,c)=>({
  left:Math.min(a.x,b.x,c.x),right:Math.max(a.x,b.x,c.x),
  near:Math.min(a.z,b.z,c.z),far:Math.max(a.z,b.z,c.z)
})
const overlaps=(a,b)=>a.left<=b.right && a.right>=b.left && a.near<=b.far && a.far>=b.near
const desk=[]
triangles(table.children[0],table.children[0].matrixWorld,(a,b,c)=>{
  if(Math.max(a.y,b.y,c.y)<-.05)return
  const bounds=extent(a,b,c)
  if(!overlaps(bounds,{left:-.82,right:.55,near:.29,far:1.12}))return
  const area=determinant(a,b,c)
  if(!area)return
  if(area<0)[b,c]=[c,b]
  const D=Math.abs(area)
  const y=p=>a.y+((b.y-a.y)*determinant(a,p,c)+(c.y-a.y)*determinant(a,b,p))/D
  desk.push({...bounds,edges:[[a,b],[b,c],[c,a]],y})
})
function clip(points,[a,b]) {
  const inside=[]
  let s=points.at(-1),ds=determinant(a,b,s)
  for(const p of points) {
    const dp=determinant(a,b,p)
    if((dp<0)!==(ds<0))inside.push(s.clone().lerp(p,ds/(ds-dp)))
    if(dp>=0)inside.push(p)
    s=p
    ds=dp
  }
  return inside
}
function measure(mesh,matrix) {
  let min=Infinity,regions=0,points=0
  triangles(mesh,matrix,(a,b,c)=>{
    const bounds=extent(a,b,c)
    let covered=false
    for(const plane of desk) {
      if(!overlaps(plane,bounds))continue
      let overlap=[a,b,c]
      for(const edge of plane.edges) {
        overlap=clip(overlap,edge)
        if(!overlap.length)break
      }
      if(!overlap.length)continue
      covered=true
      regions++
      points+=overlap.length
      for(const p of overlap)min=Math.min(min,p.y-plane.y(p))
    }
    assert.ok(covered,'unsupported face')
  })
  return {min,regions,points}
}
console.log('prop,step,triangles,overlap_regions,witnesses,before_mm,after_mm')
const report=(mesh,step,label,previous,low)=>{
  const {min,regions,points}=low
  assert.ok(min>0,label+' intersection at '+step+': '+min)
  console.log([label,step,mesh.geometry.index.count/3,regions,points,
    ((min+previous)*1000).toFixed(6),(min*1000).toFixed(6)].join(','))
}
for(let i=0;i<=100;i++){
  moveKey(key,stamp,i/100)
  key.updateMatrix()
  const lower=measure(key,key.matrix)
  report(key,i,'key',.021-key.position.y,lower)
  assert.ok(lower.min<.0003)
}
cash.updateMatrix()
for(let i=cash.count-1;i>=0;i--) {
  const mat=new T.Matrix4()
  cash.getMatrixAt(i,mat)
  const lower=measure(cash,mat.premultiply(cash.matrix))
  report(cash,cash.count-1-i,'cash',.016-cash.position.y,lower)
  if(i===cash.count-1)assert.ok(lower.min<.0003)
}
