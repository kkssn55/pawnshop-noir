// Foreground assets belong to exactly one visit. A stopped worker, a lost
// network, or a slow optional room must never own the player's clock.
// Resolve once, before transferring any meshes to the scene. After that,
// ownership of late results goes exclusively to late() (or disposal).
export function collect(slots, read, room, { limit, late, progress, release }) {
  const models = slots.map(() => null)
  let finish, timer, settled = false, completed = 0, backdrop = false
  const ready = new Promise(resolve => {
    finish = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ models, backdrop })
    }
    timer = setTimeout(finish, limit)
  })
  const loads = slots.map(async (slot, i) => {
    let model
    try { model = await read(slot) } catch { /* use the local alternative */ }
    if (settled) {
      if (model && !late?.(model, i)) release(model)
      return
    }
    models[i] = model || null
    progress?.(++completed, slots.length)
  })
  const lounge = Promise.resolve(room).then(ok => { backdrop = !!ok }, () => {})
  Promise.all([...loads, lounge]).then(finish, finish)
  return { ready, finish }
}

// Timeouts do not cancel a GLTFLoader parse. If it eventually produces a
// scene, release its materials instead of resolving a second time.
export function bounded(pending, ms, release) {
  return new Promise(resolve => {
    let expired = false
    const timer = setTimeout(() => { expired = true; resolve(null) }, ms)
    pending.then(value => {
      clearTimeout(timer)
      if (!expired) resolve(value)
      else if (value) release?.(value)
    }, () => {
      clearTimeout(timer)
      resolve(null)
    })
  })
}
