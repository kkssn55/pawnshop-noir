import { CompressedTexture, RGBA_ASTC_4x4_Format, RGBA_BPTC_Format } from 'three'
import { touchDevice } from '../device.js'

// Upload opaque PBR textures in a native block format where available.
// The image in each GLB is the artist's original file. The same embedded
// bytes work on ordinary RGBA-only WebGL, without a second download.
// No encoded video, separate atlas server or external worker on file://.
function supported(w,h) {
  return w===h && w>=512 && w<=4096 && (w & (w-1))===0
}
function blocks(fits) {
  let module
  self.onmessage=async ({data:job})=>{
    if(job.program) {
      module=WebAssembly.instantiate(job.program).then(x=>x.instance.exports)
      return
    }
    let bitmap,scratch
    try {
      let {pixels,width:w,height:h,blob}=job
      if(!pixels) {
        bitmap=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'})
        w=bitmap.width
        h=bitmap.height
        scratch=new OffscreenCanvas(w,h)
        const ctx=scratch.getContext('2d',{willReadFrequently:true})
        ctx.drawImage(bitmap,0,0)
        pixels=ctx.getImageData(0,0,w,h).data
        bitmap.close()
        bitmap=null
        scratch.width=scratch.height=0
      }
      if(!fits(w,h)) throw Error('ordinary upload')
      let nonzero=false
      for(let i=0;i<pixels.length;i+=1028) {
        if(pixels[i+3]!==255) throw Error('alpha')
        nonzero ||= !!(pixels[i]||pixels[i+1]||pixels[i+2])
      }
      if(!nonzero) throw Error('empty readback')
      const m=await module
      const source=Number(m.__heap_base)
      const target=source+pixels.byteLength
      const pages=Math.ceil((target+w*h-m.memory.buffer.byteLength)/65536)
      if(pages>0) m.memory.grow(pages)
      const heap=new Uint8Array(m.memory.buffer)
      heap.set(pixels,source)
      const levels=[]
      // Complete the mip chain in private before exposing the first level.
      for(let n=w;n>=1;n>>=1) {
        m.pack(target,source,n,n,Number(job.astc))
        const data=heap.slice(target,target+Math.max(16,n*n))
        levels.push({width:n,height:n,data})
        if(n>1)m.next(source,n,Number(job.colour))
      }
      self.postMessage(levels,levels.map(level=>level.data.buffer))
    } catch {
      self.postMessage(null)
    } finally {
      bitmap?.close()
      if(scratch) scratch.width=scratch.height=0
    }
  }
}

let format,source
const idle=[]
const waiting=[]
let working=0
let capacity=1

let encoder
export function selectFormat(renderer,program) {
  if(format!==undefined) return format
  format=0
  encoder=program
  if(typeof Worker==='undefined'|| !globalThis.WebAssembly?.validate(encoder)) return 0
  // CPU rasterizers may advertise BPTC but unpack a whole 4x4 block at
  // every filtered sample. They have no dedicated GPU memory to save.
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info')
  const device=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):''
  if(/llvmpipe|swiftshader|software|softpipe/i.test(device))return 0
  if(/apple/i.test(device)&&renderer.extensions.has('WEBGL_compressed_texture_astc'))format=RGBA_ASTC_4x4_Format
  else if(renderer.extensions.has('EXT_texture_compression_bptc'))format=RGBA_BPTC_Format
  else if(renderer.extensions.has('WEBGL_compressed_texture_astc'))format=RGBA_ASTC_4x4_Format
  capacity=touchDevice()?1:Math.min(2,Math.max(1,(navigator.hardwareConcurrency||2)-1))
  return format
}

async function borrow() {
  if(working>=capacity) await new Promise(resolve=>waiting.push(resolve))
  working++
  const worker=idle.pop()
  if(worker){clearTimeout(worker.idle);return worker}
  source??=URL.createObjectURL(new Blob(['('+blocks.toString()+')('+supported.toString()+')'],{type:'text/javascript'}))
  const task=new Worker(source)
  task.postMessage({program:encoder})
  return task
}

// One checked WebKit readback can run ahead of the current block job.
// Hand its ArrayBuffer to the worker before releasing the next one. Keep
// the bound independent of the number of texture requests and visitors.
let readback=Promise.resolve()
function schedulePixels(task) {
  const image=readback.then(task).catch(()=>null)
  let release
  readback=new Promise(next=>{release=next})
  return {image,release}
}

async function processImage(task,typed) {
  let w
  const next=typed?schedulePixels(task):null
  // The typed loader has already checked Safari's RGBA readback. Keep
  // that same texture when its dimensions require an ordinary upload.
  // Sending the array to the worker would detach the only copy. Wait for
  // this decision before borrowing a worker or decrementing its pool.
  if(next) {
    const ready=await next.image
    if(!ready || ready.isDataTexture) {
      next.release()
      return ready
    }
  }
  try {
    w=await borrow()
    const image=await (next?.image||task())
    if(!image)return null
    const levels=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('map timeout')),16000)
      w.onmessage=e=>{clearTimeout(timer);resolve(e.data)}
      w.onerror=w.onmessageerror=e=>{clearTimeout(timer);e.preventDefault?.();reject(Error('worker'))}
      w.postMessage({...image,astc:format===RGBA_ASTC_4x4_Format},image.pixels?[image.pixels.buffer]:[])
      next?.release()
    })
    if(!levels) return null
    w.onmessage=w.onerror=w.onmessageerror=null
    const spare=w
    spare.idle=setTimeout(()=>{
      const index=idle.indexOf(spare)
      if(index>=0){idle.splice(index,1);spare.terminate()}
    },1200)
    idle.push(w)
    w=null
    const texture=new CompressedTexture(levels,levels[0].width,levels[0].height,format)
    texture.needsUpdate=true
    return texture
  } catch { return null }
  finally {
    next?.release()
    w?.terminate()
    working--
    waiting.shift()?.()
  }
}

export function blockLoader(parser,index,typed,decode) {
  if(!format) return null
  const json=parser.json
  if(!json.materials?.every(m=>!m.alphaMode || m.alphaMode==='OPAQUE'))return null
  if(json.nodes?.length!==1||!/^tripo_node_/.test(json.nodes[0].name))return null
  const colour=json.materials.some(m=>m.pbrMetallicRoughness?.baseColorTexture?.index===index)
  return {
    load(url,done,progress,fail) {
      const rgba=typed || !globalThis.OffscreenCanvas || !globalThis.createImageBitmap
      const encode=async()=>{
        // Safari's known black ImageBitmap case always passes through the
        // same checked 8-bit RGBA path as its uncompressed texture.
        if(rgba) {
          const map=await decode(url,Infinity)
          const {width,height,data}=map.image
          if(!supported(width,height))return map
          return {pixels:data,width,height,colour}
        }
        const blob=await (await fetch(url)).blob()
        return {blob,colour}
      }
      processImage(encode,rgba).then(image=>image||decode(url,Infinity)).then(done,fail)
    }
  }
}
