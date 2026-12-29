import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { zipSync } from '../node_modules/three/examples/jsm/libs/fflate.module.js'
import { importFiles, markNegative, models } from '../tools/studio/inputs.js'
import footage from '../src/direction/footage.json' with {type:'json'}

const entries = Object.fromEntries(Object.keys(models).map((name, i) =>
  ['scans/'+name, new Uint8Array([1, 2, 3, i])]))
const makeZip = (files, level=6) =>
  new File([zipSync(files,{level})],'pawnshop-tripo-5.zip')

test('five slots cover the intended nine takes and share a six-second receipt take',()=>{
  const names = Object.values(models).flatMap(row=>row[3])
  const cuts = [...new Set(names)]
  assert.equal(Object.keys(models).length,5)
  assert.equal(models['hd_vito.glb'][0],'vito')
  assert.deepEqual(cuts.sort(), ['cash','confession','dawn','receiver','safe','telephone','threat','ticket','vito'])
  assert.equal(names.filter(n=>n==='ticket').length,2)
  assert.equal(footage.ticket,6)
  assert.equal(cuts.reduce((sum,id)=>sum+24*footage[id],0),1296)
})

test('stored, compressed and loose GLBs read identical bytes and ignore archive extras',async()=>{
  const files={...entries,'__MACOSX/hd_safe.glb':new Uint8Array(2),'README.txt':new Uint8Array()}
  const loose=Object.entries(entries).map(([path,bytes])=>new File([bytes],path.split('/')[1]))
  for(const batch of [[makeZip(files,0)],[makeZip(files)],loose]){
    const media=await importFiles(batch)
    assert.equal(Object.keys(media).length,5)
    for(const [path,data] of Object.entries(entries)){
      const read=media[path.split('/')[1]]
      const bytes=await read()
      assert.deepEqual(new Uint8Array(bytes),data)
      assert.notEqual(await read(),bytes)
    }
  }
})

test('reject incomplete, ambiguous or corrupt GLBs before shooting',async()=>{
  for(const other of ['duplicate/hd_safe.glb','../hd_safe.glb']){
    await assert.rejects(importFiles([makeZip({...entries,[other]:new Uint8Array(2)})]), /Duplicate|Unsupported/)
  }
  await assert.rejects(importFiles([makeZip({})]),/Missing/)
  const zip=makeZip(entries,0)
  const altered=new Uint8Array(await zip.arrayBuffer())
  altered[30+Object.keys(entries)[0].length]^=1
  const media=await importFiles([new File([altered],'bad.zip')])
  await assert.rejects(media['hd_vito.glb'](),/CRC/)
})

test('studio embeds the film rig without transcoding the source BIN or overwriting the GLB',async()=>{
  const src=await readFile('assets/models/vito.glb')
  const input=Uint8Array.from(src)
  const marks={height:12,crop:.725,eyes:[.9,.13]}
  const result=Buffer.from(markNegative(input.buffer,marks))
  assert.equal(result.readUInt32LE(8),result.byteLength)
  const end=20+result.readUInt32LE(12)
  assert.equal(end%4,0)
  const json=JSON.parse(result.subarray(20,end))
  assert.deepEqual(json.nodes.find(n=>n.mesh!==undefined).extras.noirVito,marks)
  assert.ok(src.subarray(20+src.readUInt32LE(12)).equals(result.subarray(end)))
  assert.ok(src.equals(input))
  assert.ok(src.equals(markNegative(input.buffer,null)))
})
