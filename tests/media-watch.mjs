// Instrument the public browser surface without touching game state. A
// hidden counter draw would still consume GPU time during a movie.
export function watchMedia() {
  const info = window.films = { draws: 0, overlays: 0, ended: [], posters: [], plays: [], recoveries: [] }
  for (const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) {
    const proto = WebGL2RenderingContext.prototype
    const fn = proto[name]
    proto[name] = function(...args) {
      const cinema = document.getElementById('cinema'), wire = document.getElementById('wire')
      if (cinema?.hidden === false || wire?.hidden === false ||
          document.getElementById('cutscene')?.hidden === false) info.draws++
      return fn.apply(this, args)
    }
  }
  for (const event of ['loadedmetadata','playing','pause','waiting','stalled','error','ended','volumechange','seeking','seeked','suspend','canplay']) {
    document.addEventListener(event,e=>{
      const v=e.target
      if (v.tagName!=='VIDEO' || !v.closest('#cinema')) return
      const end=v.buffered.length?v.buffered.end(v.buffered.length-1):0
      console.debug('[film]',event,Math.round(performance.now()),v.currentTime,v.readyState,
        v.paused,v.muted,v.networkState,end,v.duration,v.error?.code||'-',v.src.startsWith('blob:')?'local':'source')
    },true)
  }
  for (const [type, list] of [['ended','ended'], ['playing','plays']]) {
    document.addEventListener(type, event => {
      const root = event.target.closest?.('#cinema')
      if (root && event.target.tagName === 'VIDEO') info[list].push(root.dataset.film)
      if (root && type === 'playing' && event.target.src?.startsWith('blob:') &&
          info.recoveries.at(-1) !== root.dataset.film) info.recoveries.push(root.dataset.film)
    }, true)
  }
  document.addEventListener('DOMContentLoaded', () => {
    const cinema = document.getElementById('cinema')
    const observer = new MutationObserver(() => {
      if (document.querySelector('#wire canvas,#cinema canvas')) info.overlays++
      if (cinema.dataset.state === 'poster') info.posters.push(cinema.dataset.film)
    })
    observer.observe(cinema, { attributes:true, childList:true, attributeFilter:['data-state'] })
    observer.observe(document.getElementById('wire'), { childList:true })
  })
}
