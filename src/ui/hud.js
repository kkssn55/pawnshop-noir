import { Inquiry } from './inquiry.js'
import { icon } from './icons.js'
import { preference } from './display.js'
import { $, money, count, rule, signed, stars, primary, totals } from './markup.js'
import { forget, keep } from '../scene/pictures.js'
import { cases, endings } from '../game/cases.js'
import { incidents, deadlines } from '../game/catalog.js'
import { PRECISION, CHAIN_TIME, ARGUMENT_FEE, INCIDENT_TIME, DEBT } from '../game/session.js'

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
    this.balance = $('balance')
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
    if (on) this.loadingProgress(0.06)
    else this.game.style.removeProperty('--load-pct')
    for (const button of this.game.querySelectorAll('[data-action=approach],[data-action=present],[data-action=start-balance]')) {
      button.disabled = on
    }
  }

  loadingProgress(pct) {
    if (!this.busy) return
    this.game.style.setProperty('--load-pct', Math.max(0.05, Math.min(1, pct)).toFixed(3))
  }

  sound(muted, unavailable = false) {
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
    this.fullscreen(this.screenActive)
    const settled = session.phase === 'secret' || session.phase === 'ending' || session.phase === 'handoff'
    const goalTag = settled ? l('자정 정산 후', 'After debt')
      : session.cash >= DEBT ? l(`보유 자금 · 목표 ${money(DEBT)} 달성`, `Cash · ${money(DEBT)} met`)
        : l(`보유 자금 · 목표 ${money(DEBT)}`, `Cash · Goal ${money(DEBT)}`)
    $('funds').classList.toggle('goal-met', !settled && session.cash >= DEBT)
    $('funds').innerHTML = `${icon('coins')}<div><small>${goalTag}</small><strong>${money(session.cash)}</strong></div>`
    $('rep').innerHTML = `<div><small>${l('평판', 'Reputation')}</small>${stars(session.rep)}</div>`
    const index = session.index
    const progress = cases.map((_, i) => `<i class="${i <= index ? 'reached' : ''}"></i>`).join('<b></b>')
    $('stage').innerHTML = session.phase === 'secret'
      ? `<span>${l('비밀 거래', 'Secret Deal')}</span>${rule}`
      : `<span>Stage ${count(index + 1)} <em>/ 03</em></span><div class="track">${progress}</div>`
  }

  draw(session, muted, uv) {
    this.game.dataset.phase = session.phase
    this.header(session, muted)
    this.ledger.classList.remove('assay')
    const opening = session.phase === 'opening'
    this.opening.hidden = !opening
    const isEnd = session.phase === 'ending'
    const isSecret = session.phase === 'secret'
    this.end.hidden = !isEnd
    this.balance.hidden = !isSecret
    this.markers.hidden = session.phase !== 'inspect'
    const intro = session.phase === 'intro'
    this.dialogue.hidden = isEnd || isSecret || opening
    this.ledger.hidden = this.dialogue.hidden || intro
    this.toolbar.hidden = this.ledger.hidden || session.phase === 'receipt'
    $('incident').hidden = true
    this.urgent(false)
    if (opening) {
      this.openScene(session)
      return
    }
    if (isEnd) {
      this.ending(session)
      return
    }
    if (isSecret) return
    this.speak(session)
    if (intro) return
    this.log(session)
    this.lights(uv)
    this.prepareMarkers(session)
  }

  fullscreen(active, rotation = this.rotationButton) {
    this.screenActive = !!active
    this.rotationButton = rotation
    const button = $('fullscreen')
    if (!$('orientation').hidden) this.guideCaption()
    button.title = rotation
      ? active ? this.pick('세로 보기로 돌아가기', 'Return to portrait') : this.pick('가로 보기', 'Landscape view')
      : active ? this.pick('전체화면 종료', 'Exit fullscreen') : this.pick('전체화면 · 자동 가로 전환', 'Fullscreen · Auto landscape')
    button.setAttribute('aria-label', button.title)
    button.setAttribute('aria-pressed', String(!!active))
    button.innerHTML = icon(rotation ? 'phone' : active ? 'exit' : 'fullscreen')
  }

  guideCaption() {
    $('guide-title').innerHTML = this.rotationButton
      ? this.pick('위 버튼을 눌러 <b>가로 화면</b>으로 보세요', 'Tap above for <b>landscape view</b>.')
      : this.pick('세로일 때 위 버튼으로 <b>가로 전환</b>', 'In portrait, tap above for <b>landscape</b>.')
  }

  playGuide(ios, installed) {
    const l = this.pick
    const install = ios
      ? l(`Safari에서 ${icon('share')} 공유 → <b>홈 화면에 추가</b>`,
        `In Safari, tap ${icon('share')} Share → <b>Add to Home Screen</b>.`)
      : l(`Chrome에서 ${icon('more')} 메뉴 → <b>앱 설치</b> 또는 <b>홈 화면에 추가</b>`,
        `In Chrome, tap ${icon('more')} → <b>Install app</b> or <b>Add to Home screen</b>.`)
    const guide = $('orientation')
    guide.innerHTML = `<span id="guide-title"></span>
      <button data-action="dismiss-guide" aria-label="${l('닫기', 'Close')}">${icon('close')}</button>`
    if (!installed) {
      this.opening.querySelector('.title-block').insertAdjacentHTML('beforeend', `
        <div class="install-guide">
          <img src="./assets/icons/apple-touch-icon.png" width="40" height="40" alt="">
          <div><h2>${l('앱처럼 전체 화면으로 즐기기', 'Play from your Home Screen')}</h2>
          <p>${install}</p></div>
        </div>`)
    }
    this.guideCaption()
    $('fullscreen').setAttribute('aria-describedby', 'guide-title')
    guide.hidden = false
  }

  dismissGuide() {
    if ($('orientation').hidden) return
    $('orientation').hidden = true
    $('fullscreen').removeAttribute('aria-describedby')
    this.opening.querySelector('.install-guide')?.remove()
  }

  openScene(session) {
    const l = this.pick
    this.opening.innerHTML = `<div class="title-block">
      <div class="chapter"><span></span><img src="./assets/emblem.svg" alt=""><span></span></div>
      <h1>Pawnshop <strong>Noir</strong></h1>
      <div class="chapter-name">Chapter Zero</div>
      <p>${l('비 내리는 뒷골목. 자정까지 갚을 빚은 <b>$1,500</b>.<br>서랍 속 <b>$1,200</b>과 주인이 맡긴 전당포 열쇠.<br>오늘 밤, 마피아의 거짓말에 값을 매긴다.<br>서랍 맨 아래엔 손대지 말라던 저울이 있다.',
        'Rain in the alley. I owe <b>$1,500</b> by midnight.<br>In the drawer, <b>$1,200</b> and the pawnshop keys.<br>Tonight I put a price on the mob’s lies.<br>Under the cash, a scale I was told never to touch.')}</p>
      ${session?.index ? `<p class="resume">${l(`이어하기 · 손님 ${session.index + 1} / ${session.lineup.length} · ${money(session.cash)} · 평판 ${session.rep}`, `Resume · visitor ${session.index + 1} of ${session.lineup.length} · ${money(session.cash)} · reputation ${session.rep}`)}</p>` : ''}
      ${primary('start', session?.index ? l('이어서 앉기', 'Resume shift') : l('카운터에 앉기', 'Begin shift'))}
      ${session?.index ? `<button class="text-btn" data-action="restart">${l('처음부터 다시', 'Start over')}</button>` : ''}
      <div class="prologue">${icon('balance')}${l('《사기꾼의 저울》 프롤로그', 'A prologue to Scales of the Swindler')}</div>
    </div>`
  }

  speak(s) {
    const l = this.pick, t = this.translate
    const c = s.current
    if (s.phase === 'inspect' || s.phase === 'arrival') {
      this.dialogue.innerHTML = this.inquiry.statements(s)
      return
    }
    let actions = '', carry = ''
    if (s.phase === 'intro') {
      if (s.index > 0 && s.history.length) {
        const parts = []
        if (s.goodwill > 0) parts.push(l(`우호 소문 · 인내심 +8초 (${s.limit}s)`, `Trusted · +8s patience (${s.limit}s)`))
        else if (s.goodwill < 0) parts.push(l(`매정한 소문 · 인내심 −8초 (${s.limit}s)`, `Wary · −8s patience (${s.limit}s)`))
        else parts.push(l(`엇갈린 소문 · 기본 시간 (${s.limit}s)`, `Mixed word · standard time (${s.limit}s)`))
        if (s.index === 2 && s.informant) parts.push(l('마라의 제보 · 목격 단서 확보', 'Mara’s tip · witness note ready'))
        else if (s.index === 2 && s.surcharge) parts.push(l(`악명 할증 +${money(s.surcharge)}`, `Notoriety +${money(s.surcharge)}`))
        const tone = s.goodwill > 0 ? 'good' : s.goodwill < 0 ? 'bad' : 'mixed'
        carry = `<div class="echo-badge ${tone}">${icon(s.goodwill < 0 ? 'warning' : 'bubble')}<span>${parts.join(' · ')}</span></div>`
      }
      actions = s.question === null ? `<div class="approach">${c.questions.map(([q], i) =>
        `<button class="secondary" data-action="approach" data-index="${i}">${icon('bubble')}${t(q)}${icon('chevron')}</button>`).join('')}</div>`
        : `<div class="present">${primary('present', l('감정 시작', 'Begin inspection') + ' · ' + s.limit + 's', 'time')}
          <small>${l('반짝임을 조사한 뒤, 거짓말을 눌러 증거를 들이미세요. 단서 없이도 협상할 수 있습니다.',
            'Tap glints, then tap a lie and match it to evidence. You can negotiate without clues.')}</small></div>`
    }
    const opening = s.phase === 'intro' && s.question !== null ? `<p class="first-offer">${t(c.opening)}</p>` : ''
    this.dialogue.innerHTML = `<div class="speaker"><h2>${t(c.name)}</h2><i></i><span>${t(c.role)}</span></div>
      ${carry}<p>${t(s.line)}</p>${opening}${actions}`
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
      const stance = s.stanceFor(choice.id, s.history.length - 1)
      const rumor = s.settlement ? '' : choice.id === 'tip'
        ? l('마라의 쪽지 확보 · 비토 단서 선점', 'Mara’s tip · Vito lead secured')
        : stance === 'honest' ? l('골목 소문: 정직 (다음 손님 우호)', 'Alley word: Honest (+patience)')
          : stance === 'ruthless' ? l('골목 소문: 매정 (다음 손님 경계)', 'Alley word: Ruthless (−patience)')
            : l('골목 소문: 중립', 'Alley word: Neutral')
      const note = [
        rumor,
        caught && l('보스 적대도', 'Hostility') + ' ' + s.hostility,
        advance && l('비토의 대납', 'Vito covers') + ' ' + money(advance),
        damage && l('손상 배상', 'Damage') + ' −' + money(damage)
      ].filter(Boolean).join(' · ')
      this.ledger.innerHTML = `${heading(l('거래 정산', 'Receipt'), 'coins')}<h2>${title}</h2>
        ${note ? `<small class="receipt-note ${stance === 'honest' ? 'honest-note' : ''}">${note}</small>` : ''}
        ${row(l('지불액', 'Paid'), money(cost))}
        ${row(l('회수액', 'Proceeds'), money(income))}
        ${row(l('수당·보너스', 'Fees & bonus'), money(fees))}
        ${row(l('순수익', 'Net'), (net > 0 ? '+' : '') + money(net))}
        ${row(l('평판 변화', 'Reputation'), signed(delta) + ' ' + icon('star'))}
        ${s.departing
          ? primary('next', s.settlement ? l('서랍을 연다', 'Open the drawer') : l('다음 손님', 'Next customer'))
          : primary('farewell', t(c.parting), 'bubble')}`
      return
    }
    const rows = c.clues.map((clue, i) => !found.has(clue.id) ? '' : `<li>
      <button class="clue known" data-action="note" data-index="${i}">
        <span class="check">${icon('tick')}</span><span>${t(clue.title)}</span>${icon('chevron')}</button></li>`).join('')
    const unpaired = (found.size + s.tests.size) > 0 && !s.proof
    this.ledger.innerHTML = `${heading(l('감정 수첩', 'Appraisal'), 'book')}
      <div class="item-name"><h2>${t(c.item)}</h2>
        <div class="quote ask-price"><span>${l('요구가', 'Ask')}</span>
          ${s.proof ? `<del>${money(c.ask)}</del>` : ''}<b id="ask-price">${money(s.price)}</b></div>
      </div>
      <div class="patience">
        <div>${icon('heart')}<span>${l('인내심', 'Patience')}</span><b id="patience"></b></div>
        <div class="meter"><i id="patience-fill"></i></div>
      </div>
      <div class="evidence-header">
        <button class="text-btn" data-action="hint" ${s.complete ? 'hidden' : ''}>${icon('tip')}${l('힌트', 'Hint')}</button>
        ${s.witness ? `<button class="text-btn" data-action="witness" aria-label="${l('사건 기록', 'Incident note')}">${icon('eye')}</button>` : ''}
        ${this.inquiry.reports(s)}
        <span class="premium" ${s.fees ? '' : 'hidden'}>+${money(s.fees)}</span>
        <strong id="combo" hidden></strong>
      </div>
      ${s.damage ? `<small class="damaged">${l('손상', 'Damage')} −${money(s.damage)} · ${l('잔존 가치', 'Value')} ${money(s.value)}</small>` : ''}
      <ol>${rows || `<li class="empty">${s.tests.size ? l('검사 결과를 눌러 대사와 대조하세요.', 'Tap a test result to match it to a claim.') : l('단서를 찾으면 여기에 기록합니다.', 'Your findings will appear here.')}</li>`}</ol>
      ${unpaired ? `<div class="callout-hint">${icon('link')}<span>${l('왼쪽 대사를 눌러 반박하면 요구가가 내려갑니다', 'Tap a lie on the left to drop the ask')}</span></div>` : ''}
      <button class="primary" data-action="offer">${icon('balance')}${l('가격 협상', 'Negotiate')}</button>`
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
    $('patience-fill').style.transform = `scaleX(${s.patience / s.limit})`
    const combo = $('combo')
    combo.hidden = !s.streak
    if (s.streak) {
      const text = s.streak === 1 ? l('정밀', 'Precise') : `×${s.multiplier.toFixed(1)}`
      if (text !== combo.textContent) combo.textContent = text
      combo.style.setProperty('--chain', s.chain / CHAIN_TIME)
      combo.classList.toggle('ready', !!s.comboReward)
    }
    $('incident').hidden = !s.incident || s.phase !== 'inspect'
    if (s.incident) $('incident').style.setProperty('--left', s.incident / INCIDENT_TIME)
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
      </div>`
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

  positionMarkers(session, points) {
    points.forEach((p, i) => {
      const b = this.markButtons[i]
      if (!b) return
      const visible = !!p && session.phase === 'inspect' && !session.found.has(b.dataset.clue)
      b.hidden = !visible
      if (!visible) return
      b.facing = p.facing
      b.classList.toggle('precise', p.facing >= PRECISION)
      b.classList.toggle('tiny', !!session.current.clues[i].micro)
      b.style.left = p.x * 100 + '%'
      b.style.top = p.y * 100 + '%'
    })
  }

  notify(text, detail = '', symbol = 'eye') {
    clearTimeout(this.hideTimer)
    this.tip.innerHTML = icon(symbol) + `<div><strong>${text}</strong>${detail ? `<p>${detail}</p>` : ''}</div>
      <button data-action="dismiss-tip" aria-label="${this.pick('닫기', 'Close')}">${icon('close')}</button>`
    this.tip.hidden = false
    this.hideTimer = setTimeout(() => { this.tip.hidden = true }, detail ? 4200 : 2900)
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
    if (!this.active) this.previousFocus = document.activeElement
    this.active = kind
    this.tip.hidden = true
    $('board').inert = true
    $('scrim').hidden = false
    this.modal.className = 'paper ' + kind
    forget(this.modal.querySelector('canvas'))
    this.modal.innerHTML = `${dismiss ? `<button class="round close" data-action="close"
      aria-label="${this.pick('닫기', 'Close')}">${icon('close')}</button>` : ''}${html}`
    if (!this.modal.open) this.modal.show()
    else this.modal.querySelector('button')?.focus({ preventScroll: true })
    this.modal.scrollTop = 0
  }

  close() {
    this.active = null
    this.modal.close()
    forget(this.modal.querySelector('canvas'))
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
      <blockquote><b>${t(s.current.name)}</b>${t(s.asked.has(clue) ? clue.story : clue.reply)}</blockquote>
      ${clue.id === s.file.original.id && s.canBluff ? `<div class="verified">${icon('tick')}<span>${t(s.file.original.proof)} ${l('협상에서 허세를 부릴 수 있습니다.', 'You can now bluff at the table.')}</span></div>` : ''}
      ${s.called.size < s.file.claims.length ? `<button class="secondary counter-proof" data-action="use-proof" data-proof="${clue.id}">${icon('link')}${l('이 증거로 반박', 'Call out with this')}</button>` : ''}
      ${s.asked.has(clue) ? '' : primary('probe', t(clue.question), 'bubble')}
      <button class="${s.asked.has(clue) ? 'primary' : 'text-btn'}" data-action="close">${icon('book')}${l('감정 계속', 'Continue inspection')}</button>`)
    const card = this.modal.querySelector('canvas')
    if (mark?.image) keep(card, () => {
      const ctx = card.getContext('2d')
      ctx.fillStyle = clue.uv ? '#0b2030' : '#d5b576'
      ctx.fillRect(0, 0, 150, 150)
      ctx.drawImage(mark.image, 6, 6, 138, 138)
    })
  }

  expired(s) {
    const t = this.translate
    const event = deadlines[s.index]
    this.open('expired', `${this.title('00 · 00', t(event.title))}
      <p>${t(event.text)}</p>${primary('ultimatum', t(event.action))}`, false)
  }

  evidence(s) {
    if (!s.proof && !s.found.size && !s.tests.size) return `<small class="bluff">${this.pick('증거 없음 · 반박으로 가격을 깎을 수 있습니다', 'No evidence · Expose a lie to cut the price')}</small>`
    const proof = s.current.clues.filter(c => s.found.has(c.id)).map(c => c.title)
    for (const key of s.tests) proof.push(s.file.sites.find(site => site.kind === key).name)
    if (s.witness) proof.push(incidents[s.current.model].title)
    return `<ul class="evidence-list">${proof.map(title => `<li>${icon('tick')}${this.translate(title)}</li>`).join('')}</ul>`
  }

  bargain(s) {
    const l = this.pick, t = this.translate
    const q = s.challenge
    const cap = l('마지막 질문', 'One last question')
    if (s.answer !== null) {
      const good = s.answer === q.best
      this.open('argument', `${this.title(cap, good ? l('증언 확보', 'On record') + '  +' + money(ARGUMENT_FEE)
        : l('빈틈을 내줬다', 'They called my bluff'))}
        <p>${t(q.reason)}</p>
        <blockquote><b>${t(s.current.name)}</b>${t(good ? q.concession : q.deflect)}</blockquote>
        ${primary('proceed', l('거래 조건 보기', 'Weigh the deal'))}`, false)
      return
    }
    this.open('bargain', `${this.title(cap, t(q.prompt))}
      <blockquote><b>${t(s.current.name)}</b>${t(q.claim)}</blockquote>
      ${this.evidence(s)}
      <div class="options">${q.answers.map((a, i) => `<button class="offer-btn" data-action="argue" data-index="${i}">
        <em>${String.fromCharCode(65 + i)}</em>${t(a)}${icon('chevron')}</button>`).join('')}</div>
      <button class="text-btn" data-action="close">${icon('undo')}${l('감정으로 돌아가기', 'Inspect again')}</button>`)
  }

  offer(s) {
    const l = this.pick, t = this.translate
    const c = s.current
    const options = s.choices.map(opt => {
      const q = s.quote(opt)
      const price = q.cost ? money(q.cost) : l('지불 없음', 'No payment')
      if (opt.id === 'bluff') return `<button class="offer-btn gambit" data-action="bluff">
        <span>${t(opt.title)}<small>${l('적발 시 평판 −2 · 적대도 +1 · 매정 소문', 'Risk −2 stars · +1 hostility · Ruthless word')}</small></span>
        <b>${s.bluffChance}% ${l('성공', 'odds')}</b>${icon('chevron')}</button>`
      const payout = s.index === 2 ? l('빚 정산 후', 'After debt') : l('거래 후', 'New cash')
      const unsupported = s.index === 1 && opt.id === 'refuse' && !s.proof
      const repDelta = unsupported ? 0 : opt.rep
      const repTag = repDelta ? `${l('평판', 'Rep')} ${signed(repDelta)}` : ''
      const stance = s.stanceFor(opt.id)
      const stanceTag = opt.id === 'tip' ? l('비토 제보 확보', 'Vito lead')
        : opt.id === 'contract' ? l('보스 종속', 'Bound to boss')
          : s.index < 2
            ? (stance === 'honest' ? l('정직 소문', 'Honest word') : stance === 'ruthless' ? l('매정 소문', 'Ruthless word') : '')
            : (opt.id === 'blind' ? l('침묵 매수', 'Buys silence') : '')
      const baseDetail = opt.id === 'contract'
        ? l('부족한 돈을 대고 날 고용한다', 'He covers the shortfall. I work for him.')
        : payout + ' ' + money(q.cash - (s.index === 2 ? DEBT : 0))
      const detail = [baseDetail, repTag, stanceTag].filter(Boolean).join(' · ')
      return `<button class="offer-btn" data-action="settle" data-choice="${opt.id}">
        <span>${t(opt.title)}<small>${detail}</small></span>
        <b>${opt.id === 'contract' ? l('서명', 'Sign') : price}</b>${icon('chevron')}</button>`
    }).join('')
    const advice = s.rushed ? t(deadlines[s.index].text) : !s.proof
      ? [l('거짓말과 물증을 짝지어야 값을 깎을 수 있다.', 'Match a lie with evidence to negotiate a cut.'),
        l('반박에 성공해야 신고 포상금과 평판을 얻는다.', 'Expose a lie before reporting her to earn the bounty and a star.'),
        l('반박에 성공하지 못한 채 비토를 고발하면 낙인이 찍힌다.', 'Accuse Vito without exposing a lie and you’ll be marked.')][s.index] : t(c.advice)
    const opportunity = !s.authentic && !s.rushed && !s.damage
      ? l('진품 부위를 확인하면 후려치기가 열립니다.', 'Authenticate a part to unlock a bluff.') : ''
    this.open('offer', `${this.title(l('감정 결정', 'Make an offer'), t(c.item))}
      ${this.evidence(s)}<p>${advice}</p>
      ${totals(s)}
      <div class="fee-line">${l('수당', 'Fees')} <b>+${money(s.fees)}</b>
        ${s.damage ? ` · ${l('손상', 'Damage')} −${money(s.damage)}` : ''}
        ${s.index === 2 && s.allies ? ` · ${l('우군 증언', 'Allies')} +${money(s.allies * 60)}` : ''}
        ${s.surcharge ? ` · ${l('악명 할증', 'Notoriety')} +${money(s.surcharge)}` : ''}
        ${s.index === 2 && s.informant ? ` · ${l('마라의 제보', 'Mara’s tip')}` : ''}
        · ${l('보스 적대도', 'Hostility')} ${s.hostility}</div>
      <div class="options">${options}</div>
      ${opportunity ? `<small class="opportunity">${opportunity}</small>` : ''}
      ${s.rushed ? '' : `<button class="text-btn" data-action="close">${icon('undo')}${l('다시 살펴보기', 'Inspect again')}</button>`}`, !s.rushed)
  }

  menu(secret) {
    const l = this.pick
    const sections = secret ? [
      ['eye', l('주인의 눈을 피하세요. 초록색이면 안전합니다. 경고음이 들리면 물건을 놓으세요.', 'Move on green. Release everything before the boss looks back after the warning.')],
      ['balance', l('오른쪽 접시로 가짜를 끌어 무게를 맞추세요. 60초에 세 거래를 성사시켜야 합니다.', 'Drag junk onto the right pan. Balance three deals in 60 seconds.')],
      ['undo', l('1~3 선택 · Space 놓기 · Backspace 하나 빼기 · Esc 취소', '1–3 select · Space drop · Backspace undo · Esc cancel')]
    ] : [
      ['rotate', l('드래그로 물건을 돌리고, 휠이나 두 손가락으로 확대하세요. 반짝이는 점을 눌러 조사합니다.', 'Drag to rotate, wheel or pinch to zoom. Press glints to inspect.')],
      ['stamp', l('손님의 말을 누르고 증거를 들이미세요. 30초 이상 남기고 정밀 단서 2개 이상을 16초 간격으로 연이어 찾은 뒤 반박하면 한 번에 $100~200을 받습니다.', 'Tap a claim and pair it with evidence. With 30s left or more, chain two or more precise finds within 16s of each other and call out a lie for $100–200 once per visitor.')],
      ['magnet', l('녹에는 자석, 들뜬 도금에는 시약을 쓰세요. 진품에 쓰면 20초와 물건 가치를 잃습니다.', 'Test rust with the magnet and peeling metal with acid. Touch an original and lose 20s plus its value.')],
      ['warning', l('진품도 가짜라 우겨 싸게 살 수 있습니다. 적발 시 평판과 보스와의 관계가 나빠집니다.', 'Call a real piece fake to buy it cheap. Getting caught costs stars and angers the boss.')],
      ['heart', l('감정 60초. 단서 없이도 협상할 수 있습니다. 수첩을 읽거나 협상하는 동안 시간은 멈춥니다.', 'You have 60 seconds. Negotiate with any evidence, even none. Reading and bargaining pause the clock.')],
      ['tip', l('Enter 진행 · 1~5 선택 · 방향키 회전 · F 뒤집기 · U 자외선 · 3 자석 · 4 시약 · H 힌트 · N 협상 · Esc 메뉴', 'Enter advance · 1–5 choose · Arrows rotate · F flip · U UV · 3 magnet · 4 acid · H hint · N negotiate · Esc menu')]
    ]
    const opening = this.game.dataset.phase === 'opening'
    this.open('menu', `${this.title('Pawnshop Noir', l('설정 및 조작법', 'Settings & controls'))}
      <div class="languages">
        <button aria-pressed="${this.lang === 'ko'}" data-action="ko">한국어</button>
        <button aria-pressed="${this.lang === 'en'}" data-action="en">English</button>
      </div>
      <div class="instructions">${sections.map(([name, text]) =>
        `<div>${icon(name)}<span>${text}</span></div>`).join('')}</div>
      ${primary('close', opening ? l('돌아가기', 'Back') : l('계속하기', 'Resume'))}
      ${opening ? '' : `<button class="text-btn" data-action="${secret ? 'leave' : 'confirm-restart'}">${icon('retry')}
        ${secret ? l('거래를 끝내고 결산', 'End deal and settle') : l('처음부터 다시하기', 'Restart')}</button>`}`)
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
    const seenSet = new Set((preference('endings') || '').split(',').filter(k => endings[k]))
    if (session.ending && endings[session.ending]) {
      seenSet.add(session.ending)
      preference('endings', [...seenSet].join(','))
    }
    const endingOrder = [
      ['clean', l('자력 빚 청산', 'Clear $1,500 cleanly')],
      ['hook', l('비토 계약·침묵·적대', 'Contract or boss hook')],
      ['marked', l('빚 미달 또는 적발', 'Short of debt or caught')],
      ['ledger', l('3인 정직 · 15단서 · 저울 승리', '3 honest · 15 clues · win scale')]
    ]
    const dossier = endingOrder.map(([key, hint]) => {
      const item = endings[key]
      const unlocked = seenSet.has(key)
      const current = key === session.ending
      return `<span class="dossier-chip ${unlocked ? 'unlocked' : 'locked'} ${current ? 'current' : ''}">
        <b>${item.number}</b><em>${unlocked ? t(item.title) : hint}</em></span>`
    }).join('')
    const stats = [
      ['coins', l('최종 자금', 'Final cash'), money(session.cash)],
      ['star', l('평판', 'Reputation'), session.rep + ' / 5'],
      ['eye', l('적발 횟수', 'Times caught'), session.detections],
      ['book', l('발견 단서', 'Clues found'), session.discoveries]
    ]
    this.end.dataset.ending = session.ending
    this.end.innerHTML = `<div class="ending-content">
      <img src="./assets/emblem.svg" width="82" height="82" alt="">
      <div class="subtitle">${l('결말', 'Ending')} ${end.number} · ${seenSet.size} / 4</div>
      <h2>${t(end.title)}</h2>${rule}
      <p>${t(end.text)}</p>
      <small class="debt">${l('자정 결산', 'Midnight settlement')} · ${money(session.cash + DEBT)} − ${money(DEBT)}</small>
      <dl class="final-stats">${stats.map(([name, label, value]) =>
        `<div><dt>${icon(name)}${label}</dt><dd data-stat="${name}">${value}</dd></div>`).join('')}</dl>
      <div class="ending-dossier" aria-label="${l('달성한 결말', 'Unlocked endings')}">${dossier}</div>
      <h3>${l('《사기꾼의 저울》에서 계속됩니다.', 'To be continued in Scales of the Swindler…')}</h3>
      <div class="ending-actions">
        ${primary('restart', l('다시하기', 'Play again'), 'retry')}
      </div>
    </div>`
  }
}
