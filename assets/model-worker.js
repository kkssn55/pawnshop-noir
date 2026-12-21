// Optional binary slots are fetched on demand, away from the render loop.
// A plain static host may return 404, 204 or an HTML fallback for an empty slot.
self.onmessage = async ({ data: slot }) => {
  if (!/^(?:cat_[123]|item_[123]|scale)$/.test(slot)) return self.postMessage(null)
  try {
    const response = await fetch('./models/' + slot + '.glb', { cache: 'no-cache' })
    if (response.ok && response.status !== 204) {
      const data = await response.arrayBuffer()
      if (data.byteLength >= 20 && new DataView(data).getUint32(0, true) === 0x46546c67) {
        self.postMessage(data, [data])
        return
      }
    }
  } catch {
    // A connection loss must never interrupt a transaction.
  }
  self.postMessage(null)
}
