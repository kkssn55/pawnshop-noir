import { BoxGeometry } from 'three'

// Minimal binary glTF made at test time. No paid assets or external URLs.
export function fixture(scale = false) {
  const geometry = new BoxGeometry(2, 1.5, 1.25).toNonIndexed()
  const { position, normal } = geometry.attributes
  const positions = Buffer.from(position.array.buffer)
  const normals = Buffer.from(normal.array.buffer)
  const binary = Buffer.concat([positions, normals])
  const json = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0, 1] }],
    nodes: [{ mesh: 0 }, { name: 'clue_crack', translation: [0.3, 0.325, -0.65], rotation: [0, 1, 0, 0] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.064, 0.25, 0.35, 1], metallicFactor: 0.37 } }],
    buffers: [{ byteLength: binary.length }],
    bufferViews: [
      { buffer: 0, byteLength: positions.length },
      { buffer: 0, byteOffset: positions.length, byteLength: normals.length }
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: position.count, type: 'VEC3', min: [-1, -0.75, -0.625], max: [1, 0.75, 0.625] },
      { bufferView: 1, componentType: 5126, count: normal.count, type: 'VEC3' }
    ]
  }
  if (scale) {
    json.nodes = [
      { mesh: 0, translation: [0, -0.2, 0], scale: [0.06, 1.2, 0.12] },
      { mesh: 0, translation: [0, -1.1, 0], scale: [0.61, 0.1, 0.6] },
      { name: 'Beam', translation: [0, 0.75, 0], children: [3, 4, 5] },
      { mesh: 0, scale: [1.4, 0.085, 0.085] },
      { name: 'Pan_L', translation: [-1.4, 0, 0], children: [6, 8, 10] },
      { name: 'Pan_R', translation: [1.4, 0, 0], children: [7, 9, 11] },
      { mesh: 0, translation: [0, -1.35, 0], scale: [0.65, 0.1, 0.8] },
      { mesh: 0, translation: [0, -1.35, 0], scale: [0.65, 0.1, 0.8] },
      { name: 'CargoAnchor', translation: [0, -1.275, 0] },
      { name: 'WeightAnchor', translation: [0, -1.275, 0] },
      { mesh: 0, translation: [0, -0.65, -0.25], scale: [0.02, 0.9, 0.022] },
      { mesh: 0, translation: [0, -0.65, -0.25], scale: [0.02, 0.9, 0.022] }
    ]
    json.scenes[0].nodes = [0, 1, 2]
  }
  const payload = JSON.stringify(json)
  const body = Buffer.from(payload.padEnd(Math.ceil(payload.length / 4) * 4))
  const length = 28 + body.length + binary.length
  const words = (...values) => Buffer.from(Uint32Array.from(values).buffer)
  return Buffer.concat([words(0x46546c67, 2, length, body.length, 0x4e4f534a),
    body, words(binary.length, 0x004e4942), binary])
}
