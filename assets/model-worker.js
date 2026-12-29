// The canonical filename wins. Legacy v1 names are tried only when needed.
self.onmessage = async ({ data: slots }) => {
  for (const slot of slots) {
    if (!/^[a-z][a-z_0-9]*$/.test(slot)) continue
    try {
      // Character and retake slots can be updated in place. Separate their
      // cache keys from previous builds, including on static CDNs.
      const version = ['boss', 'vito', 'luca', 'mara', 'hd_safe', 'hd_telephone', 'cash_bundle', 'hd_receipt_paw'].includes(slot) ? self.location.search : ''
      const response = await fetch('./models/' + slot + '.glb' + version, { cache: 'no-cache' })
      if (response.ok && response.status !== 204) {
        const data = await response.arrayBuffer()
        if (data.byteLength >= 20 && new DataView(data).getUint32(0, true) === 0x46546c67) {
          self.postMessage(data, [data])
          return
        }
      }
    } catch {
      // A missing slot or a lost connection must never interrupt a transaction.
    }
  }
  self.postMessage(null)
}
