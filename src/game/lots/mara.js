import { line as l, cross } from '../story.js'
import { trace } from './evidence.js'

export const dagger = {
  model: 'dagger', item: l('의전용 단검', 'Ceremonial dagger'), pose: [0.057, -0.33, -0.56],
  entrance: l('칼집은 바다에 던졌어. 너무 무거워서 말이지. 칼은 가볍고, 이름은 무거워. 대부의 식탁에서 쓰던 거야.',
    'I threw the sheath overboard. Heavy thing. The blade is light, but it carries a heavy name. It graced the Don’s table.'),
  questions: [
    [l('칼집에 뭐가 쓰여 있었지?', 'What was on the sheath?'), l('배 이름 하나. 새벽별 호. 출항 명부엔 없는 배야.', 'A ship’s name. The Morning Star. You won’t find her on a manifest.')],
    [l('식탁에서 단검을?', 'A dagger at dinner?'), l('계약서에 서명할 땐 잉크보다 붉은 걸 좋아했지. 손님들이 알아서 지장을 찍었어.', 'For contracts he preferred something redder than ink. Guests provided their own thumbprints.')]
  ],
  opening: l('가문의 의전용 칼이야. 540달러면 싸지.', 'A family heirloom. A steal at $540.'),
  question: l('칼끝이 왜 무디지?', 'Why the blunt point?'),
  story: l('비토가 새끼손가락으로 날을 쓸던데, 피 한 방울 안 났지. 대단한 간부야.', 'Vito ran his little finger down it. Never drew blood. Impressive man.'),
  clues: [
    trace('plate', 'front', [0.07, 0.696, 0.083], [0.21, 0.417], 'scratch', 'zoom',
      l('벗겨진 은도금', 'Flaking silver'), l('칼날 위쪽을 정면에서 확대하세요.', 'Zoom near the tip on the front.'),
      l('벗겨진 도금 밑으로 노란 황동이 보인다. 대부의 칼은 한 덩이 강철을 두드려 만든다.', 'Yellow brass peeks through the silver. The Don’s blades are forged from solid steel.'),
      l('조명 탓이야.', 'It’s your lamp.'),
      l('수리한 적 있나?', 'Ever had it repaired?'), l('부두 장인이 닦기만 했어. 은빛 가루가 손에 묻더군.', 'A dockworker polished it. His paws came away silver.')),
    trace('blade_crown', 'back', [0, 0.329, -0.117], [0.358, 0.398], 'crest', 'uv',
      l('세 갈래 위조인', 'False crown'), l('단검을 뒤집고 칼날 가운데를 UV로 확인하세요.', 'Use UV on the back of the blade.'),
      l('인쇄된 왕관은 꼭짓점이 셋이다. 가문이 보증하는 칼에는 다섯 갈래를 새긴다.', 'A printed crown with three points. The family engraves a five-point crest.'),
      l('모조품도 귀하거든.', 'Copies can be rare, too.'),
      l('원본은 누가 가져갔지?', 'Who took the original?'), l('비토. 나한테는 칼집만 내밀었어.', 'Vito. All he handed me was the sheath.')),
    trace('cord', 'front', [0, -0.689, 0.171], [0.267, 0.416], 'fiber', '',
      l('절단된 봉인 끈', 'Severed seal'), l('나무 손잡이의 홈을 보세요.', 'Check the grooves along the grip.'),
      l('세관 봉인을 두른 흰 끈을 칼로 잘랐다. 매듭에는 검사를 마치면 붙는 쇠단추가 없다.', 'The white customs string was sliced through. No inspection rivet on the knot.'),
      l('손잡이를 다시 감았을 뿐이야.', 'I just rewrapped the grip.'),
      l('검사관이 끊은 건가?', 'Did customs cut it?'), l('검사관은 한 명도 못 봤어. 종이 한 장 내밀었더니 문이 열렸지.', 'Never saw an inspector. Showed them a slip of paper and the gate opened.')),
    trace('manifest', 'back', [0, -0.655, -0.183], [0.28, 0.268], '09', 'uv',
      l('9번 선적 번호', 'Pier Nine code'), l('UV로 손잡이 뒷면을 조사하세요.', 'Check the reverse of the grip under UV.'),
      l('폐쇄된 9번 부두의 화물 번호. 선적 기록에 없는 배가 쓰는 야간 밀수 표식이다.', 'A shipping mark from shuttered Pier Nine. The unlisted night boats use it for contraband.'),
      l('그 부두도 장사는 해야지.', 'The pier has to make a living.'),
      l('출항은 언제지?', 'When do they sail?'), l('자정. 두 번 울리는 뱃고동에 맞춰 떠나.', 'At midnight, on the second horn.')),
    trace('blade_dye', 'front', [0, -0.29, 0.231], [0.338, 0.279], 'stolen', 'uv zoom',
      l('손막이의 도난 잉크', 'Theft dye on the guard'), l('UV로 칼자루 위 금속 장식을 확대하세요.', 'Magnify the gilt guard under UV.'),
      l('손막이 안에 금고에서 분사된 17번 염료가 고였다. 진짜 칼과 가짜가 같은 자리에 있었다.', 'Vault 17 dye pooled inside the guard. The real blade and the copy were together during the breach.'),
      l('금이 반짝이는 거잖아.', 'Just a glint off the gold.'),
      l('가짜를 놓고 나왔어야지?', 'Was the copy meant to stay?'), l('누군가 총을 쏘는 바람에 칼을 두 개 다 챙겨 나왔지.', 'Someone fired and I ran out with both.')
    )
  ],
  challenges: [
    cross(l('조상 대대로 내려온 은빛 강철이야.', 'Tempered steel, passed down for generations.'),
    l('모조품의 가장 명확한 특징은?', 'What gives the imitation away?'), [
      l('묵직한 자루와 금장.', 'The heavy grip and gilt trim.'), l('도금 아래의 황동과 세 갈래 왕관.', 'Brass under silver and a three-point crest.'),
      l('무뎌진 칼끝.', 'The blunt point.')
    ], 1, l('강철이 아닌 황동에 가문 문양까지 위조했다. 의전용으로는 쓸 수 없다.', 'Brass under silver and a false crest. It would never pass a family ceremony.'),
    l('진짜는 처음부터 내 몫이 아니었어.', 'The real one was never my share.'), l('날이 무뎌져도 강철은 강철이지.', 'Dull steel is still steel.')),
    cross(l('세관에서 검사를 마쳤어. 봉인 끈이 그 증거야.', 'Customs cleared it. You saw the string.'),
    l('통관을 의심할 이유는?', 'What disproves clearance?'), [
      l('손잡이의 붉은 빛.', 'The red of the grip.'), l('칼집의 부재.', 'The missing sheath.'), l('검사 단추 없이 잘린 봉인.', 'A cut seal without the inspection rivet.')
    ], 2, l('잘린 끈에는 세관의 금속 단추가 없다. 9번 부두에서 몰래 옮긴 밀수품이다.', 'The string lacks the customs rivet. This slipped through Pier Nine after dark.'),
    l('명부에 없는 배는 늘 그렇게 실어.', 'That’s how unlisted ships load.'), l('세관은 칼집 따윈 신경 안 써.', 'Customs doesn’t care about a sheath.')),
    cross(l('가짜라면 금고에 들어갔을 리가 없지.', 'Why would a copy ever be inside the vault?'),
    l('가짜가 금고에 있었던 목적은?', 'What was the copy for?'), [
      l('문이 열린 사이 진품과 바꿔치기.', 'To replace the original during the breach.'),
      l('항구 경비의 지급품.', 'Equipment for a dock guard.'), l('세관 검사관의 선물.', 'A gift for an inspector.')
    ], 0, l('황동 모조품의 손막이에 도난 방지 잉크가 묻었다. 바꿀 틈도 없이 총격이 먼저 일어났다.', 'The fake was sprayed with theft dye. The shot interrupted the swap.'),
    l('마지막 순간에 두 자루를 다 들고 뛰었어.', 'At the last second I ran with both blades.'), l('그 설명으론 잉크가 남은 이유를 모르겠는걸.', 'How would that explain the dye?'))
  ],
  parting: l('칼집에 남은 이름, 다시 말해 봐.', 'Tell me the name on the sheath again.'),
  farewell: {
    buy: l('새벽별 호. 그 이름을 말하면 두 배를 받을 수 있어. 살아남는다면.', 'Morning Star. That name will double your money. If you live.'),
    cut: l('새벽별 호는 비토의 배야. 금속을 녹이기 전에 기억해 둬.', 'The Morning Star belongs to Vito. Remember that before you melt it down.'),
    refuse: l('새벽별 호의 주인도 곧 이 문을 열 거야. 안대 낀 고양이지.', 'The owner of the Morning Star will be through that door soon. Cat with an eyepatch.')
  },
  replies: [l('540이면 진짜 값도 되겠어.', 'That would buy a real blade.'), l('녹여서 종이라도 만들면 되겠네.', 'Melt it down and cast a bell.'),
    l('좋아. 세관에 내 이름만은 빼 줘.', 'Fine. Keep my name out of the customs report.')]
}

