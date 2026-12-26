import { preference } from './display.js'
import { TIP_SECONDS } from '../game/balance.js'
import { RouteBook } from '../game/routes.js'
import { chart, showHint } from './route-chart.js'
import { posterFor } from './cinema.js'
import { Inquiry } from './inquiry.js'
import { icon } from './icons.js'
import { $, money, count, rule, signed, stars, primary, totals } from './markup.js'
import { cases, endings, epilogue } from '../game/cases.js'
import { incidents, deadlines } from '../game/catalog.js'
import { PRECISION, CHAIN_TIME, ARGUMENT_FEE, INCIDENT_TIME, DEBT, WITNESS_FEE, GOODWILL_TIME } from '../game/session.js'

const tResume = (s, l) => l(
  `다음 손님은 <b>${s.current.name.ko}</b>. 앞선 거래를 전해 들었다.<br>자정까지 갚을 돈은 ${money(DEBT)}.`,
  `<b>${s.current.name.en}</b> has heard about your last deal.<br>${money(DEBT)} due at midnight.`)

// Give returning players one actionable lead without spoiling a locked ending.
function returnLead(s, book, l) {
  const found = book.seen.at(-1)
  const lead = !found.has('ledger')
    ? l('UV로 세 거짓말을 반박하라.<br>마라의 제보와 비토의 장부를 얻고 저울 3승.',
      'Use UV against all three lies. Get Mara’s tip.<br>Demand Vito’s ledger and win three deals.')
    : !found.has('clean')
      ? l('마라를 신고해 포상금을 챙겨라.<br>비토를 반박하고 저울에서 손을 떼라.',
        'Report Mara for the bounty.<br>Confront Vito and walk away from the scales.')
      : !found.has('hook')
        ? l('비토가 부족한 돈을 대준다면?<br>계약서에 서명하고 그 대가를 확인하라.',
          'Would Vito cover the shortfall?<br>Sign his contract and see what it costs.')
        : !found.has('marked')
          ? l('가게 열쇠를 담보로 비토의 침묵을 사라.<br>자정에 누가 남는지 확인하라.',
            'Try buying Vito’s silence.<br>See who stays after midnight.')
          : l('네 결말을 전부 목격했다.<br>이제 물증 열다섯 개를 한밤에 모아 보자.',
            'All four endings found.<br>Can you find all 15 clues in one night?')
  return l(`자정까지 갚을 빚 <b>$1,500</b> · <b>$300</b> 부족<br>오늘의 첫 물건은 <b>${s.current.item.ko}</b>.<br>`,
    `<b>$1,500</b> due at midnight. <b>$300</b> short.<br>First up · <b>${s.current.item.en}</b><br>`) + lead
}

