import { icon } from './icons.js'
import { $, money, primary, count } from './markup.js'
import { DAMAGE_TIME, MISS_COST } from '../game/session.js'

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
    const { pick: l, translate: t } = this.hud
    const rows = s.file.claims.map((claim, index) => {
      const solved = s.called.has(index)
      return `<button class="statement" data-action="claim" data-index="${index}" ${solved ? 'disabled' : ''}>
        <i>“</i><span>${t(claim.words)}</span>${icon(solved ? 'tick' : 'chevron')}</button>`
    }).join('')
    const ask = s.asked.has(s.topic) ? '' :
      `<button class="text-btn ask" data-action="ask">${icon('bubble')}${t(s.topic.question)}</button>`
    return `<div class="speaker"><h2>${t(s.current.name)}</h2><i></i><span>${l('대사를 눌러 반박', 'Tap to call out')}</span></div>
      <div class="statements">${rows}</div>${ask}`
  }

  // Either starting point works: tap a spoken line to choose evidence,
  // or take the exhibit from an open notebook page to the witness.
  open(s, index = -1, id = '') {
    const { pick: l, translate: t } = this.hud
    const evidence = s.current.clues.filter(clue => s.found.has(clue.id))
      .map(clue => ({ id: clue.id, title: t(clue.title), description: t(clue.description) }))
    for (const tool of s.tests) evidence.push(testProof(s, tool, t, l))
    this.index = index
    this.evidence = evidence
    this.id = id
    const words = s.file.claims.map((claim, i) =>
      `<button data-action="choose-claim" data-index="${i}" aria-pressed="${i === index}" ${s.called.has(i) ? 'disabled' : ''}>
        <i>${s.called.has(i) ? icon('tick') : '“'}</i>${t(claim.words)}</button>`).join('')
    const rows = evidence.map(entry =>
      `<button data-action="choose-proof" data-proof="${entry.id}" aria-pressed="${entry.id === id}">
        ${icon(s.tests.has(entry.id) ? entry.id : 'book')}${entry.title}</button>`).join('')
    const penalty = l(`실패 −${MISS_COST}초 · 평판 −1`, `Miss −${MISS_COST}s · −1 star`)
    this.hud.open('pairing', `
      <header class="challenge-head">
        <h2 id="modal-title">${l('말과 증거', 'Call out a lie')}</h2>
        <span>${icon('time')}${l('시간 정지', 'Paused')} · ${Math.ceil(s.patience)}${l('초','s')}</span>
      </header>
      <section class="testimony">
        <div class="speaker"><h2>${t(s.current.name)}</h2><i></i><span>${l('반박할 말', 'Choose a claim')}</span></div>
        <div class="pair-options quotes">${words}</div>
      </section>
      <div class="examine" aria-hidden="true"><i hidden></i></div>
      <aside class="docket paper">
        <div class="sale-line"><h3>${t(s.current.item)}</h3>
          <span>${l('요구가','Ask')} <b>${money(s.price)}</b></span></div>
        ${rows ? `<div class="link-line">${icon('link')}<span>${l('반박할 증거', 'Choose evidence')}</span><b>${count(evidence.length)}</b></div>
        <div class="exhibits" data-many="${evidence.length > 2}">
          <button class="proof-step" data-action="proof-step" data-step="-1" aria-label="${l('이전 증거', 'Previous evidence')}">${icon('chevron')}</button>
          <div class="pair-options proofs">${rows}</div>
          <button class="proof-step" data-action="proof-step" data-step="1" aria-label="${l('다음 증거', 'Next evidence')}">${icon('chevron')}</button>
        </div>` : ''}
        <p id="comparison" aria-live="polite"></p>
        ${rows ? `<button class="primary" data-action="call-out">${icon('stamp')}${l('들이밀기', 'Call out')}</button>
          <small class="risk">${s.comboReward ? `<b>${l('콤보', 'Combo')} +${money(s.comboReward)}</b> · ` : ''}${penalty}</small>` :
          primary('close', l('증거 찾기', 'Find evidence'), 'zoom')}
      </aside>`)
    this.stage = this.hud.modal.querySelector('.examine')
    this.select(s, index, id)
  }

  select(s, index = this.index, id = this.id) {
    const { pick: l, modal } = this.hud
    this.index = index
    this.id = id
    const proof = this.evidence.find(row => row.id === id)
    // Only recorded evidence may be previewed. Camera framing uses the empty
    // space between the testimony and the ledger, even in rotated fullscreen.
    const clue = s.current.clues.find(c => c.id === proof?.id)
    const tool = s.tests.has(proof?.id) ? id : null
    this.preview = {
      clue, pose: s.current.pose,
      test: tool && { tool, index: s.file.sites.findIndex(site => site.kind === tool), result: { hit: true }, progress: .41 }
    }
    this.stage.dataset.light = clue?.uv ? 'uv' : 'lamp'
    this.stage.firstElementChild.hidden = true
    for (const b of modal.querySelectorAll('[data-action=choose-claim]')) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.index) === index))
    }
    for (const b of modal.querySelectorAll('[data-proof]')) b.setAttribute('aria-pressed', String(b.dataset.proof === id))
    const position = modal.querySelector('.link-line b')
    if (position) {
      const chosen = this.evidence.indexOf(proof)
      position.textContent = (chosen >= 0 ? count(chosen + 1) + ' / ' : '') + count(this.evidence.length)
    }
    const confirm = modal.querySelector('[data-action=call-out]')
    if (confirm) confirm.disabled = !proof || !s.file.claims[index] || s.called.has(index)
    $('comparison').textContent = !this.evidence.length
      ? l('아직 증거가 없습니다. 물건을 돌려 빛나는 곳을 찾거나 자석과 시약을 써 보세요.', 'No evidence yet. Turn the item to find a glint or try the magnet or acid.')
      : index < 0 ? l('이 증거로 반박할 말을 고르세요.', 'Choose the claim this evidence contradicts.')
        : proof?.description || l('손님의 말과 맞지 않는 증거를 고르세요.', 'Which piece of evidence contradicts that claim?')
  }

  step(s, direction) {
    if (this.evidence.length < 2) return
    const index = this.evidence.findIndex(row => row.id === this.id)
    const start = index < 0 && direction < 0 ? 0 : index
    const next = (start + direction + this.evidence.length) % this.evidence.length
    this.select(s, this.index, this.evidence[next].id)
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
        data-action="use-proof" data-proof="${tool}">${icon(tool)}${icon('tick')}</button>`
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
      this.hud.notify(report.title, l('수첩에 기록했습니다. 손님의 말을 눌러 반박하세요.',
        'Recorded. Tap their claim to call it out.'), tool)
    } else if (damaged) {
      this.hud.notify(t(s.voice.damage), l('잔존 가치 ', 'Value left ') + money(s.value), 'warning')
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
      <div class="quote"><span>${l('진품 부품 매각가', 'Genuine part resale')}</span><b>${money(choice.income)}</b></div>
      <div class="quote"><span>${l('확보한 수당', 'Fees already earned')}</span><b>+${money(s.fees)}</b></div>
      <div class="quote"><span>${l('성공 시 순수익', 'Profit if it works')}</span><b>${net(false)}</b></div>
      <div class="quote"><span>${l('적발 시 잔여 수당', 'Fees kept if caught')}</span><b>${net(true)}</b></div>
      <small class="risk">${l('들키면 평판 −2 · 보스 적대도 +1', 'If caught · −2 stars · +1 hostility')}</small>
      <p>${l('평판과 반박, 증언은 유리하게 작용합니다. 반박 실수와 보스의 의심은 불리합니다.',
        'Reputation, witnesses and exposed lies help. Bad matches and a hostile boss hurt your odds.')}</p>
      <button class="primary" data-action="settle" data-choice="bluff">${l('후려치기', 'Risk it')} · ${money(choice.cost)} ${icon('stamp')}</button>
      <button class="text-btn" data-action="back-offer">${l('거래 조건으로', 'Back to offers')}</button>`)
  }
}
