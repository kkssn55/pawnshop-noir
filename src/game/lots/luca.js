import { line as l, cross } from '../story.js'
import { trace } from './evidence.js'

export const lighter = {
  model: 'lighter', item: l('황동 라이터', 'Brass lighter'), pose: [0.13, -0.38, -0.117],
  entrance: l('불 좀 빌릴 수 있을까? 웃기지. 라이터를 팔러 와서 성냥을 찾다니. 오늘은 이걸 켤 엄두가 안 나.',
    'Got a match? Funny thing to ask when you’re here to sell a lighter. I can’t bring myself to strike this one again.'),
  questions: [
    [l('누구 담배에 불을 붙였지?', 'Whose cigarette did you light?'),
      l('비토. 창고 문 앞에서 한 모금 빨더니 뒤도 안 보고 던졌어. 바닥에 뭘 뿌려 뒀는지도 모르고.',
        'Vito’s. One drag by the warehouse door and he flicked it away. Never looked at what was on the floor.')],
    [l('코트에서 기름 냄새가 나는데.', 'Your coat reeks of fuel.'),
      l('뚜껑이 새나 봐. 주머니에 있던 쪽지도 젖어서 마지막 줄만 남았어. 열 시 십 분에 불을 끄라고.',
        'Lid must leak. It soaked the note in my pocket. All I can read now is the last line. Lights out at ten past ten.')]
  ],
  opening: l('루비 값만 360달러야. 뚜껑은 원래 좀 뻑뻑해.', 'The ruby alone is worth $360. The lid’s always been stiff.'),
  question: l('주머니에 든 종이는 뭐지?', 'That scrap in your pocket?'),
  story: l('불에 탄 창고 장부 한 귀퉁이야. 마라가 그걸 가져오면 배에 태워 준댔지.', 'A corner of the burned ledger. Mara offered me passage for it.'),
  clues: [
    trace('glass', 'front', [0, -0.136, 0.377], [0.205, 0.19], 'bubbles', 'zoom',
      l('루비 속 기포', 'Bubbles in the ruby'), l('앞면의 붉은 돌을 확대하세요.', 'Zoom in on the red stone.'),
      l('진홍색 안에 둥근 기포가 줄지었다. 녹인 유리를 틀에 부은 모조석이다. 값나가는 건 황동 몸통뿐이다.',
        'Round bubbles sit in a neat row inside the red stone. Poured glass. The brass body is the only part worth money.'),
      l('보석상이 진짜라고 했는데.', 'The jeweler swore it was real.'),
      l('어느 보석상이지?', 'Which jeweler?'), l('9번 부두 천막 아래. 아침에는 생선을 팔더군.', 'Under a tarp on Pier Nine. Sells fish in the morning.')),
    trace('wick', 'left', [-0.806, 0.45, 0], [0.158, 0.395], 'scratch', '',
      l('비틀린 경첩', 'Twisted hinge'), l('앞면에서 오른쪽으로 돌려 왼쪽 경첩을 조사하세요.', 'Drag right to inspect the hinge on the left.'),
      l('뚜껑이 한 번 뜯겼다. 오래된 나사 사이에 새로 낀 황동 가루가 있다. 누군가 안쪽에 뭘 숨겼다.',
        'The lid was pried off. Fresh brass shavings cling to an old pin. Someone hid something inside.'),
      l('뻑뻑하다니까.', 'Told you it sticks.'),
      l('경첩 속에 뭐가 들었지?', 'What’s in the hinge?'), l('얇은 종이. 금고 교대 시간표야. 불을 끄기 딱 좋은 시간이지.', 'Thin paper. The vault guard rota. A good time to cut the lights.')),
    trace('lamp_oil', 'down', [0, -1.062, 0], [0.62, 0.34], 'spill', 'uv',
      l('청록색 등유', 'Blue kerosene'), l('라이터를 위로 밀고 밑면에 UV를 켜세요.', 'Drag up and use UV on the base.'),
      l('일반 라이터 기름은 발광하지 않는다. 이 청록빛은 항구 비상등에 쓰는 등유의 추적 염료다.',
        'Lighter fluid doesn’t glow like this. Turquoise tracer identifies kerosene reserved for the pier’s emergency lamps.'),
      l('주머니에 기름이 샌 모양이네.', 'Must have leaked into my pocket.'),
      l('비상등은 왜 꺼졌지?', 'Why were the emergency lamps dark?'), l('아무도 기름을 안 채웠어. 누군가 바닥에 몽땅 부어 버렸거든.', 'Someone poured every last drop onto the floor.')),
    trace('rota', 'back', [-0.041, 0.01, -0.266], [0.86, 0.47], '22:10', 'uv',
      l('교대 시각 전사', 'Guard change'), l('뒷판 중앙에 UV를 비춰 보세요.', 'Use UV on the broad back panel.'),
      l('젖은 시간표의 잉크가 묻었다. 교대는 22시 10분. 창고에 한 발의 총성이 울린 시각이다.',
        'Ink transferred from a wet roster. The guard changed at 22:10. That was when the shot rang through the warehouse.'),
      l('숫자에 무슨 의미가 있겠어.', 'Numbers don’t mean a thing.'),
      l('그때 금고를 지킨 사람은?', 'Who was on guard then?'), l('아무도. 1분 동안 비워 두는 게 비토의 규칙이었어.', 'No one. Vito insisted on one minute without a guard.'))
  ],
  challenges: [
    cross(l('황동에까지 값을 매기겠다고? 루비 하나만 떼서 팔아도 이득일걸.',
      'You’re pricing the brass? Just sell the ruby and you’ll make a profit.'),
    l('보석값을 깎는 근거는?', 'What ruins the stone’s value?'), [
      l('유리 안에 갇힌 둥근 기포.', 'Round air bubbles from casting.'),
      l('기름 묻은 밑면 나사.', 'Oil around the screws.'),
      l('낡은 뚜껑의 무게.', 'The weight of the old lid.')
    ], 0, l('줄지은 공기 방울은 주조 유리의 흔적이다. 보석 가격은 빼고 황동만 감정한다.', 'A row of trapped bubbles means cast glass. I’ll price the brass alone.'),
    l('그래, 돌은 빼고 얘기하자.', 'Leave the stone out of it, then.'),
    l('보석을 똑바로 본 적은 있어?', 'Did you even look at the stone?')),
    cross(l('화재를 낸 건 내가 아냐. 이 라이터에 든 건 평범한 기름이야.', 'I didn’t start that fire. This is ordinary fuel.'),
    l('창고 비상등을 비웠다는 물증은?', 'What links it to the drained lamps?'), [
      l('구부러진 경첩.', 'The bent hinge.'), l('젖은 교대 시간표.', 'The wet roster.'), l('UV에서 빛나는 등유 염료.', 'A UV tracer in the kerosene.')
    ], 2, l('비상등 전용 등유가 라이터에서 검출됐다. 누군가 창고를 어둡게 만들고 불씨를 준비했다.', 'Emergency fuel inside a lighter. Someone made the warehouse dark and brought a spark.'),
    l('비토가 내게 기름을 나르라고 했어.', 'Vito sent me for the fuel.'),
    l('누구나 그 시간표는 볼 수 있었어.', 'Anyone could have seen the rota.'))
  ],
  parting: l('라이터를 마지막으로 쓴 건 누구야?', 'Who last used the lighter?'),
  farewell: {
    buy: l('마라가 서류 한 장을 태웠어. 서명만 보였지. V.', 'Mara burned a sheet of paper. All I saw was a signature. V.'),
    cut: l('비토가 불을 붙였어. 마라는 놀라지도 않았지. 미리 알고 있었던 거야.', 'Vito struck the spark. Mara didn’t flinch. She knew.'),
    refuse: l('다음에 마라가 오거든 소매 끝을 봐. 그을린 자국이 있을 거야.', 'When Mara shows up, check her cuffs for scorch marks.')
  },
  replies: [
    l('이 돈이면 라이터 열 개도 사겠어. 기름은 빼 줘.', 'I could buy ten for that. Keep the fuel.'),
    l('유리 값은 받지도 못하네. 그래도 배표는 살 수 있겠어.', 'Nothing for the glass? At least I can get a ticket.'),
    l('또 이걸 주머니에 넣으라고? 냄새만 맡아도 그때 생각이 나.', 'Back in my pocket? The smell brings it all back.')
  ]
}

