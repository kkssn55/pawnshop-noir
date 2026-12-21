import test from 'node:test'
import assert from 'node:assert/strict'
import { DataTexture } from 'three'
import { hasScanColors } from '../src/scene/apple-textures.js'

const pixel = (...rgb) => new DataTexture(new Uint8Array([...rgb, 255]), 1, 1)

test('a black normal, colour or packed metal map invalidates a calibrated scan even with opaque alpha', () => {
  const scan = {
    map: pixel(192, 145, 88),
    normalMap: pixel(128, 128, 255),
    metalnessMap: pixel(0, 77, 130)
  }
  assert.ok(hasScanColors(scan))
  for (const slot of Object.keys(scan)) {
    assert.equal(hasScanColors({ ...scan, [slot]: pixel(0, 0, 0) }), false)
    assert.equal(hasScanColors({ ...scan, [slot]: null }), false)
  }
})
