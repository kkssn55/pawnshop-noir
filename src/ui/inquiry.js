import { icon } from './icons.js'
import { $, money, primary, count } from './markup.js'
import { DAMAGE_TIME } from '../game/session.js'
import { INK } from '../game/ledger.js'

const letter = index => String.fromCharCode(65 + index)
const toolName = (l, tool) => tool === 'magnet' ? l('자석', 'Magnet') : l('시약', 'Acid')

function testProof(s, tool, t, l) {
  const part = t(s.file.sites.find(site => site.kind === tool).name)
  return {
    id: tool,
    title: part + ' · ' + (tool === 'magnet' ? l('철심', 'Iron') : l('도금', 'Plating')),
    description: tool === 'magnet'
      ? l(`${part}에 자석이 달라붙었다. 귀금속처럼 보이게 무거운 철심을 넣었다.`,
        `The magnet snapped onto the ${part.toLowerCase()}. An iron core gives it the weight of precious metal.`)
      : l(`${part}에서 초록 거품이 났다. 얇은 도금 밑에 값싼 합금이 숨어 있다.`,
        `Green bubbles on the ${part.toLowerCase()} expose a cheap alloy beneath thin plating.`)
  }
}

// Short displays can put two parts of a narrow object under the same
// fingertip. Move the badge, never the 3D contact. The line ends at
// the raycast point even when the camera pushes in for a reaction.
export function probeLabels(points, width, height, floor, size) {
  const labels = []
  const r = size / 2
  for (const point of points) {
    const x = width * point.x, y = height * point.y
    const side = x < width / 2 ? -1 : 1
    const choices = [[0, 0], [side, 0], [-side, 0], [0, -1], [0, 1],
      [side, -1], [-side, -1], [side, 1], [-side, 1]]
    for (const [i, j] of choices) {
      const left = Math.max(r, Math.min(width - r, x + size * i))
      const top = Math.max(r, Math.min(floor - r - 2, y + size * j))
      if (labels.some(p => Math.hypot(left - p.left, top - p.top) < size - .1)) continue
      labels.push({ left, top, length: Math.hypot(x - left, y - top), angle: Math.atan2(y - top, x - left) })
      break
    }
  }
  return labels
}

export class Inquiry {
  constructor(hud) {
    this.hud = hud
  }

  statements(s) {
    const { pick:l, translate:t } = this.hud
    return `<div class="speaker"><h2>${t(s.current.name)}</h2><i></i><span>${t(s.current.role)}</span></div>
      <div class="statements"><p>“${t(s.current.opening)}”</p>
        <button class="bulletin" data-action="bulletin">
          <span>${icon('eye')}${l('경찰 수배','WANTED')}<b>№ ${s.current.warrant.wanted}</b></span>
          <small>${s.numbered ? l('내 탁본 ','My print ')+'№ '+s.current.warrant.ink : 'UV · '+t(s.current.warrant.place)+' · '+l('확대','Zoom')} ${icon('chevron')}</small>
        </button>
        <div class="reader" id="signal" aria-live="polite"></div>
      </div>`
  }

  report(s,tool) {
    if (!s.tests.has(tool)) return
    const {pick:l,translate:t} = this.hud
    const row = testProof(s,tool,t,l)
    this.hud.open('test-report',this.hud.title(l('검사 결과','Test report'), row.title)+
      `<p>${row.description}</p>`+primary('close',l('감정 계속','Continue inspection')))
  }

