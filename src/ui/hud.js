import { response, exposure } from './book.js'
import { HINT_COST, INK } from '../game/ledger.js'
import { Inquiry } from './inquiry.js'
import { icon } from './icons.js'
import { $, money, count, rule, signed, stars, primary, totals } from './markup.js'
import { cases, endings } from '../game/cases.js'
import { incidents, deadlines } from '../game/catalog.js'
import { angleFor, PRECISION, CHAIN_TIME, INCIDENT_TIME, DEBT, ZOOM } from '../game/session.js'

export class HUD {
  constructor(lang) {
    this.lang = lang
    this.inquiry = new Inquiry(this)
    this.game = $('game')
    this.modal = $('overlay')
    this.tip = $('tip')
    this.lastNote = null
    this.opening = $('opening')
    this.dialogue = $('dialogue')
    this.ledger = $('ledger')
    this.toolbar = $('toolbar')
    this.markers = $('marks')
    this.end = $('ending')
    this.active = null
    this.markButtons = []
    $('menu').innerHTML = icon('settings')
  }

  pick = (ko, en) => this.lang === 'ko' ? ko : en
  translate = text => text[this.lang]

  loading(on) {
    this.busy = on
    this.game.setAttribute('aria-busy', String(on))
    for (const button of this.game.querySelectorAll('[data-action=present]')) {
      button.disabled = on
    }
  }

  listen(label) {
    return this.voice?.available
      ? `<button class="listen" data-action="listen" aria-label="${label}" title="${label}" aria-pressed="false">${icon('dub')}${icon('skip')}</button>`
      : ''
  }

  voiceControl() {
    const l = this.pick
    const button = this.modal.querySelector('[data-action=dub-toggle]')
    const on = this.voice?.enabled
    if (button) {
      button.setAttribute('aria-pressed', String(on))
      button.innerHTML = icon('dub') + l('핵심 장면 영어 더빙', 'English voices · Key scenes') +
        '<b>' + (on ? l('켜짐', 'On') : l('꺼짐', 'Off')) + '</b>'
    }
    const direction = this.modal.querySelector('[data-action=cut-toggle]')
    if (direction) {
      const show = this.voice.cut.enabled
      direction.setAttribute('aria-pressed', String(show))
      direction.innerHTML = icon('play') + l('시네마틱 장면', 'Cinematic scenes') +
        '<b>' + (show ? l('켜짐', 'On') : l('꺼짐', 'Off')) + '</b>'
    }
    this.game.toggleAttribute('data-dub', !!this.voice?.audible)
  }

  sound(muted, unavailable = false) {
    this.voiceControl()
    const button = $('sound')
    if (unavailable) button.disabled = true
    muted ||= button.disabled
    button.innerHTML = icon(muted ? 'mute' : 'sound')
    button.title = button.disabled ? this.pick('오디오를 사용할 수 없습니다', 'Sound unavailable') :
      muted ? this.pick('소리 켜기', 'Enable sound') : this.pick('음소거', 'Mute sound')
    button.setAttribute('aria-label', button.title)
    button.setAttribute('aria-pressed', String(!muted))
  }

  header(session, muted) {
    const l = this.pick
    document.documentElement.lang = this.lang
    $('scene').setAttribute('aria-label', l('3D 전당포 카운터', '3D pawnshop counter'))
    $('menu').title = l('설정 · 조작법 · 언어', 'Settings · Controls · Language')
    $('menu').setAttribute('aria-label', $('menu').title + ' / Settings')
    this.sound(muted)
    this.fullscreen(this.game.dataset.screen)
    $('funds').innerHTML = `${icon('coins')}<div><small>${l('보유 자금', 'Cash')}</small><strong>${money(session.cash)}</strong></div>`
    $('rep').innerHTML = `<div><small>${l('평판', 'Reputation')}</small>${stars(session.rep)}</div>`
    const index = session.index
    const progress = cases.map((_, i) => `<i class="${i <= index ? 'reached' : ''}"></i>`).join('<b></b>')
    $('stage').innerHTML = `<span>Stage ${count(index + 1)} <em>/ 03</em></span><div class="track">${progress}</div>`
  }

