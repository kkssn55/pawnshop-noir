import { line as l } from './story.js'

// Site coordinates are fractions of the fitted front elevation, from the
// lower left. The renderer finds the actual contact point on the mesh.
// Each lot includes a genuine component worth preserving, even a forgery.
const site = (kind, x, y, ko, en, clueKo, clueEn) => ({
  kind, x, y, name: l(ko, en), hint: l(clueKo, clueEn)
})
const lie = (ko, en, accepts, koReply, enReply) => ({
  words: l(ko, en), accepts, reply: l(koReply, enReply)
})
const metal = (ko, en, koReply, enReply, extra = []) =>
  lie(ko, en, ['magnet', 'acid', ...extra], koReply, enReply)
const original = (id, ko, en, bluffKo, bluffEn) => ({ id, proof: l(ko, en), bluff: l(bluffKo, bluffEn) })

export const testimony = {
  watch: {
    original: original('seconds', '초침 아래 푸른 나사. 무브먼트는 스위스 정품이다.',
      'Blued screws under the hand. A genuine Swiss movement.',
      '태엽도 싸구려 복제품이야.', 'Those gears are cheap copies.'),
    sites: [
      site('acid', .41, .132, '아래 금테', 'Lower rim', '얇은 금박이 들떴다', 'Skin peeling at the edge'),
      site('original', .416, .411, '초침 축', 'Seconds pivot', '스위스산 푸른 나사', 'Blued Swiss screw'),
      site('magnet', .66, .596, '케이스', 'Case', '틈새에 붉은 녹', 'Rust in the seam')
    ],
    claims: [
      lie('시계는 잘만 가.', 'It keeps perfect time.', ['seconds', 'crack'], '그래, 총성에 놀라 떨어뜨렸어. 한 번뿐이야.', 'I dropped it when the gun went off. Just once.'),
      metal('통째로 순금이야.', 'Solid gold through and through.', '껍데기만 금이야. 무게까지 속일 순 없네.', 'Just the surface. Thought the weight would fool you.'),
      lie('금고 근처엔 안 갔어.', 'Never went near the vault.', ['serial', 'powder'], '열쇠를 건네러 간 거야. 난 방아쇠를 안 당겼어.', 'I brought the key. I didn’t pull the trigger.')
    ]
  },
  lighter: {
    original: original('glass', '돌 아래 보증인이 찍혀 있다. 몸통은 항구 공방의 진짜 황동.',
      'A stamp beneath the stone authenticates the brass body.',
      '몸통도 양철이야.', 'Even the case is tin.'),
    sites: [
      site('magnet', .44, .62, '경첩', 'Hinge', '핀 주변의 녹 가루', 'Rust dust on the pin'),
      site('acid', .228, .71, '뚜껑 무늬', 'Lid scroll', '벗겨지는 금박', 'A curl of gold leaf'),
      site('original', .774, .23, '황동 몸통', 'Body', '깊게 찍힌 공방 인장', 'Deep workshop punch')
    ],
    claims: [
      lie('루비는 천연석이지.', 'That ruby is natural.', ['glass'], '보석상이 유리를 루비 값에 팔았군. 내 돈…', 'Glass at ruby prices. That jeweler owes me.'),
      lie('부두랑 상관없어.', 'Nothing to do with the pier.', ['lamp_oil', 'rota'], '교대 때 등불을 끄랬어. 비토가.', 'Vito said to kill the lights at shift change.'),
      metal('부품도 전부 순금이야.', 'The fittings are solid gold.', '뚜껑을 바꾼 건 맞아. 원래 건 녹였어.', 'Fine. I swapped the lid. Melted the old one.', ['wick'])
    ]
  },
  camera: {
    original: original('lens', '유리 가장자리의 렌즈 번호가 독일 공장 장부와 맞는다. 진품이다.',
      'The serial on the glass matches the German factory ledger.',
      '이 렌즈, 뒷골목 모조품이군.', 'That lens is a back-alley knockoff.'),
    sites: [
      site('original', .58, .41, '렌즈', 'Lens', '독일 공장 일련번호', 'Factory serial in glass'),
      site('magnet', .199, .73, '상판', 'Top plate', '적갈색 산화 가루', 'Red oxide dust'),
      site('acid', .84, .124, '하단 띠', 'Base trim', '들뜬 은빛 막', 'Lifting silver film')
    ],
    claims: [
      lie('렌즈는 멀쩡해.', 'The lens is flawless.', ['lens'], '두 줄로 찍히는 건 필름 탓인 줄 알았어.', 'I blamed the double image on the film.'),
      metal('외장은 전부 순은이야.', 'The trim is solid silver.', '떨어뜨렸을 때 외장만 싸게 갈았지.', 'I took the cheapest trim after the fall.'),
      lie('섬광은 플래시였어.', 'That flash came from here.', ['bulb', 'flash', 'film'], '카메라 뒤에 총이 있었어. 내 손엔 필름뿐이었고.', 'There was a gun behind the camera. All I held was film.')
    ]
  },
  jewel_box: {
    original: original('lock', '빗장 아래 장인의 상감이 남았다. 자물쇠는 진품이다.',
      'The maker’s inlay under the bolt proves the lock is genuine.',
      '자물쇠도 모조품이지.', 'Even this lock is a replica.'),
    sites: [
      site('original', .50, .352, '자물쇠', 'Lock', '손으로 새긴 상감', 'Hand-cut inlay'),
      site('acid', .11, .069, '왼쪽 발', 'Left foot', '밀려난 얇은 금막', 'Thin yellow film buckling'),
      site('magnet', .92, .355, '모서리', 'Corner', '붉게 슨 못', 'A rusty nail')
    ],
    claims: [
      lie('주인이 직접 열어 줬어.', 'The owner unlocked it.', ['lock', 'stolen'], '그 사람 손에 열쇠가 있었지. 쓸 기회가 없었을 뿐.', 'He did have the key. Never got to use it.'),
      lie('세관 검사는 끝났어.', 'Customs cleared it.', ['wax', 'port'], '9번 부두에서 검사관을 기다릴 순 없었지.', 'We couldn’t wait for an inspector at Pier Nine.'),
      metal('장식은 가문의 진품이야.', 'All original family fittings.', '문장까지 통째로 갈았어. 금은 배삯으로 썼지.', 'I replaced the trim, crest and all. The gold paid my fare.', ['crest'])
    ]
  },
  dagger: {
    original: original('cord', '끈 아래의 자단은 왕실 공방의 원래 손잡이다. 칼날만 바뀌었다.',
      'Royal rosewood under the cord. The original grip survived the blade swap.',
      '손잡이도 물들인 폐목이야.', 'That grip is dyed scrap wood.'),
    sites: [
      site('acid', .494, .593, '칼날', 'Blade', '은빛 피막이 벗겨진다', 'Silver flakes coming off'),
      site('magnet', .493, .358, '손막이', 'Guard', '녹슨 심이 보인다', 'A rusty core shows'),
      site('original', .50, .177, '손잡이', 'Grip', '치밀한 자단 나뭇결', 'Dense rosewood grain')
    ],
    claims: [
      metal('칼날과 장식은 순은이야.', 'Pure silver, blade and guard.', '제련소가 문 닫기 직전에 바꾼 물건이야.', 'I switched it just before the foundry closed.', ['plate']),
      lie('세관을 거친 칼이야.', 'It went through customs.', ['cord', 'manifest'], '실은 내가 잘랐어. 칼이 두 자루란 걸 숨기려고.', 'I cut it. They were only meant to find one blade.'),
      lie('대부가 내게 하사했지.', 'A gift from the Don.', ['blade_crown', 'blade_dye'], '그분이 보신 건 진짜였어. 이건 금고에 남길 미끼였지.', 'He saw the real one. This was the decoy for the vault.')
    ]
  },
  perfume: {
    original: original('label', '덧칠 아래의 각인으로 보아 유리병은 진짜 한정판이다.',
      'The etching under the paint identifies a genuine limited-edition bottle.',
      '유리병까지 싸구려 복각판이네.', 'The bottle’s a cheap reproduction.'),
    sites: [
      site('magnet', .497, .924, '마개 심', 'Stopper core', '녹물이 맺힌다', 'Rust stains at the pin'),
      site('original', .48, .18, '유리병', 'Glass', '바닥의 원본 각인', 'Original etched base'),
      site('acid', .505, .767, '목걸이 띠', 'Collar', '주름진 금박', 'Wrinkled foil')
    ],
    claims: [
      lie('봉인과 상표는 그대로야.', 'Original seal and label.', ['stopper', 'label'], '그래. 접착제가 마르기도 전에 배가 떠났거든.', 'Fine. The glue was still wet when we sailed.'),
      metal('마개도 띠도 진짜 금이야.', 'Real gold cap and collar.', '뚜껑을 통째로 갈아야 냄새를 가릴 수 있었지.', 'A new cap was the only way to hide the smell.'),
      lie('장물도 밀수품도 아냐.', 'Neither stolen nor smuggled.', ['lot', 'violet', 'bottle_dye'], '한 방울만 새어도 부두 전체가 불바다가 됐을걸.', 'One leak and the whole pier could have gone up.')
    ]
  },
  chalice: {
    original: original('vault', '받침의 17은 주조할 때 새긴 숫자다. 잔의 원형은 진짜다.',
      'The 17 was cast into the foot. The original chalice is genuine.',
      '대부의 잔이라니, 복제품이잖나.', 'A souvenir copy of the Don’s cup.'),
    sites: [
      site('acid', .296, .931, '윗테', 'Lip', '일어난 얇은 금막', 'Thin gold skin lifting'),
      site('magnet', .5, .395, '기둥', 'Stem', '나사에 붉은 녹', 'Rust on the thread'),
      site('original', .5, .088, '받침', 'Foot', '주조된 왕관', 'A cast crown')
    ],
    claims: [
      lie('금고에서 나온 잔이 아냐.', 'Not from the vault.', ['vault', 'time'], '금고의 잔이라도 영수증엔 기념품이라고 써.', 'Then call it a souvenir on the receipt.'),
      lie('잔에 남은 건 포도주뿐이야.', 'Only wine touched that cup.', ['blood', 'sign', 'brine', 'fiber'], '부두 물로도 안 지워지더군. 그게 누구 피인지는 묻지 마.', 'The harbor wouldn’t wash it off. Don’t ask whose blood.'),
      metal('수리한 곳도 다 순금이지.', 'All repairs are solid gold.', '기둥에 쇳덩이를 넣었지. 저울은 쉽게 속거든.', 'I weighted the stem. Scales are easy to fool.')
    ]
  },
  ring: {
    original: original('monogram', '내가 남긴 땜질 표시다. 인장만큼은 비토의 진품이다.',
      'My repair mark. The seal itself is Vito’s original.',
      '인장은 싸구려 주물에 불과해.', 'That seal is a cheap recast.'),
    sites: [
      site('magnet', .133, .476, '왼쪽 밴드', 'Left band', '붉은 녹 자국', 'Rust flecks'),
      site('original', .50, .564, '인장', 'Seal', '내 수리 각인', 'My repair punch'),
      site('acid', .866, .493, '오른쪽 밴드', 'Right band', '들뜬 표면 금막', 'Peeling gold film')
    ],
    claims: [
      lie('내 인장은 따로 있어.', 'My real seal is elsewhere.', ['monogram', 'jade'], '자네 집게가 그리 특이한 줄 알았다면 다른 곳에 맡겼겠지.', 'I’d have used another shop if I’d known your pliers left a trace.'),
      metal('밴드는 순금이야.', 'The band is pure gold.', '고리를 바꾸면 무게까지 같을 줄 알았지.', 'I thought the new band would weigh the same.'),
      lie('금고에도, 흰 장갑에도 손 안 댔어.', 'No vault. No white gloves.', ['ring_dye', 'pass', 'glove', 'ring_blood'], '문에 손은 댔어. 안에 있던 사람 얘긴 접어 두지.', 'I touched the door. Leave the man inside out of it.')
    ]
  },
  mask: {
    original: original('ruby_seal', '다섯 갈래 문장은 야회 명부와 일치한다. 루비 장식은 진짜다.',
      'The five points match the ball register. The ruby crest is authentic.',
      '루비는 색유리야. 한 푼도 못 줘.', 'Colored glass. I won’t pay for a ruby.'),
    sites: [
      site('original', .51, .891, '야회 문장', 'Crest', '다섯 갈래 인장', 'Five original points'),
      site('acid', .247, .458, '왼쪽 테', 'Left rim', '벗겨지는 금빛 막', 'A lifting gold skin'),
      site('magnet', .815, .692, '오른쪽 고리', 'Right loop', '녹슨 고리 틈', 'Rust inside the loop')
    ],
    claims: [
      lie('나만 쓴 가면이야.', 'Only I wore it.', ['silk_cut', 'rouge', 'cord_end'], '그 녀석은 나보다 얼굴이 작았지. 삯도 싸고.', 'A smaller face than mine. And very cheap to hire.'),
      lie('야회에 등록도 안 했고 열쇠도 없어.', 'No ball pass. No vault key.', ['ball_time', 'pass_dye', 'ruby_seal'], '열 시 십 분에 뒷문을 열었어. 그때부터 가면은 남의 얼굴이지.', 'I opened the back door at ten past ten. Another face took over.'),
      metal('테와 고리는 순금이야.', 'Solid gold trim and loops.', '진짜 테는 녹여서 대역에게 줬어. 됐나?', 'I melted the old trim to pay my double. Satisfied?')
    ]
  }
}

