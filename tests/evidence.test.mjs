import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import test from 'node:test'
import { pools } from '../src/game/catalog.js'

const clues = pools.flat().flatMap(lot => lot.clues.map(clue => clue.id))
const effects = ['foam', 'drop', 'fumes', 'sparks']

// The size and the transparency of a WebP file, from its first chunk.
function webp(data) {
  assert.equal(data.toString('latin1', 0, 4) + data.toString('latin1', 8, 12), 'RIFFWEBP')
  const kind = data.toString('latin1', 12, 16)
  if (kind === 'VP8X') return { width: 1 + data.readUIntLE(24, 3), height: 1 + data.readUIntLE(27, 3), clear: !!(data[20] & 16) }
  assert.equal(kind, 'VP8 ')
  return { width: data.readUInt16LE(26) & 0x3fff, height: data.readUInt16LE(28) & 0x3fff, clear: false }
}

test('every clue has a print for the item and a photo for the evidence card', async () => {
  assert.equal(new Set(clues).size, 45)
  const files = names => names.map(name => name + '.webp').sort()
  assert.deepEqual((await readdir('src/prints')).sort(), files([...clues, ...effects]))
  assert.deepEqual((await readdir('assets/clues')).sort(), files(clues))
  const seen = new Set()
  for (const id of clues) {
    const print = await readFile(`src/prints/${id}.webp`), photo = await readFile(`assets/clues/${id}.webp`)
    const { width, height, clear } = webp(print)
    assert.ok(Math.max(width, height) >= 224 && clear, id + ': a print is a clear picture without a background')
    assert.deepEqual(webp(photo), { width: 384, height: 384, clear: false }, id)
    // A photo shows this very clue. Nothing is used twice.
    for (const data of [print, photo]) {
      const content = data.toString('base64')
      assert.ok(!seen.has(content), id + ': the picture belongs to another clue')
      seen.add(content)
    }
  }
})

test('the program contains the prints, so that they lie on the items without a server', async () => {
  const program = await readFile('assets/game.min.js', 'utf8')
  for (const name of [...clues, ...effects]) {
    assert.ok(program.includes(await readFile(`src/prints/${name}.webp`, 'base64')), name)
  }
})

test('neither the evidence nor its card is drawn from lines and shapes, and there is no emoji', async () => {
  const drawing = /\b(Path2D|arc|ellipse|lineTo|bezierCurveTo|quadraticCurveTo|stroke|strokeRect|fillText|strokeText|roundRect)\b/
  for (const name of ['scene/clues', 'scene/evidence', 'scene/assay', 'ui/hud']) {
    const [found] = (await readFile(`src/${name}.js`, 'utf8')).match(drawing) || []
    assert.equal(found, undefined, name)
  }
  const sources = (await readdir('src', { recursive: true })).filter(name => name.endsWith('.js')).map(name => 'src/' + name)
  for (const name of [...sources, 'index.html', 'style.css']) {
    const [found] = (await readFile(name, 'utf8')).match(/[\u2600-\u27bf\u2b00-\u2bff\ufe0f\u{1f000}-\u{1faff}]/u) || []
    assert.equal(found, undefined, name)
  }
})