  draw(session, muted, uv) {
    this.game.dataset.phase = session.phase
    this.header(session, muted)
    this.ledger.classList.remove('assay')
    const opening = session.phase === 'opening'
    this.opening.hidden = !opening
    const isEnd = session.phase === 'ending'
    this.end.hidden = !isEnd
    this.markers.hidden = session.phase !== 'inspect'
    const intro = session.phase === 'intro'
    this.dialogue.hidden = isEnd || opening || ['midnight','phone'].includes(session.phase)
    this.ledger.hidden = this.dialogue.hidden || intro
    this.toolbar.hidden = this.ledger.hidden || !['arrival','inspect'].includes(session.phase)
    $('incident').hidden = true
    this.urgent(false)
    if (opening) {
      this.openScene()
      return
    }
    if (isEnd) {
      this.ending(session)
      return
    }
    if (this.dialogue.hidden) return
    this.speak(session)
    if (intro) return
    if (session.phase==='reply') return response(this,session)
    this.log(session)
    this.lights(uv)
    this.prepareMarkers(session)
  }

  fullscreen(mode) {
    if (this.screenMode === mode && this.screenLanguage === this.lang) return
    this.screenMode = mode
    this.screenLanguage = this.lang
    const active = mode === 'native'
    const button = $('fullscreen')
    button.hidden = mode === 'standalone'
    button.title = active ? this.pick('전체화면 종료','Exit fullscreen') :
      mode === 'fit' ? this.pick('전체화면 · 주소창 숨기는 방법','Fullscreen · Hide the address bar') :
      this.pick('전체화면 · 자동 가로 전환','Fullscreen · Auto landscape')
    button.setAttribute('aria-label', button.title)
    button.setAttribute('aria-pressed', String(!!active))
    button.innerHTML = icon(active ? 'exit' : 'fullscreen')
  }

  openScene() {
    const l = this.pick
    this.opening.innerHTML = `<button class="vault-open" data-action="vault">
      ${icon('rotate')}${l('3D 진열장', '3D collection')}</button>
      <span class="toolbar-swipe">${l('위로 쓸어 주소창 접기', 'Swipe up to hide the address bar')}</span>
      <div class="title-block">
      <div class="chapter"><span></span><img src="./assets/emblem.svg" alt=""><span></span></div>
      <h1>Pawnshop <strong>Noir</strong></h1>
      <div class="chapter-name">Chapter Zero${this.listen(l('오프닝 듣기 · 영어', 'Listen to the prologue'))}</div>
      <p>${l('자정까지 갚을 빚 <b>$1,500</b>. 금고엔 <b>$1,200</b>.<br>마피아가 훔친 물건이 내 가게로 들어온다.<br>경찰은 번호를 원하고, 조직은 빈 장부를 원한다.<br><b>세 손님. 한밤의 전당포.</b>',
        'I owe <b>$1,500</b> by midnight. There’s <b>$1,200</b> in the till.<br>The mob is bringing stolen goods to my door.<br>The cops want serial numbers. The mob wants blank pages.<br><b>Three customers. One night.</b>')}</p>
      ${primary('start',l('야간 영업을 시작한다','Begin night shift'))}
    </div>`
  }

  // Keep the outgoing question (including its original height) in place
  // until it is dark. Switching its contents on click would flash the
  // answer underneath the first syllable of the new shot.
  retirePrompt(replace) {
    this.afterPrompt = replace
    this.dialogue.inert = true
    this.game.classList.add('retiring')
    this.advancePrompt(0)
  }

  advancePrompt(seconds) {
    if (!this.afterPrompt) return
    const u = Math.min(1, Math.max(0, seconds / .36))
    if (u < 1) {
      this.game.style.setProperty('--outgoing', String(1 - u*u*(3-2*u)))
      return
    }
    const replace = this.afterPrompt
    this.clearPrompt()
    replace()
  }

