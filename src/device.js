// Some touch WebKit views report zero touch points while advertising
// coarse input. Use the same test for layout, the loader and the GPU.
export function touchDevice() {
  return navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
}
