// Browser-only test entry point, never included in the playable bundle.
import * as T from 'three'
import { Counter } from '../tools/review-counter.js'
import { Balance, GOODS } from '../src/game/balance.js'
import { pools } from '../src/game/catalog.js'

// Make the WebGL surface participate in compositing, just as it does while
// inspecting. Otherwise Chromium can skip presenting an occluded canvas.
document.getElementById('game').dataset.phase = 'inspect'
for (const el of document.querySelectorAll('#board > :not(#play, #district, .vignette, .shade)')) el.hidden = true
const scene = document.getElementById('scene')
if (getComputedStyle(scene).visibility !== 'visible' || !scene.clientWidth) throw Error('Hidden WebGL canvas')
// The artist's original 17-file directory predates the Tripo room.
// Normal release checks must use the same scenery and poses as the game.
const venue = location.hash === '#original' ? null : document.getElementById('venue')
const counter = new Counter(scene, document.getElementById('room'), undefined, venue)
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve))
const ms = () => performance.now()
const describe = root => {
  if (!root.userData.calibrated) throw Error('Loaded a fallback for ' + root.name)
  const mesh = root.children[0].children[0]
  const { map, metalnessMap, roughnessMap, normalMap } = mesh.material
  const detail = mesh.geometry.userData.pan
  const indices = mesh.geometry.index.count
  if (detail && detail.count + detail.full !== indices) throw Error('Bad detail ranges on ' + root.name)
  const size = new T.Box3().setFromArray(root.userData.bounds).getSize(new T.Vector3())
  if (mesh.geometry.attributes.tangent || !map || !metalnessMap || !normalMap || !roughnessMap) {
    throw Error('Invalid tangent or missing PBR maps on ' + root.name)
  }
  if (map.colorSpace !== T.SRGBColorSpace || normalMap.colorSpace !== T.NoColorSpace ||
      metalnessMap.colorSpace !== T.NoColorSpace || roughnessMap !== metalnessMap) {
    throw Error('Wrong colour space or packed channels on ' + root.name)
  }
  return {
    name: root.name, triangles: mesh.geometry.userData.sourceTriangles ?? (detail?.full || indices) / 3,
    portrait: root.userData.portrait,
    pixels: [map, normalMap, metalnessMap].every(t => t.isDataTexture && !t.flipY &&
      t.generateMipmaps && t.image.data.byteLength === 4 * t.image.width * t.image.height),
    panTriangles: detail ? detail.count / 3 : undefined,
    mapWidths: [map.image.width, normalMap.image.width, metalnessMap.image.width],
    size: size.toArray().map(n => +n.toFixed(3))
  }
}

async function present(balance, drag = false) {
  const points = counter.render(0, balance, drag)
  await nextFrame()
  await nextFrame()
  return points
}

