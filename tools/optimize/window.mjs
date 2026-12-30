// The two defocused props formerly decoded 4096 px maps only to sample
// 1024 px ones. Pack the same 1024 px working size losslessly. Copy the
// compressed geometry byte for byte. The gallery always loads the master.
import { readFile,writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const sha=data=>createHash('sha256').update(data).digest('hex')
const pad=(data,value=0)=>Buffer.concat([data,Buffer.alloc((-data.length)&3,value)])
const root=new URL('../../',import.meta.url)
const report={}
for(const slot of ['hd_window_rain','hd_ashtray_cigar']){
  const s=await readFile(new URL('assets/models/'+slot+'.glb',root))
  const n=s.readUInt32LE(12)
  const doc=JSON.parse(s.toString('utf8',20,20+n))
  const values=doc.bufferViews.map(({byteOffset=0,byteLength})=>s.subarray(28+n+byteOffset,28+n+byteOffset+byteLength))
  const original=values.slice()
  const surfaces=new Set(doc.images.map(i=>i.bufferView))
  for(const image of doc.images) {
    const k=image.bufferView
    if(!Number.isInteger(k)||image.uri)throw Error('Expected embedded map')
    values[k]=await sharp(values[k]).resize(1024,1024,{fit:'inside',withoutEnlargement:true}).png({adaptiveFiltering:true}).toBuffer()
    image.mimeType='image/png'
  }
  let offset=0
  const chunks=values.map((value,i)=>{
    if(!surfaces.has(i)&&!original[i].equals(value))throw Error('Changed geometry')
    Object.assign(doc.bufferViews[i],{byteOffset:offset,byteLength:value.length})
    const bytes=pad(value)
    offset+=bytes.length
    return bytes
  })
  doc.buffers[0].byteLength=offset
  const header=Buffer.from(s.subarray(0,20)),bin=Buffer.from(s.subarray(20+n,28+n))
  const text=pad(Buffer.from(JSON.stringify(doc)),32)
  header.writeUInt32LE(28+text.length+offset,8)
  header.writeUInt32LE(text.length,12)
  bin.writeUInt32LE(offset,0)
  const output=Buffer.concat([header,text,bin,...chunks])
  await writeFile(new URL('assets/distance/'+slot+'.glb',root),output)
  report[slot]={master:sha(s),sha256:sha(output),bytes:output.length,geometry:values.filter((_,i)=>!surfaces.has(i)).map(sha)}
}
await writeFile(new URL('docs/distance.json',root),JSON.stringify(report,null,2)+'\n')
