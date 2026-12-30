import * as T from 'three'

// Copy the referenced vertices once. A shorter index list alone can still
// make a driver transform the entire source buffer on every draw.
export function subset(src, indices) {
  const vertices = src.attributes.position.count
  const count = indices.length
  const used = new Uint32Array(vertices)
  const sourceAt = new Uint32Array(Math.min(count, vertices))
  let next = 0
  for (let i=0;i<count;i++) {
    const v = indices[i]
    if (!used[v]) {
      sourceAt[next] = v
      used[v] = ++next
    }
    indices[i] = used[v]-1
  }
  const copy = new T.BufferGeometry()
  for (const [name,attr] of Object.entries(src.attributes)) {
    const n = attr.itemSize
    const array = new attr.array.constructor(n*next)
    for (let i=0;i<next;i++) {
      const srcOffset = sourceAt[i]*n
      for (let j=0;j<n;j++) array[i*n+j] = attr.array[srcOffset+j]
    }
    copy.setAttribute(name,new T.BufferAttribute(array,n,attr.normalized))
  }
  copy.setIndex(new T.BufferAttribute(next<65535 ? new Uint16Array(indices) : indices,1))
  copy.userData.source = src.userData.source || src.uuid
  return copy
}
