import { cases } from './cases.js'
import { lighter, camera } from './lots/luca.js'
import { dagger, perfume } from './lots/mara.js'
import { signet, mask } from './lots/vito.js'
import { line } from './story.js'

// Three separate pools keep the visitors in story order. A replay changes
// each item, including after an offline launch with storage disabled.
export const pools = [[lighter, camera], [dagger, perfume], [signet, mask]].map((alternates, i) => {
  const base = cases[i]
  return [base, ...alternates.map(lot => ({
    ...base, ...lot,
    options: base.options.map((option, n) => {
      const result = { ...option, reply: lot.replies[n] }
      if (lot === perfume && option.id === 'cut') result.title = line('빈 병 값만 제시', 'Pay for the bottle')
      return result
    }),
    advice: lot === perfume
      ? line('위조품을 신고하면 포상금 100달러. 유리병은 95달러에 팔 수 있지만 조직이 눈치챌 것이다.',
        'Reporting a fake earns a $100 bounty. The glass sells for $95, but the family will hear about it.')
      : base.advice
  }))]
})

export function drawCases(previous = [], preset = [], random = Math.random) {
  return pools.map((pool, index) => {
    const request = pool.find(c => c.model === preset[index])
    if (request) return request
    const options = pool.filter(c => c.model !== previous[index])
    return options[Math.floor(random() * options.length)]
  })
}

// Each item has a different interruption. It is a short opportunity to
// corroborate a story, never a prerequisite for finishing a negotiation.
export const incidents = {
  watch: {
    title: line('검은 차가 멈췄다', 'The black car stops'),
    act: line('차 번호 기록', 'Note the plate'),
    result: line('차 번호 끝은 17. 뒷좌석에서 흰 장갑이 보였다.', 'Plate ending in 17. A white glove in the back seat.'),
    sound: 'knock'
  },
  lighter: {
    title: line('루카의 주머니에서 연기', 'Smoke from his pocket'),
    act: line('타는 쪽지 낚아채기', 'Snatch the burning note'),
    result: line('불에 그을린 장부. 비토가 9번 부두에서 비상등 연료를 받았다.', 'A charred ledger line. Vito took delivery of lamp fuel at Pier Nine.'),
    sound: 'light'
  },
  camera: {
    title: line('필름 조각이 떨어졌다', 'A loose negative'),
    act: line('빛을 가려 현상', 'Shield the film'),
    result: line('살아남은 한 프레임. 창고 문에 비토의 반지가 비친다.', 'One frame survived. Vito’s ring is reflected in the warehouse door.'),
    sound: 'click'
  },
  jewel_box: {
    title: line('항구에서 뱃고동 두 번', 'Two blasts from the pier'),
    act: line('무전 엿듣기', 'Tune the radio'),
    result: line('폐쇄된 9번 부두에서 출항 신호가 잡혔다.', 'A departure signal from shuttered Pier Nine.'),
    sound: 'horn'
  },
  dagger: {
    title: line('마라가 표를 찢는다', 'Mara tears a ticket'),
    act: line('절반 챙기기', 'Pocket one half'),
    result: line('새벽별 호. 화물칸 9번. 같은 길이의 칼 두 자루가 적혀 있다.', 'Morning Star, hold nine. Two blades of identical length.'),
    sound: 'clank'
  },
  perfume: {
    title: line('향수 한 방울이 샌다', 'A drop escapes'),
    act: line('시향지에 받기', 'Catch it on a blotter'),
    result: line('코를 찌르는 등유 냄새. 종이 위에 9번 부두의 연료 염료가 번진다.', 'Sharp kerosene. Pier Nine fuel dye spreads across the paper.'),
    sound: 'clue'
  },
  chalice: {
    title: line('비토가 전화기에 손을 뻗는다', 'Vito reaches for the phone'),
    act: line('통화 녹음', 'Record the call'),
    result: line('“22시 10분 기록을 없애.” 비토의 목소리가 녹음됐다.', '“Erase the 22:10 entry.” Vito’s voice is on tape.'),
    sound: 'phone'
  },
  ring: {
    title: line('비토가 수리 장부를 덮는다', 'He shuts the repair book'),
    act: line('먹지 사본 빼두기', 'Save the carbon copy'),
    result: line('반지 수리 한 건. 의뢰인은 비토. 복제 금지 서약에 그의 지장이 남았다.', 'One ring repaired for Vito. His paw print seals a pledge against copies.'),
    sound: 'wood'
  },
  mask: {
    title: line('문밖에서 같은 가면이 보인다', 'A second mask outside'),
    act: line('유리창 반사 확인', 'Check the reflection'),
    result: line('창에 비친 작은 고양이. 비토와 같은 얼굴을 벗더니 삯을 세기 시작했다.', 'A smaller cat takes off Vito’s face in the window and counts his pay.'),
    sound: 'bell'
  }
}

export const deadlines = [
  {
    title: line('루카가 물건을 낚아챘다', 'Luca snatches it back'),
    text: line('“너무 늦었어. 놈들이 왔잖아!” 빈 카운터에 빗물만 남았다. 사례금은 사라지고 평판이 한 칸 떨어진다.',
      '“Too late. They’re here!” Only rainwater remains on the counter. Lose the fee and one star.'),
    action: line('다음 손님을 맞는다', 'Let the next customer in')
  },
  {
    title: line('마지막 배가 떠난다', 'Last boat out'),
    text: line('“협상은 끝이야. 당장 돈을 내든가 신고하든가.” 감정료를 놓쳤다. 반박에 성공했어야 포상금을 받는다.',
      '“No more bargaining. Pay up or turn me in.” Your fees are gone. Only a successful call-out earns a bounty.'),
    action: line('최후통첩에 답한다', 'Answer her ultimatum')
  },
  {
    title: line('자정의 강요', 'The midnight ultimatum'),
    text: line('비토가 물건을 빼앗고 장부를 내민다. “이제 서명해.” 감정료와 증언 보상은 사라졌다. 거짓말을 밝혀내지 못한 채 맞섰다간 낙인이 찍힌다.',
      'Vito grabs the relic and thrusts the ledger at you. “Sign.” No fees or witness payment. Accuse him without a successful call-out and you’ll be marked.'),
    action: line('결단을 내린다', 'Make the call')
  }
]
