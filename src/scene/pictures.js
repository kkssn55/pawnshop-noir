// A phone can take the graphics memory away, for example while another app is
// open. Three.js uploads the models again by itself. A picture that was painted
// on a canvas has lost its pixels for good, so remember how it was painted and
// paint the very same one again.
const pictures = new Map()

// Something is gone. The next frame that is drawn sees to it.
export let faded = false

// Chrome reports the loss on every canvas. Safari empties them without a word
// and reports it on the 3D canvas alone.
export const watch = (canvas, event = 'contextrestored') =>
  canvas.addEventListener(event, () => { faded = true })

export function keep(canvas, paint) {
  watch(canvas)
  pictures.set(canvas, paint)
  paint()
}

export const forget = canvas => pictures.delete(canvas)

// Something that belongs in this picture has arrived.
export const renew = canvas => pictures.get(canvas)?.()

export function repaint() {
  faded = false
  for (const [canvas, paint] of pictures) {
    // One that is still gone reports later, and then all of this runs again.
    if (!canvas.getContext('2d').isContextLost?.()) paint()
  }
}
