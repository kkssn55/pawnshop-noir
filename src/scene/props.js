import * as T from 'three'

// The two diagonally laid tools are disconnected islands of the artist's
// Tripo kit. Select whole faces in the gaps between them, never a box crop
// through the metal. Keep the original UVs and tint the working handles.
export function probe(kit, parent, magnetic) {
  const mesh = kit?.children[0]
  if (!mesh?.name.startsWith('tripo_node_6bd6e316') || !mesh.geometry?.index) return null
  const source = mesh.geometry
  const points = source.attributes.position
  const selected = []
  const indices = source.index.array
  const [lo, hi] = magnetic ? [-.079,.089] : [.155,.239]
  for (let i=0; i<indices.length; i+=3) {
    const id = indices[i]
    const d = points.getX(id) + points.getZ(id)
    if (d > lo && d < hi) selected.push(id, indices[i+1], indices[i+2])
  }
  if (selected.length < 90) return null
  // Copy the vertices that the existing index stream actually references.
  // Preserve each corner (including split UVs), face order and winding.
  const geo = liftFaces(source,selected)
  const tip = new T.Vector3(...(magnetic ? [.2738,.045,-.252] : [.2806,.039,-.084]))
  const axis = new T.Vector3(-1,0,1).normalize()
  geo.translate(-tip.x,-tip.y,-tip.z)
  geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(axis, new T.Vector3(0,1,0)))
  geo.scale(1.45,magnetic ? 1.03 : 1.36,1.45)
  const material = mesh.material.clone()
  material.userData.sharedMaps = true
  material.emissive.setHex(magnetic ? 0x671f12 : 0x246628)
  material.metalness = .48
  const part = new T.Mesh(geo, material)
  part.name = magnetic ? 'Magnetic forceps' : 'Acid probe'
  parent.add(part)
  return part
}

