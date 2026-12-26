import { story } from './story.js'

// The physical anchors are in each prop's local coordinates, before rotation.
// Normals point out of the marked surface. The same definitions drive hints,
// positioning on replacement meshes and the evidence recorded in the ledger.
const line = (ko, en) => ({ ko, en })

export const cases = [
  {
    ...story.luca,
    character: 'luca', model: 'watch',
    name: line('루카', 'Luca'),
    role: line('말단 조직원', 'Foot soldier'),
    item: line('금빛 회중시계', 'Gold pocket watch'),
    hour: '22:20',
    ask: 360,
    pose: [-0.24, -0.3, -0.19],
    opening: line('순금이야. 360달러는 쳐줘야지.\n뒷판은 굳이 볼 필요 없잖아?', 'Solid gold. Worth $360, easy.\nNo need to look at the back, right?'),
    question: line('시계는 어디서 났지?', 'Where did you get it?'),
    story: line('아버지 유품이야. 열 시 십 분만 되면 태엽을 감으셨지. 오늘은… 그냥 돈이 급해.', 'My old man’s. He wound it every night at ten past ten. Tonight… I just need the money.'),
    clues: [
      {
        id: 'seconds', p: [0, -0.3, 0.136], n: [0, 0, 1], size: [0.31, 0.31],
        lead: line('초침', 'Seconds hand'),
        hint: line('앞면의 시곗바늘을 살펴보세요. 초침이 움직이나요?', 'Watch the hands on the front. Is the clock running?'),
        title: line('멎은 초침', 'Seized seconds hand'),
        description: line('태엽은 팽팽하다. 10시 10분에 멈춘 바늘 아래로 초침 축이 휘어 있다. 뒤에서 눌린 흔적이다.', 'The spring is tight. Beneath the hands frozen at 10:10, the seconds pivot is bent. Something pressed in from behind.'),
        question: line('마지막으로 태엽을 감은 건?', 'When did you wind it?'),
        story: line('오늘 열 시 정각이야. 마라가 십 분만 망을 봐 달라기에 시간을 재고 있었어.', 'Ten sharp tonight. Mara wanted a lookout for ten minutes. I was timing it for her.'),
        reply: line('한번 흔들면 움직여. 아까까진 분명히 갔어.', 'Give it a shake. It was running a minute ago.')
      },
      {
        id: 'powder', p: [0.494, 0.411, 0.18], n: [0, 0, 1], size: [0.36, 0.28], uv: true, micro: true,
        lead: line('유리 가장자리', 'Crystal edge'),
        hint: line('UV로 앞면 두 시 방향 유리를 확대해 보세요.', 'Zoom in under UV near the two on the dial.'),
        title: line('화약 잔사', 'Powder residue'),
        description: line('유리와 금테 사이, 화약에 섞인 녹색 파편. 대부 금고의 방탄유리가 총에 맞아 튄 것이다.', 'Green splinters in the powder between crystal and gold. The shot sprayed the watch with safety glass from the Don’s vault.'),
        question: line('누가 방아쇠를 당겼지?', 'Who pulled the trigger?'),
        story: line('흰 장갑을 봤어. 그 손에 반지가 있었지. 어둠 속에서도 V자가 반짝였어.', 'A white glove. A ring over it. I could see the V flashing even in the dark.'),
        reply: line('석탄 가루겠지. 창고 근처는 온통 까맣다고.', 'Coal dust. Everything near that warehouse is black.')
      },
      {
        id: 'crack', p: [-0.233, 0.258, -0.151], n: [0, 0, -1], size: [0.84, 0.82],
        lead: line('뒷판 살펴보기', 'Inspect the back'),
        hint: line('시계를 뒤집고 뒷판에 난 금을 눌러 보세요.', 'Turn the watch over and tap the crack in the back.'),
        title: line('깨진 뒷판', 'Cracked case'),
        description: line('한쪽이 안으로 찌그러졌다. 충격을 받은 순간 바늘이 10시 10분에 멎었다.', 'One side is crushed inward. The hands stopped at 10:10 on impact.'),
        question: line('열 시 십 분에 뭘 했지?', 'Where were you at ten past ten?'),
        story: line('창고에 있었어. 불이 꺼지고, 쾅! 그때 주머니에서 시계가 떨어졌어.', 'At the warehouse. Lights went out, then bang! That’s when the watch fell out of my pocket.'),
        reply: line('그 정도 금은 광만 내면 안 보여. 시곗바늘? 그것도 금방 고칠 수 있어.', 'A quick polish will hide that. The hands? An easy fix, too.')
      },
      {
        id: 'serial', p: [0, -0.441, -0.151], n: [0, 0, -1], size: [0.91, 0.23], uv: true,
        lead: line('각인 확인하기', 'Check the engraving'),
        hint: line('UV 라이트로 뒷판 아래의 긁힌 번호를 비춰 보세요.', 'Shine UV on the filed number low on the back.'),
        title: line('긁힌 일련번호', 'Filed serial number'),
        description: line('줄로 밀어낸 각인 사이로 보안 잉크가 빛난다. 대부의 개인 금고 번호, 17.', 'Security ink glows beneath the file marks. No. 17 is the Don’s private vault.'),
        question: line('왜 번호를 지웠지?', 'Why file off the number?'),
        story: line('마라가 시킨 거야. 부두 물건은 번호부터 지우는 게 예의라나.', 'Mara told me to. She says it’s good manners to file the numbers off anything from the pier.'),
        reply: line('17번? 난 그런 금고 몰라. 하자 있는 건 인정할게. 얼마까지 쳐줄 거야?', 'Seventeen? Never heard of that vault. Fine, it’s damaged. What can you give me?')
      }
    ],
    advice: line('수리 후 매각가는 280달러. 거짓말을 밝혀낼 때마다 값이 내려간다.', 'It will resell for $280. Each lie you expose lowers the asking price.'),
    options: [
      { id: 'buy', cost: 360, income: 280, rep: 0, title: line('처음 부른 값에 매입', 'Pay the original ask'),
        reply: line('말이 통하네. 오늘 밤엔 금고 얘기만 안 꺼내면 돼.', 'Pleasure doing business. Keep quiet about that vault tonight.') },
      { id: 'cut', cost: 160, income: 280, rep: 1, title: line('하자 지적 후 감가', 'Deduct the repairs'),
        reply: line('좋아… 눈썰미 하난 여전하군. 다음 손님이 17번 얘길 하면 잘 들어 둬.', 'Fine… Still sharp, I see. If the next customer mentions 17, listen closely.') },
      { id: 'refuse', cost: 0, income: 0, rep: -1, title: line('거래 거절', 'Turn him away'),
        reply: line('내가 여기서 빈손으로 나간 걸 형님들이 알면, 자네도 곤란할 텐데.', 'When the boys hear you sent me away empty-handed, you’ll have trouble too.') }
    ]
  },
  {
    ...story.mara,
    character: 'mara', model: 'jewel_box',
    name: line('마라', 'Mara'),
    role: line('항구의 밀수꾼', 'Harbor smuggler'),
    item: line('골동품 보석함', 'Antique jewel box'),
    hour: '23:05',
    ask: 540,
    pose: [0.4, -0.47, 0.061],
    opening: line('배가 뜨기 전에 현금이 필요해.\n가문의 문양이 보증하는 물건이야.', 'I need cash before my ship sails.\nThe family crest is your guarantee.'),
    question: line('항구에서 무슨 일이 있었지?', 'What happened at the docks?'),
    story: line('열 시 십 분에 창고 불이 나갔어. 딱 한 발 들리더니 간부 한 놈이 꾸러미를 안고 튀었지.', 'The warehouse went dark at 10:10. One shot. Then a capo ran out clutching a parcel.'),
    clues: [
      {
        id: 'port', p: [-1.109, -0.177, 0], n: [-1, 0, 0], size: [0.337, 0.298], micro: true,
        lead: line('측면 판넬', 'Side panel'),
        hint: line('정면에서 오른쪽으로 드래그하세요. 왼쪽 옆판을 확대합니다.', 'Drag right from the front. Zoom in on the left panel.'),
        title: line('4번 부두 도장', 'Pier Four stamp'),
        description: line('남색 통관 도장에 4라는 숫자. 밀랍을 제거하고 검사한 화물에만 찍는 항구의 출항 허가증이다.', 'A blue customs mark bearing a four. Inspectors only clear cargo for departure after removing the quarantine wax.'),
        question: line('검사관은 누구였나?', 'Who inspected it?'),
        story: line('이름은 몰라. 제복을 입고 있었고… 이상하게도 구두에는 흙 하나 없었어.', 'Didn’t catch a name. Uniform, nice shoes. Strange. Not a speck of mud on them.'),
        reply: line('봐, 세관에서 허가까지 내줬잖아.', 'See? I’ve even got customs clearance.')
      },
      {
        id: 'wax', p: [0.21, -0.653, 0.06], n: [0, -1, 0], size: [0.62, 0.6],
        lead: line('바닥 밀봉', 'Base seal'),
        hint: line('상자를 위로 밀어 다리 사이 밑면을 보세요.', 'Drag upward to see the base between the feet.'),
        title: line('9번 부두 밀랍', 'Pier Nine wax'),
        description: line('밑면에 눌어붙은 검역용 밀랍. 폐쇄된 9번 부두의 숫자와 닻이 선명하다. 세관에서는 이걸 떼어 낸다.', 'Quarantine wax clings to the underside. The anchor and nine belong to a closed pier. Customs would have stripped it off.'),
        question: line('9번 부두는 누가 열었지?', 'Who opened Pier Nine?'),
        story: line('비토만 열쇠를 갖고 있어. 관리인도 그날 밤만큼은 집에 있으라고 했대.', 'Only Vito has a key. He even told the caretaker to stay home tonight.'),
        reply: line('오래된 상자니까 옛날 밀랍이 좀 남을 수도 있지.', 'Old box. Some old wax was bound to turn up.')
      },
      {
        id: 'lock', p: [0, -0.041, 0.784], n: [0, 0, 1], size: [0.35, 0.296],
        lead: line('자물쇠 살펴보기', 'Inspect the lock'),
        hint: line('정면 자물쇠에 난 공구 자국을 찾아보세요.', 'Look for tool marks around the front lock.'),
        title: line('뜯긴 자물쇠', 'Forced lock'),
        description: line('얇은 쇠붙이로 열쇠 구멍을 비틀었다. 정당한 주인이라면 열쇠가 있을 텐데.', 'Someone twisted the lock open with a thin tool. The owner would have had a key.'),
        question: line('안에 뭐가 있었지?', 'What was inside?'),
        story: line('대부의 유물 하나. 짐을 받았을 땐 안감이 아직 축축했어.', 'A relic of the Don’s. When I took the job the lining was still wet.'),
        reply: line('항구를 거친 물건에 흠집 하나 없는 게 더 이상하지 않아?', 'What ever came through the docks without a scratch?')
      },
      {
        id: 'crest', p: [0, 0.73, 0], n: [0, 1, 0], size: [0.58, 0.65], uv: true,
        lead: line('뚜껑 문양 감정', 'Check the lid'),
        hint: line('뚜껑 중앙을 UV로 비춰 보세요. 닫혀 있으면 위에서 보세요.', 'Check the center of the lid under UV. If closed, look from above.'),
        title: line('위조된 가문 문양', 'Counterfeit crest'),
        description: line('위조 잉크가 보랏빛으로 번졌다. 왕관 끝이 세 개다. 진짜는 다섯 개.', 'The ink bleeds violet. The crown has three points. The real one has five.'),
        question: line('진짜 문양도 봤나?', 'Seen the real crest?'),
        story: line('다섯 갈래 왕관 말이지? 비토가 가져간 유물에 똑같은 게 있었어.', 'The five-point crown? There was one just like it on the piece Vito took.'),
        reply: line('왕관 끝까지 세는 손님은 처음이네. 진짜라던 놈한테 따져야겠어.', 'Never met anyone who counted the points. Wait till I find the guy who sold it to me.')
      },
      {
        id: 'stolen', p: [0, -0.192, -0.64], n: [0, 0, -1], size: [0.77, 0.46], uv: true,
        lead: line('뒷면 표식', 'Trace the box'),
        hint: line('뒤집어서 뒷판 중앙에 UV를 비추세요.', 'Flip the box and use UV in the middle of the back panel.'),
        title: line('17번 금고의 장물', 'Stolen from Vault 17'),
        description: line('17번 금고에서 쓰는 도난 방지 잉크. 누군가 강제로 문을 열 때 분사됐다.', 'Theft dye from Vault 17. It only sprays when someone forces the door.'),
        question: line('루카도 한패인가?', 'Is Luca in on it?'),
        story: line('그 녀석은 미끼였어. 총소리에 놀라 떨어뜨린 물건을 주우러 돌아왔다니까.', 'Luca was a decoy. Can you believe he went back for the thing he dropped when he heard the shot?'),
        reply: line('금고 번호가 남아 있었어? 난 상자만 운반했어. 피 묻은 유물은 내 손에 없었다고.', 'The vault number survived? I only moved the box. I never touched that bloody relic.')
      }
    ],
    advice: line('장물을 거절하면 신고 포상금 100달러. 고철로 넘기면 95달러지만 조직이 알게 될 거다.', 'Turn in the forgery for a $100 bounty. Scrap pays $95, but the family will hear about it.'),
    options: [
      { id: 'buy', cost: 540, income: 0, rep: -2, title: line('처음 부른 값에 매입', 'Pay the original ask'),
        reply: line('이렇게 후할 줄이야. 금고 주인에게는 자네가 직접 설명해.', 'So generous. You can explain it to the vault owner yourself.') },
      { id: 'cut', cost: 60, income: 95, rep: -1, title: line('고철값으로 매입', 'Buy it for scrap'),
        reply: line('배표 한 장은 사겠네. 장물을 떠안은 건 이제 당신이야.', 'Just enough for a ticket. You’re the fence now.') },
      { id: 'refuse', cost: 0, income: 100, rep: 1, title: line('위조품 신고', 'Report the forgery'),
        reply: line('영리하네. 간부 비토가 이쪽으로 오고 있어. 그 손에 든 걸 잘 살펴봐.', 'Smart. Vito’s on his way here. Take a good look at what he’s carrying.') }
    ]
  },
  {
    ...story.vito,
    character: 'vito', model: 'chalice',
    name: line('비토', 'Vito'),
    role: line('마피아 간부', 'Family capo'),
    item: line('대부의 성배', 'The Don’s chalice'),
    hour: '23:50',
    ask: 1100,
    pose: [0.215, -0.237, -0.052],
    opening: line('1,100달러. 장부엔 내 이름을 빼.\n거절하면 내일 가게 문은 못 열어.', '$1,100. Keep my name off the books.\nSay no and this place stays shut.'),
    question: line('대부는 어디에 계시지?', 'Where is the Don?'),
    story: line('대부께선 쉬고 계셔. 아주 오래. 자네가 걱정할 건 당장 이 가게의 월세 아닌가?', 'Resting. For a long, long time. You should worry about the rent.'),
    clues: [
      {
        id: 'brine', p: [0, -0.015, 0], n: [0, 1, 0], size: [0.6, 0.58], uv: true,
        lead: line('잔 안쪽', 'Inside the bowl'),
        hint: line('잔을 아래로 돌리고 UV로 안쪽 바닥을 비추세요.', 'Drag downward. Shine UV straight into the bowl.'),
        title: line('소금 결정', 'Sea salt'),
        description: line('잔 안에는 포도주 찌꺼기 대신 바닷물이 마른 결정이 남았다. 부두에서 급히 헹군 모양이다.', 'A tide line of dried seawater rings the bowl. No wine sediment. Someone gave it a quick rinse at the pier.'),
        question: line('마실 술을 왜 버렸지?', 'Why pour out the wine?'),
        story: line('한 모금도 안 마셨어. 잔을 씻어 오라고만 했지. 부하 놈이 일을 제대로 못 했군.', 'Never took a sip. I sent a boy to rinse it. Apparently he missed a spot.'),
        reply: line('이 도시에서 소금기 없는 물건이 있나?', 'Find me anything in this town without salt on it.')
      },
      {
        id: 'fiber', p: [-1.163, 0.818, 0], n: [-1, 0, 0], size: [0.17, 0.46],
        lead: line('왼쪽 루비 장식', 'Left ruby'),
        hint: line('잔 왼쪽 루비 장식 주변에서 흰색을 찾아보세요.', 'Look for white on the left ruby setting.'),
        title: line('흰 장갑 실밥', 'White thread'),
        description: line('금세공 사이에 비단 실이 걸렸다. 간부들이 끼는 흰 장갑과 같다. 조직 안에 용의자가 여럿이다.', 'A silk thread caught in the goldwork. Every capo wears white gloves. This narrows the field, but only a little.'),
        question: line('장갑을 벗어 보시지.', 'Take off the glove.'),
        story: line('왼손 장갑은 부두에서 잃었어. 이래서 좋은 옷을 입고 일하면 안 돼.', 'I lost the left one at the pier. Never work in your good clothes.'),
        reply: line('흰 실 한 올에 소설을 쓰는군.', 'Quite a story for a single thread.')
      },
      {
        id: 'sign', p: [1.163, 0.814, 0], n: [1, 0, 0], size: [0.147, 0.246], uv: true, micro: true,
        lead: line('오른쪽 루비 장식', 'Right ruby'),
        hint: line('잔 오른쪽의 루비 장식을 UV로 확대하세요.', 'Zoom in under UV on the right ruby setting.'),
        title: line('V자 반지 자국', 'V signet print'),
        description: line('피가 마르기 전에 반지가 눌렸다. 두 획이 만나는 곳에 작은 홈이 있다. 비토의 인장 반지에만 있는 흠집이다.', 'A ring pressed into wet blood. A tiny notch marks the junction of the strokes. Only Vito’s signet bears that flaw.'),
        question: line('반지의 흠집은 언제 생겼지?', 'How did you nick your ring?'),
        story: line('자네가 직접 때워 줬지. 석 달 전에. 오늘 그 수리 장부도 함께 사야겠군.', 'You patched it yourself three months ago. I should buy that repair ledger too.'),
        reply: line('그 글자 하나를 읽고도 살아남은 놈은 별로 없어.', 'Few people have read that letter and lived.')
      },
      {
        id: 'vault', p: [0, -1.16, 0], n: [0, -1, 0], size: [0.687, 0.625],
        lead: line('받침 밑면 조사', 'Inspect the base'),
        hint: line('성배를 위로 돌려 받침 아래의 원형 각인을 확인하세요.', 'Tilt the chalice up to see the seal on its underside.'),
        title: line('금고의 원본 각인', 'Original vault seal'),
        description: line('다섯 갈래 왕관과 17번. 도난당한 물건 중 이것만은 진품이다.', 'Five points and No. 17. This is the real relic stolen from the vault.'),
        question: line('대부의 열쇠는 어디 있지?', 'Where’s the Don’s key?'),
        story: line('대부 목에 걸려 있겠지. 내 열쇠만으로도 문은 잘 열리던데.', 'Around his neck, I suppose. My key opened the door just fine.'),
        reply: line('그래, 진품이지. 17번 금고 열쇠는 대부와 나만 가졌으니까.', 'Of course it’s real. Only the Don and I had keys to Vault 17.')
      },
      {
        id: 'blood', p: [0.231, 0.777, 0.685], n: [0.32, 0, 0.948], size: [0.422, 0.57], uv: true,
        lead: line('잔 테두리', 'Check the rim'),
        hint: line('앞면 루비 오른쪽 위, 잔 가장자리에 UV를 비춰 보세요.', 'Shine UV just above and to the right of the ruby.'),
        title: line('닦아 낸 혈흔', 'Traces of blood'),
        description: line('금테 밑으로 번진 혈흔. 빗물로 씻어도 홈 사이의 흔적은 남았다.', 'Blood seeped below the gold lip. The rain couldn’t wash the grooves clean.'),
        question: line('그럼 왜 닦아 냈나?', 'Why wipe away the wine?'),
        story: line('흔적을 남기지 않는 게 우리 일이지. 자네 장부도 예외는 아니야.', 'We’re in the business of leaving no traces. Your ledger is no exception.'),
        reply: line('그건 포도주야. 내가 말하면 포도주인 거야.', 'It’s wine. If I say it’s wine, it’s wine.')
      },
      {
        id: 'time', p: [0, 0.486, -0.735], n: [0, 0, -1], size: [0.35, 0.383], uv: true,
        lead: line('뒷면 봉인', 'Check the back seal'),
        hint: line('뒷면 조각 사이에 UV 보안 잉크가 묻어 있어요.', 'Check the center of the back for UV security ink.'),
        title: line('봉인 해제 시각', 'Time of the breach'),
        description: line('봉인이 열린 시각은 22시 10분. 항구에서 총성이 울린 순간이다.', 'The seal broke at 22:10, just as a shot rang out at the docks.'),
        question: line('총성도 우연이었다고?', 'And the gunshot?'),
        story: line('쓸데없이 귀가 밝군. 문밖에 선 두 놈도 그 얘길 들었을까?', 'You hear too much. I wonder if those two boys outside heard you too.'),
        reply: line('입 다물고 값을 치러. 그깟 숫자 하나로 날 끌어내릴 수 있을 것 같나?', 'Shut up and pay. You think you can bring me down with a timestamp?')
      }
    ],
    advice: line('평판이 별 셋 이상이면 조직이 내 증언에 150달러를 건다. 자정에 갚을 빚은 1,500달러.', 'With three stars the family will pay $150 for my testimony. I owe $1,500 at midnight.'),
    options: [
      { id: 'confront', cost: 0, income: 150, rep: 0, title: line('증거로 정면 반박', 'Confront him with the evidence'),
        reply: line('좋아. 네 말과 내 말 중 누구 쪽에 무게가 실릴지 두고 보자고.', 'Fine. We’ll see whose word carries more weight.') },
      { id: 'blind', cost: 1100, income: 0, rep: -2, title: line('눈감고 인수', 'Pay for his silence'),
        reply: line('장부도, 성배도 이제 자네 것이야. 그 안에 묻은 피까지 전부.', 'The books and the chalice are yours now. Every last drop of blood, too.') }
    ]
  }
]

