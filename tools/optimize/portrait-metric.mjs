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