// A gilt thumbwheel in the Tripo assay kit doubles as the boss's tokens.
// Its disconnected island has its own ridged lip and stamped circular face.
export function token(kit) {
  const mesh = kit?.children[0]
  if (!mesh?.name.startsWith('tripo_node_6bd6e316') || !mesh.geometry?.index) return null
  const source = mesh.geometry
  const p = source.attributes.position
  const a = source.index.array
  const chosen = []
  for (let i=0;i<a.length;i+=3) {
    const x = p.getX(a[i]), z = p.getZ(a[i])
    if (x+z<-.109 && x+z>-.23 && x-z>-.31 && x-z<-.196 &&
        x>=-.25 && x<=-.172 && z>0 && z<.08) chosen.push(a[i],a[i+1],a[i+2])
  }
  if (chosen.length < 60) return null
  const geo=liftFaces(source,chosen)
  geo.translate(.211,-.01,-.041)
  geo.scale(3.72,.381,3.72)
  const metal=mesh.material.clone()
  metal.userData.sharedMaps=true
  metal.metalness=.82
  metal.roughness=.64
  metal.color.set(0xffefb9)
  metal.customProgramCacheKey = () => 'mint'
  metal.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 stamp;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nstamp=position.xz;')
    shader.fragmentShader = 'varying vec2 stamp;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
      // A raised lozenge on the original milled face of the token.
      vec2 coin = stamp/.139;
      float r = length(coin);
      float crest = abs(coin.x)*1.51+abs(coin.y);
      float mark = 1.-smoothstep(.021,.092,min(abs(crest-.527),abs(crest-.327)));
      float laurel = 1.-smoothstep(.046,.091,abs(r-.641));
      float teeth = .5+.5*cos(atan(coin.y,coin.x+.0001)*48.);
      float rim = 1.-smoothstep(.016,.059,abs(r-.884));
      vec3 face = mix(outgoingLight,vec3(.93,.507,.143),.376);
      face *= .906+.215*coin.x-.621*mark-.44*laurel+.419*rim;
      face += vec3(.568,.426,.26)*(teeth*laurel+.44*rim+.83*mark*max(0.,coin.y+.32));
      outgoingLight = mix(face,outgoingLight,smoothstep(.711,1.02,r));
      #include <opaque_fragment>
    `)
  }
  const result=new T.Mesh(geo,metal)
  result.name=mesh.name+'_token'
  result.castShadow=result.receiveShadow=true
  return result
}

// The same faceted stone is a blue fake on the right and a red lot on
// the left. Only its optical finish changes. Clones share vertex buffers.
export function ruby(template) {
  const stone = template.clone()
  stone.traverse(node => {
    if (!node.isMesh) return
    const material = node.material = node.material.clone()
    material.userData.sharedMaps = true
    material.customProgramCacheKey = () => 'ruby'
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float facet = dot(diffuseColor.rgb,vec3(.51,1.43,1.23));
        diffuseColor.rgb = facet * vec3(.526,.005,.021);
      `)
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 viewGem = normalize(vViewPosition);
        vec3 cut = reflect(-viewGem,normal);
        float edge = pow(1.-clamp(dot(normal,viewGem),0.,1.),3.);
        float fire = pow(max(0.,dot(cut,normalize(vec3(-.12,.81,.46)))),13.);
        float lamp = pow(max(0.,dot(cut,normalize(vec3(.57,.62,.37)))),49.);
        outgoingLight = outgoingLight*.72 + vec3(.371,.024,.033)*edge +
          vec3(.714,.032,.063)*fire + vec3(1.41,1.23,.914)*lamp;
        #include <opaque_fragment>
      `)
    }
    material.roughness = .36
    material.metalness = .46
    material.emissive.set(0x240006)
  })
  return stone
}

export function consignment(mount, template) {
  const parcel = new T.Group()
  const first = ruby(template)
  const gems = [first, first.clone(), first.clone()]
  parcel.add(...gems)
  mount.add(parcel)
  return round => {
    gems.forEach((gem, i) => {
      gem.visible = i <= round
      const turn = round === 0 ? 0 : Math.PI*2*i/(round+1) + .3
      const radius = round === 0 ? 0 : round === 1 ? .222 : .276
      gem.position.set(radius*Math.cos(turn), .006, radius*Math.sin(turn))
      gem.rotation.y = .64 + i*1.47
      gem.scale.copy(template.scale).multiplyScalar(round === 0 ? 1.7 : 1.09)
    })
  }
}

// The paid receipt, currency and shop key come from two actual counter
// scans. Only the isolated faces of the paper and the middle hook travel.
// Keep the source id so a detached part can be traced back to its GLB.
export function liftFrom(scan, signature, keep) {
  const parent = scan?.children[0]
  const source = parent?.geometry
  if (!parent?.name.startsWith('tripo_node_'+signature) || !source?.index) return
  const p = source.attributes.position
  const accepted = new Uint8Array(p.count)
  for (let i=0;i<p.count;i++) accepted[i]=keep(p.getX(i),p.getY(i),p.getZ(i))
  const a = source.index.array
  const faces = []
  for (let i=0;i<a.length;i+=3) {
    if (accepted[a[i]] && accepted[a[i+1]] && accepted[a[i+2]]) faces.push(a[i],a[i+1],a[i+2])
  }
  if (faces.length<240) return
  const geo=liftFaces(source,faces)
  const mat=parent.material.clone()
  mat.userData.sharedMaps=true
  mat.side=T.DoubleSide
  return {geo,mat,name:parent.name}
}

export function liftFaces(source,faces) {
  const remap = new Map()
  const geo = new T.BufferGeometry()
  geo.setIndex(faces.map(i=>{
    if (!remap.has(i)) remap.set(i,remap.size)
    return remap.get(i)
  }))
  for (const [key,attr] of Object.entries(source.attributes)) {
    const n=attr.itemSize, values=new attr.array.constructor(remap.size*n)
    for (const [old,i] of remap) values.set(attr.array.subarray(old*n,(old+1)*n),i*n)
    geo.setAttribute(key, new T.BufferAttribute(values,n,attr.normalized))
  }
  geo.userData.source=source.userData.source || source.uuid
  return geo
}

export function latchKey(scan) {
  const part=liftFrom(scan,'06e95967',(x,y,z)=>
    Math.abs(x-.008)<.047 && Math.abs(y-.311)<.079 && z>.0097)
  if(!part) return
  const {geo,mat,name}=part
  geo.translate(-.008,-.311,-.0097)
  geo.scale(1,1,.492)
  geo.rotateX(-Math.PI/2)
  mat.metalness=.82
  mat.roughness=.48
  mat.emissive.setHex(0x39200c)
  mat.color.set(0xffdda3)
  const key=new T.Mesh(geo,mat)
  key.name=name+'_latch'
  key.castShadow=key.receiveShadow=true
  return key
}

// Fifteen fictional $100 notes. Flatten the bend in the scanned slip
// without erasing the uneven edges. One instanced draw for the whole bundle.
export function payment(scan) {
  const part=liftFrom(scan,'856431a2',(x,y,z)=>z>.133 && y<.091)
  if (!part) return
  const {geo,mat,name}=part
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i)
    const fold=.004*Math.sin((z-.305)*9.5)+.006*Math.abs(x+.225)
    pos.setXYZ(i,(x+.221+(z-.311)*.03)*.892,(y+z*.129-.08)*.235+fold,(Math.max(z,.174)-.337)*1.542)
  }
  geo.computeVertexNormals()
  mat.roughness=.99
  mat.metalness=0
  mat.customProgramCacheKey=()=>'repayment'
  mat.onBeforeCompile = shader=>{
    shader.vertexShader='varying vec2 note; varying float faceUp;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nnote=position.xz; faceUp=step(13.5,float(gl_InstanceID));')
    shader.fragmentShader='varying vec2 note; varying float faceUp;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 bill=abs(note)*vec2(7.07,3.927);
      float seal=length((bill-vec2(.0,.558))*vec2(1.,1.93));
      float tint=fract(sin(dot(floor(note*1524.),vec2(36.71,3.27)))*7193.);
      float filigree=.5+.5*sin(61.*bill.x+sin(171.*bill.y)*2.39);
      float diamond=abs(bill.y-.545)+bill.x*.246;
      float sealInk=1.-smoothstep(.007,.024,abs(diamond-.146));
      float border=1.-smoothstep(.007,.017,abs(max(bill.x,bill.y)-.784));
      float edge=max(bill.x,bill.y);
      float ink=(1.-smoothstep(.009,.023,abs(edge-.854)))+
        (1.-smoothstep(.018,.041,abs(seal-.438)));
      float print=1.-smoothstep(.67,.751,seal);
      float face=smoothstep(.712,.95,edge);
      vec3 paper=vec3(.74,.72,.563)*(.85+.24*diffuseColor.g+.071*tint);
      float dye=clamp(.69*print*filigree+.49*face+.94*ink+.91*border+.89*sealInk,.0,1.);
      diffuseColor.rgb=mix(paper,vec3(.064,.142,.119),dye*(1.-smoothstep(.916,.965,edge)));
      float band=1.-smoothstep(.29,.298,bill.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.616,.422,.231)*(.8+.23*tint),band);
      diffuseColor.rgb*=1.-.46*(1.-smoothstep(.002,.016,abs(bill.y-.244)));
      diffuseColor.rgb *= mix(vec3(.336,.413,.39),vec3(1.),faceUp);
    `)
  }
  const bundle=new T.InstancedMesh(geo,mat,15)
  bundle.name=name+'_payment'
  bundle.castShadow=bundle.receiveShadow=true
  const pose=new T.Object3D()
  for(let i=0;i<bundle.count;i++){
    pose.position.set(.007*Math.sin(i*7.34),i*.0052,.006*Math.sin(i*4.11))
    pose.rotation.y=.024*Math.cos(i*1.6)
    pose.updateMatrix()
    bundle.setMatrixAt(i,pose.matrix)
  }
  return bundle
}