  // All proof slots exist only at the bargaining table. Unfound ones
  // have neither the clue id nor its title/description in the DOM.
  open(s) {
    if (s.phase!=='bargain') return
    const { pick:l, translate:t } = this.hud
    const slots = [...s.current.clues.map(c=>s.found.has(c.id)
      ? {id:c.id,title:t(c.title),description:t(c.description)} : null),
      ...['magnet','acid'].map(tool=>s.tests.has(tool) ? testProof(s,tool,t,l) : null)]
    this.evidence = slots.filter(entry=>entry && !s.used.has(entry.id) && s.canArgue)
    this.id = ''
    this.index = -1
    const claims = s.claims.map((claim,i)=>{
      const open = s.canPress(i), done = s.called.has(i)
      const risk = i===s.current.warrant.sensitive && !s.told
      return `<button data-action="choose-claim" data-index="${i}" aria-pressed="false" ${open ? '' : 'disabled'}
        class="${done ? 'refuted' : ''}"><i>${!open ? icon(done?'tick':'lock') : done ? '+' : '“'}</i>
        <span>${t(claim.words)}${risk && open ? `<small>${l('금고 진술 · 조직 +1','Vault testimony · Mob +1')}</small>` : ''}</span></button>`
    }).join('')
    const rows = slots.slice().sort((a,b)=>Number(!!b)-Number(!!a)).map((entry,i)=>{
      if (!entry) return `<button class="unfound" disabled>${icon('lock')}${l('미확보','Missing')} ${count(i+1)}</button>`
      const used = s.used.has(entry.id)
      return `<button data-action="choose-proof" data-proof="${entry.id}" aria-pressed="false"
        ${used || !s.canArgue ? 'disabled' : ''}>
        ${icon(used ? 'tick' : s.tests.has(entry.id) ? entry.id : 'book')}${entry.title}</button>`
    }).join('')
    this.hud.open('pairing', `
      <header class="challenge-head">
        <h2 id="modal-title">${l('거래 협상','Negotiation')}</h2>
        <span>${icon('book')}${l('미사용','Unused')} ${this.evidence.length}</span>
        ${s.canResume ? `<button class="text-btn" data-action="inspect-again">${icon('undo')}${l('다시 감정','Inspect again')}</button>`:''}
      </header>
      <section class="testimony">
        <div class="speaker"><h2>${t(s.current.name)}</h2><i></i><span>${l('진술','Claims')}</span></div>
        <div class="pair-options quotes">${claims}</div>
      </section>
      <div class="examine" aria-hidden="true"><i hidden></i></div>
      <aside class="docket paper">
        <div class="sale-line"><h3>${t(s.current.item)}</h3>
          <span>${l('요구가','Ask')} <b>${money(s.price)}</b></span></div>
        <div class="link-line">${icon('link')}<span>${l('감정 기록','Evidence')}</span><b>${count(s.evidence.length)}</b></div>
        <div class="exhibits" data-many="true">
          <button class="proof-step" data-action="proof-step" data-step="-1" aria-label="${l('이전 증거','Previous evidence')}">${icon('chevron')}</button>
          <div class="pair-options proofs">${rows}</div>
          <button class="proof-step" data-action="proof-step" data-step="1" aria-label="${l('다음 증거','Next evidence')}">${icon('chevron')}</button>
        </div>
        <p id="comparison" aria-live="polite"></p>
        <small class="risk" id="stakes"></small>
        <div class="table-actions">
          <button class="secondary" data-action="call-out">${icon('stamp')}${l('반박','Call out')}</button>
          ${primary('proceed',l('거래 결정','Make a deal'))}
        </div>
      </aside>`,false)
    this.stage = this.hud.modal.querySelector('.examine')
    this.select(s,-1,'')
  }

  select(s,index=this.index,id=this.id) {
    const {pick:l,modal} = this.hud
    if (s.phase!=='bargain' || index!==-1 && !s.canPress(index)) return
    const proof = this.evidence.find(row=>row.id===id)
    const changed = index !== this.index
    if (id && !proof) return
    this.index = index
    this.id = id
    const clue = s.current.clues.find(c=>c.id===proof?.id)
    const tool = s.tests.has(proof?.id) ? id:null
    this.preview = {
      clue, pose:s.current.pose,
      test:tool && {tool,index:s.file.sites.findIndex(site=>site.kind===tool),result:{hit:true},progress:.41}
    }
    const v = this.hud.voice
    if (changed && index >= 0) {
      v.say(v.take(s.current.character, s.claims[index].words, '[data-action=choose-claim][aria-pressed=true]'))
    } else if (id) {
      v.say(v.take('narration', clue?.description, '#comparison'))
    }
    this.stage.dataset.light = clue?.uv ? 'uv':'lamp'
    this.stage.firstElementChild.hidden = true
    for (const b of modal.querySelectorAll('[data-action=choose-claim]')) b.setAttribute('aria-pressed',String(+b.dataset.index===index))
    for (const b of modal.querySelectorAll('[data-proof]')) b.setAttribute('aria-pressed',String(b.dataset.proof===id))
    const confirm = modal.querySelector('[data-action=call-out]')
    confirm.disabled = !proof || index<0
    confirm.textContent = s.called.has(index) ? l('추가 증거','Reinforce') : l('반박','Call out')
    $('comparison').textContent = !s.evidence.length
      ? l('확보한 증거가 없습니다. 감정을 계속하거나 지금 거래하세요.', 'No evidence. Resume inspection or deal with what you know.')
      : !s.canArgue ? l('손님이 입을 닫았다. 이제 거래를 결정할 때다.', 'No more talk. Time to make a deal.')
      : proof?.description || (index<0 ? l('진술과 모순되는 증거를 하나씩 고르세요. 자물쇠는 물증이 없다는 뜻입니다.', 'Match a statement to a contradiction. Locks mean you lack proof.')
        : l('어떤 증거가 이 말을 뒤집을까?', 'Which finding contradicts that claim?'))
    $('stakes').textContent = !s.canArgue ? '' : id===INK || index===3
      ? l('탁본을 쓰면 은폐·증인 보호 불가', 'Using the print rules out fencing and protection.')
      : (s.comboReward ? '+'+money(s.comboReward)+' · ' : '')+l(`오답 시 증거 소진 · 평판 −1 (${2-s.misses}회 남음)`,
        `Miss costs proof & 1 star · ${2-s.misses} strikes left`)
  }