export const perfume = {
  model: 'perfume', item: l('밀봉 향수병', 'Sealed perfume'), pose: [0.175, 0.362, -0.095],
  entrance: l('향을 맡기 전에 창문부터 닫아. 부두에서 여기까지 이 냄새를 쫓아온 코들이 한둘이 아니야.',
    'Close the window before you smell this. Half the noses on the pier have followed its scent here.'),
  questions: [
    [l('누가 쓰던 향수지?', 'Who wore it?'), l('대부의 오랜 친구. 한 방울로 방 전체의 고양이를 재울 만큼 강한 향을 좋아했지.', 'An old friend of the Don. Liked it strong enough to put a roomful of cats to sleep.')],
    [l('마개는 왜 봉했나?', 'Why seal the stopper?'), l('비토가 한 방울도 새면 안 된다고 했어. 장갑 두 켤레를 끼고 건네더군.', 'Vito said not to spill a drop. Wore two pairs of gloves when he gave it to me.')]
  ],
  opening: l('한정판이야. 540달러. 뚜껑은 열지 마.', 'Limited edition. $540. Don’t open it.'),
  question: l('향수에서 왜 바다 냄새가 나지?', 'Why does it smell of the sea?'),
  story: l('보트에서 한 번 굴렀거든. 마개가 열렸을 리는 없는데.', 'It rolled across the deck. The stopper couldn’t have come loose.'),
  clues: [
    trace('label', 'front', [0, -0.193, 0.637], [0.503, 0.47], 'crest', 'uv',
      l('위조 향수 상표', 'False perfume label'), l('앞면 중앙에 UV를 비추세요.', 'Use UV on the center of the front.'),
      l('가문의 세 갈래 가짜 왕관이다. 향수 회사의 진짜 다섯 갈래 상표를 덧칠했다.', 'A false three-point crown painted over the perfumer’s five-point trademark.'),
      l('특별 주문품이거든.', 'It’s a special commission.'),
      l('누구의 주문이지?', 'Whose commission?'), l('비토. 내용물만 남기고 상표를 지워 달랬어.', 'Vito. He wanted the label gone and the contents intact.')),
    trace('stopper', 'up', [0, 1.336, 0], [0.446, 0.254], 'scratch', 'zoom',
      l('마개의 공구 자국', 'Stopper scratches'), l('윗면의 마개를 내려다보며 확대하세요.', 'Look down at the stopper and zoom in.'),
      l('황동 집게가 마개를 양옆에서 누른 흔적이다. 유리 가장자리에는 새 접착제가 말라붙었다.', 'Paired brass tool marks. Fresh adhesive has dried around the rim. This bottle has been resealed.'),
      l('짠 바람이 유리도 깎아.', 'Sea air eats glass, too.'),
      l('다시 봉인한 사람이 누구지?', 'Who resealed it?'), l('흰 장갑을 꼈어. 그 이상은 말 못 해.', 'Someone in white gloves. That’s all you get.')),
    trace('violet', 'right', [1.021, -0.209, 0], [0.306, 0.485], 'spill', 'uv',
      l('청록색 시약', 'Turquoise reagent'), l('오른쪽 유리 면에 UV를 비춰 보세요.', 'Use UV on the right side of the bottle.'),
      l('흐른 액체가 비상등용 등유처럼 빛난다. 한 방울만 묻어도 항구 검역소에서 압수하는 밀수 연료다.', 'The spill glows like emergency lamp fuel. Even one drop of this contraband would trigger seizure at the port.'),
      l('향수에 색소가 좀 들었겠지.', 'A little dye, perhaps.'),
      l('향수는 어디로 갔지?', 'Where did the perfume go?'), l('부두 배수로에 버렸어. 누군가는 좋은 향을 맡았겠지.', 'Down a drain. Someone had a fine-smelling night.')),
    trace('lot', 'back', [0, -0.193, -0.637], [0.474, 0.426], '09', '',
      l('폐쇄 부두 번호', 'Closed pier number'), l('병 뒷면의 제조번호를 확인하세요.', 'Check the batch code on the back.'),
      l('향수 제조번호 자리에 밀수선의 출발지 09가 찍혔다. 9번 부두는 폐쇄된 지 오래다.', 'Where the batch code should be is a ship’s origin mark. Pier 09 has long been sealed.'),
      l('오래된 재고야.', 'Old stock.'),
      l('9번 부두에는 누가 있지?', 'Who works Pier Nine?'), l('밤에는 흰 장갑을 낀 남자 하나뿐이야.', 'At night, just a man in white gloves.')),
    trace('bottle_dye', 'down', [0, -1.075, 0], [0.792, 0.422], 'stolen', 'uv',
      l('바닥의 장물 표식', 'Stolen bottle'), l('밑면의 유리 받침에 UV를 비추세요.', 'Shine UV on the bottom of the crystal foot.'),
      l('두꺼운 유리 틈에 17번 금고의 보안 염료가 남았다. 병은 금고 문을 강제로 열 때 그곳에 있었다.', 'Vault 17 security dye sits in the crystal foot. The bottle was there when the door was forced.'),
      l('아래까지 보는 손님은 처음이네.', 'Nobody ever checks underneath.'),
      l('왜 병을 버리지 않았어?', 'Why keep the bottle?'), l('이게 있어야 의뢰인을 협박할 수 있으니까.', 'Because it gives me leverage over my client.'))
  ],
  challenges: [
    cross(l('출고 이후 한 번도 열리지 않은 병이야.', 'Factory sealed. Never opened.'),
    l('다시 열었다는 물증은?', 'What proves the bottle was opened?'), [
      l('마개의 집게 흠집과 새 접착제.', 'Tool marks and fresh adhesive.'), l('두꺼운 유리병의 무게.', 'The weight of the thick glass.'), l('황동 장식의 색깔.', 'The brass trim.')
    ], 0, l('공장에서 기계로 단 마개를 누군가 손으로 다시 붙였다.', 'A factory-fitted stopper was glued back by hand.'),
    l('언젠가는 열릴 병이잖아.', 'It had to be opened someday.'), l('그건 밀봉한 병에도 있어.', 'Sealed bottles have that too.')),
    cross(l('비싼 향수는 원래 환하게 빛나.', 'Expensive perfume has a glow to it.'),
    l('항구에서 병을 압수할 사유는?', 'Why would customs seize this bottle?'), [
      l('한정판 라벨이 남았다.', 'The limited-edition label.'), l('마개가 보석 모양이다.', 'A jewel-shaped stopper.'), l('비상등 연료의 추적 염료.', 'A tracer used in emergency fuel.')
    ], 2, l('청록빛은 선박 비상용 등유에 넣는 식별 염료다. 이 병엔 밀수 연료가 들었다.', 'The turquoise glow identifies emergency kerosene. The bottle contains smuggled fuel.'),
    l('불 옆에 두지 않는 게 좋겠어.', 'Keep it away from that lamp.'), l('세관원도 그 정도는 알아.', 'Even a customs man knows that much.')),
    cross(l('선적지를 숨기긴 했어. 하지만 대부의 금고를 털 이유가 없어.', 'I hid the shipping route. I had no reason to rob the Don.'),
    l('병이 강도 현장에 있었다는 증거는?', 'What places the bottle at the robbery?'), [
      l('선적 번호 09.', 'Shipping code 09.'), l('받침에 남은 금고 보안 잉크.', 'Vault dye on the crystal foot.'), l('위조 상표.', 'The false label.')
    ], 1, l('17번 금고의 염료는 금고 습격 때 분사됐다. 선적지나 상표만으로는 알 수 없는 사실이다.', 'The dye sprayed during the breach. Neither a shipping code nor a trademark can put an object at Vault 17.'),
    l('그래, 병을 가져간 건 나야. 시킨 건 비토고.', 'I took it there. Vito sent me.'), l('원산지는 알겠지. 범행 장소까지는 글쎄.', 'You have an origin. Hardly a crime scene.'))
  ],
  parting: l('이 향을 따라오던 건 누구지?', 'Who followed the scent?'),
  farewell: {
    buy: l('비토. 비싸게 샀으니 이번에는 그에게 비싸게 팔아 봐.', 'Vito. Try charging him what you just paid me.'),
    cut: l('검은 양복에 안대를 낀 손님. 내가 먼저 왔다는 말은 마.', 'Black suit. Eyepatch. Don’t tell him I got here first.'),
    refuse: l('비토가 향을 쫓는 사이 내가 배에 탈 수 있겠어. 운을 빌어 줘.', 'While Vito follows the trail I can board my ship. Wish me luck.')
  },
  replies: [l('이 향은 손에 오래 남아. 거래는 끝났지만.', 'The deal is done. That smell will linger.'),
    l('병 값만 받는 셈이네. 마개는 열지 마.', 'That barely covers the glass. Leave it sealed.'),
    l('압수당하느니 여기 두고 갈게. 내 이름은 지워 줘.', 'Better here than at customs. Scratch my name out.')]
}
