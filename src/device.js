// Some touch WebKit views report zero touch points while advertising
// coarse input. Use the same test for layout, the loader and the GPU.
export function touchDevice() {
  return navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
}

// Three rounds the viewport when setting it and floors it again when
// returning from a render target. At fractional DPR, (504 / ratio) * ratio
// can be 503.99999999999994. Aim between those two rounding boundaries
// so both paths cover precisely the same integer backing store.
export function fitBuffer(renderer, width, height, ratio) {
  renderer.setDrawingBufferSize(width, height, ratio)
  const canvas = renderer.domElement
  renderer.setViewport(0, 0, (canvas.width + .25) / ratio, (canvas.height + .25) / ratio)
}