  clearPrompt() {
    this.afterPrompt = null
    this.dialogue.inert = false
    this.game.classList.remove('retiring')
    this.game.style.removeProperty('--outgoing')
  }

  speak(s) {
    const l = this.pick, t = this.translate
    const c = s.current
    if (s.phase === 'inspect' || s.phase === 'arrival') {
      this.dialogue.innerHTML = this.inquiry.statements(s)
      return
    }
    let actions = ''
    if (s.phase === 'intro') {
      actions = s.question === null ? `<div class="approach">${c.questions.map(([q], i) =>
        `<button class="secondary" data-action="approach" data-index="${i}">${icon('bubble')}${t(q)}${icon('chevron')}</button>`).join('')}</div>`
        : `<div class="present">${primary('present', l('감정 시작', 'Begin inspection') + ' · 60s', 'time')}
          <small>${l('빛에 비춰 흠집을 누르세요. UV로 번호를 찾으려면 확대하세요. 반박은 협상에서만 가능합니다.',
            'Turn the item into the light. Tap flaws. Zoom under UV to lift a serial. Use evidence at the table.')}</small></div>`
    }
    const opening = s.phase === 'intro' && s.question !== null ? `<p class="first-offer">${t(c.opening)}</p>` : ''
    this.dialogue.innerHTML = `<div class="speaker"><h2>${t(c.name)}</h2><i></i><span>${t(c.role)}</span>
      ${this.voice?.canReplay(s) ? this.listen(l('대사 다시 듣기 · 영어','Replay dialogue')) : ''}</div>
      ${s.phase==='intro' && s.question===null && s.echo ? '<p class="echo">“'+t(s.echo)+'”</p>':''}
      <p class="spoken">${t(s.line)}</p>${opening}${actions}`
    if (this.busy) this.loading(true)
  }

