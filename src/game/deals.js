import { line as l } from './story.js'
import { cap, LIMIT, INK } from './ledger.js'

export const DEBT = 1500
export const terms = {
  luca: { prices:[225,195,165], damage:90, resale:260, premium:70, fence:155, bounty:95, low:35, odds:69 },
  mara: { prices:[300,255,205], damage:70, resale:310, premium:105, fence:195, bounty:125, low:65, odds:50 },
  vito: { prices:[815,710,620], damage:180, resale:760, premium:170, fence:270, bounty:165, low:190, odds:32 }
}
export const names = {
  buy: l('매입해 장부에 올린다', 'Buy on the books'),
  report: l('경찰에 번호를 넘긴다', 'Call the police'),
  wash: l('번호를 지우고 빼돌린다', 'Fence it off the books'),
  refuse: l('그대로 돌려준다', 'Turn it away'),
  bluff: l('진품을 가짜로 몰기', 'Bluff lowball'),
  contract: l('비토의 계약에 서명', 'Sign Vito’s contract')
}
const reports = [
  l('전화 내려놔. 나한테도 집에 기다리는 애가 있단 말이야.', 'Put the phone down. I’ve got a kid waiting up for me.'),
  l('선착장이야. 나 때문에 배 한 척이 통째로 걸렸어. 이 빚은 꼭 갚을게.', 'The pier. You just gave them a whole ship. I’ll repay you in kind.'),
  l('그 번호를 불러 주는 동안, 부하들이 네 집 주소를 받아 적었네.', 'While you read out the number, my boys wrote down your address.')
]
const covers = [
  l('고철로 적어 줘. 아버지가 돌아가시고 남은 게 고철뿐이라고.', 'Put down scrap. All my father left me was scrap.'),
  l('지워지는 잉크라… 마음에 들어. 뒷문으로 현금이 올 거야.', 'Ink that disappears. I like it. Cash comes round the back.'),
  l('잘했어. 원장은 태워. 먹지는 내가 갖지.', 'Good. Burn the ledger. I’ll keep the carbon.')
]
const gone = l('자네가 거절한 건 오늘 밤에만 유효해.', 'You only get to say no tonight.')
const badTip = l('끝자리까지 다시 읽어 봐. 경관님, 허위 신고 벌금은 얼마죠?', 'Read every digit. Officer, how much is the fine for a false report?')

export function tradeOptions(s) {
  const options = [
    ['buy', true],
    ['report', s.numbered],
    ['wash', s.numbered && !s.used.has(INK) && !s.rushed],
    ['bluff', s.canBluff],
    ['refuse', true]
  ]
  if (s.index === 2) options.push(['contract', true])
  return options.map(([id,open]) => ({id, title:names[id], locked:!open}))
}

// Unknown serials have two possible outcomes. Pass a hypothesis when
// quoting them on the counter so the offer never spoils the comparison.
export function quote(s, {id}, caught=false, hot=s.current.warrant.hot) {
  const t = s.terms
  const low = id==='bluff'
  const sold = !caught && (id==='buy' || id==='wash' || low)
  const cost = sold ? (low ? t.low : s.price) : 0
  const falseTip = id==='report' && !hot
  const income = sold ? s.value + (id==='wash' ? t.fence : 0)
    : id==='report' ? hot ? t.bounty : -125 : 0
  // Shop damage is paid once, including when the customer takes it back.
  const proceeds = income+s.fees-cost-s.damage
  const advance = id==='contract' ? Math.max(0, DEBT-s.cash-proceeds) : 0
  const net = proceeds+advance
  const police = id==='report' ? (hot ? -2 : 1) : id==='wash' ? 2 : sold && hot ? (s.authentic ? 3 : 2) : 0
  const mob = caught ? 2 : id==='report' ? (hot ? 2 : 1) : id==='wash' ? -1 : id==='contract' ? -2 : 0
  const rep = caught || falseTip ? -2 : id==='wash' || id==='contract' || s.rushed ? -1
    : id==='report' || id==='buy' && s.proof && !hot ? 1 : 0
  return { cost, income, advance, fees:s.fees, damage:s.damage, bonus:s.bonus, net, cash:s.cash+net,
    police, mob, rep, heat:cap(s.heat+police), suspicion:cap(s.suspicion+mob), falseTip }
}

export function reply(s, row) {
  if (row.caught) return s.voice.caught
  if (row.falseTip) return badTip
  const id = row.choice.id
  if (id==='report') return reports[s.index]
  if (id==='wash') return covers[s.index]
  if (id==='contract') return l('모자란 돈은 내가 대지. 대신 오늘부터 자네 손은 내 거야.',
    'I’ll cover the shortfall. Your hands work for me now.')
  if (id==='bluff') return s.voice.bluff
  const final = s.current.character==='vito'
  if (final && id==='refuse' && !s.proof) return gone
  const option = final ? (id==='buy' ? 'blind' : 'confront') : id==='buy' && s.proof ? 'cut' : id
  return s.current.options.find(o => o.id===option).reply
}

export function outcome(s) {
  if (s.suspicion >= LIMIT) return 'silenced'
  if (s.heat >= LIMIT) return 'arrested'
  if (s.cash < DEBT || s.exposed >= 2) return 'marked'
  return s.bound || s.dirty ? 'hook' : 'clean'
}