export const endings = {
  clean: {
    number: 'I', title: line('빚 청산 성공', 'Clean Exit'),
    text: line('새벽 첫 전차가 지날 때 차용증을 태웠다. 열쇠는 내 손에 있다. 주인이 두고 간 황동 저울 밑에서 빈 전당표가 나왔다. 이번엔 내가 값을 부를 차례다.',
      'I burn my IOU as the first tram rattles past. The keys are mine. Under the brass scale the owner left a blank pawn ticket. This time I name the price.')
  },
  hook: {
    number: 'II', title: line('보스의 거래', 'On the Hook'),
    text: line('장부엔 빚이 없다. 대신 내 발도장이 찍힌 계약서가 있다. “내일부턴 내 물건을 달아.” 첫 번째 손님이 들어오기도 전에 저울은 벌써 기울었다.',
      'The debt is gone. In its place, a contract bearing my paw print. “Tomorrow, you weigh for me.” The scale tips before the first customer walks in.')
  },
  ledger: {
    number: 'IV', title: line('진실의 장부', 'The True Ledger'),
    text: line('22시 10분, 루카가 망을 보는 사이 비토가 17번 금고의 유리를 쐈다. 마라가 장물을 옮겼다. 세 이름 아래 내 이름을 적었다. 저울을 속인 건 나였다.',
      '22:10. Luca kept watch. Vito shot through the glass at Vault 17. Mara moved the loot. I signed the fourth line. I was the one who rigged the scales.')
  },
  marked: {
    number: 'III', title: line('붉은 낙인', 'Marked'),
    text: line('셔터에 찍힌 붉은 발자국. 가게 열쇠를 내놓고도 놓아주지 않는다. 철문 너머에서 주인이 황동 접시를 두드린다. “이제 네 몸값을 달아 볼까?”',
      'A red paw print on the shutter. Handing over the keys doesn’t buy my freedom. A brass pan rings behind the iron door. “Shall we weigh what you’re worth?”')
  }
}