  log(s) {
    const l = this.pick, t = this.translate
    const { current: c, found, phase } = s
    const heading = (label, symbol) => `<div class="overline">${icon(symbol)}${label}<time>${c.hour}</time></div>`
    this.ledger.classList.toggle('settled', phase === 'receipt')
    if (phase === 'receipt') {
      const receipt = s.history.at(-1)
      const { choice, delta, fees, income, net, caught, cost, damage, advance } = receipt
      const row = (key, value) => `<div class="quote"><span>${key}</span><b>${value}</b></div>`
      const bluff = choice.id === 'bluff'
      const title = caught ? l('허세 적발', 'Bluff exposed') : bluff ? l('후려치기 성공', 'Bluff paid off') : t(choice.title)
      const note = [
        receipt.falseTip && l('허위 신고 −$125','False tip −$125'),
        receipt.sealed && l('비공개 탁본 보관','Private print kept'),
        receipt.told && l('금고 진술 기록','Vault testimony filed'),
        receipt.police>0 && l('경찰 +','Police +')+receipt.police,
        receipt.mob>0 && l('조직 +','Mob +')+receipt.mob,
        caught && l('조직의 의심', 'Mob suspicion') + ' ' + s.suspicion,
        advance && l('비토의 대납', 'Vito covers') + ' ' + money(advance),
        damage && l('손상 배상', 'Damage') + ' −' + money(damage)
      ].filter(Boolean).join(' · ')
      this.ledger.innerHTML = `${heading(l('거래 정산', 'Receipt'), 'coins')}<h2>${title}</h2>
        ${note ? `<small class="receipt-note">${note}</small>` : ''}
        ${exposure(s,l)}
        ${row(l('지불액', 'Paid'), money(cost))}
        ${row(l('회수액', 'Proceeds'), money(income))}
        ${row(l('수당·보너스', 'Fees & bonus'), money(fees))}
        ${row(l('순수익', 'Net'), (net > 0 ? '+' : '') + money(net))}
        ${row(l('평판 변화', 'Reputation'), signed(delta) + ' ' + icon('star'))}
        ${s.departing
          ? primary('next', s.showdown ? l('비토가 돌아선다','Vito turns back') : s.settlement ? l('자정의 전화', 'The midnight call') : s.index===0 ? l('문밖을 살핀다','Check the street') : l('마라를 불러 세운다','Stop Mara at the door'))
          : primary('farewell', l('마지막 한마디', 'One last word'), 'bubble')}`
      return
    }
    const rows = c.clues.map((clue, i) => !found.has(clue.id) ? '' : `<li>
      <button class="clue known" data-action="note" data-index="${i}">
        <span class="check">${icon('tick')}</span><span>${t(clue.title)}</span>${icon('chevron')}</button></li>`).join('')
    this.ledger.innerHTML = `${heading(l('감정 수첩', 'Appraisal'), 'book')}
      <div class="item-name"><h2>${t(c.item)}</h2>
        <div class="quote ask-price"><span>${l('요구가', 'Ask')}</span>
          <button class="loupe" data-action="macro" aria-pressed="${this.game.hasAttribute('data-macro')}"
            aria-label="${l('정밀 보기','Macro view')}" title="${l('물건을 가까이 보기', 'Examine up close')} (Z)">
            ${icon('zoom')}<span>${l('정밀 보기','Macro')}</span><span>${l('감정대로','Back')}</span></button>
          ${s.proof ? `<del>${money(c.ask)}</del>` : ''}<b id="ask-price">${money(s.price)}</b></div>
      </div>
      <div class="patience">
        <div>${icon('heart')}<span>${l('인내심', 'Patience')}</span><b id="patience"></b></div>
        <div class="meter"><i id="patience-fill"></i></div>
      </div>
      <div class="evidence-header">
        <button class="text-btn" data-action="hint" ${s.complete ? 'hidden' : ''}>${icon('tip')}${l('힌트','Hint')} −${HINT_COST}s</button>
        ${s.witness ? `<button class="text-btn" data-action="witness" aria-label="${l('사건 기록', 'Incident note')}">${icon('eye')}</button>` : ''}
        ${this.inquiry.reports(s)}
        <span class="premium" ${s.fees ? '' : 'hidden'}>+${money(s.fees)}</span>
        <strong id="combo" hidden></strong>
      </div>
      ${s.damage ? `<small class="damaged">${l('손상', 'Damage')} −${money(s.damage)} · ${l('잔존 가치', 'Value')} ${money(s.value)}</small>` : ''}
      <ol>${rows || `<li class="empty">${s.tests.size ? l('검사 결과를 기록했습니다.', 'Test results filed.') : l('흠집이나 잉크를 눌러 기록하세요.', 'Tap a flaw or ink trace to record it.')}</li>`}</ol>
      <button class="primary" data-action="offer">${icon('balance')}${l('거래 협상', 'Negotiate')}</button>`
    const event = incidents[s.current.model]
    $('incident').innerHTML = `${icon(['eye', 'sound', 'bubble'][s.index])}<span><small>${t(event.title)}</small>${t(event.act)}</span>${icon('chevron')}<i></i>`
    this.inspect(s)
  }

  inspect(s) {
    const l = this.pick
    const time = Math.ceil(s.patience)
    const value = count(time) + 's'
    if ($('patience').textContent !== value) $('patience').textContent = value
    this.urgent(time <= 15)
    if (this.ledger.classList.contains('assay')) {
      $('incident').hidden = true
      return
    }
    // Finer than a pixel on the pressure gauge. Avoid invalidating the
    // entire HUD every frame while only the model is moving.
    const fill = `scaleX(${(s.patience / s.limit).toFixed(3)})`
    const gauge = $('patience-fill')
    if (gauge.style.transform !== fill) gauge.style.transform = fill
    const combo = $('combo')
    if (combo.hidden !== !s.streak) combo.hidden = !s.streak
    if (s.streak) {
      const text = s.streak === 1 ? l('정밀', 'Precise') : `×${s.multiplier.toFixed(1)}`
      if (text !== combo.textContent) combo.textContent = text
      combo.style.setProperty('--chain', s.chain / CHAIN_TIME)
      combo.classList.toggle('ready', !!s.comboReward)
    }
    const incident = $('incident'), hide = !s.incident || s.phase !== 'inspect'
    if (incident.hidden !== hide) incident.hidden = hide
    if (s.incident) incident.style.setProperty('--left', s.incident / INCIDENT_TIME)
  }

