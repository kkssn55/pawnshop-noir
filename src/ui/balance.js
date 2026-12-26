import { $, primary, count } from './markup.js'
import { icon } from './icons.js'
import { GOODS, MASS, ROUNDS } from '../game/balance.js'

export class BalanceView {
  constructor(hud) {
    this.hud = hud
    this.root = hud.balance
  }

  build(state) {
    const l = this.hud.pick
    this.root.dataset.status = state.status
    const brief = state.status === 'brief'
    if (brief || state.status === 'ready') {
      this.root.innerHTML = `<div class="brief">
        <div class="speaker"><h2>${brief ? l('전당포 주인', 'The boss') : l('나', 'Me')}</h2>
          <i></i><span>${l('사기꾼의 저울', 'Scales of the Swindler')}</span></div>
        <p>${brief ? l('비토가 자넬 시험해 보라더군. 이 황동 저울에 내 몫 세 주머니를 달겠네. 오른쪽에 같은 무게로 진짜 보석을 쌓아 봐.',
          'Vito says I should test you. My three bags go on the left of this brass scale. Match each weight with real gems on the right.')
          : l('진짜 보석은 내 소매로. 초록불에만 가짜를 오른쪽 접시로 끌자. 무거우면 하나 빼고, 경고음이 울리면 손을 뗀다.',
            'The real gems go up my sleeve. Move fakes to the right pan on green. Too heavy? Take one back. Hands off at the warning.')}</p>
        ${brief ? primary('talk', l('어디 한번 재 보시죠.', 'Let’s weigh them.'), 'bubble') :
          primary('start-balance', l('비밀 거래 시작 · 60초', 'Start the deal · 60s'), 'time')}
        <button data-action="leave" class="text-btn">${l('거래를 거절하고 결산', 'Decline and settle')}</button>
      </div>`
      if (this.hud.busy) this.hud.loading(true)
      return
    }
    const names = [l('가짜 보석', 'Fake gem'), l('고장 난 시계', 'Broken watch'), l('쇳덩이', 'Scrap iron')]
    this.root.innerHTML = `
      <div class="balance-info">
        <div id="gaze" role="status">
          <div><span id="look-icon"></span><strong id="look"></strong><time id="turn-clock" aria-hidden="true"></time></div>
          <div class="meter"><i id="alertness"></i></div>
          <span id="caution"></span>
        </div>
        <div class="balance-title">
          <div class="overline">${icon('balance')}<span>${l('거래', 'Deal')} <b id="round"></b> / ${ROUNDS}</span>
            <span class="clock">${icon('time')}<b id="remaining"></b></span></div>
          <div id="balance-message" role="status"></div>
          <div class="meter"><i id="hold"></i></div>
        </div>
      </div>
      <button id="drop-zone" data-action="drop" aria-label="${l('오른쪽 접시에 놓기', 'Place on right pan')}">
        <i></i><span>${l('여기에 놓기', 'Drop here')}</span>
      </button>
      <div class="tray">
        <div class="goods">${GOODS.map((id, i) => `<button data-good="${id}" aria-label="${names[i]}" aria-pressed="false">
          <img src="./assets/props/${id}.png" alt="" draggable="false">
          <span>${names[i]}<small aria-label="${l('상대 무게', 'Relative weight')} ${MASS[id]}">
            ${'<i></i>'.repeat(MASS[id])}</small></span></button>`).join('')}
          <button class="undo" data-action="undo">${icon('undo')}${l('하나 빼기', 'Undo')}</button>
        </div>
      </div>
      <img id="ghost" alt="" draggable="false" hidden>`
    this.zone = $('drop-zone')
    this.ghost = $('ghost')
    this.previous = {}
    this.read(state)
  }

  position(point) {
    if (!this.zone?.isConnected || !point) return
    const css = this.zone.style
    css.left = (100 * point.x) + '%'
    css.top = (100 * point.y) + '%'
    css.width = (100 * point.width) + '%'
    this.zone.hidden = false
  }

