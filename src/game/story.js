// The first question, the disputed facts and the last words at the door
// all depend on the object the visitor brought tonight.
export const line = (ko, en) => ({ ko, en })
export function cross(claim, prompt, answers, best, reason, concession, deflect) {
  return { claim, prompt, answers, best, reason, concession, deflect }
}

export const story = {
  luca: {
    entrance: line('문 좀 잠가 줘. 비가 이렇게 오는데도 검은 차 한 대가 세 블록을 따라왔어. 금붙이 하나만 현금으로 바꾸면 나갈게.',
      'Bolt the door. A black car followed me three blocks through this rain. I just need to turn a little gold into cash.'),
    questions: [
      [line('셔츠에 묻은 검댕은 뭐지?', 'What’s that soot on your shirt?'),
        line('부두 창고 퓨즈가 나갔어. 불 좀 비춰 달라더니, 딱 한 발이 울렸지. 귀가 아직도 먹먹해. 시계 소리도 안 들려.',
          'A fuse blew at the pier. They told me to hold the light. Then one shot. My ears are still ringing. I can’t even hear my watch tick.')],
      [line('검은 차에 누가 탔지?', 'Who was in the car?'),
        line('흰 장갑 낀 손만 봤어. 비토가 내일 아침까지 기다리랬는데, 그 손이 창밖으로 나오니까 다리가 저절로 움직이더라고.',
          'All I saw was a white glove. Vito told me to wait for morning. When that hand came out of the window my legs had other ideas.')]
    ],
    challenges: [
      cross(line('안 움직이는 건 태엽을 안 감아서야. 순금 케이스 값에서 수리비까지 뺄 생각은 아니겠지?',
        'I let it wind down, that’s all. You’re not taking repairs off the price of solid gold, are you?'),
      line('수리비를 청구할 가장 확실한 근거는?', 'What proves the watch needs a repair?'), [
        line('번호가 지워져 출처가 모호하다.', 'The filed number makes its origin suspect.'),
        line('뒷판이 안으로 휘어 초침이 끼었다.', 'The crushed back jammed the seconds hand.'),
        line('화약 가루가 유리 위에 남아 있다.', 'There’s powder on the crystal.')
      ], 1, line('멎은 초침 바로 밑이 움푹 들어갔다. 뒷판을 펴고 축까지 새로 맞춰야 한다.',
        'The dent sits directly behind the frozen seconds hand. I’ll have to straighten the case and reset the pivot.'),
      line('그 자국까지 봤군. 수리비는 내 몫으로 해.', 'You saw the dent. Put the repair on my tab.'),
      line('출처가 태엽을 고장 내나? 시계공이라면 축부터 확인했을걸.', 'Did a bad reputation stop the gears? A watchmaker would check the pivot.')),
      cross(line('아까 한 총소리 얘기는 잊어. 이건 아버지가 남긴 거야. 창고에 가져간 적도 없어.',
        'Forget what I said about the shot. My father left me this. It never went near the warehouse.'),
      line('시계가 총성 가까이 있었다는 물증은?', 'Which trace puts the watch close to the shot?'), [
        line('유리와 금테 틈에 낀 화약 잔사.', 'Powder caught under the crystal rim.'),
        line('10시 10분을 가리키는 바늘.', 'The hands pointing at 10:10.'),
        line('뒷판의 17번 금고 보안 잉크.', 'The security ink from Vault 17.')
      ], 0, line('시각과 금고 번호만으로는 현장을 특정할 수 없다. 테두리에 박힌 입자는 발사 순간 생긴 것이다.',
        'A time and a vault number are circumstantial. The particles embedded in the rim came from a nearby discharge.'),
      line('손전등을 들다가 떨어뜨렸어. 마라는 내게 주운 걸 팔라고 했지.', 'I dropped it holding the light. Mara said to sell what I picked up.'),
      line('그건 장부에도 있는 얘기야. 가루까지 봤다면 몰라도.', 'That much is in the ledger. I’d worry more if you’d found powder.'))
    ],
    farewell: {
      buy: line('초침이 다시 돌면 10분만 늦춰 놔. 오늘 밤 창고의 시계들은 전부 그만큼 느렸거든. 마라의 배만 제시간에 뜨지.',
        'Once it ticks again, set it ten minutes slow. Every clock at the warehouse ran late tonight. Only Mara’s boat leaves on time.'),
      cut: line('조금 싸게 넘긴 대신 한 가지만 부탁하지. 마라의 물건이 진짜인지 보려면 왕관 끝을 세 봐. 대부는 다섯을 좋아해.',
        'Since I’m giving you a deal, count the points on the crown when Mara arrives. The Don has a thing for the number five.'),
      refuse: line('빈손으로 가면 마라가 날 죽일 거야. 그 여자가 오거든 세관 도장이 있는지 확인해. 난 경고했어.',
        'Mara will kill me for coming back empty-handed. Check the customs marks when she gets here. You’ve been warned.')
    },
    parting: line('문을 열기 전에, 마라 얘기 좀 더 해 봐.', 'Before I unlock the door, tell me about Mara.')
  },
  mara: {
    entrance: line('루카가 젖은 발로 다녀갔군. 부두에서 여기까지 발자국이 선명해. 그 애가 한 말 중에 절반은 듣지 않는 게 좋아.',
      'Luca’s been here. I could follow those wet paw prints all the way from the pier. Take half of what he says on faith. Throw out the rest.'),
    questions: [
      [line('나머지 절반은 누가 보증하지?', 'Who can vouch for the other half?'),
        line('세관원한테 물어봐. 상자를 검사하고 파란 도장을 찍었대. 난 봉인도 안 건드렸어. 내 배는 4번 부두에 있어.',
          'Ask customs. They checked this box and stamped it blue. I haven’t touched the seal. My ship is at Pier Four.')],
      [line('그 상자에 뭘 담고 왔지?', 'What did you bring in that box?'),
        line('텅 빈 채로 받았지. 흰 장갑 낀 의뢰인이 직접 뚜껑을 닫았어. 자물쇠는 처음부터 헐거웠고. 서둘러 줘.',
          'It came empty. The client in white gloves closed it himself. The lock was loose from the start. Make it quick.')]
    ],
    challenges: [
      cross(line('장인이 손으로 새긴 왕관이야. 옛 물건이라 요즘 문양과 다를 뿐이지.',
        'That crown was cut by hand. Old pieces never look quite like the new ones.'),
      line('가문의 보증을 뒤집을 근거를 고르자.', 'Which detail invalidates the guarantee?'), [
        line('자물쇠에 쇠붙이 자국이 있다.', 'The lock has been forced.'),
        line('금테가 군데군데 변색됐다.', 'The brass trim has tarnished.'),
        line('왕관이 세 갈래고 잉크가 번진다.', 'Three points and ink that bleeds.')
      ], 2, line('진품은 다섯 갈래를 새긴 뒤 투명 잉크로 봉한다. 이건 얇은 위조 잉크로 왕관을 그려 넣었다.',
        'The family engraves five points and seals them in clear ink. This three-point crown was painted over the lacquer.'),
      line('그래, 급하게 그렸어. 배가 뜨면 그려 준 놈부터 찾을 거야.', 'Fine. A rush job. I’ll have words with the painter when we sail.'),
      line('낡은 것마다 가짜라면 이 가게부터 의심해야지.', 'If wear means fake, I’d start by checking this shop.')),
      cross(line('세관에서 통과시킨 물건에 밀수라니. 파란 도장도 찍혀 있잖아.',
        'Customs waved it through. How can it be contraband with a blue stamp like that?'),
      line('세관 기록과 어긋나는 점은?', 'What contradicts the customs record?'), [
        line('도장은 4번 부두, 밀랍은 폐쇄된 9번 부두.', 'Pier Four ink, but wax from condemned Pier Nine.'),
        line('장물 잉크에 묻은 숫자는 17이다.', 'The theft dye reads seventeen.'),
        line('경첩이 금이고 다리는 황동이다.', 'Gold hinges and brass feet.')
      ], 0, line('9번 부두는 지난겨울 봉쇄됐다. 4번 부두 검사를 받았다면 밑면의 적색 밀랍은 제거됐을 것이다.',
        'Pier Nine was sealed last winter. An inspector at Pier Four would have stripped the red quarantine wax off the base.'),
      line('9번 창고 뒷문에서 인수했어. 검사는 없었지. 비토의 명령이야.', 'I took it at the back door of Nine. No inspection. Vito’s orders.'),
      line('세관이 찾는 건 밀랍이야. 장식이나 금고 번호가 아니지.', 'The agents check the wax. They leave vault numbers and trim to people like you.')),
      cross(line('주인이 팔아 달랬어. 나한테 도둑 누명까지 씌우진 마.', 'The owner hired me to sell it. Don’t hang a theft charge on me too.'),
      line('도난을 입증하려면 어떤 흔적을 함께 봐야 할까?', 'Which two traces establish theft?'), [
        line('항구 도장과 옻칠의 색.', 'The port stamp and the color of the lacquer.'),
        line('뜯긴 자물쇠와 17번 도난 방지 잉크.', 'A forced lock and theft dye from Vault 17.'),
        line('가짜 왕관과 적색 밀랍.', 'A false crown and the red quarantine wax.')
      ], 1, line('보안 잉크는 금고를 강제로 열어야 묻는다. 물리적으로 뜯긴 자물쇠도 발견했다. 가짜 상자에 진짜 장물을 운반했다.',
        'The dye only sprays when a vault is breached. Someone forced the lock too. A fake box carried a very real stolen relic.'),
      line('그만해. 물건은 이미 간부에게 넘겼어. 내 배표만 있으면 돼.', 'Enough. The capo already has the goods. All I need is my fare.'),
      line('검역 위반까진 인정해. 도둑이란 증거는 다시 찾아봐.', 'I’ll give you a customs violation. You’ll have to do better for theft.'))
    ],
    farewell: {
      buy: line('그렇게 돈을 뿌리고 다니면 비토가 좋아하겠어. 물건에 끼어 있는 흰 실 한 올은 못 본 셈 쳐.',
        'Vito will love the way you throw money around. Do him a favor. Overlook that white thread.'),
      cut: line('고철상에 넘기기 전에 안감은 태워. 그 안에 비토의 인장 반지 자국이 남았거든. 로마 숫자처럼 생긴 V야.',
        'Burn the lining before you scrap it. Vito left his signet in it. A V, like the Roman numeral.'),
      refuse: line('신고하기 전에 내 이름은 빼 줘. 비토는 방아쇠를 당긴 뒤에도 장갑을 안 갈아 끼웠어. 손을 잘 봐.',
        'Leave my name off the report. Vito didn’t even change gloves after he fired. Look closely at his hands.')
    },
    parting: line('비토가 두고 간 건 없나?', 'Did Vito leave anything behind?')
  },
  vito: {
    entrance: line('불 꺼. 저 건너편 차가 네 장부를 읽을 수 있을 만큼 환하군. 자정이면 빚쟁이가 올 텐데, 아직도 이 자리에 앉아 있다니.',
      'Kill the light. The boys in the car can read your ledger from across the street. Your collector comes at midnight and here you sit.'),
    questions: [
      [line('왼손 장갑은 어디 갔지?', 'Where’s your left glove?'),
        line('항구에서 잃어버렸어. 성배를 받아 오던 심부름꾼들은 전부 입이 싸더군. 자네는 그 친구들보다 똑똑했으면 좋겠어.',
          'Lost it down by the pier. The couriers who brought me the cup had loose tongues. I’d like to think you’re smarter than they were.')],
      [line('내 빚에 왜 관심이 많으시지?', 'Why the interest in my debt?'),
        line('장부에서 내 이름 한 줄을 지우면 빚쟁이도 자네 이름을 잊을지 모르지. 구두 약속이면 충분하지 않겠나?',
          'Strike my name from the book and maybe your collector forgets yours. A gentleman’s word should be good enough, shouldn’t it?')]
    ],
    challenges: [
      {
        claim: line('마라의 물건이 가짜라면 이 잔도 모조품이겠지. 대부와는 상관없는 거래야.',
          'If Mara’s lot was a fake, the cup must be a copy too. Leave the Don out of this.'),
        prompt: line('상자와 달리 이 성배가 진짜인 이유는?', 'What makes the cup genuine despite the fake box?'),
        answers: [
          line('황금 테두리에 피가 스며들었다.', 'Blood has seeped under the rim.'),
          line('다섯 갈래 왕관과 17번이 한 몸으로 찍혔다.', 'The five-point crown and 17 were struck together.'),
          line('양옆에 루비가 있다.', 'Both sides are set with rubies.')
        ],
        best: 1,
        reason: line('주조할 때 찍은 각인에는 덧칠이 없다.  중앙 꼭짓점까지 선명하다.',
          'The mark is part of the casting. Every point is sharp, including the tall one in the center. There is no paint on the gold.'),
        concession: line('가짜들 사이에 진짜를 숨기면 다들 엉뚱한 걸 보더군. 자넨 예외고.', 'A real cup among fakes usually keeps eyes off the prize. Usually.'),
        deflect: line('보석은 갈아 끼우면 그만이지. 가문의 표식부터 배워 와.', 'Any jeweler can change stones. Learn the family mark.')
      },
      {
        claim: line('난 10시 반에야 부두에 도착했어. 그땐 금고도 멀쩡했고 총소리도 없었어.',
          'I reached the pier at half past ten. The vault was intact. No shots, no trouble.'),
        prompt: line('루카의 증언과 성배의 봉인이 함께 가리키는 순간은?', 'When do Luca’s statement and the cup’s seal agree?'),
        answers: [
          line('마라가 전당포에 들어온 23시 05분.', '23:05, when Mara came inside.'),
          line('루카가 시계를 내민 22시 20분.', '22:20, when Luca offered the watch.'),
          line('창고에 총성이 울린 22시 10분.', '22:10, when the shot rang out.')
        ],
        best: 2,
        reason: line('전자 봉인은 깨진 순간을 24시간제로 기록했다. 그 시간은 루카가 들은 한 발과 맞아떨어진다.',
          'The seal records the breach on a 24-hour clock. That matches the single shot Luca heard.'),
        concession: line('그 애가 물건을 주우러 돌아올 줄은 몰랐는데. 계속해 봐.', 'I never thought the kid would go back for it. Go on.'),
        deflect: line('전당포 문을 연 시간과 방아쇠를 당긴 시간도 구분 못 하나?', 'Can’t tell a shop bell from a gunshot?')
      },
      {
        claim: line('누구나 흰 장갑은 끼지. 테두리에 묻은 건 포도주야. 내 이름을 장부에 적을 용기가 있나?',
          'Anyone can wear white gloves. And that stain is wine. Are you really going to put my name in that book?'),
        prompt: line('비토의 손과 현장을 직접 연결하는 흔적은?', 'What ties Vito’s hand directly to the scene?'),
        answers: [
          line('피 묻은 금에 겹쳐 찍힌 V자 반지 자국.', 'The V signet pressed into blood on the gold.'),
          line('잔 안쪽에 남은 물결 모양의 얼룩.', 'The tide mark inside the cup.'),
          line('왼쪽 루비에 걸린 흰 실 한 올.', 'One white thread on the left ruby.')
        ],
        best: 0,
        reason: line('잔 안에는 술 대신 소금기가 남았다. 누군가 바닷물로 씻었지만 간부의 반지가 피 위에 남긴 문자는 지우지 못했다.',
          'Salt inside the bowl betrays a rinse in seawater. It failed to wash away the capo’s signet pressed through the blood.'),
        concession: line('말을 조심해. 이 가게 문밖에서 자네 편을 들어 줄 놈이 몇이나 될까?', 'Careful. How many out there will stand up for you?'),
        deflect: line('흔한 장갑 한 켤레로 간부를 잡겠다고? 내 반지부터 제대로 봐.', 'You’ll need more than a pair of gloves to bring down a capo. Look at my ring.')
      }
    ],
    farewell: {
      confront: line('전화가 울리면 받아. 대부가 누구 말을 믿을지 정했을 테니. 자네가 옳았더라도, 오늘처럼 조용한 밤은 다시 안 올 거야.',
        'When that phone rings, pick it up. The Don will have chosen whom to believe. Even if you’re right, you’ll never have another quiet night.'),
      blind: line('이제 자넨 장물 주인이야. 빚쟁이 얘기? 구두로 한 약속은 비에 잘 씻기더군. 밖에서 누가 기다리네.',
        'Now you own stolen property. Your collector? Gentlemen’s agreements wash away in the rain. Someone’s waiting outside.')
    },
    parting: line('자정 종이 울리네. 이제 어쩔 셈이지?', 'There’s the midnight bell. What happens now?')
  }
}
