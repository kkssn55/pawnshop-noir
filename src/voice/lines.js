import { endings } from '../game/cases.js'
import plan from './key-scenes.json' with { type: 'json' }
import { deadlines, incidents } from '../game/catalog.js'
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

// Matching the recording sheet is not permission to play it. Only a named
// scene may use its own IDs, including replay and film preloading.
function selected(take, scene, speaker, text, target) {
  const cue = take(speaker, text, target)
  return cue && plan.scenes[scene].includes(cue.id) ? cue : null
}

const filmActors = { clean: 'owner', hook: 'vito', marked: 'owner', arrested: 'han', silenced: 'vito' }
export function filmCue(take, film, cue) {
  return selected(take, 'ending', filmActors[film], cue, '.film-sub')
}

// Only the chalice's Vault 17 seal and the timed incident are voiced at the
// counter. A subsequent silent discovery must clear the previous utterance.
function inspection(take, s, event, clue) {
  const role = s.current.character
  if (s.witness && (event === 'intercept' || event === 'witness')) {
    return [selected(take, 'incident', 'narration', incidents[s.current.model].result,
      event === 'intercept' ? '#tip p' : '#overlay p')]
  }
  if (s.current.model !== 'chalice' || clue?.id !== 'vault' || !s.found.has(clue.id)) return []
  switch (event) {
    case 'discover': return [selected(take, 'vault', role, clue.reply, '#dialogue .statements p')]
    case 'note': return [selected(take, 'vault', 'narration', clue.description, '.exhibit p')]
    case 'probe': return [
      selected(take, 'vault', 'owner', clue.question, '.vault-question'),
      selected(take, 'vault', role, clue.story, '#overlay blockquote')
    ]
    default: return []
  }
}

// Advancing replaces the entire sequence, even when the next screen is silent.
export function exchange(take, s, event, clue) {
  const guest = (scene, text, target) => selected(take, scene, s.current.character, text, target)
  const one = cue => cue ? [cue] : []
  switch (s.phase) {
    case 'opening': return one(selected(take, 'intro', 'narration', opening, '#opening .title-block p'))
    case 'intro':
      // Only the initial entrance and first price are in the new recordings.
      // The previous deal, the question and the routine reply are text only.
      return one(s.question === null ? guest('intro', s.line, '#dialogue .spoken') :
        guest('intro', s.current.opening, '#dialogue .first-offer'))
    case 'inspect': return inspection(take, s, event, clue).filter(Boolean)
    case 'expired': return one(selected(take, 'incident', 'narration', deadlines[s.index].text, '#overlay p'))
    case 'receipt': return one(guest('confront', s.line, '#dialogue .spoken'))
    case 'crossroads':
      if (s.fork.introLines) {
        return s.fork.introLines.map((fact, i) =>
          guest('vault', fact, `.fork-card [data-vault-line="${i}"]`)).filter(Boolean)
      }
      return one(guest('confront', s.fork.intro, '.fork-card blockquote'))
    case 'aftermath': return one(guest('confront', s.line, '.fork-card blockquote'))
    case 'midnight':
    case 'phone': return one(selected(take, 'phone', s.phase === 'phone' ? 'han' : 'narration', phoneLine(s), '.call-line'))
    case 'ending': return one(selected(take, 'ending', 'narration', endings[s.ending].text, '#ending .ending-content p'))
    default: return []
  }
}
