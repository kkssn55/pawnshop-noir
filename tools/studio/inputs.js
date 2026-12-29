// Local binary zip reader. Read just the active GLB, even in a 900 MB ZIP.
import config from '../retake-slots.json' with {type:'json'}
export const models=config.models
const table=Array.from({length:256},(_,i)=>{
  for(let b=0;b<8;b++) i=i&1?0xedb88320^(i>>>1):i>>>1
  return i>>>0
})
function crc32(buffer){
  let c=-1
  const bytes=new Uint8Array(buffer)
  for(let i=0;i<bytes.length;i++) c=table[(c^bytes[i])&255]^(c>>>8)
  return (c^-1)>>>0
}
export async function importFiles(input){
  const files=Array.from(input),found={}
  const add=(name,read)=>{
    if(found[name])throw Error('Duplicate · '+name)
    found[name]=read
  }
  if(files.length===1 && /\.zip$/i.test(files[0].name)){
    const file=files[0]
    const bytes=async(start,count)=>new DataView(await file.slice(start,start+count).arrayBuffer())
    const end=await bytes(Math.max(0,file.size-65557),65557)
    let j=end.byteLength-22
    while(j>=0&&(end.getUint32(j,true)!==0x06054b50 || j+22+end.getUint16(j+20,true)!==end.byteLength))--j
    if(j<0) throw Error('Incomplete ZIP')
    const offset=end.getUint32(j+16,true),len=end.getUint32(j+12,true)
    if(len>16*1024*1024||offset+len>file.size) throw Error('Check ZIP directory')
    const index=await bytes(offset,len)
    for(let p=0;p<len;){
      if(index.getUint32(p,true)!==0x02014b50)throw Error('Invalid ZIP directory')
      const flag=index.getUint16(p+8,true), method=index.getUint16(p+10,true)
      const crc=index.getUint32(p+16,true),packed=index.getUint32(p+20,true),count=index.getUint32(p+24,true)
      const n=index.getUint16(p+28,true),extra=index.getUint16(p+30,true),notes=index.getUint16(p+32,true)
      const start=index.getUint32(p+42,true)
      const path=new TextDecoder().decode(new Uint8Array(index.buffer,p+46,n)).replaceAll('\\','/').split('/')
      const name=path.at(-1)
      p+=46+n+extra+notes
      if(!Object.hasOwn(models,name)||path.includes('__MACOSX'))continue
      if(path.includes('..')||flag&1||![0,8].includes(method)||!count||count>1073741824||packed>1073741824)
        throw Error('Unsupported ZIP entry · '+name)
      add(name,async()=>{
        const header=await bytes(start,30)
        if(header.getUint32(0,true)!==0x04034b50)throw Error(name+' · ZIP entry')
        const base=start+30+header.getUint16(26,true)+header.getUint16(28,true)
        if(base+packed>offset)throw Error(name+' · ZIP length')
        const data=file.slice(base,base+packed)
        let raw
        if(!method)raw=await data.arrayBuffer()
        else{
          const stream=data.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
          const block=new Uint8Array(count)
          let cursor=0
          for(;;) {
            const {value,done}=await stream.read()
            if(done)break
            if(cursor+value.length>count)throw Error(name+' · Invalid length')
            block.set(value,cursor)
            cursor+=value.length
          }
          if(cursor!==count)throw Error(name+' · Truncated')
          raw=block.buffer
        }
        if(raw.byteLength!==count||crc32(raw)!==crc)throw Error('CRC · '+name)
        return raw
      })
    }
  }else for(const f of files) if(Object.hasOwn(models,f.name))add(f.name,()=>f.arrayBuffer())
  const missing=Object.keys(models).filter(n=>!found[n])
  if(missing.length)throw Error('Missing · '+missing.join(', '))
  return found
}
async function rgb({pixels,size,i,preserveAlpha}) {
  let encoded=''
  for(let j=0;j<pixels.length;j+=24576)encoded+=btoa(String.fromCharCode(...pixels.subarray(j,j+24576)))
  const source=new Image()
  source.src='data:image/'+(pixels[0]===137?'png':'jpeg')+';base64,'+encoded
  await source.decode()
  const k=Math.min(1,size/Math.max(source.width,source.height))
  if(k===1) return {data:pixels,width:source.width}
  const canvas=document.createElement('canvas')
  canvas.width=Math.round(k*source.width)
  canvas.height=Math.round(k*source.height)
  const c=canvas.getContext('2d')
  c.imageSmoothingQuality='high'
  c.drawImage(source,0,0,canvas.width,canvas.height)
  const url=canvas.toDataURL(preserveAlpha?'image/png':'image/jpeg',i===0?.957:.985)
  const bytes=Uint8Array.from(atob(url.split(',')[1]),t=>t.charCodeAt(0))
  const width=canvas.width
  canvas.width=canvas.height=1
  return {data:bytes,width}
}
export function workerRun(script,detail,data){
  return new Promise((ok,fail)=>{
    const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'})), worker=new Worker(url)
    const end=()=>{worker.terminate(); URL.revokeObjectURL(url)}
    worker.onmessage=async event=>{
      const r=event.data
      if(r.pixels){
        try{
          const result=await rgb(r)
          worker.postMessage({decoded:true,result},[result.data.buffer])
        }catch(e){worker.postMessage({decoded:true,error:e.message})}
        return
      }
      if(r.detail){detail(r.detail);return}
      end()
      if(r.error)fail(Error(r.error))
      else ok(r)
    }
    worker.onerror=e=>{end();fail(Error(e.message||'Worker unavailable'))}
    data.mainPixels = navigator.vendor?.startsWith('Apple') || !globalThis.OffscreenCanvas
    worker.postMessage(data,[data.raw])
  })
}

// A full-resolution take needs the same shoulder marks as its gameplay
// proxy. Replace JSON only. Copy the artist's BIN (including maps) verbatim.
export function markNegative(bytes, marks) {
  if (!marks) return new Uint8Array(bytes)
  const oldLen = new DataView(bytes).getUint32(12,true)
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,oldLen)))
  const node = header.nodes.find(n=>n.mesh!==undefined)
  node.extras = {...node.extras,noirVito:marks}
  const encoded = new TextEncoder().encode(JSON.stringify(header))
  const size = Math.ceil(encoded.length/4)*4
  const result = new Uint8Array(bytes.byteLength-oldLen+size)
  result.set(new Uint8Array(bytes,0,20))
  const view = new DataView(result.buffer)
  view.setUint32(8,result.length,true)
  view.setUint32(12,size,true)
  result.set(encoded,20)
  result.fill(32,20+encoded.length,20+size)
  result.set(new Uint8Array(bytes,20+oldLen),20+size)
  return result
}

export async function sha256(bytes){
  const array = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  return Array.from(array,x=>x.toString(16).padStart(2,'0')).join('')
}