export class HUD {
  constructor(lang, book = new RouteBook()) {
    this.lang = lang
    this.book = book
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
    for (const button of this.game.querySelectorAll('[data-action=present],[data-action=start-balance]')) {
      button.disabled = on
      const label = button.querySelector('.load-label')
      if (!on && label) {
        label.remove()
        button.classList.remove('waiting')
      } else if (on && !label) {
        const status = document.createElement('span')
        status.role = 'status'
        status.className = 'load-label'
        status.textContent = this.pick('준비 중 · 시간 정지', 'Loading · Clock paused')
        button.classList.add('waiting')
        button.append(status)
      }
    }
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
    document.title = l('사기꾼의 저울 · 전당포의 밤', 'Scales of the Swindler · Pawnshop Noir')
    const brand = this.game.querySelector('.brand h1')
    if (brand) brand.innerHTML = l('사기꾼의 저울 <span>전당포의 밤</span>', 'Scales of the Swindler <span>Pawnshop Noir</span>')
    $('scene').setAttribute('aria-label', l('3D 전당포 카운터', '3D pawnshop counter'))
    $('menu').title = l('설정 · 조작법 · 언어', 'Settings · Controls · Language')
    $('menu').setAttribute('aria-label', $('menu').title + ' / Settings')
    this.sound(muted)
    this.fullscreen(this.screenActive)
    $('funds').innerHTML = `${icon('coins')}<div><small>${l('보유 자금', 'Cash')}</small><strong>${money(session.cash)}</strong></div>`
    $('rep').innerHTML = `<div><small>${l('평판', 'Reputation')}</small>${stars(session.rep)}</div>`
    const index = session.index
    const short = DEBT - session.cash
    const due = short > 0 ? l(money(short)+' 부족',money(short)+' short') : l('상환 가능','Debt covered')
    const progress = cases.map((_, i) => `<i class="${i <= index ? 'reached' : ''}"></i>`).join('<b></b>')
    $('stage').innerHTML = session.phase === 'secret'
      ? `<span>${l('비밀 거래', 'Secret Deal')}</span>${rule}`
      : `<span class="stage-debt">${count(index + 1)} / 03 <em>· ${due}</em></span><div class="track">${progress}</div>`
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
    this.practice = session.practice
    this.stakes = isSecret && !session.practice ? session.scaleStakes : 'practice'
    this.markers.hidden = session.phase !== 'inspect'
    const intro = session.phase === 'intro'
    this.dialogue.hidden = isEnd || isSecret || opening
    this.ledger.hidden = this.dialogue.hidden || intro
    this.toolbar.hidden = this.ledger.hidden || session.phase === 'receipt'
    $('incident').hidden = true
    this.urgent(false)
    if (opening) {
      this.end.replaceChildren()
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
    button.title = rotation
      ? active ? this.pick('세로 보기로 돌아가기', 'Return to portrait') : this.pick('가로 보기', 'Landscape view')
      : active ? this.pick('전체화면 종료', 'Exit fullscreen') : this.pick('전체화면 · 자동 가로 전환', 'Fullscreen · Auto landscape')
    button.setAttribute('aria-label', button.title)
    button.setAttribute('aria-pressed', String(!!active))
    button.innerHTML = icon(rotation ? 'phone' : active ? 'exit' : 'fullscreen')
  }

  connection(lost) {
    const card = $('connection')
    card.hidden = !lost
    if (!lost) return
    card.innerHTML = `<p>${this.pick('3D 화면을 복구 중입니다. 시간은 멈춰 있습니다.', 'Restoring graphics. The clock is paused.')}</p>
      <button class="primary">${this.pick('마지막 저장부터 다시 열기', 'Reload from checkpoint')}</button>`
    card.querySelector('button').onclick = () => location.reload()
    card.querySelector('button').focus()
  }

  openScene(session) {
    const l = this.pick
    this.opening.innerHTML = `<div class="opening-tools"><button class="vault-open" data-action="vault">
      ${icon('rotate')}${l('3D 진열장', '3D collection')}</button>
      ${this.book.count ? `<button class="archive-open" data-action="archive">
        ${icon('book')}${l('분기 기록','Routes')} <b>${this.book.unlocked}/4</b></button>` : ''}
      </div><div class="title-block">
      <div class="chapter"><span></span><img src="./assets/emblem.svg" alt=""><span></span></div>
      <h1>${l('사기꾼의 <strong>저울</strong>', 'Scales of the <strong>Swindler</strong>')}</h1>
      <div class="chapter-name">${l('전당포의 밤', 'Pawnshop Noir')}</div>
      <p>${session.settlement
        ? l('세 손님이 떠났다. 서랍 밑에서 저울을 꺼냈다.<br>주인이 한눈판 사이 <b>가짜</b>를 올려라.',
          'All three are gone. The scales wait in the drawer.<br>Slip in the <b>fakes</b> while the boss looks away.')
        : session.index ? tResume(session, l)
          : this.book.count ? returnLead(session, this.book, l)
          : l('자정까지 갚을 빚 <b>$1,500</b>. <b>$300</b>이 모자란다.<br>항구에 총성이 울린 건 <b>22:10</b>.<br>' +
            (session.current.model === 'watch' ? '그때 멈춘 시계를 든 손님이 들어왔다.' : '세 손님이 같은 총성에 대해 거짓말한다.') +
            '<br>거짓말에 값을 매기고, 마지막엔 저울을 속여라.',
          'I owe <b>$1,500</b> by midnight. I’m <b>$300</b> short.<br>One shot at the docks. <b>22:10.</b><br>' +
            (session.current.model === 'watch' ? 'A stranger brings a watch stopped at that minute.' : 'Three visitors. Three lies about the same shot.') +
            '<br>Price their lies. Then cheat the scales.')}</p>
      ${session.index ? `<div class="resume">
        <span>${session.settlement ? l('저울','Scales') : l('손님 ','Visitor ') + (session.index + 1) + '/3'} · ${money(session.cash)} · ${l('평판','Rep')} ${session.rep}</span>
        <button data-action="confirm-restart">${l('처음부터', 'New shift')}</button></div>` : ''}
      ${primary('start', session.settlement ? l('저울부터 이어하기', 'Resume at scales') :
         session.index ? l('이어서 앉기', 'Resume shift') : l('첫 손님 받기', 'Open for business'))}
      <button class="prologue" data-action="demo">${icon('balance')}${l('저울 연습', 'Practice weighing')}${icon('chevron')}</button>
    </div>`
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
        : `<div class="present">${primary('present', l('감정 시작', 'Begin inspection') + ' · ' + s.limit + 's', 'time')}
          <small>${l('UV 추적으로 빛나는 흔적을 찾으세요. 그 증거로 거짓말을 반박하면 값이 내려갑니다.',
            'Tap UV guide, inspect the glint, then match the evidence to a lie to cut the price.')}</small></div>`
    }
    const opening = s.phase === 'intro' && s.question !== null ? `<p class="first-offer">${t(c.opening)}</p>` : ''
    this.dialogue.innerHTML = `<div class="speaker"><h2>${t(c.name)}</h2><i></i><span>${t(c.role)}</span></div>
      <p>${t(s.line)}</p>${opening}${actions}`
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
        caught && l('보스 적대도', 'Hostility') + ' ' + s.hostility,
        advance && l('비토의 대납', 'Vito covers') + ' ' + money(advance),
        damage && l('손상 배상', 'Damage') + ' −' + money(damage),
        s.index < 2 && s.goodwillForNext && l(
          `${s.lineup[s.index+1].name.ko} 감정 ${signed(s.goodwillForNext * GOODWILL_TIME)}초`,
          `${s.lineup[s.index+1].name.en} ${signed(s.goodwillForNext * GOODWILL_TIME)}s`),
        choice.id === 'tip' && l(`저울 빈틈 +${TIP_SECONDS}초`, `Scale opening +${TIP_SECONDS}s`),
        s.index === 2 && s.truthful && s.settlement === 'clean' && l('장부 확보 · 저울 3승 도전', 'Ledger in hand · Win 3 deals'),
        this.temporary && l('이 탭에서만 저장', 'Saved in this tab only')
      ].filter(Boolean).join(' · ')
      this.ledger.innerHTML = `${heading(l('거래 정산', 'Receipt'), 'coins')}<h2>${title}</h2>
        ${note ? `<small class="receipt-note">${note}</small>` : ''}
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
        <button class="text-btn" data-action="hint" data-guide="${!!s.uvTarget && !s.uvLead}" ${s.complete ? 'hidden' : ''}>${icon('tip')}<span>${s.uvTarget && !s.uvLead ? l('UV 추적', 'UV guide') : l('힌트', 'Hint')}</span></button>
        ${s.witness ? `<button class="text-btn" data-action="witness" aria-label="${l('사건 기록', 'Incident note')}">${icon('eye')}</button>` : ''}
        ${this.inquiry.reports(s)}
        <span class="premium" ${s.fees ? '' : 'hidden'}>+${money(s.fees)}</span>
        <strong id="combo" hidden></strong>
      </div>
      ${s.damage ? `<small class="damaged">${l('손상', 'Damage')} −${money(s.damage)} · ${l('잔존 가치', 'Value')} ${money(s.value)}</small>` : ''}
      <ol>${rows || `<li class="empty">${s.tests.size ? l('검사 결과를 눌러 대사와 대조하세요.', 'Tap a test result to match it to a claim.') : l('UV 추적 → 빛나는 흔적 터치', 'UV guide → tap the glint')}</li>`}</ol>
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

  guideLight(seeking) {
    const guide = this.ledger.querySelector('[data-guide=true] span')
    if (!guide) return
    guide.textContent = seeking ? this.pick('빛을 누르세요', 'Tap the glint') : this.pick('UV 추적', 'UV guide')
    guide.parentNode.setAttribute('aria-pressed',String(seeking))
  }

  setLight(uv, tool = null) {
    if (!uv || tool) this.guideLight(false)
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
    this.open('note', `${this.title((clue.uv ? 'UV · ' : '') + l('물증', 'Evidence'), t(clue.title))}
      <div class="exhibit"><canvas width="150" height="150" aria-hidden="true"></canvas><p>${t(clue.description)}</p></div>
      <blockquote><b>${t(s.current.name)}</b>${t(s.asked.has(clue) ? clue.story : clue.reply)}</blockquote>
      ${clue.id === s.file.original.id && s.canBluff ? `<div class="verified">${icon('tick')}<span>${t(s.file.original.proof)} ${l('협상에서 허세를 부릴 수 있습니다.', 'You can now bluff at the table.')}</span></div>` : ''}
      ${s.called.size < s.file.claims.length ? `<button class="secondary counter-proof" data-action="use-proof" data-proof="${clue.id}">${icon('link')}${l('이 증거로 반박', 'Call out with this')}</button>` : ''}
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