window.inspectScan = async slot => {
  if (venue && (!await counter.venue.ready || scene.dataset.set !== 'tripo' ||
      scene.dataset.dressing.split(' ').length !== 28)) throw Error('Incomplete Tripo room')
  const item = pools.flat().find(c => c.model === slot)
  const start = ms()
  const clues = []
  let sites
  let balance = null
  if (item) {
    const stage = pools.findIndex(pool => pool.includes(item))
    await counter.showCase(stage, item)
  } else {
    balance = new Balance()
    balance.goods = [...GOODS]
    await counter.showScale()
  }
  const decoded = ms()
  await present(balance)
  const loaded = ms()
  const slots = scene.dataset.models.split(' ')
  const models = slots.map(name => describe(counter.room.getObjectByName(name) || counter.evidence.getObjectByName(name)))
  const body = counter.performer.children[0].children[0]
  const nativeCoat = ['luca','mara'].includes(counter.performer.name)
  if (venue && (!counter.tripo || counter.alternate?.visible || !body.isSkinnedMesh ||
      !counter.performer.userData.portrait || !!body.userData.tailored === nativeCoat)) {
    throw Error('Missing fitted Tripo actor or room in '+slot)
  }
  const probes = {}
  if (item) {
    counter.pivot.rotation.set(0, 0, 0)
    const pivot = counter.pivot
    // Face every contact point exactly as the physical drag controls do.
    for (const [i, mark] of counter.marks.entries()) {
      const c = item.clues[i]
      const [x, y, z] = mark.normal
      pivot.rotation.set(Math.asin(y), Math.atan2(-x, z), 0)
      pivot.updateMatrixWorld(true)
      const dark = mark.update(counter.camera, c.uv ? 0 : 1, 0)
      const lit = mark.update(counter.camera, c.uv ? 1 : 0, 0)
      if (dark || !lit || lit.facing < 0.999 || lit.x < 0.29 || lit.x > 0.74 ||
          lit.y < 0.18 || lit.y > 0.84 || mark.ink.geometry.type === 'PlaneGeometry') {
        throw Error('Invalid clue projection ' + c.id + ' ' + JSON.stringify({ dark, lit, uv: c.uv, geometry: mark.ink.geometry.type, point: mark.ink.position.toArray() }))
      }
      const original = mark.ink.getWorldPosition(new T.Vector3())
      pivot.rotation.y += 2 * Math.PI
      const gap = original.distanceTo(mark.ink.getWorldPosition(new T.Vector3()))
      if (gap > 1e-5) throw Error('Pivot drift ' + c.id)
      clues.push({ id: c.id, uv: !!c.uv, contactTriangles: (mark.ink.geometry.index?.count ?? mark.ink.geometry.attributes.position.count) / 3,
        center: [lit.x, lit.y].map(n => +n.toFixed(4)) })
    }
    counter.uv = 1
    await present(null)
    counter.pivot.rotation.y += Math.PI / 3
    await present(null, true)
    counter.pivot.rotation.set(0, 0, 0)
    counter.assayMode('magnet')
    await present(null)
    sites = counter.sitePoints
    for (const name of ['Magnetic forceps','Acid probe']) {
      const mesh=counter.kit.root.getObjectByName(name)
      if (venue) {
        const kit=counter.venue.set.library.loupe_tools.children[0]
        if (!mesh || !mesh.geometry.index || mesh.material.map !== kit.material.map ||
            mesh.geometry.index.count >= kit.geometry.index.count) throw Error('Non-Tripo tool in '+slot)
        probes[name]=mesh.geometry.index.count/3
      }
    }
    if (sites.length !== 3 || counter.sites.some(c => !c.surface) ||
        sites.some(p => p.x <= 0 || p.x >= 1 || p.y <= 0 || p.y >= 1)) {
      throw Error('Invalid tool contacts on ' + slot)
    }
    counter.assayMode(null)
    const visitor = counter.room.getObjectByName(item.character)
    const head = visitor.getObjectByName('Head')
    const jacket = visitor.getObjectByName('Jacket')
    const eyes = visitor.getObjectByName('Gaze')
    if (!head || !jacket || !eyes) throw Error('Missing expression rig')
    const rest = head.rotation.clone(), look = eyes.position.x, pitch = jacket.rotation.x
    for (const kind of ['lie', 'wait', 'caught']) {
      counter.react(kind)
      counter.advanceFX(.47)
      counter.render(0, null, false)
      const drop = counter.visitor.getObjectByName('Sweat')
      const bead = drop.getWorldPosition(new T.Vector3()).project(counter.visitorCamera)
      if (!drop.parent.visible || Math.abs(bead.x) > 1 || Math.abs(bead.y) > 1) {
        throw Error('Sweat left the viewport for ' + slot + '/' + kind)
      }
      if (head.rotation.y === rest.y || jacket.rotation.x === pitch || eyes.position.x === look ||
          ((kind === 'lie') !== (counter.camera.zoom > 1))) throw Error('Missing reaction ' + kind)
      const scale=head.getWorldScale(new T.Vector3())
      if (head.rotation.z === rest.z || Math.max(scale.x,scale.y,scale.z)-Math.min(scale.x,scale.y,scale.z)>1e-5) {
        throw Error('Invalid head pose ' + slot + '/' + kind)
      }
    }
    counter.advanceFX(3)
    counter.render(0, null, false)
    if (!head.rotation.equals(rest) || jacket.rotation.x !== pitch || eyes.position.x !== look || counter.camera.zoom !== 1) {
      throw Error('Rig did not return to rest')
    }
  } else {
    // The salon displays a clone and keeps the counter rig in reserve.
    // Check the visible player-facing scale first, then exercise the actual
    // fallback counter separately, including its two original LOD streams.
    const salon = counter.bout
    if (venue && !salon) throw Error('Salon was not staged')
    if (salon) {
      const base = salon.balance.getObjectByName('Pedestal')
      const origin = base.getWorldPosition(new T.Vector3())
      const start = salon.head.rotation.clone()
      const y = salon.rig.dish.getWorldPosition(new T.Vector3()).y
      counter.reveal = .33
      await present(balance)
      if (salon.head.rotation.x <= start.x ||
          base.getWorldPosition(new T.Vector3()).distanceTo(origin)<.1) throw Error('Missing scale entrance')
      counter.reveal = 1
      counter.turn = 1
      balance.angle = -.22
      await present(balance)
      if (salon.head.rotation.y === start.y || salon.rig.dish.getWorldPosition(new T.Vector3()).y >= y ||
          base.getWorldPosition(new T.Vector3()).distanceTo(origin)>1e-5 ||
          salon.loot.rack.children.length !== 3) throw Error('Salon head or scale failed to turn')
      counter.turn = 0
      balance.angle = .18
      counter.bout = null
      counter.invalidate()
      await present(balance)
      salon.close()
    }
    const root = counter.scale.root
    const top = root.getObjectByName('Pedestal')
    const anchor = root.getObjectByName('WeightAnchor')
    const boss = counter.bossHead
    if (!top || !anchor || boss.name !== 'Head') throw Error('Missing scan rig')
    const origin = top.getWorldPosition(new T.Vector3())
    const y = anchor.getWorldPosition(new T.Vector3()).y
    const face = boss.rotation.y, pitch = boss.rotation.x
    counter.reveal = .33
    await present(balance)
    if (boss.rotation.x <= pitch || top.getWorldPosition(new T.Vector3()).distanceTo(origin) < .1) {
      throw Error('The owner did not put the scale down')
    }
    counter.reveal = 1
    counter.turn = 1
    balance.angle = -0.22
    balance.speed = 0.1
    await present(balance)
    root.traverse(o => {
      const detail = o.geometry?.userData.pan
      if (detail && (o.geometry.drawRange.start !== detail.full ||
          o.geometry.drawRange.count !== detail.count)) throw Error('Inactive moving detail range on ' + o.name)
    })
    if (boss.rotation.x !== pitch || boss.rotation.y === face || anchor.getWorldPosition(new T.Vector3()).y >= y ||
        top.getWorldPosition(new T.Vector3()).distanceTo(origin) > 1e-5 ||
        counter.scale.dish.children[0].children.length !== 3) throw Error('Scale or gaze failed to move')
  }
  return { slot, models, clues, sites, probes, set:scene.dataset.set,
    decodeMs: Math.round(decoded - start), shownMs: Math.round(loaded - start) }
}

// Benchmark the same physical scene with and without its secondary index
// buffers. The app entry point never imports this test-only camera.
window.profileScale = async () => {
  const balance = new Balance()
  balance.goods = [...GOODS]
  balance.speed = 0.1
  counter.economy = true
  const panDetail = counter.panDetail
  const runs = []
  for (const reduced of [false, true]) {
    counter.panDetail = () => panDetail(reduced)
    const draw = async angle => {
      balance.angle = angle
      counter.render(0, balance, false)
      await nextFrame()
    }
    for (let i = 0; i < 4; i++) await draw(i * 0.011)
    const intervals = []
    for (let i = 0; i < 20; i++) {
      const start = ms()
      await draw(Math.sin(i * 0.63) * 0.16)
      intervals.push(Math.round((ms() - start) * 10) / 10)
    }
    const sorted = intervals.toSorted((a, b) => a - b)
    const medianMs = Math.round((sorted[9] + sorted[10]) * 5) / 10
    runs.push({ reduced, triangles: counter.renderer.info.render.triangles, medianMs, intervals })
  }
  counter.panDetail = panDetail
  return runs
}
