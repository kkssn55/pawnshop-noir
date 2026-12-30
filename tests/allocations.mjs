// Optional Playwright instrument. No getParameter/readPixels in the render
// loop. Totals are logical allocations requested minus explicit deletions,
// not process memory, driver residency or the maximum available on iPhone.
export function observeAllocations() {
  const events=[],unknown=new Set(),states=new WeakMap(),records=new WeakMap()
  const p=WebGL2RenderingContext.prototype
  const entry=gl=>{
    if(!states.has(gl))states.set(gl,{name:gl.canvas.id||'other',unit:gl.TEXTURE0,
      textures:new Map(),buffers:new Map(),indices:new WeakMap(),array:null,render:null})
    return states.get(gl)
  }
  const aliases=new Map()
  let serial=0
  // Track binding slots with small IDs rather than keeping the GL objects alive.
  function id(o){
    if(!o)return 0
    if(!records.has(o))records.set(o,++serial)
    return records.get(o)
  }
  const target=(gl,n)=>n>=gl.TEXTURE_CUBE_MAP_POSITIVE_X && n<=gl.TEXTURE_CUBE_MAP_NEGATIVE_Z
    ?gl.TEXTURE_CUBE_MAP:n
  function install(method,after) {
    const original=p[method]
    p[method]=function(...args){
      const result=original.apply(this,args)
      after(entry(this),this,...args)
      return result
    }
  }
  install('activeTexture',(s,g,u)=>{s.unit=u})
  install('bindTexture',(s,g,t,x)=>s.textures.set(s.unit+'/'+t,id(x)))
  install('bindRenderbuffer',(s,g,t,x)=>{s.render=id(x)})
  install('bindVertexArray',(s,g,a)=>{s.array=a})
  install('bindBuffer',(s,g,t,b)=>{
    if(t===g.ELEMENT_ARRAY_BUFFER && s.array)s.indices.set(s.array,id(b))
    else s.buffers.set(t,id(b))
  })
  function update(ctx,i,kind,size,description) {
    const prev=aliases.get(i)||0
    if(!i||!Number.isFinite(size)||size<0){unknown.add(kind+' '+description);return}
    if(!size)aliases.delete(i)
    else aliases.set(i,size)
    if(size===prev)return
    const game=window.pawnshop
    events.push({at:Math.round(performance.now()),stage:game?.session?.index??-1,
      phase:game?.session?.phase||'title',shot:game?.counter?.director?.name||'preload',ctx:ctx.name,
      id:i,kind,description,before:prev,bytes:size})
  }
  install('bufferData',(s,g,t,src,usage,offset=0,length=0)=>{
    const k=(t===g.ELEMENT_ARRAY_BUFFER && s.array)?s.indices.get(s.array):s.buffers.get(t)
    const step=src?.BYTES_PER_ELEMENT||1
    const bytes=typeof src==='number'?src:length?length*step:src?.byteLength-offset*step
    update(s,k,'buffer',bytes,t===g.ELEMENT_ARRAY_BUFFER?'index':'attributes')
  })
  // Byte sizes of formats seen on the two game contexts. A 24-bit depth
  // component counts as three logical bytes, without driver padding.
  const bytes={6408:4,6407:3,6406:1,6403:1,32856:4,32849:3,35907:4,35905:3,
    33321:1,33323:2,33325:2,33327:4,33326:4,33328:8,34842:8,34843:6,34836:16,
    34837:12,33189:2,33190:3,35056:4,36012:4,35898:4,36194:2,32854:2}
  function area(fmt,w,h){
    if([0x8e8c,0x8e8d,0x93b0,0x93d0].includes(fmt))
      return 16*Math.ceil(w/4)*Math.ceil(h/4)
    if(!bytes[fmt])unknown.add('format '+fmt)
    return w*h*bytes[fmt]
  }
  const texture=(s,g,t)=>s.textures.get(s.unit+'/'+target(g,t))
  for(const m of ['texStorage2D','texStorage3D'])install(m,(s,g,t,levels,fmt,w,h,depth=1)=>{
    let n=0
    for(let k=0;k<levels;k++)n+=area(fmt,Math.max(1,w>>k),Math.max(1,h>>k))*
      (t===g.TEXTURE_CUBE_MAP?6:t===g.TEXTURE_3D?Math.max(1,depth>>k):depth)
    update(s,texture(s,g,t),'texture',n,[w,h,depth,levels,fmt].join('/'))
  })
  // Fallback mutable allocations such as the 1x1 null texture.
  const faces=new Map()
  for(const m of ['texImage2D','compressedTexImage2D','texImage3D'])install(m,(s,g,t,level,fmt,...args)=>{
    const index=texture(s,g,t),image=args[2]
    let [w,h]=args
    if(m==='texImage2D'&&args.length===3){w=image.width;h=image.height}
    if(!faces.has(index))faces.set(index,new Map())
    const parts=faces.get(index)
    parts.set(t+'/'+level,area(fmt,w,h)*(m==='texImage3D'?args[2]:1))
    update(s,index,'texture',[...parts.values()].reduce((a,b)=>a+b,0),[w,h,fmt].join('/'))
  })
  const store=(s,fmt,w,h,n)=>update(s,s.render,'render',area(fmt,w,h)*Math.max(1,n),[w,h,n,fmt].join('/'))
  install('renderbufferStorage',(s,g,t,fmt,w,h)=>store(s,fmt,w,h,1))
  install('renderbufferStorageMultisample',(s,g,t,n,fmt,w,h)=>store(s,fmt,w,h,n))
  for(const [method,kind]of [['deleteTexture','texture'],['deleteRenderbuffer','render'],['deleteBuffer','buffer']])
    install(method,(s,g,obj)=>{
      const key=id(obj)
      if(key)update(s,key,kind,0,'deleted')
      if(kind==='texture')faces.delete(key)
    })
  const milestones=[]
  const mark=()=>{
    const game=window.pawnshop
    if(!game?.counter)return
    const {session,counter}=game
    const phase=session.phase
    const stamp=[session.index,counter.index,phase,counter.ready,!!counter.next?.warmedAt].join('/')
    if(milestones.at(-1)?.stamp!==stamp)milestones.push({stamp,at:Math.round(performance.now()),
      used:[...aliases.values()].reduce((a,b)=>a+b,0),events:events.length})
  }
  new MutationObserver(mark).observe(document,{attributes:true,attributeFilter:['data-phase','aria-busy'],subtree:true})
  window.allocationReport=()=>{mark();return {events,unknown:[...unknown],milestones}}
}
