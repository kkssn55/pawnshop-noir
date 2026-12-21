import { icon } from './icons.js'
import { $, money, count, rule, signed, stars, primary, totals } from './markup.js'
import { cases, endings } from '../game/cases.js'
import { incidents, deadlines } from '../game/catalog.js'
import { PRECISION, CHAIN_TIME, ARGUMENT_FEE, INCIDENT_TIME, DEBT } from '../game/session.js'

export class HUD {
  constructor(lang) {
    this.lang = lang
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
    for (const button of this.game.querySelectorAll('[data-action=present],[data-action=start-balance]')) {
      button.disabled = on
    }
  }

  sound(muted) {
    const button = $('sound')
    button.innerHTML = icon(muted ? 'mute' : 'sound')
    button.title = muted ? this.pick('소리 켜기', 'Enable sound') : this.pick('음소거', 'Mute sound')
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
    $('funds').innerHTML = `${icon('coins')}<div><small>${l('보유 자금', 'Cash')}</small><strong>${money(session.cash)}</strong></div>`
    $('rep').innerHTML = `<div><small>${l('평판', 'Reputation')}</small>${stars(session.rep)}</div>`
    const index = session.index
    const progress = cases.map((_, i) => `<i class="${i <= index ? 'reached' : ''}"></i>`).join('<b></b>')
    $('stage').innerHTML = session.phase === 'secret'
      ? `<span>Secret Deal</span>${rule}`
      : `<span>Stage ${count(index + 1)} <em>/ 03</em></span><div class="track">${progress}</div>`
  }

  draw(session, muted, uv) {
    this.game.dataset.phase = session.phase
    this.header(session, muted)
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
      this.openScene()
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
    button.title = rotation
      ? active ? this.pick('세로 보기로 돌아가기', 'Return to portrait') : this.pick('가로 보기', 'Landscape view')
      : active ? this.pick('전체화면 종료', 'Exit fullscreen') : this.pick('전체화면 · 자동 가로 전환', 'Fullscreen · Auto landscape')
    button.setAttribute('aria-label', button.title)
    button.setAttribute('aria-pressed', String(!!active))
    button.innerHTML = icon(rotation ? 'phone' : active ? 'exit' : 'fullscreen')
  }

  openScene() {
    const l = this.pick
    this.opening.innerHTML = `<div class="title-block">
      <div class="chapter"><span></span><img src="./assets/emblem.svg" alt=""><span></span></div>
      <h1>Pawnshop <strong>Noir</strong></h1>
      <div class="chapter-name">Chapter Zero</div>
      <p>${l('비 내리는 뒷골목, 자정까지 갚을 빚은 <b>$1,500</b>.<br>내 손엔 <b>$1,200</b>과 전당포 열쇠 한 개.<br>오늘 밤 마피아가 맡기는 물건에서<br>거짓말을 찾아내야 이 가게를 지킬 수 있다.',
        'Rain lashes the back alley. I owe <b>$1,500</b><br>by midnight. With <b>$1,200</b> in the till, I open<br>the pawnshop for the mob. If I see through<br>their lies and turn a profit, I keep the keys.')}</p>
      ${primary('start', l('카운터에 앉기', 'Begin shift'))}
    </div>`
  }

  speak(s) {
    const l = this.pick, t = this.translate
    const c = s.current
    let actions = ''
    if (s.phase === 'intro') {
      actions = s.question === null ? `<div class="approach">${c.questions.map(([q], i) =>
        `<button class="secondary" data-action="approach" data-index="${i}">${icon('bubble')}${t(q)}${icon('chevron')}</button>`).join('')}</div>`
        : `<div class="present">${primary('present', l('감정 시작', 'Begin inspection') + ' · 60s', 'time')}
          <small>${l('반짝임을 누르세요. UV와 확대도 활용하세요. 언제든 협상할 수 있습니다.',
            'Tap glints. Try UV and zoom. You can negotiate at any time.')}</small></div>`
    } else if (s.phase !== 'receipt' && !s.asked.has(s.topic)) {
      actions = `<button class="text-btn" data-action="ask">${icon('bubble')}${t(s.topic.question)}${icon('chevron')}</button>`
    }
    this.dialogue.innerHTML = `<div class="speaker"><h2>${t(c.name)}</h2><i></i><span>${t(c.role)}</span></div>
      <p>${t(s.line)}</p>${actions}`
    if (this.busy) this.loading(true)
  }