  urgent(on) {
    this.game.classList.toggle('urgent', on)
  }

  lights(uv) {
    const l = this.pick
    this.toolbar.innerHTML = `
      <div class="lights" role="group" aria-label="${l('감정 도구', 'Inspection tools')}">
        <button data-action="lamp" aria-pressed="${!uv}" title="${l('스탠드', 'Desk lamp')} (1)">
          ${icon('lamp')}${l('스탠드', 'Lamp')}</button>
        <button data-action="uv" aria-pressed="${uv}" title="UV (2 / U)">
          ${icon('uv')}UV</button>
        <button data-action="magnet" aria-pressed="false" title="${l('자석 검사', 'Magnet test')} (3)">${icon('magnet')}${l('자석', 'Magnet')}</button>
        <button data-action="acid" aria-pressed="false" title="${l('산성 시약 검사', 'Acid test')} (4)">${icon('acid')}${l('시약', 'Acid')}</button>
      </div>
      <div class="gestures">
        <button data-action="reset-view" title="${l('시점 초기화', 'Reset view')} (R)">
          ${icon('rotate')}${l('드래그 회전', 'Drag to rotate')}</button><i></i>
        <button data-action="zoom" title="${l('확대 · 축소', 'Zoom in or out')} (+/−)">
          ${icon('zoom')}<span class="mouse">${l('휠 확대', 'Scroll to zoom')}</span>
          <span class="touch">${l('두 손가락 확대', 'Pinch to zoom')}</span></button><i></i>
        <button data-action="flip" title="${l('뒤집기', 'Flip')} (F)">${icon('flip')}${l('뒤집기', 'Flip')}</button>
      </div>
      <div class="lens-guide">
        <span class="mouse">${l('드래그 회전　·　Shift + 드래그 이동', 'Drag to rotate　·　Shift + drag to pan')}</span>
        <span class="touch">${l('한 손가락 회전　·　두 손가락 이동 / 확대','One finger to rotate　·　Two to pan or zoom')}</span>
      </div>`
  }

  macro(on) {
    this.game.toggleAttribute('data-macro',on)
    this.ledger.querySelector('.loupe')?.setAttribute('aria-pressed',String(on))
  }

