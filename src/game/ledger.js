import { line as l } from './story.js'

export const LIMIT = 4
export const INK = 'registry'
export const SEAL_CUT = 45
export const LAST_CALL = 18
export const HINT_COST = 4
export const WRONG_PRINT = 5
export const cap = n => Math.max(0, Math.min(n, LIMIT))

// The stolen-property circular lists a PARTICULAR serial. The rest of a lot
// can still be dirty, repaired or forged. Ordinary provenance clues never
// establish that the police have THIS serial. Stamp the second ink layer
// on a calibrated white-light surface, not a screen-space hotspot.
const plates = {
  watch:     ['crack',    '뒷판 위쪽', 'upper back', 2],
  lighter:   ['wick',     '왼쪽 경첩', 'left hinge', 1],
  camera:    ['bulb',     '윗면 접점', 'top contact', 2],
  jewel_box: ['wax',      '밑면의 밀랍', 'wax underneath', 0],
  dagger:    ['cord',     '손잡이의 매듭', 'knot on the grip', 2],
  perfume:   ['lot',      '뒷면 상표', 'back label', 2],
  chalice:   ['vault',    '받침 밑면', 'underside of the foot', 0],
  ring:      ['jade',     '왼쪽 밴드', 'left band', 2],
  mask:      ['cord_end', '왼쪽 끈', 'left ribbon', 1]
}

export function printFor(lot, wanted, ink) {
  const [anchor, ko, en, sensitive] = plates[lot.model]
  const { p, n, size } = lot.clues.find(c => c.id === anchor)
  const stamp = {
    id: INK, anchor, p, n, size, art: INK, ink, uv: true, micro: true,
    title:l('압인 번호 ' + ink, 'Serial ' + ink),
    lead:l('미세한 압인', 'Faint impression'),
    hint:l(`${ko}에 UV를 비추고 확대하세요.`, `Use UV and zoom in on the ${en}.`),
    description:l(`지운 전당포 등록 번호는 ${ink}. 경찰 수배 전단에는 ${wanted}. 한 자리라도 다르면 신고는 무고가 된다.`,
      `Erased pawn serial ${ink}. Police bulletin ${wanted}. One wrong digit makes it a false report.`),
    reply:l('눈이 좋군. 그건 읽지 않는 게 좋았을 텐데.', 'Sharp eyes. You were better off not reading that.'),
    question:l('등록 번호를 왜 지웠지?', 'Why did you file the number off?'),
    story:l('그걸 남기면 전에 맡긴 사람이 누군지 알잖아. 그게 누군지 알면 넌 오늘 장사 끝이야.',
      'It names the last pawner. Learn that name and this is your last night in business.')
  }
  const claim = {
    words:l('등록 번호는 없어.', 'There’s no serial on it.'),
    accepts:[INK],
    reply:l('벌써 베껴 뒀군. 45달러 깎아 줄게. 이제 번호를 지워도 소용없겠어.',
      'You made a copy. Take forty-five off. No point erasing it now.')
  }
  return { ...lot, clues:[...lot.clues, stamp],
    warrant:{ wanted, ink, claim, sensitive, place:l(ko,en), hot:wanted===ink } }
}

export function night(lineup, random) {
  // Draw a new group of warrants even on a fixed development lineup.
  const pick = n => Math.max(0,Math.min(n-1,Math.floor(random()*n)))
  const guaranteed = pick(lineup.length)
  const lookalike = (guaranteed+1+pick(lineup.length-1)) % lineup.length
  const used = new Set()
  return lineup.map((lot,i) => {
    let wanted = 100 + pick(900)
    while (used.has(wanted)) wanted = 100 + (wanted-99)%900
    used.add(wanted)
    const hot = i === guaranteed || (i !== lookalike && pick(2) === 0)
    const code = String(wanted).split('')
    if (!hot) {
      const k = 1 + pick(2)
      code[k] = String((+code[k]+1+pick(9))%10)
    }
    return printFor(lot,String(wanted),code.join(''))
  })
}

