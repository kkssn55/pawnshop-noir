import { line as l } from './story.js'
import { cap } from './ledger.js'

// A physical clue can still tell a story after a price concession. Only
// the private carbon copy is single-use, so it isn't in these lists.
export const leads = {
  watch:['powder','serial'], lighter:['rota','lamp_oil'], camera:['film','flash'],
  jewel_box:['port','wax'], dagger:['manifest','cord'], perfume:['lot','violet']
}
export const WINDOW = 16
const pick = (id, title, reply, money=0, police=0, mob=0, lock=null) =>
  ({id,title,reply,money,police,mob,lock})
const alone = ['shut','ran']
// The last turn names only facts spoken at the counter. A missing admission
// cannot leak into Vito's dialogue, even if that item was inspected in full.
const admissions = {
  watch:l('루카가 건넨 열쇠','The key Luca passed'),
  lighter:l('루카가 끈 등불','The lamp Luca put out'),
  camera:l('카메라 뒤의 총','The gun behind the camera'),
  jewel_box:l('마라가 본 열쇠 주인','The key Mara saw in his hand'),
  dagger:l('마라가 남긴 미끼','Mara’s decoy in the vault'),
  perfume:l('부두를 태울 향수','Perfume that could burn the docks'),
  chalice:l('금고에서 꺼낸 내 잔','My cup from the vault'),
  ring:l('내 손이 닿은 금고 문','My print on the vault door'),
  mask:l('열 시 십 분에 내가 연 뒷문','That door I opened at 10:10')
}
function challenge(s,complete) {
  const lines=s.history.filter(row=>row.told).map(row=>{
    const fact=admissions[row.model]
    return l(fact.ko+'.',fact.en+'.')
  })
  lines.push(complete
    ? l('그래서 내가 방아쇠를 당겼다고?', 'And that puts my finger on the trigger?')
    : l('그 두 장에 얼마면 되겠나?', 'Name your price for those two pages.'))
  return lines
}
export function confrontation(s) {
  const complete=s.admissions===3
  // Keep each recorded sentence intact, including the final two- or three-page response.
  const introLines=challenge(s,complete)
  const text=lang=>introLines.map(line=>line[lang]).join(' ')
  return {
    title:l('17번 금고','Vault 17'),hour:'23:57',
    lead:complete ? l('세 진술이 일치한다','Three accounts line up'):null,
    intro:l(text('ko'),text('en')), introLines,
    options:[
      pick('trap',l('수화기를 열고 비토를 떠본다','Let Han hear Vito talk'),
        l('“열 시 십 분, 경비가 돌아봤어. 내가 먼저 쐈지.” …이봐. 전화가 언제부터 연결돼 있었지?',
          '“Ten past ten. The guard turned. I fired first.” Wait. How long has that line been open?'),
        0,0,1,complete ? null:l('세 손님 모두에게 위험한 진술을 받아야 한다','Needs a dangerous admission from each customer')),
      pick('bribe',l('증언과 탁본을 전부 팔아넘긴다','Sell every statement and print'),
        l('현금은 챙겨. 앞으로 이 문을 누가 두드려도, 내가 부른 값을 장부에 적게.',
          'Pocket the cash. From now on, whoever walks in, you put down the price I give you.'),240,1,-2),
      pick('quiet',l('장부를 잠그고 입을 다문다','Lock the ledger and say nothing'),
        l('금고 열쇠는 갖고 있어. 자물쇠를 새로 달 사람을 보내지.',
          'Hold on to your key. I’m sending someone around to change the lock.'),0,0,1)
    ]
  }
}

