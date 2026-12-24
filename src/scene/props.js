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
  const geo = source.clone()
  geo.setIndex(selected)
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
  const geo=source.clone()
  geo.userData.source=source.uuid
  geo.setIndex(chosen)
  geo.translate(.211,-.01,-.041)
  geo.scale(3.72,.381,3.72)
  const metal=mesh.material.clone()
  metal.userData.sharedMaps=true
  metal.metalness=.82
  metal.roughness=.64
  metal.color.set(0xffe0a6)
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
