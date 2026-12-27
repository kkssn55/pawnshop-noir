// Observe native media events on the real player. Never inject a session,
// replace play(), seek a take or alter the clock to make it appear to play.
export function listen() {
  window.voiceEvents = []
  for (const type of ['loadstart','playing','timeupdate','ended','pause','error','waiting','seeking']) {
    document.addEventListener(type, ({ target: a }) => {
      if (a.id !== 'voice' || (!a.dataset.take && type !== 'error')) return
      const game = document.getElementById('game')
      const film = document.querySelector('#cinema:not([hidden]) video')
      const text = document.querySelector('#cutscene:not([hidden]) .verse span, #voice-sub:not([hidden]) span, .speaking') ||
        (film && document.querySelector('.film-sub'))
      window.voiceEvents.push({ at: +performance.now().toFixed(1), type, take:a.dataset.take,
        actor:a.dataset.actor, phase:game.dataset.phase, lang:document.documentElement.lang,
        file:a.currentSrc.split('/').pop(), played:+a.currentTime.toFixed(3), rate:a.playbackRate,
        playing: !a.paused && !a.muted && a.volume > 0 && a.readyState >= 2,
        error:a.error?.message, film:film?.parentElement.dataset.film,
        clock:film && +film.currentTime.toFixed(3), subtitle:text?.textContent.trim().replace(/\s+/g,' ') })
    }, true)
  }
}

export async function evidence(page) {
  const events = await page.evaluate(() => window.voiceEvents)
  const samples = events.filter(e => e.type === 'timeupdate' && e.playing && e.played > .1)
  return { events, heard:[...new Set(samples.map(e => e.take))],
    actors:[...new Set(samples.map(e => e.actor))], errors:events.filter(e=>e.type === 'error') }
}
