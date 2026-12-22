import { line as l, cross } from '../story.js'
import { trace } from './evidence.js'

export const signet = {
  model: 'ring', item: l('황금 인장 반지', 'Gold signet ring'), pose: [0.508, -0.317, -0.14],
  entrance: l('누군가 내 반지로 금고 출입증에 도장을 찍었어. 자네는 똑같은 반지가 두 개라고 장부에 남기면 돼.',
    'Someone used my ring to stamp a vault pass. All I need is an entry saying there are two rings just like it.'),
  questions: [
    [l('처음 보는 반지라고 할까?', 'Shall I say I’ve never seen it?'),
      l('자네가 수리해 줬잖아. 그 기록은 살려 둬. 오늘 밤 모조품 하나가 더 들어온 걸로 하면 돼.', 'You repaired it for me. Leave that entry alone. Add a copy that walked in tonight.')],
    [l('진품은 누가 갖고 있지?', 'Who has the original?'),
      l('지금 내 손에 낀 게 진품이지. 탁자에 내려놓는 순간부터는 자네 솜씨에 달렸어.', 'The original is on my paw. What it becomes when I put it down is up to you.')]
  ],
  opening: l('1,100달러에 사. 모조품이라고 적고.', 'Pay $1,100. Write down “replica.”'),
  question: l('왜 내 수리 기록이 필요한가?', 'Why keep my repair ticket?'),
  story: l('금고를 연 도장이 내 것이라면 수리 내역과 똑같은 흠집이 남겠지. 반지가 두 개면 얘기가 다르잖아.', 'The pass shows the flaw in your repair book. Things look different if two rings share it.'),
  clues: [
    trace('monogram', [0, 0.16, 0.987], [0, 0.438, 0.784], [0.74, 0.723], 'sign', '',
      l('인장 V의 홈', 'Notch in the V'), l('정면의 둥근 인장판을 조사하세요.', 'Check the round seal face.'),
      l('V자 꼭짓점에 삼각형 흠집이 있다. 석 달 전 내가 때운 자리다. 한 번도 복제한 적이 없다.', 'A triangular nick at the base of the V. I repaired it three months ago. I have never cut a copy.'),
      l('흔한 글자지.', 'A common initial.'),
      l('수리하던 날 기억나나?', 'Remember that repair?'), l('손에 끼운 채로 기다렸지. 남한테 맡길 수 없는 물건이니까.', 'I waited while you worked on it. Never let it out of my sight.')),
    trace('jade', 'left', [-1.041, 0.05, 0.265], [0.365, 0.41], 'scratch', 'zoom',
      l('왼쪽 땜 자국', 'Left solder seam'), l('왼쪽 어깨 장식을 옆에서 확대하세요.', 'Magnify the left shoulder of the ring.'),
      l('두 줄의 평행한 은땜 자국. 내가 쓰는 집게의 간격과 정확히 같다. 인장만 갈아 끼운 물건도 아니다.', 'Twin silver solder lines spaced exactly like my clamps. Even the band belongs to my repair.'),
      l('아직도 공구를 안 바꿨군.', 'Still using those same tools.'),
      l('다른 수리점에 맡긴 적은?', 'Anyone else work on it?'), l('이 동네에서 내 손을 잡을 용기가 있는 건 자네뿐이야.', 'Nobody else in this district dares touch my paw.')),
    trace('glove', 'right', [1.127, 0.093, 0.293], [0.246, 0.468], 'fiber', '',
      l('뜯긴 비단', 'Torn silk'), l('오른쪽 금테 모서리를 보세요.', 'Look on the right gold shoulder.'),
      l('흰 비단이 날카로운 수리 자국에 걸렸다. 장갑을 낀 채로 그 위에 반지를 끼웠다.', 'White silk snags on a sharp edge. The wearer pulled the ring over a glove.'),
      l('추운 밤이니까.', 'Cold night.'),
      l('장갑을 언제 벗었지?', 'When did you remove it?'), l('검문소를 지나고. 손을 보이라더군.', 'After the checkpoint. They asked to see my paws.')),
    trace('pass', 'back', [0, 0.365, -0.916], [0.504, 0.229], '22:10', 'uv',
      l('출입증 잉크', 'Pass ink'), l('뒤집어서 고리 중앙에 UV를 비추세요.', 'Flip it and check the band under UV.'),
      l('금고 출입증의 시각이 전사됐다. 22시 10분. 비토가 부두에 도착했다고 주장한 시각보다 이십 분 빠르다.', 'The vault pass left a timestamp. 22:10, twenty minutes before Vito claims to have arrived.'),
      l('항구 시계가 빠른가 보군.', 'The port clock runs fast.'),
      l('금고 시계도 빠른가?', 'The vault clock too?'), l('그건 내 시계에 맞춰 놨지. 잠깐, 그 얘긴 잊어.', 'That one is set by my watch. Wait. Forget I said that.')),
    trace('ring_dye', 'front', [0.004, -0.758, 0.488], [0.469, 0.226], '17', 'uv',
      l('17번 방범 잉크', 'Vault 17 dye'), l('인장 아래와 왼쪽 금테를 UV로 보세요.', 'Check below and left of the seal under UV.'),
      l('밴드 아래쪽에 17번 보안 잉크가 뿌려졌다. 금고에서 제일 가까이 있던 손이다.', 'Security ink from Vault 17 sprayed under the band. This paw was right at the vault.'),
      l('금고는 업무상 자주 열어.', 'I open vaults for a living.'),
      l('경보도 자주 울리나?', 'Does the alarm usually ring?'), l('오늘은 누군가 총을 쏘는 바람에 손이 떨렸어.', 'My paw shook when someone fired.')),
    trace('ring_blood', 'front', [0.757, -0.004, 0.701], [0.2, 0.244], 'blood', 'uv zoom',
      l('금테 위 혈흔', 'Blood on the band'), l('정면 오른쪽 금테를 UV로 확대하세요.', 'Zoom on the right gold band under UV.'),
      l('피 위로 흰 실밥이 눌렸다. 사건 직후 장갑을 다급히 벗으면서 금테에 걸렸다.', 'A white fiber pressed into wet blood. The wearer tore off the glove just after the shot.'),
      l('면도하다 베였어.', 'Cut myself shaving.'),
      l('장갑 끼고 면도하나?', 'You shave in gloves?'), l('아주 우스운 농담이군. 자네 마지막 농담일 수도 있겠어.', 'Funny. Could be your last joke.'))
  ],
  challenges: [
    cross(l('반지가 둘이라면 수리 기록은 아무것도 증명 못 해.', 'Two rings make that repair ticket worthless.'),
    l('내가 고친 바로 그 반지라는 근거는?', 'How do I identify my repair?'), [
      l('금의 순도.', 'The purity of the gold.'), l('장식의 개수.', 'The number of ornaments.'), l('V의 흠집과 평행한 두 땜 자국.', 'The nick in the V and paired solder lines.')
    ], 2, l('기록과 일치하는 흠집이 인장과 고리에 각각 남아 있다. 같은 공구로 수리한 유일한 반지다.', 'Both seal and shank match my records. I only made that repair once.'),
    l('기억력 하나는 좋군.', 'Sharp memory.'), l('그 정도는 누구나 복제하지.', 'Anyone could copy that.')),
    cross(l('난 10시 반에 도착했어. 문은 이미 열려 있었지.', 'I arrived at half past ten. The door was already open.'),
    l('알리바이를 깨는 두 표식은?', 'What breaks his alibi?'), [
      l('22시 10분 출입증과 17번 잉크.', 'The 22:10 pass and Vault 17 dye.'), l('인장과 금의 색.', 'The seal and gold colors.'), l('넥타이와 양복.', 'The tie and suit.')
    ], 0, l('부두의 총성과 동시에 출입증이 찍혔다. 보안 잉크까지 묻은 반지가 금고 앞에 있었다.', 'The pass was stamped as the shot rang out. Security dye puts the ring at the vault.'),
    l('내 시계가 틀린 거겠지.', 'My watch must be wrong.'), l('그게 몇 시인지 알려 주던가?', 'Did that tell you the time?')),
    cross(l('내 손에 피가 묻은 건 집에서 면도할 때였어.', 'I got that blood shaving at home.'),
    l('무엇이 그의 말을 뒤집나?', 'What contradicts his story?'), [
      l('인장의 각도.', 'The angle of the seal.'), l('마르기 전 피 위로 눌린 장갑 섬유.', 'Glove silk pressed into wet blood.'), l('금속에 남은 빗물.', 'Rain on the metal.')
    ], 1, l('흰 장갑은 부두 검문소에서 벗었다. 그때 금테 위의 피가 아직 젖어 있었다.', 'He removed the glove at the pier checkpoint. The blood on the gold was still wet then.'),
    l('그만하지. 장부를 덮어.', 'Enough. Close the ledger.'), l('그런 증거로는 대부를 못 설득해.', 'You’ll never convince the Don with that.'))
  ],
  parting: l('반지 두 개 얘긴 어떻게 할까?', 'What becomes of that second ring?'),
  farewell: {
    confront: l('두 개를 구별했다고? 주인장, 황동 저울 꺼내 봐. 무게도 맞히는지 보자고.', 'You can tell two seals apart? Bring out the brass scale, boss. Let’s see if you can match their weight.'),
    blind: l('사본 값은 받았네. 원본까지 원하나? 주인장, 서랍에서 저울 좀 꺼내 줘.', 'That paid for the copy. Want the original? Boss, get the scale out of the drawer.')
  },
  replies: [l('수리공 하나가 내게 등을 돌리는군. 대부에게 직접 설명해 봐.', 'A repairman turns on me. Explain it to the Don.'),
    l('복제품 한 개. 잉크가 마를 때까지 손 떼.', 'One replica. Keep your paws off until the ink dries.')]
}

