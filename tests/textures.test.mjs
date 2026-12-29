import test from 'node:test'
import assert from 'node:assert/strict'
import { DataTexture } from 'three'
import { hasScanColors, mobileSide } from '../src/scene/apple-textures.js'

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

test('touch profile preserves inspection resolution and bounds the resident shop texture data', async () => {
  assert.equal(mobileSide('watch'),1536)
  assert.equal(mobileSide('luca'),1024)
  assert.equal(mobileSide('watch',false),1024)
  assert.equal(mobileSide('luca',false),768)
  assert.equal(mobileSide('scale'),1024)
  assert.equal(mobileSide('scrap_iron'),512)
  const { readFile } = await import('node:fs/promises')
  for(const [name,limit] of [['dressing',56],['salon',16]]) {
    const scans = JSON.parse(await readFile(new URL('../docs/'+name+'-manifest.json',import.meta.url)))
    let bytes=0
    for (const [slot,{mapWidths}] of Object.entries(scans)) {
      mapWidths.forEach((source,i)=>{
        bytes+=4*Math.min(source,mobileSide(slot.slice(0,-4),i===0))**2
      })
    }
    assert.ok(bytes < limit*1024**2, name+' touch texture budget')
  }
})

test('only a single HD gallery object gets the larger Apple RGBA decode',()=>{
  for (const slot of ['hd_safe','hd_telephone','cash_bundle','hd_receipt_paw','vito']) {
    assert.equal(mobileSide(slot,true,true),1536)
    assert.equal(mobileSide(slot,false,true),1024)
    assert.ok(mobileSide(slot,true)<1536)
  }
  assert.equal(mobileSide('hd_safe'),384)
  assert.equal(mobileSide('hd_wall_panel',true,true),384)
})
