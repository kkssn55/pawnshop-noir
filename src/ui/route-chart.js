import { alignment, stages } from '../game/routes.js'
import { endings } from '../game/cases.js'
import { icon } from './icons.js'
import { count } from './markup.js'

// A row is a fork with a shared entry and exit. Drawing each half with the
// same normalized x coordinates as the CSS grid keeps paths joined on rotation.
const rows = [
  ['루카', 'Luca'], ['마라', 'Mara'], ['비토', 'Vito'],
  ['저울', 'Scale'], ['결말', 'Finale']
]
const titles = {
  buy: ['매입', 'Buy'], cut: ['감가', 'Cut price'], refuse: ['거절', 'Refuse'],
  bluff: ['허세', 'Bluff'], tip: ['제보', 'Tip'],
  confront: ['반박', 'Confront'], blind: ['묵인', 'Cover up'], contract: ['서명', 'Sign'],
  expose: ['장부 압박', 'Expose'], won: ['성공', 'Win'], left: ['철수', 'Leave'],
  timeout: ['시간 초과', 'Timeout'], caught: ['적발', 'Caught']
}
const maraTitles = { cut: ['고철', 'Scrap'], refuse: ['신고', 'Report'] }
const maraHints = {
  cut: ['마라의 거짓말을 반박하고 고철값으로 산다. 평판이 떨어진다.', 'Prove a lie and buy for scrap. Your reputation will fall.'],
  refuse: ['위조품을 신고한다. 거짓말을 입증하면 포상금 $100와 평판을 얻는다.', 'Report the forgery. Disprove a claim to earn $100 and a star.']
}
const hints = {
  buy: ['손님이 처음 부른 가격을 그대로 받아들인다.', 'Accept the visitor’s asking price.'],
  cut: ['시간이 다 가기 전에 증거로 거짓말 하나를 반박한다.', 'Disprove a claim with evidence before time runs out.'],
  refuse: ['루카의 물건을 돌려준다. 다음 감정 시간이 짧아진다.', 'Turn Luca away. You’ll have less time for your next appraisal.'],
  bluff: ['진품 부위를 손상 없이 확인하고 가짜라고 우긴다.', 'Authenticate the genuine part without damaging it, then bluff.'],
  tip: ['루카의 물건을 산 뒤 마라의 UV 흔적을 찾아 반박한다. 신고 대신 제보를 택한다.', 'Buy from Luca. Find Mara’s UV evidence and disprove a claim. Forgo the bounty.'],
  confront: ['비토에게 증거를 제시한다. 증거 없이 고발하면 낙인이 찍힌다.', 'Challenge Vito. An accusation without proof will get you marked.'],
  blind: ['비토가 부른 값을 지불하고 비밀을 지킨다.', 'Pay Vito’s price and keep his secret.'],
  contract: ['계약서에 서명해 부족한 돈을 비토에게 빌린다.', 'Sign Vito’s contract to cover any shortfall.'],
  expose: ['정직한 거래 2회와 평판 3 이상. 비토의 UV 흔적을 찾고 거짓말을 반박한다.', 'Two honest deals and 3 stars. Find a UV mark and disprove Vito’s claim.'],
  won: ['들키지 않고 제한 시간 안에 저울 거래 세 건을 성사시킨다.', 'Seal all three deals before time runs out without getting caught.'],
  left: ['저울 거래를 거절하거나 도중에 정산한다.', 'Decline the scales or settle before finishing.'],
  timeout: ['저울 거래 시간이 끝나면 재시도 없이 정산한다.', 'Run out of time at the scales, then settle without retrying.'],
  caught: ['저울에서 들킨 뒤 되감거나 재시도하지 않고 정산한다.', 'Accept a bust at the scales without rewinding or retrying.'],
  clean: ['조직에 얽히지 않고 빚을 갚는다. 저울 거래는 거절해도 된다.', 'Pay off the debt on your own. You can decline the scales.'],
  hook: ['비토의 계약을 받아들이고 저울에서 들키지 않는다.', 'Take Vito’s contract and avoid a bust at the scales.'],
  marked: ['빚을 다 갚지 못하거나 저울에서 들킨 채로 정산한다.', 'Fall short on the debt or accept a bust at the scales.'],
  ledger: ['정직한 거래로 빚을 갚고 저울 3승. 각 손님 UV·반박 → 제보 → 압박 또는 단서 15개.', 'Pay honestly and win 3 deals. UV + proof each, tip, expose. Or find all 15 clues.']
}

function fork(nodes, end) {
  // Paint the active path last so it always crosses the junction on top.
  const paths = ['locked', 'seen', 'current'].map(state => nodes.map(({status}, i) => {
    if (state !== status) return ''
    const x = 1000 * (i + .5) / nodes.length
    return `<path class="${state}" d="M500 0 C500 52 ${x} 33 ${x} 100"/>`
  }).join('')).join('')
  return `<svg class="fork${end ? ' merge' : ''}" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>`
}