export const camera = {
  model: 'camera', item: l('거리계 카메라', 'Rangefinder camera'), pose: [0.214, -0.445, -0.076],
  entrance: l('나 오늘 처음으로 사진을 찍었어. 플래시가 터지자마자 다들 바닥에 엎드리더라고. 셔터 소리가 그렇게 컸나?',
    'I took my first picture tonight. The flash went off and everyone hit the floor. Is a shutter supposed to sound that loud?'),
  questions: [
    [l('필름은 아직 있나?', 'Still got the film?'), l('마라가 빼 갔어. 마지막 한 장은 빛에 타 버렸다던데. 내 눈엔 아직 그 광경이 보여.', 'Mara took it. Said the last frame was burned white. I can still see it when I close my eyes.')],
    [l('누가 모델이었지?', 'Who posed for you?'), l('흰 양복 입은 대부와 아끼는 부하 하나. 어깨에 올린 손이 사진에 나왔을까?', 'The Don in white and his favorite man. I wonder if I caught the hand on his shoulder.')]
  ],
  opening: l('독일제야. 360달러. 렌즈는 건드리지 마.', 'German glass. $360. Keep your paws off the lens.'),
  question: l('플래시 전구가 없는데?', 'Where’s the flash bulb?'),
  story: l('없다고? 그럼 그 번쩍인 건… 창고 쪽에서 불이 났나?', 'There isn’t one? Then that flash… maybe a fire at the warehouse?'),
  clues: [
    trace('lens', 'front', [0.09, -0.165, 0.901], [0.428, 0.422], 'crack', 'zoom',
      l('갈라진 렌즈', 'Split lens'), l('정면의 둥근 렌즈를 확대하세요.', 'Zoom into the round lens.'),
      l('유리 안쪽에 가느다란 균열. 초점을 맞출 때마다 두 갈래의 빛이 필름에 찍힌다. 렌즈 전체를 갈아야 한다.', 'A hairline fracture inside the lens. It splits every point of light in two. The entire lens needs replacing.'),
      l('닦으면 지워질 텐데.', 'That should wipe off.'),
      l('카메라를 떨어뜨렸나?', 'Did you drop it?'), l('누군가 뒤통수를 쳤어. 깨어 보니 목에서 줄이 끊어져 있었지.', 'Someone clipped me from behind. I came to with a broken strap.')),
    trace('bulb', 'up', [0.268, 0.697, 0], [0.441, 0.289], 'scratch', '',
      l('막힌 플래시 접점', 'Blocked flash socket'), l('다이얼이 달린 윗면의 접점을 확인하세요.', 'Inspect the flash contact on top.'),
      l('접점이 납땜으로 막혔다. 이 카메라는 플래시를 꽂을 수 없다. 섬광에는 다른 원인이 있다.', 'Solder blocks the connector. No flash could have been mounted on this camera. The light came from somewhere else.'),
      l('전구가 멀쩡했던 것 같은데.', 'Could have sworn it had a bulb.'),
      l('빛은 어디서 왔지?', 'Where did the light come from?'), l('비토가 주머니에서 뭔가를 꺼냈을 때였어. 아주 짧게 번쩍였지.', 'Just as Vito pulled something from his pocket. One quick flash.')),
    trace('film', 'back', [0.268, -0.099, -0.417], [0.694, 0.336], '22:10', 'uv',
      l('마지막 노출 기록', 'Last exposure'), l('UV로 뒷면의 필름 기록을 읽으세요.', 'Check the back for a UV exposure record.'),
      l('감광지에 남은 마지막 기록은 22시 10분. 금고 경보가 울린 시각과 같다.', 'The last exposure reads 22:10. That is exactly when the vault alarm rang.'),
      l('그 시각을 기록한 줄은 몰랐어.', 'Didn’t know it kept the time.'),
      l('다음 사진은 왜 없지?', 'Why no next frame?'), l('마라가 필름을 빼고 장갑 낀 손에 건넸어. 금반지가 번쩍였지.', 'Mara pulled the roll and passed it to a glove with a gold ring.')),
    trace('flash', 'front', [-0.762, -0.281, 0.375], [0.471, 0.365], 'powder', 'uv',
      l('그립의 화약', 'Powder on the grip'), l('UV로 렌즈 왼쪽 가죽 손잡이를 보세요.', 'Use UV on the leather left of the lens.'),
      l('그립에 화약이 박혀 있다. 목격자가 본 섬광은 총구에서 나왔다.', 'Powder is embedded in the grip. What the witness saw was a muzzle flash.'),
      l('검은 가죽에 저런 게 보이는군.', 'You saw that on black leather?'),
      l('어느 쪽에서 날아왔지?', 'Which direction?'), l('내 왼쪽, 비토가 선 쪽이야. 오른쪽엔 대부뿐이었어.', 'From my left, where Vito stood. Only the Don was on the right.'))
  ],
  challenges: [
    cross(l('필름만 다시 넣으면 새것처럼 찍혀.', 'A fresh roll and it’ll shoot like new.'),
    l('두 겹으로 찍히는 밝은 점의 원인은?', 'Why do bright points appear twice?'), [
      l('노출 기록의 숫자.', 'The exposure log.'), l('납땜한 접점.', 'The soldered socket.'), l('안쪽까지 금이 간 렌즈.', 'A split inside the lens.')
    ], 2, l('렌즈 안의 금이 빛을 나눈다. 장비를 분해해 광학계를 교체해야 한다.', 'The inner crack splits the image. I’ll need to replace the optics.'),
    l('렌즈는 자네가 고쳐 줘. 그만큼 빼도 돼.', 'Take the lens repair out of my cut.'), l('그런 걸로 유리가 갈라지진 않잖아.', 'That won’t split glass.')),
    cross(l('그날 빛은 내 카메라에서 났어. 총 같은 건 없었어.', 'My camera made that light. There was no gun.'),
    l('섬광의 정체를 밝힐 근거는?', 'Which pair explains the flash?'), [
      l('막힌 접점과 그립의 화약.', 'Blocked socket and gunpowder.'),
      l('가죽 색과 금속 재질.', 'Leather color and metal finish.'), l('깨진 유리와 끊어진 줄.', 'Broken glass and strap.')
    ], 0, l('플래시를 장착할 수 없는데 화약이 묻었다. 22시 10분의 빛은 총성이 울린 순간이었다.', 'No working flash, but plenty of powder. The light at 22:10 came from the shot.'),
    l('마라에게 마지막 사진을 버리라고 해 줘.', 'Tell Mara to burn the last frame.'), l('필름 없이는 증명 못 할걸.', 'Good luck proving it without film.'))
  ],
  parting: l('사진에 찍힌 손에 반지가 있었나?', 'Was there a ring on that hand?'),
  farewell: {
    buy: l('그래. V자가 보였어. 사진 뒷값은 이걸로 충분해.', 'A V. You’ve paid enough to know that.'),
    cut: l('필름을 현상하면 보일 거야. 마라가 들고 있어.', 'Develop the film and you’ll see. Mara has it.'),
    refuse: l('그걸 말하면 다음 사진의 주인공은 나야.', 'Tell you that and I’m the subject of the next picture.')
  },
  replies: [
    l('통이 크시네. 현상료까지 받았어.', 'Generous. That even covers developing the roll.'),
    l('셔터만 멀쩡하니 할 말 없네. 거래하지.', 'Only the shutter works. You have a deal.'),
    l('이 카메라와 또 한 골목을 걸어야겠군.', 'Another alley with this thing around my neck.')
  ]
}
