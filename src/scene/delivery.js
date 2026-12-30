// A 29 MB scan shares the link with the room and the object. Time out
// inactivity, not a healthy transfer that has crossed the old time limit.
// No frame, texture or partially decoded mesh is exposed by these events.
const listeners = new Set()

export function observeDelivery(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function receive(worker, request, limit, recycle) {
  const key = request.directory+'/'+request.slots[0]
  return new Promise(resolve => {
    let deadline, loaded=0
    function extend() {
      clearTimeout(deadline)
      deadline=setTimeout(()=>finish(null,false),limit)
    }
    function report(count, partial) {
      // An unsized stream can report its last chunk before EOF.
      // A complete GLB still owns the single non-partial notification.
      if (!(count>loaded || (!partial && loaded && count===loaded))) return
      loaded=count
      for (const notify of listeners) notify(key,count,partial)
    }
    function finish(result, reusable=true) {
      clearTimeout(deadline)
      worker.onmessage = worker.onmessageerror = worker.onerror = null
      if (reusable) recycle(worker)
      else worker.terminate()
      resolve(result)
    }
    worker.onmessage = ({data}) => {
      if (data?.progress!=null) {
        if (data.progress>loaded) {
          extend()
          report(data.progress,true)
        }
        return
      }
      report((data?.glb ?? data)?.byteLength,false)
      finish(data)
    }
    worker.onerror = event => {
      event.preventDefault()
      finish(null,false)
    }
    worker.onmessageerror = () => finish(null,false)
    extend()
    try { worker.postMessage({...request,stream:true}) }
    catch { finish(null,false) }
  })
}