  log(s) {
    const l = this.pick, t = this.translate
    const { current: c, found, phase } = s
    const heading = (label, symbol) => `<div class="overline">${icon(symbol)}${label}<time>${c.hour}</time></div>`
    this.ledger.classList.toggle('settled', phase === 'receipt')
    if (phase === 'receipt') {
      const { choice, delta, fees, income, net } = s.history.at(-1)
      const row = (key, value) => `<div class="quote"><span>${key}</span><b>${value}</b></div>`
      this.ledger.innerHTML = `${heading(l('거래 정산', 'Receipt'), 'coins')}<h2>${t(choice.title)}</h2>
        ${row(l('지불액', 'Paid'), money(choice.cost))}
        ${row(l('회수액', 'Proceeds'), money(income))}
        ${row(l('감정·협상 수익', 'Fees earned'), money(fees))}
        ${row(l('순수익', 'Net'), (net > 0 ? '+' : '') + money(net))}
        ${row(l('평판 변화', 'Reputation'), signed(delta) + ' ' + icon('star'))}
        ${s.departing
          ? primary('next', s.ending ? l('결말 확인', 'See ending') : l('다음 손님', 'Next customer'))
          : primary('farewell', t(c.parting), 'bubble')}`
      return
    }
    const rows = c.clues.map((clue, i) => !found.has(clue.id) ? '' : `<li>
      <button class="clue known" data-action="note" data-index="${i}">
        <span class="check">${icon('tick')}</span><span>${t(clue.title)}</span>${icon('chevron')}</button></li>`).join('')
    this.ledger.innerHTML = `${heading(l('감정 수첩', 'Appraisal'), 'book')}
      <div class="item-name"><h2>${t(c.item)}</h2>
        <div class="quote"><span>${l('요구가', 'Asking price')}</span><b>${money(c.ask)}</b></div>
      </div>
      <div class="patience">
        <div>${icon('heart')}<span>${s.complete ? l('감정 완료', 'Appraised') : l('인내심', 'Patience')}</span><b id="patience"></b></div>
        <div class="meter"><i id="patience-fill"></i></div>
      </div>
      <div class="evidence-header">
        <button class="text-btn" data-action="hint" ${s.complete ? 'hidden' : ''}>${icon('tip')}${l('힌트', 'Hint')}</button>
        ${s.witness ? `<button class="text-btn" data-action="witness" aria-label="${l('사건 기록', 'Incident note')}">${icon('eye')}</button>` : ''}
        <span class="premium" ${s.fees ? '' : 'hidden'}>+${money(s.fees)}</span>
        <strong id="combo" hidden></strong>
      </div>
      <ol>${rows || `<li class="empty">${l('단서를 찾으면 여기에 기록합니다.', 'Your findings will appear here.')}</li>`}</ol>
      <button class="primary" data-action="offer">${icon('balance')}${l('가격 협상', 'Negotiate')}</button>`
    const event = incidents[s.current.model]
    $('incident').innerHTML = `${icon(['eye', 'sound', 'bubble'][s.index])}<span><small>${t(event.title)}</small>${t(event.act)}</span>${icon('chevron')}<i></i>`
    this.inspect(s)
  }

