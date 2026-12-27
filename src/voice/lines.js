import { LIMIT } from '../game/ledger.js'
import { line } from '../game/story.js'

// The English script is the immutable take key even with Korean captions.
// Keep the actor in that key: the false-tip and registry lines have three casts.
export function signature(speaker, text) {
  let value = 2166136261
  for (const ch of speaker + '|' + text.trim().replace(/\s+/gu, ' ')) {
    value = Math.imul(value ^ ch.codePointAt(0), 16777619)
  }
  return value >>> 0
}

export function cueSheet(pack) {
  const byKey = new Map(pack?.keys.map((key, i) => [key, 'pn' + String(i + 1).padStart(4, '0')]))
  return (speaker, text, target) => {
    if (!text?.en) return null
    const id = byKey.get(signature(speaker, text.en))
    return id ? { id, speaker, text, target } : null
  }
}

export const actors = {
  narration: line('내레이션', 'Narrator'), owner: line('전당포 주인', 'Pawnbroker'),
  luca: line('루카', 'Luca'), mara: line('마라', 'Mara'), vito: line('비토', 'Vito'), han: line('한 형사', 'Det. Han')
}

// The title card typesets the two dollar amounts as figures.
export const opening = line(
  '자정까지 갚을 빚 1,500달러. 금고엔 1,200달러. 마피아가 훔친 물건이 내 가게로 들어온다. 경찰은 번호를 원하고, 조직은 빈 장부를 원한다. 세 손님. 한밤의 전당포.',
  'I owe fifteen hundred dollars by midnight. There is twelve hundred in the till. The mob is bringing stolen goods to my door. The cops want serial numbers. The mob wants blank pages. Three customers. One night.')

export function phoneLine(s) {
  if (s.phase === 'midnight') return line('셔터가 반쯤 내려갔다. 골목에서 구둣소리가 둘로 갈린다. 전화가 울린다.',
    'The shutter sticks halfway down. Two sets of footsteps split off in the alley. The phone rings.')
  if (s.lifeline === 'confession') return line('총을 쐈다고 제 입으로 말했어. 자네가 증언만 해 주면 비토는 끝이야.',
    'He said he fired first. Put your name on the statement and I’ve got him.')
  if (s.suspicion >= LIMIT) return line('커튼을 닫지 마. 가게 안에 이미 한 놈이 있어.', 'Leave the curtains open. One of them is already inside.')
  if (s.heat >= LIMIT) return line('앞문에 영장 든 형사 둘. 나한테 딱 한 건만 넘겨.', 'Two detectives outside with a warrant. Give me one serial.')
  if (s.dirty) return line('비토가 장부 먹지를 들고 있어. 거래 한 건이면 없애 주지.', 'Vito has the carbon. Give me one good lead and I can bury it.')
  return line('여긴 항만 경찰서. 전당표 한 장이면 자네를 빼낼 수 있어.', 'Harbor police. I can get you out for the price of one ticket.')
}

const filmActors = { clean: 'owner', hook: 'vito', marked: 'owner', arrested: 'han', silenced: 'vito' }
export function filmCue(take, film, cue) {
  return take(filmActors[film], cue, '.film-sub')
}

// A sequence belongs to one screen. A tap to advance replaces the entire
// sequence, including the reply waiting behind a question.
export function exchange(take, s) {
  const guest = (text, target) => take(s.current.character, text, target)
  switch (s.phase) {
    case 'opening': return [take('narration', opening, '#opening .title-block p')]
    case 'intro':
      if (s.question === null) return [guest(s.echo, '#dialogue .echo'), guest(s.line, '#dialogue .spoken')]
      return [take('owner', s.current.questions[s.question][0]),
        guest(s.line, '#dialogue .spoken')]
    case 'arrival':
    case 'inspect': return [guest(s.current.opening, '#dialogue .statements p')]
    case 'reply': return [guest(s.line, '#dialogue .spoken')]
    case 'receipt': return [s.departing && take('owner', s.current.parting), guest(s.line, '#dialogue .spoken')]
    case 'crossroads':
      return s.fork.introLines
        ? s.fork.introLines.map((fact, i) => guest(fact, `.fork-card [data-vault-line="${i}"]`))
        : [guest(s.fork.intro, '.fork-card blockquote')]
    case 'aftermath': return [guest(s.line, '.fork-card blockquote')]
    case 'midnight':
    case 'phone': return [take(s.phase === 'phone' ? 'han' : 'narration', phoneLine(s), '.call-line')]
    default: return []
  }
}