  toggleInterrogation(s) {
    if (this.active !== 'offer' || !s.interrogation) return
    const answer = this.modal.querySelector('#uv-answer')
    answer.hidden = !answer.hidden
    this.modal.querySelector('[data-action=interrogate]').setAttribute('aria-expanded', String(!answer.hidden))
    if (!answer.hidden) answer.scrollIntoView({block:'nearest'})
  }

  offer(s) {
    const l = this.pick, t = this.translate
    const c = s.current
    const options = s.choices.map(opt => {
      const q = s.quote(opt)
      const price = opt.id === 'tip' ? l(`저울 +${TIP_SECONDS}초`, `+${TIP_SECONDS}s`)
        : q.cost ? money(q.cost) : q.income ? '+' + money(q.income) : l('지불 없음', 'No payment')
      if (opt.id === 'bluff') return `<button class="offer-btn gambit" data-action="bluff">
        <span>${t(opt.title)}<small>${l('적발 시 평판 −2 · 적대도 +1', 'Risk −2 stars · +1 hostility')}</small></span>
        <b>${s.bluffChance}% ${l('성공', 'odds')}</b>${icon('chevron')}</button>`
      const payout = s.index === 2 ? l('빚 정산 후', 'After debt') : l('거래 후', 'New cash')
      const balance = payout + ' ' + money(q.cash - (s.index === 2 ? DEBT : 0))
      const detail = opt.id === 'contract' ? l('부족한 돈을 대고 날 고용한다', 'He covers the shortfall. I work for him.')
        : opt.id === 'tip' ? l('포상금 $100 포기 · ' + balance, 'Give up $100 · ' + balance)
        : s.index === 2 && opt.id === 'confront' && !s.proof ? l('증거 없음 · 무고의 위험', 'No proof · Risk of a false accusation')
        : balance
      return `<button class="offer-btn" data-action="settle" data-choice="${opt.id}">
        <span>${t(opt.title)}<small>${detail}</small></span>
        <b>${opt.id === 'contract' ? l('서명', 'Sign') : price}</b>${icon('chevron')}</button>`
    }).join('')
    const advice = s.rushed ? t(deadlines[s.index].text)
      : s.index === 1 && s.choices.some(x=>x.id === 'tip') ?
        l(`신고하면 $100. 마라를 보내 주면 비토의 정보와 저울에서 ${TIP_SECONDS}초씩 더 얻는다.`,
          `Report Mara for $100 or let her go for a lead on Vito and ${TIP_SECONDS}s more on every opening.`)
      : !s.proof
      ? [l('거짓말과 물증을 짝지어야 값을 깎을 수 있다.', 'Match a lie with evidence to negotiate a cut.'),
        l('반박에 성공해야 신고 포상금과 평판을 얻는다.', 'Expose a lie before reporting her to earn the bounty and a star.'),
        l('반박에 성공하지 못한 채 비토를 고발하면 낙인이 찍힌다.', 'Accuse Vito without exposing a lie and you’ll be marked.')][s.index] : t(c.advice)
    const opportunity = !s.authentic && !s.rushed && !s.damage
      ? l('진품 부위를 확인하면 후려치기가 열립니다.', 'Authenticate a part to unlock a bluff.') : ''
    const reply = s.interrogation
    const interrogation = s.rushed ? '' : `<div class="uv-line">
      <button data-action="interrogate" aria-expanded="false" ${reply ? 'aria-controls="uv-answer"' : 'disabled'}>
        ${icon(reply ? 'uv' : 'lock')}${l('진실 추궁', 'Press for truth')}
        <small>${reply ? t(s.uvLead.title) : l('UV 흔적 필요', 'Find a UV mark')}</small>
        <b>UV ${s.truthCount}/3</b></button>
      ${reply ? `<blockquote hidden id="uv-answer"><b>${t(c.name)}</b>${t(reply)}</blockquote>` : ''}
    </div>`
    this.open('offer', `${this.title(l('감정 결정', 'Make an offer'), t(c.item))}
      ${this.evidence(s)}<p>${advice}</p>
      ${totals(s)}
      <div class="fee-line">${l('수당', 'Fees')} <b>+${money(s.fees)}</b>
        ${s.damage ? ` · ${l('손상', 'Damage')} −${money(s.damage)}` : ''}
        ${s.index === 2 && s.allies ? ` · ${l('증인 수당', 'Witness fee')} +${money(s.allies * WITNESS_FEE)}` : ''}
        ${s.surcharge ? ` · ${l('악명 할증', 'Surcharge')} +${money(s.surcharge)}` : ''}
        ${s.index === 2 && s.informant ? ` · ${l('마라의 제보', 'Mara’s tip')}` : ''}
        · ${l('보스 적대도', 'Hostility')} ${s.hostility}</div>
      ${interrogation}
      <div class="options">${options}</div>
      ${opportunity ? `<small class="opportunity">${opportunity}</small>` : ''}
      ${s.rushed ? '' : `<button class="text-btn" data-action="close">${icon('undo')}${l('다시 살펴보기', 'Inspect again')}</button>`}`, !s.rushed)
  }

