// The canonical filename wins. Legacy v1 names are tried only when needed.
self.onmessage = async ({ data: {slots, directory, revision, measure} }) => {
  for (const slot of slots) {
    if (!/^[a-z][a-z_0-9]*$/.test(slot)) continue
    try {
      const path = directory === 'distance' ? 'distance' : 'models'
      const response = await fetch('./' + path + '/' + slot + '.glb?v=' + encodeURIComponent(revision))
      if (response.ok && response.status !== 204) {
        const data = await response.arrayBuffer()
        if (data.byteLength >= 20 && new DataView(data).getUint32(0, true) === 0x46546c67) {
          let result=data
          if(measure) {
            const entry=performance.getEntriesByName?.(response.url,'resource')?.at(-1)
            if(entry)result={glb:data,timing:{transferSize:entry.transferSize,encodedBodySize:entry.encodedBodySize}}
          }
          self.postMessage(result, [data])
          return
        }
      }
    } catch {
      // A missing slot or a lost connection must never interrupt a transaction.
    }
  }
  self.postMessage(null)
}
