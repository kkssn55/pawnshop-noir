const sides = {
  front: [0, 0, 1], back: [0, 0, -1], up: [0, 1, 0],
  down: [0, -1, 0], left: [-1, 0, 0], right: [1, 0, 0]
}

// The texture is painted on the corresponding surface at runtime, even
// when the artist has swapped out the procedural mesh.
export function trace(id, side, p, size, art, mode, title, hint, description, reply, question, story) {
  return {
    id, n: sides[side] || side, p, size, art, uv: mode.includes('uv'), micro: mode.includes('zoom'),
    lead: title, title, hint, description, reply, question, story
  }
}