  menu(secret) {
    const l = this.pick
    const sections = secret ? [
      ['eye', l('한눈파는 중에만 올리세요. 돌아본다는 표시나 경고음이 나오면 손을 떼세요.', 'Move on green. Release everything before the boss looks back after the warning.')],
      ['balance', l('가짜를 누르고 오른쪽 접시를 누르거나 끌어 놓으세요. 60초에 세 거래를 성사시키세요.', 'Select an item and tap the right pan, or drag. Balance three deals in 60 seconds.')],
      ['stamp', l('수평을 유지하거나 거래를 확정하세요. 붉은 천으로 물건을 덮으면 35G를 더 받아요.', 'Hold level or seal the deal. Lay velvet over a pile for 35G extra.')],
      ['coins', l('거래 사이에 무료 특전 하나와 상점이 열립니다. G는 이 판에서만 쓸 수 있어요.', 'Choose one free perk, then shop between lots. Spend G during this run only.')],
      ['undo', l('1~5 선택 · Space 놓기/확정 · Backspace 빼기 · R 되감기 · Esc 취소', '1–5 select · Space drop/seal · Backspace undo · R rewind · Esc cancel')]
    ] : [
      ['rotate', l('드래그로 물건을 돌리고, 휠이나 두 손가락으로 확대하세요. 반짝이는 점을 눌러 조사합니다.', 'Drag to rotate, wheel or pinch to zoom. Press glints to inspect.')],
      ['stamp', l('손님의 말을 누르고 증거를 들이미세요. 30초 이상 남기고 정밀 단서 2개 이상을 16초 간격으로 연이어 찾은 뒤 반박하면 한 번에 $100~200을 받습니다.', 'Tap a claim and pair it with evidence. With 30s left or more, chain two or more precise finds within 16s of each other and call out a lie for $100–200 once per visitor.')],
      ['magnet', l('녹에는 자석, 들뜬 도금에는 시약을 쓰세요. 진품에 쓰면 20초와 물건 가치를 잃습니다.', 'Test rust with the magnet and peeling metal with acid. Touch an original and lose 20s plus its value.')],
      ['warning', l('진품도 가짜라 우겨 싸게 살 수 있습니다. 적발 시 평판과 보스와의 관계가 나빠집니다.', 'Call a real piece fake to buy it cheap. Getting caught costs stars and angers the boss.')],
      ['heart', l('감정은 기본 60초입니다. 앞선 거래에 따라 8초가 늘거나 줄어요. 수첩과 협상 중에는 시간이 멈춥니다.', 'You start with 60 seconds. Earlier deals can add or cost 8 seconds. Reading and bargaining pause the clock.')],
      ['tip', l('방향키 회전 · F 뒤집기 · +/− 확대 · U 자외선 · 3 자석 · 4 시약 · R 초기화 · Esc 메뉴', 'Arrows rotate · F flip · +/− zoom · U UV · 3 magnet · 4 acid · R reset · Esc menu')]
    ]
    const opening = this.game.dataset.phase === 'opening'
    this.open('menu', `${this.title(l('사기꾼의 저울','Scales of the Swindler'), l('설정 및 조작법', 'Settings & controls'))}
      <div class="languages">
        <button aria-pressed="${this.lang === 'ko'}" data-action="ko">한국어</button>
        <button aria-pressed="${this.lang === 'en'}" data-action="en">English</button>
      </div>
      <div class="languages aids">
        <button aria-pressed="${!!this.lowMotion}" data-action="motion">${l('동작 줄이기', 'Reduce motion')}</button>
        <button aria-pressed="${preference('captions') !== 'false'}" data-action="captions-menu">${l('영상 자막', 'Film captions')}</button>
      </div>
      <div class="instructions">${sections.map(([name, text]) =>
        `<div>${icon(name)}<span>${text}</span></div>`).join('')}</div>
      ${primary('close', opening ? l('돌아가기', 'Back') : l('계속하기', 'Resume'))}
      ${opening ? '' : `<button class="text-btn" data-action="${secret ? 'leave' : 'confirm-restart'}">${icon('retry')}
        ${secret ? this.practice ? l('타이틀로', 'Back to title') : l('거래를 끝내고 결산', 'End deal and settle') : l('처음부터 다시하기', 'Restart')}</button>`}`)
  }

