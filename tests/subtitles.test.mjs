import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const read = name => readFile(new URL('../' + name, import.meta.url), 'utf8')

test('every film has ordered subtitles that can be read in time in both languages', async () => {
  const { speakers, ...films } = JSON.parse(await read('src/subtitles.json'))
  const game = await read('assets/game.min.js')
  assert.deepEqual(Object.keys(films).sort(), Object.keys(JSON.parse(await read('src/movies.json'))).sort())
  for (const [film, cues] of Object.entries(films)) {
    assert.ok(cues.length, film + ' has no subtitles')
    let previous = 0
    for (const cue of cues) {
      const at = film + ' ' + cue.in + 's'
      assert.ok(cue.in - previous > .09, at + ' needs 0.1s of clear picture before it')
      assert.ok(cue.out <= 15, at + ' runs past the film')
      previous = cue.out
      // A misspelled speaker would silently turn dialogue into narration.
      if ('by' in cue) assert.ok(speakers[cue.by]?.ko && speakers[cue.by].en, at + ' has no such speaker')
      // Characters per second a viewer can follow while watching the picture.
      for (const [language, speed] of [['ko', 12], ['en', 20]]) {
        assert.ok(cue[language]?.trim(), at + ' is missing ' + language)
        assert.ok(cue[language].length <= speed * (cue.out - cue.in), at + ' is too fast in ' + language)
        for (const row of cue[language].split('\n')) {
          assert.ok(game.includes(row), at + ' is not in assets/game.min.js in ' + language + ': run npm run build')
        }
      }
    }
  }
})