// Reactions to the *recorded action*, not merely the next character's
// generic greeting. Never reveal an unread serial in a later conversation.
const door = {
  report:[
    l('루카 물건을 신고했지. 전화기에서 손 떼고 얘기할까?', 'You reported Luca’s goods. Hands off that phone while we talk.'),
    l('부두에 마라의 수배령이 떨어졌어. 신고한 놈 목소리가 녹음됐다더군. 같이 들어 볼까?', 'They’re hunting Mara at the pier. They taped the call. Care to listen with me?')
  ],
  wash:[
    l('루카가 보낸 영수증엔 고철이라고 썼더군. 나도 그 값비싼 고철을 가져왔어.', 'Luca’s receipt says scrap. I brought some of that expensive scrap, too.'),
    l('마라가 장부 사본을 갖고 왔더군. 사라진 번호가 아주 선명하게 찍혔던데.', 'Mara brought me a carbon copy. That missing number came out beautifully.')
  ],
  refuse:[
    l('루카를 빈손으로 보냈지. 검은 차에 타면서도 네 가게만 보더라.', 'You sent Luca away empty-handed. Even as they put him in that car he kept looking at your door.'),
    l('마라에게 닫은 문을 내게도 닫을 수 있나 볼까?', 'You shut the door on Mara. Think you can shut it on me?')
  ],
  bluff:[
    l('루카가 제값을 몰라도 난 알아. 나한테도 가짜라고 해 봐.', 'Luca may not know his prices. Try calling my goods fake.'),
    l('마라는 아직도 네가 왼손에 뭘 숨겼는지 궁금해하더군.', 'Mara still wants to know what you had up that left sleeve.')
  ],
  buy:[
    l('루카의 전당표를 봤어. 내 것도 같은 잉크로 써 줘.', 'I saw Luca’s ticket. Use the same ink on mine.'),
    l('방금 마라한테서 산 물건, 영수증 뒷면에 내 이름도 써 놨나?', 'What you just bought off Mara… did you put my name on the back of that ticket?')
  ]
}
export function callback(row, index) {
  if (row.branch?.id==='betray') return l('좋았어. 증인 하나보단 185달러가 낫지. 내 장부엔 네 이름도 있어.', 'Wise choice. A hundred and eighty-five beats a witness. Your name’s in my book, too.')
  if (row.branch?.id==='tape') return l('잘 들리나? 네 코트 안에 있는 친구에게 물은 거야.', 'Can you hear me? I was talking to your friend inside that coat.')
  if (row.branch?.id==='boat') return l('부두에서 표가 두 장 팔렸다더군. 루카 것 말고 나머지 한 장은 누구 거지?', 'They sold two tickets at the pier. One for Luca. Who gets the other?')
  if (row.rushed && index === 1) return l('문 앞에서 루카와 부딪쳤어. 뭘 봤길래 그리 놀랐지?', 'Luca ran into me on the way out. What scared him?')
  if (row.branch?.id==='shelter') return l('루카가 쓰던 우산이 여기 있네. 비가 이렇게 오는데, 설마 빈손으로 내보낸 건 아니지?', 'Luca’s umbrella. You wouldn’t have sent him out in that rain without it, would you?')
  if (row.branch?.id==='wire') return l('그 라디오 좀 꺼 줄래? 루카가 나간 뒤로 내 목소리가 두 번씩 들려.', 'Turn that radio off. I’ve heard my voice twice since Luca left.')
  if (row.falseTip) return l('경찰이 헛걸음했더군. 다음번엔 당신을 잡으러 온대.', 'The cops chased a bad lead. Next time they’re coming for you.')
  if (row.caught) return l('거짓말로 후려치다 걸렸다며. 한 번 더 속이면 손목을 잃을 거야.', 'I heard about your little bluff. Do it again and lose a paw.')
  if (row.choice.id === 'buy' && row.hot) return l('가게 앞에 세운 차, 경찰 거야. 방금 장부에 뭘 적었는지 알고 왔어.', 'That car outside is a cop car. They know what you just put in your book.')
  if (row.told && row.choice.id === 'refuse') return l('금고 얘기는 그만해. 그 이름을 입에 올린 놈들, 다 사라졌어.', 'Enough about the vault. Everyone who talked about it disappeared.')
  return door[row.choice.id]?.[index-1]
}