// The scale decision changes the last image even when the outcome of the
// debt is the same. Keep the four ending IDs stable for existing archives.
export function epilogue({ ending, scaleResult, history }) {
  if (scaleResult === 'caught') return line(
    '황동 접시가 기울기도 전에 주인의 앞발이 내 손을 눌렀다. “자네가 담보였다는 건 잊었나?” 셔터에 붉은 발자국이 찍혔다.',
    'His paw pins mine before the brass pan can tip. “Forgot what you put up as collateral? You.” A red paw print seals the shutter.')
  if (ending === 'clean') {
    if (scaleResult === 'won') return line(
      '차용증이 재가 될 때, 소매 속 루비가 내 가게 열쇠에 부딪혔다. 짤랑. 누구도 돌아보지 않았다. 장부의 마지막 줄은 끝내 읽지 못했다.',
      'My IOU turns to ash. A ruby in my sleeve taps the shop key. Nobody turns. I never read the last line of the ledger.')
    if (scaleResult === 'timeout') return line(
      '열두 번째 종이 울렸다. 마지막 루비는 주인의 접시에 남았다. 내 손엔 가게 열쇠가 남았다. 차용증을 태우는 데 불꽃 하나면 충분했다.',
      'The twelfth bell rings. The last ruby stays on his pan. I keep the shop key. It takes one match to burn my IOU.')
  }
  if (ending === 'hook') {
    const signed = history.at(-1).choice.id === 'contract'
    if (scaleResult === 'won') return line(
      '“수고했어. 첫 주 급료야.” 그가 내 소매에서 루비 하나를 꺼내 내밀었다. 저울은 속였지만, 비토의 손아귀를 벗어난 건 아니었다.',
      '“Well done. Your first week’s pay.” He takes a ruby from my sleeve and hands it back. I fooled the scales. Vito still owns me.')
    if (!signed) return line(
      '장부에 빚 대신 내 주소가 적혔다. 비토가 빈 전당표를 한 묶음 내려놓았다. “내일부터 여기 오는 손님은 전부 내 사람이야.”',
      'My address replaces my debt in the book. Vito drops a stack of blank tickets. “Starting tomorrow, every customer here is mine.”')
  }
  if (ending === 'marked' && scaleResult === 'won') return line(
    '루비 세 개를 품에 넣고도 가게를 잃었다. 주인은 내 열쇠로 셔터를 잠갔다. 붉은 발자국 아래, 내 이름만 지워지지 않았다.',
    'Three rubies in my pocket. No shop. He locks the shutter with my key. Under the red paw print only my name refuses to fade.')
  return endings[ending].text
}
