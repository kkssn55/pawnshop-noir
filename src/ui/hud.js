import { icon } from './icons.js'
import { cases, endings } from '../game/cases.js'
import { ROUNDS, WEIGHTS } from '../game/balance.js'

const $ = id => document.getElementById(id)
const money = n => (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US')
const count = n => String(n).padStart(2, '0')
const rule = '<i class="filigree" aria-hidden="true"><i></i></i>'
const signed = n => n > 0 ? '+' + n : String(n)
function stars(n) {
  return `<span class="stars" aria-label="${n} / 5">${Array.from({ length: 5 },
    (_, i) => icon('star', i < n ? 'on' : '')).join('')}</span>`
}
function primary(action, label, image = 'arrow') {
  return `<button class="primary" data-action="${action}">${label} ${icon(image)}</button>`
}
function totals(session) {
  return `<div class="totals">${icon('coins')} ${money(session.cash)} <i class="divider"></i> ${stars(session.rep)}</div>`
}

export class HUD {
  constructor(lang) {
    this.lang = lang
    this.game = $('game')
    this.modal = $('overlay')
    this.tip = $('tip')
    this.lastNote = null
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
    const isEnd = session.phase === 'ending'
    const isSecret = session.phase === 'secret'
    this.end.hidden = !isEnd
    this.balance.hidden = !isSecret
    this.markers.hidden = session.phase !== 'inspect'
    this.ledger.hidden = this.dialogue.hidden = isEnd || isSecret
    this.toolbar.hidden = isEnd || isSecret || session.phase === 'receipt'
    if (isEnd) {
      this.ending(session)
      return
    }
    if (isSecret) return
    this.speak(session)
    this.log(session)
    this.lights(uv)
    this.prepareMarkers(session)
  }

  speak(session) {
    const { current, line, asked, phase } = session
    const t = this.translate
    this.dialogue.innerHTML = `
      <div class="speaker"><h2>${t(current.name)}</h2><i></i><span>${t(current.role)}</span></div>
      <p>${t(line)}</p>
      ${!asked && phase !== 'receipt' ? `<button class="text-btn" data-action="ask">
        ${icon('bubble')}${t(session.topic.question)}${icon('chevron')}</button>` : ''}`
  }

  log(session) {
    const l = this.pick, t = this.translate
    const { current, found, history, phase, complete } = session
    this.ledger.classList.toggle('settled', phase === 'receipt')
    const heading = (label, symbol) => `<div class="overline">${icon(symbol)}${label}<time>${current.hour}</time></div>`
    if (phase === 'receipt') {
      const { choice, delta } = history.at(-1)
      this.ledger.innerHTML = `
        ${heading(l('거래 정산', 'Receipt'), 'coins')}
        <h2>${t(choice.title)}</h2>
        <div class="quote"><span>${l('지불 금액', 'Paid')}</span><b>${money(choice.cost)}</b></div>
        <div class="quote"><span>${l('평판 변화', 'Reputation')}</span><b>${signed(delta)} ${icon('star')}</b></div>
        ${primary('next', session.ending ? l('결말 확인', 'See ending') : l('다음 손님', 'Next customer'))}`
      return
    }
    const rows = current.clues.map((c, i) => {
      const known = found.has(c.id)
      return `<li>
        <button class="clue ${known ? 'known' : ''}" data-action="note" data-index="${i}"
          title="${known ? l('단서 자세히 보기', 'Read evidence') : l('조사 힌트', 'Show hint')}">
          <span class="check">${known ? icon('tick') : '?'}</span>
          <span>${t(known ? c.title : c.lead)}</span>
          ${c.uv && !known ? '<small class="uv-tag">UV</small>' : ''}${icon('chevron')}
        </button>
      </li>`
    }).join('')
    this.ledger.innerHTML = `
      ${heading(l('감정 수첩', 'Appraisal'), 'book')}
      <div class="item-name"><h2>${t(current.item)}</h2>
      <div class="quote"><span>${l('요구가', 'Asking price')}</span><b>${money(current.ask)}</b></div></div>
      <div class="evidence-header"><span>${l('발견한 단서', 'Evidence')}</span>
        <strong>${found.size} <span>/ ${current.clues.length}</span></strong></div>
      <ol>${rows}</ol>
      <button class="primary ${complete ? '' : 'locked'}" data-action="offer"
        aria-label="${l('감정 결정', 'Appraise')}${complete ? '' : l(', 모든 단서 필요', ', all clues required')}">
        ${icon(complete ? 'balance' : 'lock')} ${l('감정 결정', 'Appraise')}
      </button>`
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

  open(kind, html, dismiss = true) {
    this.active = kind
    this.tip.hidden = true
    this.modal.className = 'paper ' + kind
    this.modal.innerHTML = `${dismiss ? `<button class="round close" data-action="close"
      aria-label="${this.pick('닫기', 'Close')}">${icon('close')}</button>` : ''}${html}`
    if (!this.modal.open) this.modal.showModal()
    else this.modal.querySelector('button')?.focus({ preventScroll: true })
    this.modal.scrollTop = 0
  }

  close() {
    this.active = null
    this.modal.close()
    this.modal.replaceChildren()
  }

  title(eyebrow, text) {
    return `<div class="subtitle">${eyebrow}</div><h2 id="modal-title">${text}</h2>${rule}`
  }

  note(clue, found) {
    const l = this.pick, t = this.translate
    this.lastNote = clue
    this.open('note', `${this.title(found ? 'Evidence' : 'Inspection hint', t(found ? clue.title : clue.lead))}
      <p>${t(found ? clue.description : clue.hint)}</p>
      ${primary(found ? 'close' : 'focus', found ? l('수첩 덮기', 'Return') : l('그쪽으로 돌리기', 'Turn to this side'), found ? 'book' : 'rotate')}`)
  }

  offer(session) {
    const l = this.pick, t = this.translate
    const c = session.current
    const options = c.options.map(opt => {
      const balance = session.cash - opt.cost
      const warning = balance <= 0 ? `<small>${l('거래 후 잔액', 'Cash after deal')} ${money(balance)}</small>` : ''
      return `<button class="offer-btn" data-action="settle" data-choice="${opt.id}">
        <span>${t(opt.title)}${warning}</span><b>${money(opt.cost)}</b>${icon('chevron')}</button>`
    }).join('')
    this.open('offer', `${this.title(l('감정 결정', 'Make an offer'), t(c.item))}
      <ul class="evidence-list">${c.clues.map(clue => `<li>${icon('tick')}${t(clue.title)}</li>`).join('')}</ul>
      <p>${t(c.advice)}</p>
      ${totals(session)}
      <div class="options">${options}</div>
      <button class="text-btn" data-action="close">${icon('undo')}${l('다시 살펴보기', 'Inspect again')}</button>`)
  }

  menu(secret) {
    const l = this.pick
    const sections = secret ? [
      ['scale', l('왼쪽 주머니와 오른쪽 추의 무게를 맞추세요.', 'Match the bag on the left with weights on the right.')],
      ['time', l('60초 안에 3회 성공하세요. 이 메뉴를 열면 시간이 멈춥니다.', 'Balance three bags in 60 seconds. This menu pauses the clock.')],
      ['undo', l('1~4 키로 추를 추가하고 Backspace로 마지막 추를 뺍니다.', 'Press 1–4 to add weights. Backspace removes the last one.')]
    ] : [
      ['rotate', l('물건을 드래그해 돌리세요. 휠이나 두 손가락으로 확대하고, 뒤집기로 반대편을 봅니다.', 'Drag to rotate. Use the wheel or pinch to zoom. Flip to see the other side.')],
      ['uv', l('UV 라이트로 숨겨진 표식을 찾아 빛나는 점을 누르세요. 막히면 수첩의 단서를 눌러 보세요.', 'UV reveals secret marks. Tap glowing spots. Open a notebook entry for a hint.')],
      ['balance', l('단서를 모두 찾으면 감정 결정을 내립니다. 세 손님과의 거래로 자금과 평판이 달라집니다.', 'Find all the clues to appraise each item. Your deals determine your cash and reputation.')],
      ['tip', l('방향키 회전 · F 뒤집기 · +/− 확대 · U 조명 · R 시점 초기화 · Esc 메뉴', 'Arrows rotate · F flip · +/− zoom · U light · R reset view · Esc menu')]
    ]
    this.open('menu', `${this.title('Pawnshop Noir', l('설정 및 조작법', 'Settings & controls'))}
      <div class="languages">
        <button aria-pressed="${this.lang === 'ko'}" data-action="ko">한국어</button>
        <button aria-pressed="${this.lang === 'en'}" data-action="en">English</button>
      </div>
      <div class="instructions">${sections.map(([name, text]) =>
        `<div>${icon(name)}<span>${text}</span></div>`).join('')}</div>
      ${primary('close', l('계속하기', 'Resume'))}
      <button class="text-btn" data-action="${secret ? 'leave' : 'confirm-restart'}">${icon('retry')}
        ${secret ? l('엔딩으로 돌아가기', 'Return to ending') : l('처음부터 다시하기', 'Restart')}</button>`)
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
      ${totals(session)}
      <h3>To be continued in Chapter 1...</h3>
      <div class="ending-actions">
        ${primary('secret', l('비밀 거래', 'Secret deal'), 'balance')}
        <button class="secondary" data-action="restart">${icon('retry')}${l('다시하기', 'Play again')}</button>
      </div>
    </div>`
  }

  buildBalance(state) {
    const l = this.pick
    const ready = state.status === 'ready'
    this.balance.innerHTML = `
      <div class="balance-title">
        <div class="overline"><span>${l('거래', 'Bag')} <strong id="round"></strong> / ${ROUNDS}</span>
          <span class="clock">${icon('time')}<b id="remaining">01:00</b></span></div>
        <h2>${l('밀수꾼의 천칭', 'Scales of the Swindler')}</h2>
        <div id="balance-message" role="status"></div>
        <div class="meter"><i id="hold"></i></div>
      </div>
      <div class="pans"><span>${l('밀수품', 'Cargo')} <b>? g</b></span><span>${l('추', 'Weights')} <b id="grams"></b></span></div>
      <div class="weigh-controls">
        ${ready ? `<p>${l('오른쪽 접시에 추를 올려 1.2초간 수평을 유지하세요.', 'Add weights to the right pan. Keep it level for 1.2 seconds.')}</p>
          ${primary('start-balance', l('비밀 거래 시작', 'Start the deal'), 'time')}
          <button class="text-btn" data-action="leave">${l('돌아가기', 'Go back')}</button>`
        : `<div class="weights">${WEIGHTS.map(value =>
          `<button data-action="weight" data-weight="${value}">${icon('scale')}+${value}g</button>`).join('')}</div>
          <div class="undo-row">
            <button data-action="undo" class="text-btn">${icon('undo')}${l('하나 빼기', 'Undo')}</button>
            <button data-action="clear" class="text-btn">${icon('retry')}${l('전부 빼기', 'Clear pan')}</button>
          </div>`}
      </div>`
    this.lastReadings = {}
    this.readBalance(state)
  }

  readBalance(state) {
    const l = this.pick
    const left = Math.ceil(state.remaining)
    const readings = {
      remaining: count(Math.floor(left / 60)) + ':' + count(left % 60),
      round: state.round + 1,
      grams: state.total + ' g',
      'balance-message': state.status === 'ready' ? l('60초 안에 세 번 균형을 맞추세요.', 'Balance three bags in 60 seconds.')
        : state.difference > 0 ? l('왼쪽이 무겁습니다. 추를 더하세요.', 'Left side heavy. Add weight.')
          : state.difference < 0 ? l('오른쪽이 무겁습니다. 추를 빼세요.', 'Right side heavy. Remove weight.')
            : l('수평을 유지하세요…', 'Hold it steady…')
    }
    for (const [key, value] of Object.entries(readings)) {
      if (this.lastReadings[key] !== value) $(key).textContent = value
    }
    if (this.lastReadings.grams !== readings.grams) {
      for (const button of this.balance.querySelectorAll('.weights button, .undo-row button')) {
        button.disabled = !state.canAdjust(Number(button.dataset.weight) || button.dataset.action)
      }
    }
    $('hold').style.transform = 'scaleX(' + state.progress + ')'
    $('remaining').classList.toggle('urgent', left <= 10)
    this.lastReadings = readings
  }

  balanceResult(state) {
    const l = this.pick
    const won = state.status === 'won'
    this.open('result', `${this.title('Secret Deal', won ? l('거래 성사', 'Deal sealed') : l('시간 초과', 'Time’s up'))}
      <p>${won ? l('세 주머니의 무게가 일치했다. 마라가 조용히 명함 한 장을 밀어 넣었다.', 'Three perfect measures. Mara slides a business card across the counter.')
        : l('배가 떠났다. 다음 배가 오면 다시 기회가 있다.', 'The ship has sailed. There’s always the next one.')}</p>
      ${won ? `<div class="teaser">${icon('balance')}<span>Scales of the Swindler — Coming to Steam</span></div>` : ''}
      ${primary(won ? 'leave' : 'retry', won ? l('엔딩으로 돌아가기', 'Return to ending') : l('비밀 거래 재도전', 'Try again'), won ? 'arrow' : 'retry')}
      <button class="text-btn" data-action="${won ? 'retry' : 'leave'}">
        ${won ? l('한 번 더 도전', 'Play again') : l('엔딩으로 돌아가기', 'Return to ending')}</button>`, false)
  }
}