  step(s,direction) {
    const row = this.hud.modal.querySelector('.proofs')
    if (row.scrollWidth>row.clientWidth+1) {
      const end = row.scrollWidth-row.clientWidth
      row.scrollLeft = direction>0 && row.scrollLeft>=end-1 ? 0 :
        direction<0 && row.scrollLeft<=1 ? end : row.scrollLeft+direction*row.clientWidth
      return
    }
    const n = this.evidence.length
    if (!n) return
    const at = this.evidence.findIndex(row=>row.id===this.id)
    this.select(s,this.index,this.evidence[(Math.max(at,direction>0 ? -1 : 0)+direction+n)%n].id)
  }

  fit() {
    const row = this.hud.modal.querySelector('.proofs')
    const selected = row?.querySelector('[aria-pressed=true]')
    if (selected) {
      row.scrollLeft = selected.offsetLeft - (row.clientWidth - selected.offsetWidth) / 2
      row.scrollTop = selected.offsetTop - (row.clientHeight - selected.offsetHeight) / 2
    }
    // offset* stays in the game's coordinates in CSS-rotated fullscreen.
    const { game } = this.hud
    const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = this.stage
    const unit = game.clientHeight / 10
    this.region = {
      x: (left + (width - game.clientWidth) / 2) / unit,
      y: (game.clientHeight / 2 - top - height / 2) / unit,
      size: Math.min(width, height) / (unit * (this.preview.test ? 2.83 : 2.52)),
      roomHeight: height / unit, left, top, w: game.clientWidth, h: game.clientHeight
    }
  }

  point(position) {
    const ring = this.stage.firstElementChild
    ring.hidden = !position
    if (position) {
      const { w, h, left, top } = this.region
      ring.style.left = (position.x * w - left) + 'px'
      ring.style.top = (position.y * h - top) + 'px'
    }
  }

  reports(s) {
    const { pick: l, translate: t } = this.hud
    return [...s.tests].map(tool => {
      const row = testProof(s, tool, t, l)
      return `<button class="text-btn test-report" aria-label="${row.title}" title="${row.title}"
        data-action="test-report" data-tool="${tool}">${icon(tool)}${icon('tick')}</button>`
    }).join('')
  }

  tools(s, tool, index) {
    const { ledger, markers, translate: t, pick: l } = this.hud
    const magnet = tool === 'magnet'
    const help = magnet
      ? l('녹이 보이면 철심을 의심하세요.', 'Rust suggests a hidden iron core.')
      : l('벗겨진 도금에 한 방울만.', 'Look for a flake of plating.')
    const button = (i, marker) => {
      const site = s.file.sites[i]
      const name = t(site.name)
      const disabled = !s.canTest(tool, i)
      return `<button data-action="site" aria-label="${letter(i)} · ${name}" class="${marker ? 'probe' : 'sample'}"
        data-index="${i}" aria-pressed="${i === index}" ${disabled ? 'disabled' : ''}>
        <i>${disabled ? icon('tick') : letter(i)}</i>${marker ? '<b></b>' : `<span>${name}<small>${t(site.hint)}</small></span>`}</button>`
    }
    ledger.className = 'paper bottom-ui assay'
    ledger.innerHTML = `<div class="assay-head">${icon(tool)}<strong>${toolName(l, tool)}</strong>
      <b id="patience"></b><button class="round" data-action="put-away" aria-label="${l('도구 내려놓기', 'Put away')}">${icon('close')}</button></div>
      <p>${help}</p><div class="sites">${s.file.sites.map((_, i) => button(i, false)).join('')}</div>
      <small class="risk">${l('진품 손상', 'Damage to original')} · −${money(s.terms.damage)} / −${DAMAGE_TIME}s</small>
      <button class="primary" data-action="apply-tool" ${s.canTest(tool, index) ? '' : 'disabled'}>
        ${index < 0 ? l('검사 부위 선택', 'Select a part') : magnet ? l('자석 대기', 'Apply magnet') : l('한 방울 떨어뜨리기', 'Apply one drop')}</button>`
    this.layout = ''
    markers.innerHTML = s.file.sites.map((_, i) => button(i, true)).join('')
    this.hud.inspect(s)
  }

