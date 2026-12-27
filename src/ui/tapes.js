import { actors } from '../voice/lines.js'
import { icon } from './icons.js'
import { count } from './markup.js'

// v4.1 replaced the old multiple-choice exchanges with physical evidence.
// Let the player hear those recordings for tonight's three lots only AFTER
// the ledger closes. No clues, prices or decisions feed back into the game.
export function tapes(hud, session, index = 0, choice = -1) {
  const { voice, pick: l, translate: t } = hud
  if (!voice.available || session.phase !== 'ending') return
  const tracks = session.lineup.flatMap(lot => lot.challenges.map(scene => ({lot, scene})))
  const track = tracks[index]
  if (!track) return
  const { lot, scene } = track
  const answers = scene.answers
  const playing = []
  function row(role, text) {
    const id = 'tape-line-' + playing.length
    playing.push(voice.take(role, text, '#' + id))
    return `<p id="${id}"><b>${t(actors[role])}</b> ${t(text)}</p>`
  }
  const question = choice === -1
  let copy
  if (question) {
    copy = row(lot.character, scene.claim) + row('owner', scene.prompt) +
      answers.map((text, n) => `<button class="secondary" data-action="tape" data-index="${index}" data-choice="${n}">
        <b>${'ABC'[n]}</b><span>${t(text)}</span>${icon('chevron')}</button>`).join('')
  } else if (choice === 3) {
    copy = row('narration', lot.advice) +
      `<small>${l('녹음 당시의 가정입니다. 오늘의 정산과 다를 수 있습니다.',
        'An early estimate from the recording session. Your receipt uses the actual deal terms.')}</small>`
  } else if (answers[choice]) {
    copy = row('owner', answers[choice]) + row(lot.character, choice === scene.best ? scene.concession : scene.deflect) +
      row('narration', scene.reason)
  } else return
  const step = (n, label, symbol) => `<button class="text-btn" data-action="tape" data-index="${n}">
      ${icon(symbol)}${label}</button>`
  hud.open('tapes', `
    ${hud.title(l('취조 녹음', 'Interview tapes')+' · '+count(index+1)+' / '+count(tracks.length), t(lot.item))}
    <div class="reel-strip">${tracks.map(({lot:c}, n)=>`<button data-action="tape" data-index="${n}"
      aria-label="${t(c.name)} · ${count(n+1)}" aria-pressed="${n===index}">${count(n+1)}</button>`).join('')}</div>
    <div class="transcript">${copy}</div>
    <div class="tape-actions">
      <button class="text-btn" data-action="chart">${icon('branch')}${l('분기표','My choices')}</button>
      ${question ? `<button class="text-btn" data-action="tape" data-index="${index}" data-choice="3">
        ${icon('book')}${l('초기 감정 메모','Early estimate')}</button>` : step(index,l('다시 듣기','Replay'),'retry')}
      ${step((index+1)%tracks.length,l('다음 녹음','Next tape'),'skip')}
    </div>`)
  voice.say(...playing)
}
