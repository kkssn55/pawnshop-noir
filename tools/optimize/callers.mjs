// The December full-body scans share a one-unit Y axis, but different origins.
// This error metric is valid for these two Tripo exports only. Use a copy for
// the simplifier so that even the vertices on the collar keep their coordinates.
import sharp from 'sharp'
import { MeshoptSimplifier } from 'meshoptimizer'

export const callers = {
  luca: { file: 'hd_gangster_cat.glb', node: 'ae1643f9', triangles: 4990778 },
  mara: { file: 'hd_black_cat_female.glb', node: '3093bbc3', triangles: 4995940 }
}

export function portraitMetric(pos, gain) {
  const metric = pos.slice()
  for (let i = 0; i < pos.length/3; i++) {
    const y = pos[3*i + 1]
    // Smoothly increase the cost of collapsing a face or hat triangle.
    // Integrate the same smoothstep in Y to keep local scales comparable.
    const t = Math.max(0, Math.min(1, (y - .625) / .182))
    const scale = 1 + gain * t*t*(3 - 2*t)
    metric[3*i] *= scale
    metric[3*i + 1] += gain * (y >= .807 ? y - .716 : .182 * t*t*t * (1 - .5*t))
    metric[3*i + 2] *= scale
  }
  return metric
}

export async function reduceCaller(slot, scan) {
  const { name, pos, uv, normal, indices } = scan
  const { file, node, triangles } = callers[slot]
  const count = pos.length / 3
  if (!name.startsWith('tripo_node_' + node) || indices.length !== triangles * 3 ||
      normal.length !== pos.length || uv.length !== count * 2) throw Error('Unexpected export in ' + file)
  await MeshoptSimplifier.ready
  MeshoptSimplifier.useExperimentalFeatures = true
  const metric = portraitMetric(pos, 1.89)
  const features = new Float32Array(count * 5)
  for (let i = 0; i < count; i++) {
    features[5*i] = uv[2*i]
    features[5*i+1] = uv[2*i+1]
    features[5*i+2] = normal[3*i]
    features[5*i+3] = normal[3*i+1]
    features[5*i+4] = normal[3*i+2]
  }
  const [lod, error] = MeshoptSimplifier.simplifyWithAttributes(indices, metric, 3,
    features, 5, [.53, .53, .014, .014, .014], null, 90000 * 3, .008)
  if (error > .0005 || lod.length !== 90000 * 3) throw Error('Unverified detail level in ' + file)

  // compactMesh rewrites only the index buffer. Copy the retained source
  // vertices verbatim, including distinct UVs at a shared atlas seam.
  const [map, kept] = MeshoptSimplifier.compactMesh(lod)
  function compact(source, size) {
    const packed = new source.constructor(kept * size)
    for (let i = 0; i < count; i++) if (map[i] < kept) {
      for (let j = 0; j < size; j++) packed[map[i]*size+j] = source[i*size+j]
    }
    if (!packed.every(Number.isFinite)) throw Error('Invalid vertex in ' + file)
    return packed
  }
  return { name, indices: lod, pos: compact(pos, 3), uv: compact(uv, 2), normal: compact(normal, 3) }
}

// Each scan packs the iris into a different UV island. Keep the pigment,
// normal and metal channels intact. Only the corneal patch reflects the
// existing lights more sharply. No overlay or extra shader in the game.
const irises = {
  luca: [[.6452,.8397,.012,.0031,.265], [.0521,.6938,.0084,.003,1.02]],
  mara: [[.875,.298,.0157,.0086,1.66], [.516,.8916,.015,.0073,.96]]
}

export async function fitCornea(slot, image) {
  const { data, info } = await image.raw().toBuffer({resolveWithObject:true})
  const { width, height, channels } = info
  for (const [u,v,r,s,angle] of irises[slot]) {
    const cos = Math.cos(angle), sin = Math.sin(angle)
    for (let y=Math.floor((v-r)*height); y<(v+r)*height; y++) {
      for (let x=Math.floor((u-r)*width); x<(u+r)*width; x++) {
        const dx=(x+.5)/width-u, dy=(y+.5)/height-v
        const d=((cos*dx+sin*dy)/r)**2+((cos*dy-sin*dx)/s)**2
        if (d>=1) continue
        const i=(y*width+x)*channels+1
        const gain=Math.min(1, (1-d)*2.75)
        data[i]=Math.round(data[i]+gain*(Math.min(48,data[i])-data[i]))
      }
    }
  }
  return sharp(data,{raw:{width,height,channels}})
}