  read(state) {
    if (!this.zone?.isConnected) return
    const l = this.hud.pick
    const { gaze, carry, difference } = state
    const previous = this.previous
    const left = Math.ceil(state.remaining)
    const readings = {
      remaining: count(Math.floor(left / 60)) + ':' + count(left % 60),
      round: state.round + 1,
      'turn-clock': state.lookLeft.toFixed(1) + 's',
      'balance-message': difference > 0 ? l('오른쪽이 가볍다', 'Right pan too light')
        : difference < 0 ? l('오른쪽이 무겁다', 'Right pan too heavy') : l('수평 유지 중…', 'Hold steady…')
    }
    for (const [key, value] of Object.entries(readings)) {
      if (previous[key] !== value) $(key).textContent = value
    }
    if (previous.gaze !== gaze) {
      const watch = gaze === 'watching', away = gaze === 'away'
      this.root.dataset.gaze = gaze
      $('look-icon').innerHTML = icon(away ? 'away' : 'eye')
      $('look').textContent = watch ? l('감시 중', 'Watching') : away ? l('한눈파는 중', 'Looking away') : l('돌아본다!', 'Turning back!')
      $('caution').textContent = watch ? l('손대면 들킵니다.', 'Hands off the goods.') :
        away ? l('오른쪽 접시에 놓으세요.', 'Drag to the right pan.') : l('손을 떼세요!', 'Let go now!')
      const dropLabel = this.zone.querySelector('span')
      if (dropLabel) {
        dropLabel.textContent = away ? l('여기에 놓기', 'Drop here')
          : watch ? l('감시 중 · 대기', 'Watching · Wait') : l('돌아본다 · 손 떼기!', 'Turning · Hands off!')
      }
    }
    if (carry !== previous.carry || state.total !== previous.total) {
      this.root.dataset.pieces = state.goods.join(' ')
      this.root.classList.toggle('carrying', !!carry)
      this.root.querySelector('.undo').disabled = !state.goods.length || !!carry
      for (const b of this.root.querySelectorAll('[data-good]')) b.setAttribute('aria-pressed', String(b.dataset.good === carry))
      this.ghost.hidden = true
      if (carry) this.ghost.src = './assets/props/' + carry + '.png'
      if (!carry) this.zone.classList.remove('over')
    }
    this.root.dataset.tilt = difference > 0 ? 'light' : difference < 0 ? 'heavy' : 'level'
    $('alertness').style.transform = `scaleX(${state.alertness})`
    $('hold').style.transform = `scaleX(${state.progress})`
    $('remaining').classList.toggle('urgent-time', left <= 10)
    this.previous = { ...readings, gaze, carry, total: state.total }
  }

  contains(e) {
    const rect = this.zone.getBoundingClientRect()
    const x = e.clientX - (rect.left + rect.width / 2)
    const y = e.clientY - (rect.top + rect.height / 2)
    return Math.abs(x) <= rect.width * 0.61 && Math.abs(y) <= rect.height * 0.68
  }

  drag(point, event) {
    this.ghost.hidden = false
    this.ghost.style.left = point.x + 'px'
    this.ghost.style.top = point.y + 'px'
    this.zone.classList.toggle('over', this.contains(event))
  }

  finish(state) {
    const l = this.hud.pick
    const won = state.status === 'won', caught = state.status === 'caught'
    this.root.dataset.status = state.status
    const title = won ? l('거래 성사', 'Deal sealed') : caught ? l('현장 적발', 'Caught red-handed') : l('시간 초과', 'Time’s up')
    this.hud.open('result', `${this.hud.title(l('비밀 거래', 'Secret deal'), title)}
      <p>${won ? l('“세 주머니 모두 정확하군.” 주인이 금고를 여는 사이, 나는 진짜 보석을 쥐고 빗속으로 사라졌다.',
        '“All three bags, perfectly matched.” As the boss opens his safe, I slip into the rain with the real gems.')
        : caught ? l('“내 눈앞에서 바꿔치기를 해?” 주인이 고개를 돌리기 전에 손을 떼야 한다.',
          '“Switching goods right under my nose?” Take your hands off before the boss looks back.')
          : l('종이 울렸다. 주인이 저울을 치운다. 다음에는 가벼운 보석으로 마지막 무게를 맞추자.',
            'The bell rings. He takes the scale away. Next time, finish with the lightest gems.')}</p>
      ${won ? `<div class="teaser">${icon('balance')}
        <strong>${l('사기꾼의 저울 — 곧 Steam에서', 'Scales of the Swindler — Coming to Steam')}</strong>
        <span>${l('오늘 밤엔 빚을 달았다. 내일은 도시 전체를 속일 차례다.',
          'Tonight you weighed a debt. Tomorrow you’ll swindle a city.')}</span></div>`
        : caught ? `<small class="risk">${l('지금 결산하면 적발 1회와 낙인이 남습니다. 재도전하면 이번 실수는 지워집니다.',
          'Settle now and be marked with one more detection. Retry to erase this attempt.')}</small>` : ''}
      ${primary(won ? 'leave' : 'retry', won ? l('자정 결산', 'Settle at midnight') : l('비밀 거래 재도전', 'Try again'), won ? 'arrow' : 'retry')}
      <button class="text-btn" data-action="${won ? 'retry' : 'leave'}">${won ? l('한 번 더 도전', 'Play again') : l('자정 결산', 'Settle at midnight')}</button>`, false)
  }
}
