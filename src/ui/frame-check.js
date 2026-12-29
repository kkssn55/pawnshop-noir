// Opt-in, local field test. No device ID, network report or saved results.
// Identical inspection code and camera as normal play. Drive two known
// motions so a tap rate, screen refresh counter or idle screen can't stand
// in for the number of distinct 3D frames submitted by the game.
const round = n => Math.round(n*10)/10
const nextFrame = () => new Promise(resolve => requestAnimationFrame(()=>resolve(performance.now())))
const click = key => document.querySelector('[data-action="'+key+'"]:not([hidden])')?.click()

export function fieldTest(game) {
  const {hud,display,inspection,counter} = game
  const pick = hud.pick
  const ready = () => {
    const data = counter.renderer.domElement.dataset
    return data.models === 'luca watch' || (data.actor === 'luca' && data.models === 'watch')
  }
  const panel = document.createElement('section')
  panel.id = 'frame-check'
  const url = new URL(location.href)
  url.searchParams.delete('fps')
  const title = pick('기기 프레임 측정','Device frame check')
  panel.innerHTML = `<div><h2>${title}</h2>
    <p>${pick('약 20초 동안 손을 떼고 기다려 주세요. 같은 회중시계를 일반 조명과 UV에서 자동으로 회전합니다. 결과는 이 화면에만 표시됩니다.',
      'Allow about 20 seconds. The watch spins automatically under two lights. Results stay on this screen.')}</p>
    <button class="primary">${pick('측정 시작','Start measurement')}</button>
    <button>${pick('게임으로','Play normally')}</button></div>`
  hud.game.append(panel)
  const [start,back] = panel.querySelectorAll('button')
  back.onclick = () => location.replace(url.href)
  const note = panel.querySelector('p')
  const finish = message => {
    game.voice.stop()
    game.sound.pause(true)
    game.checkComplete = true
    panel.classList.remove('running')
    start.hidden = false
    start.textContent = pick('다시 측정','Run again')
    start.onclick = () => location.reload()
    note.textContent = message
    panel.dataset.complete = 'true'
  }
  start.onclick = async () => {
    start.hidden = true
    panel.classList.add('running')
    note.textContent = pick('장면 준비 중','Preparing the scene')
    const interrupted = pick('화면이 바뀌어 측정을 중단했습니다. 가로로 다시 시도하세요.',
      'Measurement interrupted. Retry in landscape with this tab in view.')
    let changed = false
    const stop = () => { if (display.blocked || document.hidden) changed = true }
    const watch = new MutationObserver(stop)
    watch.observe(hud.game,{attributes:true,attributeFilter:['inert']})
    document.addEventListener('visibilitychange',stop)
    const step = async () => {
      const stamp = await nextFrame()
      if (changed || display.blocked || document.hidden || game.graphics.paused) throw Error(interrupted)
      return stamp
    }
    try {
      const begin = performance.now()
      click('start')
      let previous = begin, max = 0
      while (game.session.phase !== 'inspect' || game.voice.cut.active) {
        const now = await step()
        max = Math.max(max,now-previous)
        previous = now
        if (now-begin > 45000) throw Error(pick('장면을 제시간에 불러오지 못했습니다.','Scene load timed out.'))
        if (now-begin < 3400) continue
        if (game.voice.cut.active) click('skip-cut')
        else if (!hud.busy) {
          // A slow connection may have opened on a still. Stay in dialogue
          // until the real scans arrive so we never benchmark the fallback.
          if (game.session.phase === 'intro' && game.session.question == null) click('approach')
          else if (game.session.phase === 'intro') {
            if (ready()) click('present')
            else if (now-begin>6000 && !note.dataset.wait) {
              note.dataset.wait='true'
              note.textContent=pick('3D 모델을 받는 중입니다. 다운로드가 끝나면 측정합니다.',
                'Waiting for the 3D scans before measuring.')
            }
          }
        }
      }
      if (!ready())
        throw Error(pick('3D 원본 로딩이 끝나지 않았습니다.','The full 3D scans did not load.'))
      const sweep = async label => {
        note.textContent = label
        const settle = await step()
        while (await step()-settle < 1100) {}
        const begin = await step(), gaps = []
        let last = begin, previousTime = begin, t = begin
        const draw = counter.renderer.info.render
        let previous = draw.frame
        while (t-begin < 5200) {
          // Match the drag's immediate pose update and its release path.
          const sec = (t-begin)/1000
          inspection.rotate((t-last)*.00174, .47*Math.sin(sec*3)-inspection.target[0])
          inspection.angles = [...inspection.target]
          inspection.settle = 1
          last = t
          t = await step()
          if (previous !== draw.frame) {
            gaps.push(t-previousTime)
            previousTime = t
            previous = draw.frame
          }
        }
        const n = gaps.length
        if (!n) throw Error(pick('회전 프레임을 확인할 수 없습니다.','No frames observed.'))
        gaps.sort((a,b)=>a-b)
        return label+'   '+round(n*1000/(t-begin))+' FPS   ·   P95 '+round(gaps[Math.ceil(.95*n)-1])+' ms'
      }
      const lamp = await sweep(pick('일반 조명','Lamp'))
      click('uv')
      if (!game.uv) throw Error(pick('UV 전환에 실패했습니다.','UV switch failed.'))
      const uv = await sweep('UV')
      finish([lamp,uv,pick('진입 중 최대 간격 ','Longest entry gap ')+round(max)+' ms',
        innerWidth+' × '+innerHeight+'   DPR '+devicePixelRatio+'   ·   '+display.mode+'   ·   '+hud.game.dataset.quality].join('\n'))
    } catch(error) {
      finish(error.message)
    } finally {
      watch.disconnect()
      document.removeEventListener('visibilitychange',stop)
    }
  }
}
