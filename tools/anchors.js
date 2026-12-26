// A socket is an empty root node in the GLB's default scene. Appending
// one only changes the first JSON chunk. No transcoding, requantization
// or renumbering of any image, mesh, bone, animation or buffer view.
const magic = 0x46546c67
const json = 0x4e4f534a

export function pin(buffer, { name, translation, rotation }) {
  if (!/^(clue_[a-z_0-9]+|site_(magnet|acid|original))$/.test(name) ||
      translation.length !== 3 || rotation.length !== 4 ||
      ![...translation,...rotation].every(Number.isFinite) || Math.abs(Math.hypot(...rotation)-1) > .001) {
    throw Error('Invalid anchor')
  }
  const view = new DataView(buffer)
  const read = offset => view.getUint32(offset,true)
  if (buffer.byteLength < 20 || read(0) !== magic || read(4) !== 2 ||
      read(8) !== buffer.byteLength || read(16) !== json) throw Error('Invalid GLB')
  const end = 20 + read(12)
  if (end % 4 || end > buffer.byteLength) throw Error('Invalid GLB length')
  const source = new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,20,end-20))
  const doc = JSON.parse(source)
  const scene = doc.scenes?.[doc.scene ?? 0]
  if (!scene?.nodes?.length || !doc.nodes?.length) throw Error('Missing root nodes')
  const anchor = { name, translation, rotation, extras:{ pawnshopAnchor:1 } }
  let root
  // Repeated moves reuse our empty. A third-party marker may be rigged
  // or nested: keep all of its data and parent references intact.
  for (const [i,node] of doc.nodes.entries()) {
    if (node.name !== name) continue
    if (root === undefined && node.extras?.pawnshopAnchor === 1 && scene.nodes.includes(i) &&
        Object.keys(node).every(k=>['name','extras','translation','rotation'].includes(k))) {
      root = i
    } else node.name = 'previous_' + name + '_' + i
  }
  if (root === undefined) {
    root = doc.nodes.length
    scene.nodes.push(root)
  }
  doc.nodes[root] = anchor
  const bytes = new TextEncoder().encode(JSON.stringify(doc))
  const size = Math.ceil(bytes.length / 4) * 4
  const result = new Uint8Array(20 + size + buffer.byteLength - end)
  const header = new DataView(result.buffer)
  result.set(new Uint8Array(buffer,0,20))
  header.setUint32(8,result.byteLength,true)
  header.setUint32(12,size,true)
  result.fill(32,20,20+size)
  result.set(bytes,20)
  result.set(new Uint8Array(buffer,end),20+size)
  return result.buffer
}
