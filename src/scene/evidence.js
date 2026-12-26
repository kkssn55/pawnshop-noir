import prints from 'prints:'

// Every piece of evidence has two pictures, both rendered from the 3D scans by
// tools/evidence: a print without a background, which lies on the item, and a
// photo for the evidence card. The prints are part of the program. A browser
// does not let a picture from the disk into a 3D scene.
const pictures = new Map()

function picture(name, source) {
  if (!pictures.has(name)) {
    const image = new Image()
    // Without a connection the photo is missing. Ask for it again next time.
    image.onerror = () => pictures.delete(name)
    image.src = source
    pictures.set(name, image)
  }
  return pictures.get(name)
}

export const print = id => picture(id, prints[id])
export const photo = id => picture('photo of ' + id, `./assets/clues/${id}.webp`)
export const developed = image => image.complete && image.naturalWidth > 0

// The scene and the card never wait for a picture. It shows up when it is there.
export function later(image, show) {
  if (!developed(image)) image.addEventListener('load', show, { once: true })
}

// Prepare what the inspection of an item will show, its two tests included.
export function develop(clues) {
  for (const { id } of clues) {
    print(id)
    photo(id)
  }
  for (const name of ['drop', 'foam', 'fumes', 'sparks']) print(name)
}