  confirmRestart() {
    const l = this.pick
    this.open('confirm', `${this.title(l('전당포의 밤', 'Pawnshop Noir'), l('처음부터 다시할까요?', 'Restart the game?'))}
      <p>${l('진행 중인 거래와 단서가 사라집니다. 완주한 회차는 기록에 남습니다.', 'Your current shift will be lost. Completed runs will stay in the archive.')}</p>
      ${primary('restart', l('다시하기', 'Restart'), 'retry')}
      <button class="text-btn" data-action="close">${l('취소', 'Cancel')}</button>`)
  }

  archive(index) {
    if (!this.book.runs[index]) return
    const step = index - this.runIndex
    this.runIndex = index
    this.open('archive', chart(this.book, index, this.pick, true))
    const pager = this.modal.querySelector(`[data-step="${step}"]:enabled`)
    const fallback = this.modal.querySelector('.turn:enabled') || this.modal.querySelector('.close')
    const focus = pager || fallback
    focus.focus({ preventScroll: true })
  }

  routeHint(stage, key) {
    showHint(this.active === 'archive' ? this.modal : this.end, stage, key, this.pick)
  }

  consequence(s) {
    const l = this.pick
    if (s.scaleResult === 'caught') return l('주인에게 들켰다. 다음엔 경고 전에 손을 떼자.', 'Caught. Release before the warning next time.')
    if (s.ending === 'marked') {
      if (s.cash < 0) return l(`${money(-s.cash)} 부족했다. 다음엔 증거로 매입가를 낮추자.`, `Short by ${money(-s.cash)}. Use proof to cut prices.`)
      return s.exposed >= 2 ? l('허세가 두 번 들통났다. 진품을 제값에 사 보자.', 'Two bluffs exposed. Try paying a fair price.')
        : l('증거가 없었다. 비토의 거짓말부터 반박하자.', 'No proof. Disprove one of Vito’s claims first.')
    }
    if (s.ending === 'hook') {
      const id = s.history.at(-1).choice.id
      if (id === 'contract') return l('서명이 날 묶었다. 다음엔 두 증인을 확보하자.', 'Bound by my signature. Secure two witnesses next time.')
      if (id === 'blind') return l('침묵을 샀다. 다음엔 비토를 고발하자.', 'I paid for silence. Try confronting Vito.')
      return l('신뢰를 잃었다. 다음엔 평판 세 칸을 지키자.', 'Trust lost. Keep three stars next time.')
    }
    if (s.ending === 'ledger') return l('세 이름, 한 사건. 다음 밤엔 다른 물건이 온다.', 'Three names, one case. New items next shift.')
    if (s.truthful) return l('장부가 눈앞이었다. 저울 세 판을 이겨 보자.', 'The ledger was close. Win three deals next time.')
    if (s.truthCount < 3) return l('장부의 빈칸은 세 손님의 UV 흔적에 있다.', 'Three UV traces hold the missing story.')
    return l('세 거짓말을 반박하고 마라의 제보로 장부를 열자.', 'Disprove all three lies. Ask Mara for a tip.')
  }