function row(stage, book, path, l) {
  const final = stage === stages.length - 1
  const name = l(...rows[stage])
  const nodes = stages[stage].map(id => {
    const status = path[stage] === id ? 'current' : book.seen[stage].has(id) ? 'seen' : 'locked'
    const label = final ? endings[id].number : l(...(stage === 1 && maraTitles[id] || titles[id]))
    const title = final && status !== 'locked' ? endings[id].title : null
    const desc = status === 'locked' ? l('미발견', 'Locked') :
      status === 'current' ? l('선택한 경로', 'Selected path') : l('발견한 경로', 'Discovered')
    return {status, html: `<button type="button" class="route-node ${status}"
      data-action="route-hint" data-stage="${stage}" data-key="${id}" aria-pressed="false"
      aria-label="${name} · ${label}${title ? ' ' + l(title.ko, title.en) : ''} · ${desc}">
      ${status === 'current' ? '<i class="diamond"></i>' : icon(status === 'seen' ? 'tick' : 'lock')}
      <span>${label}</span></button>`}
  })
  const missing = path[stage] === 'legacy'
  return `<div class="route-row${final ? ' finale' : ''}">
    <div class="route-stage"><small>${missing ? '—' : count(stage + 1)}</small>${name}</div>
    <div class="branch">${fork(nodes, false)}
      <div class="route-options">${nodes.map(n => n.html).join('')}</div>
      ${final ? '' : fork(nodes, true)}
    </div>
  </div>`
}

export function chart(book, index, l, archived = false) {
  const path = book.runs[index]
  const end = endings[path.at(-1)]
  const score = alignment(path)
  const leaning = score === null ? '' : score > 0 ? l('양심','Conscience') + ' +' + score :
    score < 0 ? l('탐욕','Greed') + ' +' + Math.abs(score) : l('중립','Neutral')
  const heading = archived ? l(end.title.ko, end.title.en) : l('오늘 밤의 선택', 'Tonight’s choices')
  const pager = (step, enabled, title) =>
    `<button class="turn" data-action="page-run" data-step="${step}" aria-label="${title}" ${enabled ? '' : 'disabled'}>${icon('chevron')}</button>`
  const number = l(`${index + 1}회차`, `Run ${index + 1}`)
  return `<section class="route-chart" data-run="${index + 1}" aria-label="${l('분기 기록','Branch history')}">
    <header class="route-caption">
      <div><small>${archived ? l('분기 기록', 'Archive') : number} · ${l('전당포의 밤', 'PAWNSHOP NOIR')}</small>
        <h2 ${archived ? 'id="modal-title"' : ''}>${heading}</h2></div>
      ${archived ? `<div class="page-controls">
        ${pager(-1, index > 0, l('이전 회차', 'Previous run'))}
        <output>${number} / ${book.count}</output>
        ${pager(1, index < book.count - 1, l('다음 회차', 'Next run'))}</div>` :
      `<button class="archive-link" data-action="archive">${icon('book')} ${l('분기표','Routes')} ${book.unlocked} / 4 ${icon('chevron')}</button>`}
    </header>
    <div class="route-legend">
      <span><i class="diamond"></i>${l('이번 경로', 'This run')}</span>
      <span>${icon('tick')}${l('발견', 'Found')}</span>
      <span>${icon('lock')}${l('미발견', 'Locked')}</span>
      <strong class="route-leaning">${leaning}</strong>
    </div>
    <div class="route-tree">${rows.map((_, i) => row(i, book, path, l)).join('')}</div>
    <div class="route-note" role="status">${icon('tip')}<span>${book.temporary
      ? l('브라우저가 저장을 차단해 이 창에서만 기록이 유지됩니다.', 'Storage blocked. Runs are kept only in this tab.')
      : book.unlocked === 4
      ? l('네 결말을 모두 찾았습니다. 회차를 열어 갈림길을 비교하세요.', 'All four endings found. Compare your routes in the archive.')
      : l('회색 자물쇠를 눌러 다른 밤을 여는 조건을 찾으세요.', 'Tap a grey lock to discover a different path.')}</span></div>
  </section>`
}

export function showHint(root, stage, key, l) {
  if (!stages[stage]?.includes(key)) return
  const nodes = root.querySelectorAll('.route-node')
  for (const el of nodes) {
    const chosen = Number(el.dataset.stage) === stage && el.dataset.key === key
    el.setAttribute('aria-pressed', String(chosen))
    if (!chosen) continue
    const title = endings[key]?.title
    const prefix = title && !el.classList.contains('locked') ? l(title.ko, title.en) + ' · ' : ''
    const note = root.querySelector('.route-note')
    note.querySelector('span').textContent = prefix + l(...(stage === 1 && maraHints[key] || hints[key]))
    note.scrollIntoView({block:'nearest'})
  }
}