export function crossroads(s) {
  if (s.index===2) return confrontation(s)
  const row=s.history[s.index]
  const trace = s.current.clues.find(c=>row.found.includes(c.id) && leads[row.model].includes(c.id))
  const lead = trace?.title || (row.witness ? l('목격 기록','Witness note') : null)
  if (s.index===0) {
    const locked = lead ? null : l('총격·금고 단서 또는 목격 기록 필요','Needs a lead on the robbery or a witness note')
    const hunted = row.choice.id==='report' && !row.falseTip
    const intro = hunted ? l('신고한 거 다 들었어. 그런데 문밖에 있는 건 경찰이 아냐. 비토가 날 죽이러 보낸 놈들이야.',
      'I heard you call the cops. Those aren’t cops at the door. Vito sent them to kill me.') :
      l('저 차에서 내린 놈들, 날 찾으러 온 거야. 내가 누가 총을 쐈는지 봤거든. 뒷문 열쇠 좀 줘.',
        'Those men getting out of the car are here for me. I saw who took the shot. Give me the back door key.')
    return { title:l('검은 세단','The black sedan'), hour:'22:32', lead, intro, options:[
      pick('shelter',l('루카를 지하실에 숨긴다','Hide Luca downstairs'),
        l('불 꺼 줘. 아침 배에 탈 수만 있으면, 비토가 뭘 시켰는지 다 말할게.',
          'Kill the lights. Get me on the morning boat and I’ll tell you what Vito ordered.'),-50,1),
      pick('wire',l('증거를 건네고 증인으로 세운다','Give the detective your lead'),
        l('형사가 도청기를 내 코트에 달았어. 마라가 내 목소리를 알아들을까?',
          'The detective put a wire in my coat. Think Mara will recognize my voice?'),60,-1,1,locked),
      pick('shut',l('혼자 내보낸다','Send him out alone'),
        l('그래, 영업 끝날 때까지 무사하길 빌게. 그쪽도… 나처럼.',
          'Sure. Hope you make it to closing time. Same as me.'))
    ]}
  }
  const first=s.history[0].branch.id
  const police=first==='wire'
  const leadLock=lead ? null : l('선적·세관 단서 또는 목격 기록 필요','Needs shipping evidence or a witness note')
  const closed=alone.includes(first)
  const intro=closed ? l('부두에서 루카를 끌고 갔어. 검은 차 트렁크 안에서 뭔가 세 번 두드리는 소리가 났지. 어느 창고일까?',
    'They took Luca at the docks. Three knocks from the trunk of a black car. Which warehouse?') :
    police ? l('루카한테 채운 도청기, 아직 살아 있어. 부두 무전 주파수만 찾으면 비토의 명령을 녹음할 수 있어.',
      'Luca’s wire is still live. Give me the dock channel and I can tape Vito giving the order.') :
      l('네 지하실에서 기침 소리가 들려. 루카를 빼내려면 어느 부두에 배가 있는지 지금 말해 줘.',
        'I hear someone coughing in your cellar. If you want Luca out, tell me where the ship is. Now.')
  return { title:police ? l('잡음 속의 목소리','A voice in the static') :
      closed ? l('세 번의 노크','Three knocks') : l('마지막 출항','Last sailing'),
    hour:'23:27', lead, intro, options:[
      pick(police?'tape':'boat',police ? l('비토의 지시를 녹음한다','Record Vito’s orders') :
        closed ? l('선적 번호로 루카를 찾는다','Trace Luca via the cargo') : l('루카를 배에 태운다','Smuggle Luca aboard'),
        police ? l('“세탁이 끝나면 전당포도 정리해.” 비토 목소리야. 이걸 형사한테 들려줘.',
          '“Once the goods are clean, clean out the shop.” That’s Vito. Play it to the detective.') :
          l('동틀 때까지 부두에 있어. 루카가 네 몫의 표도 한 장 남겨 놨어. 위급하면 뱃고동을 두 번 울려.',
            'We sail at dawn. Luca kept a ticket for you. Two blasts on the horn if you need us.'),
        police ? 0 : -65,police ? -1 : 0,police ? 1 : 0,leadLock),
      pick('betray',police ? l('도청 사실을 비토에게 판다','Tell Vito about the wire') :
        closed ? l('목격자 명단을 판다','Sell the witness list') : l('은신처를 팔아넘긴다','Sell Luca’s hiding place'),
        l('봉투 안에 185달러. 딱 한 목숨 값이야. 이제 비토가 널 어떻게 부를지 알겠지.',
          'One eighty-five in the envelope. The price of a life. You know what Vito will call you now.'),185,1,-1),
      pick('walk',l('거래를 끊는다','Walk away'),
        l('좋아. 넌 그 돈을 세고 있어. 배가 떠나면 내가 루카한테 대신 전해 줄게.',
          'Fine. You count your money. I’ll tell Luca what mattered to you.'))
    ]}
}

export const routes = {
  shelter:l('루카를 숨겼다','Hid Luca'),
  wire:l('도청기를 달았다','Wired Luca'),
  shut:l('루카를 내보냈다','Sent Luca out'),
  ran:l('루카가 달아났다','Luca fled'),
  tape:l('비토의 지시를 녹음했다','Taped Vito'),
  boat:l('루카를 구했다','Saved Luca'),
  betray:l('증인을 팔았다','Sold a witness'),
  walk:l('마라를 외면했다','Walked away'),
  trap:l('형사가 자백을 들었다','Han heard Vito confess'),
  bribe:l('비토의 입막음 돈을 받았다','Took hush money'),
  quiet:l('진술을 숨겼다','Buried the statements')
}

export function cross(s, id) {
  if (s.phase!=='crossroads') return false
  const option = s.fork.options.find(c=>c.id===id && !c.lock)
  if (!option) return false
  s.cash+=option.money
  s.heat=cap(s.heat+option.police)
  s.suspicion=cap(s.suspicion+option.mob)
  if (id==='betray' || id==='bribe') s.dirty++
  if (id==='bribe') {
    for (const receipt of s.history) {
      if (!receipt.sealed) continue
      receipt.sealed=false
      receipt.soldPrint=true
    }
    if (s.lifeline==='tape') s.lifeline=null
  }
  if (id==='trap') s.lifeline='confession'
  if (id==='boat' || id==='tape') s.lifeline=id
  const row=s.history.at(-1)
  row.branch={id, timedOut:!s.remaining, cash:s.cash, heat:s.heat, suspicion:s.suspicion}
  s.line=option.reply
  s.phase='aftermath'
  return true
}