  inspect(s) {
    const l = this.pick
    const time = Math.ceil(s.patience)
    const value = s.complete ? '✓' : count(time) + 's'
    if ($('patience').textContent !== value) $('patience').textContent = value
    $('patience-fill').style.transform = `scaleX(${s.complete ? 1 : s.patience / s.limit})`
    $('patience-fill').classList.toggle('done', s.complete)
    this.urgent(!s.complete && time <= 12)
    const combo = $('combo')
    combo.hidden = !s.streak
    if (s.streak) {
      const text = s.streak === 1 ? l('정밀', 'Precise') : `×${s.multiplier.toFixed(1)}`
      if (text !== combo.textContent) combo.textContent = text
      combo.style.setProperty('--chain', s.chain / CHAIN_TIME)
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
      <div class="lights" role="group" aria-label="${l('감정 조명', 'Inspection light')}">
        <button data-action="lamp" aria-pressed="${!uv}" title="${l('스탠드', 'Desk lamp')} (1)">
          ${icon('lamp')}${l('스탠드', 'Lamp')}</button>
        <button data-action="uv" aria-pressed="${uv}" title="UV (2 / U)">
          ${icon('uv')}${l('UV 라이트', 'UV light')}</button>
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

  setLight(uv) {
    this.game.classList.toggle('ultraviolet', uv)
    for (const btn of this.toolbar.querySelectorAll('.lights button')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.action === (uv ? 'uv' : 'lamp')))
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
    this.tip.innerHTML = icon(symbol) + `<div><strong>${text}</strong>${detail ? `<p>${detail}</p>` : ''}</div>`
    this.tip.hidden = false
    this.hideTimer = setTimeout(() => { this.tip.hidden = true }, detail ? 4900 : 2600)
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
    this.modal.innerHTML = `${dismiss ? `<button class="round close" data-action="close"
      aria-label="${this.pick('닫기', 'Close')}">${icon('close')}</button>` : ''}${html}`
    if (!this.modal.open) this.modal.show()
    else this.modal.querySelector('button')?.focus({ preventScroll: true })
    this.modal.scrollTop = 0
  }

  close() {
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
    this.open('note', `${this.title(clue.uv ? 'UV · Evidence' : 'Evidence', t(clue.title))}
      <div class="exhibit"><canvas width="150" height="150" aria-hidden="true"></canvas><p>${t(clue.description)}</p></div>
      <blockquote><b>${t(s.current.name)}</b>${t(s.asked.has(clue) ? clue.story : clue.reply)}</blockquote>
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

  evidence(s) {
    if (!s.proof) return `<small class="bluff">${this.pick('물증 없음 · 허세를 간파당할 수 있습니다', 'No evidence · They may call your bluff')}</small>`
    const proof = s.current.clues.filter(c => s.found.has(c.id)).map(c => c.title)
    if (s.witness) proof.push(incidents[s.current.model].title)
    return `<ul class="evidence-list">${proof.map(title => `<li>${icon('tick')}${this.translate(title)}</li>`).join('')}</ul>`
  }

  bargain(s) {
    const l = this.pick, t = this.translate
    const q = s.challenge
    const cap = l('협상', 'Negotiation') + ' · ' + count(s.round + 1) + ' / ' + count(s.current.challenges.length)
    if (s.answer !== null) {
      const good = s.answer === q.best
      this.open('argument', `${this.title(cap, good ? l('모순을 짚었다', 'Caught in a lie') + '  +' + money(ARGUMENT_FEE)
        : l('빈틈을 내줬다', 'They called my bluff'))}
        <p>${t(q.reason)}</p>
        <blockquote><b>${t(s.current.name)}</b>${t(good ? q.concession : q.deflect)}</blockquote>
        ${primary('proceed', s.round + 1 < s.current.challenges.length ? l('계속 묻기', 'Press on') : l('거래 조건 보기', 'Weigh the deal'))}`, false)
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
      const price = opt.cost ? money(opt.cost) : l('지불 없음', 'No payment')
      const payout = s.index === 2 ? l('빚 정산 후', 'After debt') : l('거래 후', 'New cash')
      return `<button class="offer-btn" data-action="settle" data-choice="${opt.id}">
        <span>${t(opt.title)}<small>${payout} ${money(q.cash - (s.index === 2 ? DEBT : 0))}</small></span>
        <b>${price}</b>${icon('chevron')}</button>`
    }).join('')
    const advice = s.rushed ? t(deadlines[s.index].text) : !s.proof
      ? [l('하자를 입증하지 못해 가격을 깎을 수 없다.', 'No proof of damage. The price is firm.'),
        l('증거 없이는 신고 포상금과 평판을 얻을 수 없다.', 'No evidence means no bounty or reputation gain.'),
        l('증거 없이 간부를 고발하면 조직이 등을 돌린다.', 'The family will turn on me if I accuse a capo without proof.')][s.index] : t(c.advice)
    this.open('offer', `${this.title(l('감정 결정', 'Make an offer'), t(c.item))}
      ${this.evidence(s)}<p>${advice}</p>
      ${totals(s)}
      <div class="fee-line">${l('감정과 협상 수익 포함', 'Fees included')} <b>+${money(s.fees)}</b></div>
      <div class="options">${options}</div>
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
      ['uv', l('UV로 숨은 표식을 찾으세요. 정면에서 16초 안에 연이어 찾으면 수익이 최대 2배입니다.', 'UV reveals hidden marks. Find them face-on within 16 seconds of each other for up to 2× fees.')],
      ['heart', l('감정 60초. 단서 없이도 협상할 수 있습니다. 수첩을 읽거나 협상하는 동안 시간은 멈춥니다.', 'You have 60 seconds. Negotiate with any evidence, even none. Reading and bargaining pause the clock.')],
      ['tip', l('방향키 회전 · F 뒤집기 · +/− 확대 · U 조명 · R 초기화 · Esc 메뉴', 'Arrows rotate · F flip · +/− zoom · U light · R reset view · Esc menu')]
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
        ${secret ? l('엔딩으로 돌아가기', 'Return to ending') : l('처음부터 다시하기', 'Restart')}</button>`}`)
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
    this.end.dataset.ending = session.ending
    this.end.innerHTML = `<div class="ending-content">
      <img src="./assets/emblem.svg" width="82" height="82" alt="">
      <div class="subtitle">Ending ${end.number}</div>
      <h2>${t(end.title)}</h2>${rule}
      <p>${t(end.text)}</p>
      <small class="debt">${l('자정 결산', 'Midnight settlement')} · ${money(session.cash + DEBT)} − ${money(DEBT)}</small>
      ${totals(session)}
      <h3>To be continued in Chapter 1...</h3>
      <div class="ending-actions">
        ${primary('secret', l('비밀 거래', 'Secret deal'), 'balance')}
        <button class="secondary" data-action="restart">${icon('retry')}${l('다시하기', 'Play again')}</button>
      </div>
    </div>`
  }
}