export const reactions = {
  luca: {
    miss: l('그게 내 말이랑 무슨 상관이야?', 'What’s that got to do with what I said?'),
    wait: l('차 문 닫는 소리 들었지? 빨리 좀 해!', 'Hear that car door? Hurry!'),
    damage: l('그건 진짜잖아! 수리비는 네가 내.', 'That part was real! You pay for the repair.'),
    bluff: l('그렇게 싸다고? 좋아, 일단 여기서 벗어나야겠어.', 'That cheap? Fine. I have to get out of here.'),
    caught: l('나도 감정서는 읽어. 네가 날 속였다고 비토한테 전하지.', 'I can read a certificate. Vito will hear how you tried to skin me.'),
    exit: l('마라한테는 그런 수작 부리지 마. 칼부터 꺼낼 테니.', 'Try that on Mara and she’ll draw a blade.')
  },
  mara: {
    miss: l('그 흔적으론 세관 말단도 못 속여.', 'Even a customs rookie would laugh at that.'),
    wait: l('뱃고동이 한 번 더 울리면 난 간다.', 'One more blast from that horn and I walk.'),
    damage: l('멀쩡한 부품에 흠을 내? 그 값은 당신 몫이야.', 'You marked the good part. That comes out of your pocket.'),
    bluff: l('저주받은 화물 같으니. 가져. 배가 떠나겠어.', 'Cursed cargo. Take it. My ship is leaving.'),
    caught: l('날 속여? 다음 화물에 당신 이름을 붙여 주지. 편도로.', 'Cheat me? Your name goes on the next shipment. One way.'),
    exit: l('비토는 물건 대신 사람을 저울에 올려. 기억해 둬.', 'Vito likes to weigh people instead of goods. Remember that.')
  },
  vito: {
    miss: l('그 정도 허점으로 날 잡겠다고?', 'That’s the best case you can make?'),
    wait: l('초침이 멎어도 빚은 불어나지.', 'A clock can stop. Interest never does.'),
    damage: l('진품에 흠을 내다니. 손가락 하나면 변상이 될까?', 'You scarred an original. Shall I take a finger in payment?'),
    bluff: l('그럼 고철값만 내게. 거래 기록은 없애고.', 'Pay scrap, then. Burn the ticket.'),
    caught: l('내 물건을 가짜로 둔갑시켜? 문 잠가. 새벽까지 여기 있지.', 'Calling my original a fake? Bolt the door. We’ll be here till dawn.'),
    exit: l('자정이군. 전화벨이 울리면 잘 생각하고 받아.', 'Midnight. Think before you pick up that phone.')
  }
}
