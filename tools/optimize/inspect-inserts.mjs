// Follow every in-game extraction from the shared prop scans. Use the
// production cuts on the artist export and the delivery. No pixels rebaked.
import assert from 'node:assert/strict'
import * as T from 'three'
import {stat} from 'node:fs/promises'
import {join} from 'node:path'
import {calibrate} from '../../src/scene/tripo.js'
import {fitCollector} from '../../src/scene/wardrobe.js'
import {latchKey,payment,probe} from '../../src/scene/props.js'
import {readScan} from './scan-probes.mjs'

const {ORIGINAL}=process.env
if(!ORIGINAL)throw Error('Set ORIGINAL to the folder of source GLBs named by slot')
async function fedora(stock) {
  const scan=await readScan('vito')
  const fit=calibrate(scan,'vito',true)
  const root=new T.Group()
  root.name='vito'
  root.userData.portrait=fit.portrait
  root.add(scan)
  return fitCollector(root,stock)
}

const routes=[
  ['자석','hd_loupe_tools',g=>probe(g,new T.Group(),true),21550],
  ['산성 시약','hd_loupe_tools',g=>probe(g,new T.Group(),false),12690],
  ['열쇠','hd_key_board',latchKey],
  ['지폐 한 장','hd_hand_closeup',payment,10865],
  ['비토의 중절모','hd_coat_rack',fedora,23539]
]
async function sample(slot,cut,dir) {
  const source=await readScan(slot,dir)
  const n=source.children[0].geometry.index.count/3
  const obj=await cut(source)
  assert.ok(obj,slot)
  const g=obj.geometry
  const sizes=source.userData.atlases
  assert.ok(g.attributes.normal && g.attributes.uv)
  return {
    data:[n,g.index.count/3,g.attributes.position.count,sizes.join(' / '),(await stat(join(dir,slot+'.glb'))).size],
    copies:obj.isInstancedMesh?obj.count:1
  }
}
console.log('\uFEFF근접 부위,출처,원본 전체 삼각형,원본 부위 삼각형,원본 참조 정점,원본 맵,원본 바이트,변경 전 전체 삼각형,변경 전 부위 삼각형,변경 전 참조 정점,변경 전 맵,변경 전 바이트,변경 후 전체 삼각형,변경 후 부위 삼각형,변경 후 참조 정점,변경 후 맵,변경 후 바이트,인스턴스')
for(const [name,slot,cut,count]of routes) {
  const original=await sample(slot,cut,ORIGINAL)
  const game=await sample(slot,cut,'assets/models/')
  const old=slot==='hd_coat_rack'?await sample(slot,cut,'assets/distance/'):game
  if(count)assert.equal(game.data[1],count)
  assert.deepEqual(original.data.slice(0,4),game.data.slice(0,4))
  assert.equal(original.copies,game.copies)
  console.log([name,slot+'.glb',...original.data,...old.data,...game.data,game.copies].join(','))
}