  ending(session) {
    const l = this.pick, t = this.translate
    const end = endings[session.ending]
    const stats = [
      ['coins', l('최종 자금', 'Final cash'), money(session.cash)],
      ['star', l('평판', 'Reputation'), session.rep + ' / 5'],
      ['eye', l('적발 횟수', 'Times caught'), session.detections],
      ['book', l('물증·검사', 'Finds + tests'), session.discoveries]
    ]
    this.end.dataset.ending = session.ending
    this.end.scrollTop = 0
    this.end.innerHTML = `<div class="ending-spread"><div class="ending-content">
      <div class="ending-still" style="background-image:url('${posterFor(session.ending)}')" aria-hidden="true"></div>
      <div class="subtitle">${l('결말', 'Ending')} ${end.number} · UV ${session.truthCount}/3</div>
      <h2>${t(end.title)}</h2>
      <p>${t(epilogue(session))}</p>
      <small class="debt">${l('자정 결산', 'Midnight settlement')} · ${money(session.cash + DEBT)} − ${money(DEBT)}</small>
      <dl class="final-stats">${stats.map(([name, label, value]) =>
        `<div><dt>${icon(name)}${label}</dt><dd data-stat="${name}">${value}</dd></div>`).join('')}</dl>
      <h3>${this.consequence(session)}</h3>
      <div class="ending-actions">
        ${primary('restart', l('다른 밤 열기', 'Another night'), 'retry')}
      </div>
      <div class="ending-reels">
        <button class="text-btn" data-action="replay" data-film="teaser">${icon('play')}${l('저울 장면','Replay scales')}</button>
        <button class="text-btn" data-action="replay" data-film="${session.ending}">${icon('play')}${l('결말 다시 보기','Replay ending')}</button>
      </div>
    </div>
    ${chart(this.book, this.book.count - 1, l)}</div>`
  }
}
