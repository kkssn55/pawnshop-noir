// The canonical filename wins. Legacy v1 names are tried only when needed.
self.onmessage = async ({ data: {slots, directory, revision, measure, stream} }) => {
  for (const slot of slots) {
    if (!/^[a-z][a-z_0-9]*$/.test(slot)) continue
    try {
      const path = directory === 'distance' ? 'distance' : 'models'
      const url = './' + path + '/' + slot + '.glb?v=' + encodeURIComponent(revision)
      const response = await openSlot(url)
      if (response.ok && response.status !== 204) {
        const {data, resumed} = await transfer(response, url, stream)
        const header = new DataView(data)
        if (data.byteLength >= 20 && header.getUint32(0, true) === 0x46546c67 &&
            header.getUint32(4, true) === 2 && header.getUint32(8, true) === data.byteLength) {
          let result=data
          if(measure && !resumed) {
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

// A CDN can lose the connection before returning headers. Retry once
// before looking for a legacy filename. Leave missing slots, rate limits
// and explicit Retry-After responses to the server's policy.
async function openSlot(url) {
  let response
  try { response=await fetch(url) }
  catch (error) {
    if (error.name!=='TypeError') throw error
  }
  if (response) {
    if (![408,500,502,503,504].includes(response.status) ||
        response.headers.has('Retry-After')) return response
    await response.body?.cancel()
  }
  return fetch(url,{cache:'reload'})
}

// Static hosts sometimes omit Content-Length or apply HTTP compression.
// In those responses network offsets do not describe the decoded GLB.
// Keep the browser's growing buffer and renew the inactivity timeout on
// real decoded bytes. Never issue a byte-range request for that prefix.
async function monitored(response) {
  if (typeof TransformStream!=='function' || !response.body?.pipeThrough)
    return response.arrayBuffer()
  let last=performance.now(), loaded=0
  const stream=response.body.pipeThrough(new TransformStream({
    transform(chunk,controller) {
      loaded+=chunk.byteLength
      const now=performance.now()
      if (now-last>=500 && loaded) {
        self.postMessage({progress:loaded})
        last=now
      }
      controller.enqueue(chunk)
    }
  }))
  return new Response(stream).arrayBuffer()
}

// Keep one destination for a sized, identity-encoded scan. The page
// receives byte counts until the entire GLB passes its header check.
async function transfer(response, url, stream) {
  const size = Number(response.headers.get('Content-Length'))
  const coding = response.headers.get('Content-Encoding')
  if (!stream || !response.body?.getReader) return {data:await response.arrayBuffer()}
  if ((coding && coding !== 'identity') || !Number.isSafeInteger(size) || size<=0 || size>64*1024*1024)
    return {data:await monitored(response)}
  if (size < 262144) return {data:await response.arrayBuffer()}
  const bytes = new Uint8Array(size)
  const tag = response.headers.get('ETag')
  let offset = 0, last = performance.now()
  async function append(part) {
    const reader = part.body.getReader()
    try {
      while (true) {
        const {value,done} = await reader.read()
        if (done) break
        bytes.set(value,offset)
        offset += value.length
        const now = performance.now()
        if (now-last >= 500 && offset<size) {
          self.postMessage({progress:offset})
          last = now
        }
      }
      if (offset !== size) throw Error('Incomplete model')
    } finally { reader.releaseLock() }
  }
  try {
    await append(response)
    return {data:bytes.buffer}
  } catch (error) {
    // Recover once, and only append bytes of the same representation.
    // A new version at this URL must never inherit an old scan's prefix.
    if (!offset || offset >= size || !tag?.startsWith('"') ||
        response.headers.get('Accept-Ranges') !== 'bytes') throw error
    const next = await fetch(url, {headers:{Range:'bytes='+offset+'-', 'If-Range':tag}})
    if (next.status===200) return {data:await next.arrayBuffer(),resumed:true}
    if (next.status!==206 || next.headers.get('ETag')!==tag ||
        next.headers.get('Content-Range')!=='bytes '+offset+'-'+(size-1)+'/'+size) {
      await next.body?.cancel()
      throw error
    }
    await append(next)
    return {data:bytes.buffer,resumed:true}
  }
}