export const mask = {
  model: 'mask', item: l('야회 가면', 'Masquerade mask'), pose: [0.112, -0.283, 0.139],
  entrance: l('오늘 밤 무도회에서 나를 본 사람이 백 명이야. 이 가면 덕에 모두가 날 알아봤지. 지금부터 이건 자네 물건이야.',
    'A hundred guests saw me at the ball tonight. They all recognized this mask. From now on, it belongs to you.'),
  questions: [
    [l('얼굴을 가려도 알아봤다고?', 'They recognized you behind a mask?'),
      l('무도회에서 이 문장을 달 수 있는 건 간부 한 명뿐이야. 그게 누구인지는 알겠지.', 'Only one capo may wear this insignia at the ball. You know which one.')],
    [l('오늘 밤 예복에 안대도 썼나?', 'Did you wear a patch at the ball?'),
      l('해적 행세를 했지. 왼쪽 눈엔 검은 안대, 그 위엔 이 가면. 그렇게까지 자세히 물을 줄은 몰랐군.', 'I went as a pirate. Black patch over my left eye, this mask on top. How attentive of you.')]
  ],
  opening: l('1,100달러. 오늘 날짜만 빼고 기록해.', '$1,100. Leave today’s date off the ticket.'),
  question: l('끈 끝이 왜 이래?', 'What happened to the ties?'),
  story: l('무도회장에서 누가 잡아당겼어. 바닷가에서 하는 파티는 늘 거칠지.', 'Someone pulled them at the ball. A party by the sea can get rough.'),
  clues: [
    trace('ruby_seal', 'front', [0, 0.338, 0.555], [0.189, 0.252], 'vault', 'zoom',
      l('야회 인장', 'Ball insignia'), l('두 눈 사이 위쪽의 장식을 확대하세요.', 'Zoom on the crest above the eyes.'),
      l('가운데 장식에 새긴 다섯 갈래 왕관. 야회 명부에 따르면 이 문장을 달 수 있는 건 비토뿐이다.', 'Five points on the central crest. The ball’s register names only Vito as its wearer.'),
      l('다들 그걸 보고 날 알아봤지.', 'That’s how they recognized me.'),
      l('가면을 빌려준 적 있나?', 'Ever lend it out?'), l('무도회에 갈 사람이 나만 있는 건 아니지.', 'I’m hardly the only one who likes to dance.')),
    trace('rouge', 'back', [-0.56, -0.332, 0.034], [0.314, 0.139], 'makeup', 'uv',
      l('왼쪽 눈 화장', 'Left eye paint'), l('뒤집어서 착용자 왼쪽 눈 밑을 UV로 비추세요.', 'Flip it and check below the wearer’s left eye under UV.'),
      l('안쪽 왼쪽 눈 밑에 화장품이 번졌다. 안대를 쓴 비토라면 맨살의 화장이 묻을 수 없는 자리다.', 'Makeup rubbed off below the left eye. Vito’s patch would have kept his skin from touching that spot.'),
      l('난 짙은 색을 좋아해.', 'I like a bit of color.'),
      l('안대 안쪽에도 화장을 하나?', 'Makeup under an eyepatch?'), l('손님들이 그렇게까지 자세히 보진 않잖아.', 'My guests never look that closely.')),
    trace('cord_end', 'front', [-1.08, 0.247, 0.062], [0.211, 0.353], 'fiber', '',
      l('흰 끈 조각', 'White ribbon'), l('정면 왼쪽 금테 옆을 보세요.', 'Look beside the left gold rim on the front.'),
      l('검은 끈에 덧댔던 흰 비단이 매끈하게 잘렸다. 잡아당겨 끊어진 비단은 끝이 풀린다.', 'One cut through the silk. A ribbon torn loose by a guest would have frayed at the end.'),
      l('예리한 발톱이었나 보군.', 'Sharp claws, perhaps.'),
      l('끈을 끊은 시각은?', 'When did it snap?'), l('마지막 왈츠 때. 10시 10분을 알리는 시계가 울렸어.', 'During the last waltz. The clock chimed ten past ten.')),
    trace('ball_time', 'front', [0.633, 0.396, 0.244], [0.47, 0.228], '22:10', 'uv',
      l('퇴장 시각', 'Departure stamp'), l('UV로 정면 오른쪽 눈썹의 금선을 조사하세요.', 'Check the gold filigree above the right eye under UV.'),
      l('재입장을 막는 보안 잉크. 22시 10분에 이 가면이 출구를 지났다. 부두 총성과 같은 시각이다.', 'Invisible ink prevents reentry. The mask passed the exit at 22:10, at the exact moment of the shot.'),
      l('난 그때 춤을 추고 있었어.', 'I was dancing then.'),
      l('누구와 춤췄지?', 'Who was your partner?'), l('얼굴이 기억나지 않아. 가면무도회였으니까.', 'Can’t remember the face. It was a masked ball.')),
    trace('pass_dye', 'back', [0.614, 0.362, 0.068], [0.476, 0.246], '17', 'uv',
      l('금고 열쇠 자국', 'Vault key impression'), l('뒤쪽 오른쪽 날개 윗면을 UV로 살펴보세요.', 'Under UV, check the upper right wing from the back.'),
      l('금고 열쇠의 보안 잉크가 여기 묻었다. 야회장에서 가면을 넘긴 사람은 17번 열쇠를 가지고 있었다.', 'Ink from a vault key rubbed off here. Whoever handed over the mask at the ball carried key 17.'),
      l('다들 열쇠 하나쯤 있잖아.', 'Everybody carries keys.'),
      l('17번도 아무나 갖고 있나?', 'Who carries key seventeen?'), l('대부와 나. 대부는 그날 침대에서 못 일어났어.', 'The Don and me. He was bedridden that night.')),
    trace('silk_cut', 'front', [0.049, -0.305, 0.571], [0.153, 0.257], 'scratch', 'zoom',
      l('좁힌 콧등', 'Narrowed bridge'), l('가면 한가운데 뾰족한 콧등을 확대하세요.', 'Magnify the pointed nose bridge.'),
      l('안쪽으로 새로 접어 폭을 줄였다. 비토보다 작은 얼굴을 위해 가면을 손봤다.', 'Fresh creases narrow the bridge. Someone fitted the mask to a smaller face than Vito’s.'),
      l('요즘 살이 빠졌어.', 'I’ve lost weight.'),
      l('코까지 작아졌나?', 'Even your nose?'), l('내 부하 중 하나가 잠깐 써 봤다고 해 두지.', 'Let’s say one of my boys tried it on.'))
  ],
  challenges: [
    cross(l('저 문장을 보고도 내 알리바이를 의심하나?', 'Still doubting me after seeing that crest?'),
    l('금빛 왕관은 무엇을 증명하나?', 'What does the gold crown establish?'), [
      l('가면의 주인은 비토다.', 'Vito owns the mask.'), l('비토가 밤새 직접 썼다.', 'Vito wore it all night.'), l('가면이 위조품이다.', 'The mask is a fake.')
    ], 0, l('인장은 소유권을 보증한다. 가면 뒤에 누가 있었는지는 따로 밝혀야 한다.', 'The insignia establishes ownership. The identity of the wearer is an open question.'),
    l('영리하군. 그다음은?', 'Clever. What else?'), l('명부에는 이름 하나뿐이야.', 'There is only one name in that register.')),
    cross(l('가면이 내 얼굴에 맞는 건 당연하지.', 'Of course the mask fits me.'),
    l('대역을 썼다는 증거 두 가지는?', 'Which pair suggests a double?'), [
      l('황동 테와 금선.', 'Brass trim and gold filigree.'), l('안대 자리에 묻은 화장과 좁힌 콧등.', 'Paint under the patch and a narrowed bridge.'),
      l('무도회장 이름과 비.', 'The ballroom name and rain.')
    ], 1, l('안대가 없는 작은 얼굴에 맞춘 자국이 있다. 손님들이 본 사람은 대역이었다.', 'This was refitted to a smaller face with two uncovered eyes. The guests saw a double.'),
    l('한 곡만 대신 춰 달라고 했을 뿐이야.', 'I asked him for one dance, that’s all.'), l('가면에 감쪽같이 속았군.', 'The mask fooled you too.')),
    cross(l('내가 가면을 넘겼다는 증거는 어디 있지?', 'What proves I handed it over?'),
    l('가면을 건넨 사람을 좁히는 결정적 흔적은?', 'Which trace identifies who passed it on?'), [
      l('칼로 자른 비단.', 'Cut silk.'), l('22시 10분 퇴장 도장.', 'The 22:10 exit stamp.'), l('17번 금고 열쇠 잉크.', 'Ink from key seventeen.')
    ], 2, l('열쇠는 두 개. 대부는 병상에 있었고, 나머지 열쇠는 비토에게 있다. 총성이 울릴 때 대역은 무도회장을 나갔다.', 'Two keys. The Don was in bed. Vito had the other. His double left the ball as the shot rang out.'),
    l('진짜 얼굴을 알아낸 값은 비싸게 치를 거다.', 'Knowing the real face comes at a price.'), l('그 정도면 무도회장 손님들도 다 알아.', 'Every guest knows that much.'))
  ],
  parting: l('이제 가면을 벗을 시간인가?', 'Is it time to unmask?'),
  farewell: {
    confront: l('대역을 알아보다니, 눈썰미가 좋군. 주인장, 저울 꺼내. 저 손도 좀 보자고.', 'Good eye, spotting my double. Boss, bring out the scale. Let’s test those hands.'),
    blind: l('이젠 자네가 가면을 써. 내 몫까지 달아야지. 주인장, 황동 저울을 꺼내게.', 'Your turn to wear the mask. Weigh my share for me. Bring out the brass scale, boss.')
  },
  replies: [l('가면 안쪽까지 들여다본 대가는 곧 알게 되겠지.', 'Soon you’ll learn what it costs to look inside.'),
    l('오늘 날짜를 빼. 그럼 오늘 밤의 주인공도 자네가 되는 거야.', 'Leave off the date. That makes you tonight’s guest of honor.')]
}