  setLight(uv, tool = null) {
    this.game.classList.toggle('ultraviolet', uv)
    for (const btn of this.toolbar.querySelectorAll('.lights button')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.action === (tool || (uv ? 'uv' : 'lamp'))))
    }
  }

  prepareMarkers(session) {
    this.markers.replaceChildren()
    this.markButtons = session.current.clues.map((c, i) => {
      const b = document.createElement('button')
      b.className = 'marker' + (c.uv ? ' special' : '')
      b.dataset.index = i
      b.dataset.action = 'discover'
      b.dataset.clue = c.id
      b.setAttribute('aria-label', this.pick('단서 조사', 'Inspect clue') + ' · ' + this.translate(c.lead))
      b.innerHTML = '<b></b>'
      b.hidden = true
      this.markers.append(b)
      return b
    })
  }

  positionMarkers(session, points, zoom, uv, width, height) {
    const l = this.pick
    let quality = 0, focus = 0, signal = ''
    points.forEach((p, i) => {
      const b = this.markButtons[i]
      if (!b) return
      const c = session.current.clues[i]
      const visible = !!p && session.phase==='inspect' && !session.found.has(c.id) && !!c.uv===uv
      if (b.hidden === visible) b.hidden = !visible
      if (!visible) return
      const ready = p.facing>=angleFor(c)
      const tiny = c.micro && zoom<ZOOM
      const lit=p.exposure>.44
      const step = !lit ? .5 : ready ? tiny ? 2 : 3 : 1
      if (step>focus || (step===focus && p.facing>quality)) {
        quality=p.facing
        focus=step
        signal=!lit ? l('빛으로 훑기','Sweep the UV light') : !ready ? l('천천히 기울이기','Tilt slowly') : tiny ? l('미세 흔적 · 확대','Trace · Zoom in') :
          c.id===INK ? l('숫자 위를 누르기','Tap the digits') : uv ? l('잉크를 누르기','Tap ink') : l('흠집을 누르기','Tap the flaw')
      }
      b.facing = p.facing
      b.classList.toggle('focused',ready && !tiny)
      b.classList.toggle('inscription',c.id===INK)
      b.classList.toggle('precise', p.facing >= PRECISION)
      b.classList.toggle('tiny', !!session.current.clues[i].micro)
      // The next pointer event reads the board rectangle. Move hit
      // targets without forcing another layout of the counter between
      // those reads. These are CSS pixels, independent of render scale.
      b.style.transform = `translate(${p.x * width}px,${p.y * height}px) translate(-50%,-50%)`
    })
    const meter=$('signal')
    if (meter) {
      const key = signal + uv + focus
      if (meter.dataset.key!==key) {
        meter.dataset.key=key
        meter.dataset.focus=focus
        meter.innerHTML=icon(focus===2 ? 'zoom':focus===3 ? 'eye':'rotate')+
          '<span>'+(signal || l('다른 면 또는 조명','Turn or change light'))+'</span><i></i>'
      }
      // Keep the continuously changing fill off the label and icon.
      const fill = meter.lastElementChild
      const amount = quality.toFixed(3)
      if (fill.style.getPropertyValue('--strength') !== amount) fill.style.setProperty('--strength',amount)
    }
  }

  notify(text, detail = '', symbol = 'eye') {
    clearTimeout(this.hideTimer)
    if (this.voice?.current?.target === '#tip p') this.voice.stop()
    this.tip.innerHTML = icon(symbol) + `<div><strong>${text}</strong>${detail ? `<p>${detail}</p>` : ''}</div>
      <button data-action="dismiss-tip" aria-label="${this.pick('닫기', 'Close')}">${icon('close')}</button>`
    this.tip.hidden = false
    // Some incident narrations outlast the normal tip. Keep the matching
    // subtitle through the actual MP3 end, including any decoder startup.
    const hide = () => {
      if (this.voice?.current?.target === '#tip p') this.hideTimer = setTimeout(hide, 150)
      else this.tip.hidden = true
    }
    this.hideTimer = setTimeout(hide, detail ? 4200 : 2900)
  }


  stamp(label, extra = '', color = 'gold', impact = false) {
    const fx = $('effects')
    clearTimeout(this.stampTimer)
    fx.className = ''
    fx.innerHTML = `<div class="stamp"><strong>${label}</strong>${extra ? `<small>${extra}</small>` : ''}</div>`
    if (impact) {
      fx.innerHTML += Array.from({ length: 16 }, (_, i) =>
        `<i style="--a:${i * 22.5}deg;--d:${5 + (i * 7 % 8)}em"></i>`).join('')
    }
    this.game.classList.remove('impact')
    void fx.offsetWidth
    fx.className = color + (impact ? ' burst' : '')
    this.game.classList.toggle('impact', impact)
    this.stampTimer = setTimeout(() => {
      fx.replaceChildren()
      fx.className = ''
      this.game.classList.remove('impact')
    }, 1470)
  }

  open(kind, html, dismiss = true) {
    if (!['menu','confirm'].includes(kind)) this.voice?.stop()
    if (!this.active) this.previousFocus = document.activeElement
    this.active = kind
    this.tip.hidden = true
    $('board').inert = true
    $('scrim').hidden = false
    this.modal.className = 'paper ' + kind
    this.modal.innerHTML = `${dismiss ? `<button class="round close" data-action="close"
      aria-label="${this.pick('닫기', 'Close')}">${icon('close')}</button>` : ''}${html}`
    if (!this.modal.open) this.modal.show()
    else this.modal.querySelector('button')?.focus({ preventScroll: true })
    this.modal.scrollTop = 0
  }

  close() {
    if (!['menu','confirm'].includes(this.active)) this.voice?.stop()
    this.active = null
    this.modal.close()
    this.modal.replaceChildren()
    $('scrim').hidden = true
    $('board').inert = false
    if (this.previousFocus?.isConnected) this.previousFocus.focus({ preventScroll: true })
    this.previousFocus = null
  }

  title(eyebrow, text) {
    return `<div class="subtitle">${eyebrow}</div><h2 id="modal-title">${text}</h2>${rule}`
  }

  note(s, index, mark) {
    const l = this.pick, t = this.translate
    const clue = s.current.clues[index]
    if (!clue || !s.found.has(clue.id)) return
    this.lastNote = clue
    this.open('note', `${this.title((clue.uv ? 'UV · ' : '') + l('물증', 'Evidence'), t(clue.title))}
      <div class="exhibit"><canvas width="150" height="150" aria-hidden="true"></canvas><p>${t(clue.description)}</p></div>
      ${clue.id === 'vault' && s.asked.has(clue) ? `<p class="vault-question">${t(clue.question)}</p>` : ''}
      <blockquote><b>${t(s.current.name)}</b>${t(s.asked.has(clue) ? clue.story : clue.reply)}</blockquote>
      ${clue.id === s.file.original.id && s.canBluff ? `<div class="verified">${icon('tick')}<span>${t(s.file.original.proof)} ${l('협상에서 허세를 부릴 수 있습니다.', 'You can now bluff at the table.')}</span></div>` : ''}
      ${s.asked.has(clue) ? '' : primary('probe', t(clue.question), 'bubble')}
      <button class="${s.asked.has(clue) ? 'primary' : 'text-btn'}" data-action="close">${icon('book')}${l('감정 계속', 'Continue inspection')}</button>`)
    const ctx = this.modal.querySelector('canvas').getContext('2d')
    if (mark?.image) {
      ctx.fillStyle = clue.uv ? '#0b2030' : '#d5b576'
      ctx.fillRect(0, 0, 150, 150)
      ctx.drawImage(mark.image, 6, 6, 138, 138)
    }
  }

  expired(s) {
    const t = this.translate
    const event = deadlines[s.index]
    this.open('expired', `${this.title('00 · 00', t(event.title))}
      <p>${t(event.text)}</p>${primary('ultimatum', t(event.action))}`, false)
  }

  menu() {
    const l = this.pick
    const sections = [
      ['rotate',l('드래그로 돌리고 휠·두 손가락으로 확대합니다. 표면을 정면으로 맞추고 흠집이나 UV 잉크를 누르세요.', 'Drag to rotate. Scroll or pinch to zoom. Face the marked surface squarely and tap the flaw or UV ink.')],
      ['book',l('압인 번호는 UV로 확대해 탁본을 뜹니다. 경찰 수배 번호와 세 자리가 모두 일치해야 합니다.', 'Zoom in under UV and rub the paper. All three digits must match the police bulletin.')],
      ['stamp',l('협상에서만 진술에 증거를 들이미세요. 틀리면 증거를 잃고 평판 −1. 30초 이상 남겨 정밀 단서를 연달아 찾고 반박하면 최대 $200.', 'In negotiation, pair claims with evidence. Mistakes spend proof and one star. Chain precise finds with 30s left and expose a lie for up to $200.')],
      ['eye',l('장물 매입은 경찰을, 신고와 위험한 질문은 조직을 부릅니다. 자정에 4칸이면 체포되거나 입막음을 당합니다.', 'Buying wanted goods draws police. Reporting or asking too much alerts the mob. Four bars at midnight mean arrest or a hit.')],
      ['receiver',l('공개하지 않은 수배품 탁본은 보호와 바꿀 수 있습니다. 번호를 지워 빼돌리면 조직이 장부 사본을 쥡니다.', 'Keep a private matching print for witness protection. Fence the goods and the mob keeps a copy.')],
      ['magnet', l('녹에는 자석, 들뜬 도금에는 시약을 쓰세요. 진품에 쓰면 20초와 물건 가치를 잃습니다.', 'Test rust with the magnet and peeling metal with acid. Touch an original and lose 20s plus its value.')],
      ['warning', l('진품도 가짜라 우겨 싸게 살 수 있습니다. 적발 시 평판과 보스와의 관계가 나빠집니다.', 'Call a real piece fake to buy it cheap. Getting caught costs stars and angers the boss.')],
      ['heart', l('감정 60초. 단서 없이도 협상할 수 있습니다. 수첩을 읽거나 협상하는 동안 시간은 멈춥니다.', 'You have 60 seconds. Negotiate with any evidence, even none. Reading and bargaining pause the clock.')],
      ['tip', l('방향키 회전 · F 뒤집기 · Z 정밀 보기 · +/− 확대 · U 자외선 · 3 자석 · 4 시약 · R 초기화 · Esc 메뉴', 'Arrows rotate · F flip · Z macro · +/− zoom · U UV · 3 magnet · 4 acid · R reset · Esc menu')]
    ]
    const opening = this.game.dataset.phase === 'opening'
    this.open('menu', `${this.title('Pawnshop Noir', l('설정 및 조작법', 'Settings & controls'))}
      <div class="languages">
        <button aria-pressed="${this.lang === 'ko'}" data-action="ko">한국어</button>
        <button aria-pressed="${this.lang === 'en'}" data-action="en">English</button>
      </div>
      ${this.voice?.available ? '<button class="dub-switch" data-action="dub-toggle"></button>' : ''}
      ${this.voice && !this.voice.cut.motion.matches ? '<button class="dub-switch" data-action="cut-toggle"></button>' : ''}
      <div class="instructions">${sections.map(([name, text]) =>
        `<div>${icon(name)}<span>${text}</span></div>`).join('')}</div>
      ${primary('close', opening ? l('돌아가기', 'Back') : l('계속하기', 'Resume'))}
      ${opening ? '' : `<button class="text-btn" data-action="confirm-restart">${icon('retry')}${l('처음부터 다시하기','Restart')}</button>`}`)
    this.voiceControl()
  }

  confirmRestart() {
    const l = this.pick
    this.open('confirm', `${this.title('Chapter Zero', l('처음부터 다시할까요?', 'Restart the game?'))}
      <p>${l('지금까지의 거래 기록과 단서가 사라집니다.', 'You will lose your current trades and evidence.')}</p>
      ${primary('restart', l('다시하기', 'Restart'), 'retry')}
      <button class="text-btn" data-action="close">${l('취소', 'Cancel')}</button>`)
  }

  ending(session) {
    const l = this.pick, t = this.translate
    const end = endings[session.ending]
    const stats = [
      ['coins', l('최종 자금', 'Final cash'), money(session.cash)],
      ['star', l('평판', 'Reputation'), session.rep + ' / 5'],
      ['eye', l('적발 횟수', 'Times caught'), session.detections],
      ['book', l('발견 단서', 'Clues found'), session.discoveries]
    ]
    this.end.dataset.ending = session.ending
    this.end.innerHTML = `<div class="ending-content">
      <img src="./assets/emblem.svg" width="82" height="82" alt="">
      <div class="subtitle">${l('결말', 'Ending')} ${end.number}</div>
      <h2>${t(end.title)}</h2>${rule}
      <p>${t(end.text)}</p>
      <small class="debt">${l('자정 결산', 'Midnight settlement')} · ${money(session.cash + DEBT)} − ${money(DEBT)}</small>
      <dl class="final-stats">${stats.map(([name, label, value]) =>
        `<div><dt>${icon(name)}${label}</dt><dd data-stat="${name}">${value}</dd></div>`).join('')}</dl>
      ${exposure(session,l)}
      <div class="ending-actions">
        ${primary('restart', l('다시하기', 'Play again'), 'retry')}
      </div>
      <div class="ending-reels">
        <button class="text-btn" data-action="chart">${icon('branch')}${l('나의 분기표','My choices')}</button>
        <button class="text-btn" data-action="replay" data-film="${session.ending}">${icon('play')}${l('결말 다시 보기','Replay ending')}</button>
      </div>
    </div>`
  }
}