  position(points) {
    const { game, markers, toolbar, ledger } = this.hud
    if (!points || markers.hidden) return
    const w = game.clientWidth, h = game.clientHeight
    const floor = w > 1.1 * h ? toolbar.offsetTop : ledger.offsetTop
    const buttons = markers.children
    const key = [w, h, floor, ...points.map(p => p.x + '/' + p.y)].join('/')
    if (this.layout === key) return
    this.layout = key
    const size = buttons[0].offsetWidth + 2
    probeLabels(points, w, h, floor, size).forEach(({ left, top, length, angle }, i) => {
      const b = buttons[i]
      b.style.left = left + 'px'
      b.style.top = top + 'px'
      const line = b.querySelector('b')
      line.style.width = length + 'px'
      line.style.transform = `rotate(${angle}rad)`
      line.hidden = length < size * .4
    })
  }

  result(s, result) {
    const { pick: l, translate: t } = this.hud
    const { hit, damaged, tool } = result
    if (hit) {
      const report = testProof(s, tool, t, l)
      this.hud.notify(report.title, l('감정 수첩에 기록했습니다.', 'Recorded in your notebook.'), tool)
    } else if (damaged) {
      const v = this.hud.voice
      this.hud.notify(t(s.voice.damage), l('잔존 가치 ', 'Value left ') + money(s.value - s.damage), 'warning')
      v.say(v.take(s.current.character, s.voice.damage, '#tip strong'))
    } else {
      this.hud.notify(l('반응 없음', 'No reaction'), l('다른 도구를 써 보세요.', 'Try the other tool.'), tool)
    }
  }

  bluff(s) {
    const choice = s.choices.find(c => c.id === 'bluff')
    if (!choice) return
    const { translate: t, pick: l } = this.hud
    const net = caught => {
      const change = s.quote(choice, caught).net
      return (change > 0 ? '+' : '') + money(change)
    }
    this.hud.open('lowball', `${this.hud.title(l('위험한 제안', 'A dangerous offer'), t(choice.title))}
      <p>${t(s.file.original.proof)}</p>
      <blockquote><b>${l('나', 'Me')}</b>“${t(s.file.original.bluff)}”</blockquote>
      <div class="odds"><strong>${s.bluffChance}%</strong><span>${l('성공 확률', 'Chance of success')}</span></div>
      <div class="meter"><i style="transform:scaleX(${s.bluffChance / 100})"></i></div>
      <div class="quote"><span>${l('진품 부품 매각가', 'Genuine part resale')}</span><b>${money(s.value)}</b></div>
      <div class="quote"><span>${l('확보한 수당', 'Fees already earned')}</span><b>+${money(s.fees)}</b></div>
      <div class="quote"><span>${l('성공 시 순수익', 'Profit if it works')}</span><b>${net(false)}</b></div>
      <div class="quote"><span>${l('적발 시 잔여 수당', 'Fees kept if caught')}</span><b>${net(true)}</b></div>
      <small class="risk">${l('적발 시 평판 −2 · 조직 +2 / 성공해도 수배품이면 경찰 +3', 'Caught · −2 stars, Mob +2. Bought a match · Police +3.')}</small>
      <p>${l('평판과 반박, 증언은 유리하게 작용합니다. 반박 실수와 보스의 의심은 불리합니다.',
        'Reputation, witnesses and exposed lies help. Bad matches and a hostile boss hurt your odds.')}</p>
      <button class="primary" data-action="settle" data-choice="bluff">${l('후려치기', 'Risk it')} · ${money(s.terms.low)} ${icon('stamp')}</button>
      <button class="text-btn" data-action="back-offer">${l('거래 조건으로', 'Back to offers')}</button>`)
    const v = this.hud.voice
    v.say(v.take('narration', s.file.original.proof, '#overlay p'),
      v.take('owner', s.file.original.bluff, '#overlay blockquote'))
  }
}
