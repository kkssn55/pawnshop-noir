import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { CameraRig, ANCHOR_Z, BASE_FOV } from '../src/scene/camera-rig.js'

test('all 28 HD Tripo interior GLBs are compressed with Draco and two-tier LOD manifest entries', async () => {
  const slots = JSON.parse(await readFile('src/interior-slots.json', 'utf8'))
  const manifest = JSON.parse(await readFile('docs/interior-manifest.json', 'utf8'))
  const names = Object.keys(slots)
  assert.equal(names.length, 28)
  assert.equal(Object.keys(manifest).length, 28)

  let totalRaw = 0
  let totalWeb = 0
  for (const slot of names) {
    const file = slot + '.glb'
    const entry = manifest[file]
    assert.ok(entry, 'Missing manifest entry for ' + file)
    const packed = await readFile(join('assets/interior', file))
    assert.equal(packed.length, entry.web.bytes, file + ' byte size mismatch')
    assert.equal(createHash('sha256').update(packed).digest('hex'), entry.web.sha256, file + ' sha256 mismatch')
    assert.ok(entry.web.bytes < entry.original.bytes * 0.2, file + ' was not compressed enough')
    assert.ok(entry.lodTriangles > 0 && entry.lodTriangles < entry.triangles, file + ' missing secondary LOD1')
    totalRaw += entry.original.bytes
    totalWeb += entry.web.bytes
  }
  assert.ok(totalWeb < 12 * 1024 * 1024, `Expected total interior bundle < 12MB, got ${totalWeb}`)
  assert.ok(totalWeb < totalRaw * 0.05, 'Expected >95% compression ratio across 28 HD GLBs')
})

test('PerspectiveCamera rig transitions seamlessly through entrance-dolly → counter-closeup → appraisal-zoom → gameplay-anchor', () => {
  const rig = new CameraRig()
  assert.equal(rig.camera.isPerspectiveCamera, true)
  assert.equal(rig.camera.fov, BASE_FOV)
  // Visible vertical span at z = 0 from ANCHOR_Z must equal 10 world units [-5, 5].
  const spanAtZero = 2 * ANCHOR_Z * Math.tan((BASE_FOV * Math.PI) / 360)
  assert.ok(Math.abs(spanAtZero - 10) < 1e-6)

  const seen = []
  const record = () => {
    if (seen.at(-1) !== rig.stage) seen.push(rig.stage)
  }

  rig.beginIntro(0, false)
  record()
  assert.equal(rig.stage, 'entrance-dolly')
  assert.ok(rig.camera.position.z > 24)

  for (let i = 0; i < 45; i++) {
    rig.update(0.08, null, false)
    record()
  }
  assert.equal(rig.stage, 'counter-closeup')
  assert.equal(rig.moving, false)
  assert.ok(rig.camera.position.z < ANCHOR_Z && rig.camera.position.z > 12)

  rig.beginAppraisal(rig.camera.position.clone().set(0.2, -0.95, 0), false)
  record()
  assert.equal(rig.stage, 'appraisal-zoom')
  for (let i = 0; i < 25; i++) {
    rig.update(0.08, null, false)
    record()
  }
  assert.equal(rig.stage, 'gameplay-anchor')
  assert.equal(rig.moving, false)
  assert.ok(Math.abs(rig.camera.position.z - ANCHOR_Z) < 1e-6)
  assert.deepEqual(seen, ['entrance-dolly', 'counter-closeup', 'appraisal-zoom', 'gameplay-anchor'])

  // Reduced motion snaps directly to gameplay-anchor without intermediate motion.
  rig.beginIntro(0, true)
  assert.equal(rig.stage, 'gameplay-anchor')
  assert.equal(rig.moving, false)
})
