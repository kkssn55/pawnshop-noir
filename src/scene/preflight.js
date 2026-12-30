// Fence the actual passes, never gl.finish() or readPixels(). A stalled
// driver is allowed to miss a warm-up, never to hold the handoff hostage.
const frame = () => new Promise(resolve=>requestAnimationFrame(resolve))

export async function waitForGPU(gl,live,timeout=850) {
  const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if (!sync) return frame()
  try {
    gl.flush()
    const end = performance.now()+timeout
    do {
      await frame()
      if (!live() || gl.isContextLost()) break
      if (gl.clientWaitSync(sync,0,0) !== gl.TIMEOUT_EXPIRED) break
    } while (performance.now()<end)
  } finally {
    if (!gl.isContextLost()) gl.deleteSync(sync)
  }
}

// Use the same renderer, camera crop, material variants and detail meshes
// as a real turn, while the arrival image covers the playfield. No duplicate
// context, framebuffer readback, simulated timer or artificial minimum wait.
export async function prepareMat(counter,live,progress,resume) {
  const gl = counter.renderer.getContext()
  let spent = 0
  for (const pass of ['turn','lamp','uv']) {
    if (spent>4000 || gl.isContextLost()) break
    if (!live()) await resume()
    if (!live()) break
    progress(pass)
    await frame()
    // The player can start a voiced question between frames. Continue
    // with the unfinished passes when the movie gives the screen back.
    if (!live()) await resume()
    if (!live() || gl.isContextLost()) break
    if (pass==='turn') {
      const begin = performance.now()
      const linked = counter.compileMat?.()
      if (counter.compileMat) await waitForGPU(gl,live)
      // Three r180 defers program diagnostics to first use. Poll the
      // non-blocking KHR completion flag before asking for a real frame.
      while (linked && live() && !gl.isContextLost() && performance.now()-begin<1250 && !linked())
        await frame()
      if (live() && !gl.isContextLost()) counter.materialLocations?.()
      spent += performance.now()-begin
      if (!live()) await resume()
      if (!live() || gl.isContextLost() || spent>=4000) break
    }
    const start = performance.now()
    counter.rehearse(pass)
    await waitForGPU(gl,live)
    const elapsed = performance.now()-start
    spent += elapsed
    // A desk draw includes a real material upload and the GL fence.
    // Limit later work even on browsers that mask the renderer name.
    counter.turnQuality?.prime(pass,elapsed,!counter.slow && !counter.touch && !counter.economy)
    if (pass==='lamp' && elapsed>64) counter.slow = true
    if (pass!=='turn' && live() && spent<4000) {
      const at = performance.now()
      counter.venue.prepareBackdrop(pass==='uv')
      spent += performance.now()-at
    }
  }
}
