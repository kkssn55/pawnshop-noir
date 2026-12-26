import { icon } from './icons.js'
import { count, money, primary } from './markup.js'
import { endings } from '../game/cases.js'
import { LIMIT, INK, LAST_CALL } from '../game/ledger.js'
import { DEBT } from '../game/session.js'
import { routes, WINDOW } from '../game/witness.js'
import { names } from '../game/deals.js'
import { preference } from './display.js'

export function exposure(s,l) {
  const strip = (name,value) => `<span class="heat ${value>=LIMIT ? 'burning':''}">${name}
    <span role="img" aria-label="${value} / ${LIMIT}">${Array.from({length:LIMIT},(_,i)=>`<i class="${value>i?'lit':''}"></i>`).join('')}</span></span>`
  return `<div class="pressure">${strip(l('경찰','Police'),s.heat)}${strip(l('조직','Mob'),s.suspicion)}</div>`
}

export function bulletin(h,s) {
  const {pick:l,translate:t} = h, {current:c} = s
  h.open('wanted',`<div class="police-file">
    <div class="constabulary">${icon('star')} ${l('항만 경찰서 · 분실물 전담반','HARBOR POLICE · PROPERTY UNIT')} ${icon('star')}</div>
    <h2 id="modal-title">${l('장물 수배','WANTED')}</h2>
    <div class="case-no">№ ${c.warrant.wanted}</div>
    <h3>${t(c.item)}</h3>
    <p>${l('번호 위치','Check the')} · <b>${t(c.warrant.place)}</b><br>
    ${l('UV를 켜고 확대한다. 마우스를 움직이거나 화면을 꾹 누른 채 훑는다. 숫자를 눌러 탁본을 뜬다.', 'Zoom under UV. Move the mouse or hold and sweep your finger. Tap the digits and rub the paper.')}</p>
    <div class="case-no lifted">${l('내 탁본','My print')} · ${s.numbered ? c.warrant.ink : '— — —'}</div>
    <p>${l('세 자리가 모두 같으면 수배품. 한 자리라도 다른 번호를 신고하면 벌금 $125.', 'All three digits must match. A false report costs $125.')}</p>
    </div><p>${l('손님에게 보여 주지 않은 탁본은 자정에 증인 보호와 바꿀 수 있다. 신고하거나 번호를 지우면 탁본도 사라진다.',
    'Keep the print private for a chance at protection at midnight. Reporting or erasing it spends the print.')}</p>
    ${primary('close',l('물건으로 돌아가기','Back to the item'))}`)
}

export function response(h,s) {
  const {pick:l,translate:t} = h, result=s.lastCall
  const proof = s.current.clues.find(c=>c.id===result.evidence)?.title
  const tool = result.evidence==='acid' ? l('시약 반응','Acid test') : l('철심','Iron core')
  const price = `<del>${money(result.before)}</del> <b>${money(result.after)}</b>`
  h.ledger.innerHTML = `<div class="overline">${icon('stamp')}${result.correct ? l('가격 양보','Concession') : l('반박 실패','Bad match')}</div>
    <div class="sale-proof">${proof ? t(proof) : tool}</div><h2>${result.correct ? price : l('평판 −1','Reputation −1')}</h2>
    ${exposure(s,l)}
    <small class="cost-line">${result.risk ? l('선 넘은 질문 · 조직 +1','A dangerous question · Mob +1') :
      result.evidence===INK ? l('탁본 공개 · 은폐 불가','Print spent · No fencing') :
      result.correct ? l('증거 한 건 사용','One exhibit spent') : l('증거 소진 · 두 번 틀리면 협상 종료','Exhibit lost · Two misses end talks')}</small>
    ${s.canArgue ? `<button class="secondary" data-action="resume-table">${l('더 추궁한다','Press further')} ${icon('bubble')}</button>` : ''}
    ${primary('proceed',l('거래 결정','Make a deal'))}`
}

export function deal(h,s) {
  const {pick:l,translate:t} = h
  const {warrant} = s.current
  const police=l('경찰','Police'), mob=l('조직','Mob')
  const change = n => (n>0?'+':'')+money(n)
  const item = s.options.map(opt=>{
    const {id,locked} = opt
    // Simulate both possibilities here. Neither DOM nor a button label
    // should tell a player whether an unread serial matches.
    const bill=s.quote(opt,false,false), match=s.quote(opt,false,true)
    let value=change(bill.net), detail=''
    switch (id) {
      case 'buy':
        detail=l(`매입 ${money(bill.cost)} · 수배품이면 경찰 +${match.police}`,`Pay ${money(bill.cost)} · Match adds ${match.police} police`)
        break
      case 'report':
        detail=locked ? l('압인 번호 탁본 필요','Requires a rubbing') :
          l(`일치 시 경찰 −2 · 조직 +2 / 오신고 −$125`,`Match · Police −2, Mob +2 / False tip −$125`)
        value=l('포상 ','Bounty ')+money(s.terms.bounty)
        break
      case 'wash':
        detail=locked ? s.used.has(INK) ? l('이미 공개한 번호','Serial already exposed') :
          s.rushed ? l('시간 초과','Time ran out') : l('비공개 탁본 필요','Needs a private print') :
          `${police} +2 · ${mob} −1 · ${l('조직에 약점이 잡힌다','The mob owns a copy')}`
        break
      case 'refuse':
        detail=l('물건을 돌려주고 남은 증거는 보관한다.','Keep your unused evidence.')
        break
      case 'bluff':
        detail=locked ? l('온전한 진품 부위를 증명해야 한다.','Verify an undamaged original part.') :
          l('들키면 평판 −2 · 조직 +2','Caught · −2 stars, Mob +2')
        value=s.bluffChance+'%'
        break
      case 'contract':
        detail=l('조직 −2 · 빚을 갚는 대신 비토 밑에서 일한다.','Mob −2 · He covers the debt. You work for him.')
        value=l('서명','Sign')
    }
    return `<button class="offer-btn route-${id}" data-action="${id==='bluff'?'bluff':'settle'}" data-choice="${id}" ${locked?'disabled':''}>
      <span>${t(opt.title)}<small>${detail}</small></span>
      ${locked ? icon('lock') : `<b>${value}</b>${icon('chevron')}`}</button>`
  }).join('')
  h.open('offer',`<div class="deal-head"><div>
      <div class="subtitle">${l('전당표','Pawn ticket')} · ${count(s.index+1)}</div>
      <h2 id="modal-title">${t(s.current.item)}</h2></div>${exposure(s,l)}</div>
    <div class="figures">
      <span>${l('요구가','Ask')} <b>${money(s.price)}</b></span>
      <span>${l('매각가','Resale')} <b>${money(s.value)}</b></span>
      <span>${l('잔고','Cash')} <b>${money(s.cash)}</b></span>
    </div>
    <div class="ticket-no">
      <span>${l('경찰 수배','Wanted')} <b>${warrant.wanted}</b></span>
      <i>◇</i>
      <span>${l('내 탁본','My print')} <b>${s.numbered ? warrant.ink : '— — —'}</b></span>
    </div>
    <div class="options">${item}</div>
    <small class="fine-print">${l('순수익에는 감정료가 포함됩니다.','Net profit includes your fee.')}
      ${l('경찰 4칸이면 체포, 조직 4칸이면 입막음.','At 4, police arrest you or the mob silences you.')}
      ${s.damage ? l('손상 배상금 ','Damage paid ')+money(s.damage) : ''}</small>
    ${s.rushed ? '' : `<button class="text-btn" data-action="resume-table">${icon('undo')}${l('협상 테이블로','Back to the table')}</button>`}`,false)
}

function phoneCopy(s,l) {
  if (s.lifeline==='confession') return l('“총을 쐈다고 제 입으로 말했어. 자네가 증언만 해 주면 비토는 끝이야.”','“He said he fired first. Put your name on the statement and I’ve got him.”')
  if (s.suspicion>=LIMIT) return l('“커튼을 닫지 마. 가게 안에 이미 한 놈이 있어.”','“Leave the curtains open. One of them is already inside.”')
  if (s.heat>=LIMIT) return l('“앞문에 영장 든 형사 둘. 나한테 딱 한 건만 넘겨.”','“Two detectives outside with a warrant. Give me one serial.”')
  if (s.dirty) return l('“비토가 장부 먹지를 들고 있어. 거래 한 건이면 없애 주지.”','“Vito has the carbon. Give me one good lead and I can bury it.”')
  return l('“여긴 항만 경찰서. 전당표 한 장이면 자네를 빼낼 수 있어.”','“Harbor police. I can get you out for the price of one ticket.”')
}

// The conversation starts by picking up. No timer is spent reading the
// receipts, waiting for WebGL or bringing the app back to the foreground.
export function nightCall(h,s) {
  const {pick:l, translate:t} = h
  const talking = s.phase==='phone'
  const privatePrint=s.history.some(row=>row.sealed)
  const records = s.history.map((row,i)=>{
    const name = t(s.lineup[i].name)
    const status = row.sealed ? l('비공개','Private') : !row.ink ? l('미확보','Missing') :
      row.soldPrint ? l('팔아넘김','Sold') : row.choice.id==='report' ? l('신고함','Reported') : row.choice.id==='wash' ? l('말소됨','Erased') : l('공개됨','Exposed')
    return `<button class="docket-line" data-action="witness-deal" data-index="${i}" ${!talking || !row.sealed?'disabled':''}>
      <span>${name}<small>${t(s.lineup[i].item)}</small></span>
      <span>${l('수배','Wanted')} <b>${row.wanted}</b><small>${l('탁본','Print')} ${row.ink || '— — —'}</small></span>
      <span>${row.sealed && talking ? l('넘긴다','Give tip') : status}
        ${icon(!row.sealed ? 'lock' : talking ? 'arrow':'book')}</span></button>`
  }).join('')
  h.open('last-call',`<div class="call-head">
      <div class="subtitle">${icon('receiver')} ${talking ? l('한 형사','Det. Han') : '23:59'}</div>${exposure(s,l)}
    </div>
    <h2 id="modal-title">${talking ? l('무슨 말을 할까?','What do I tell him?') : l('마지막 전화','The last call')}</h2>
    <p class="call-line">${talking ? phoneCopy(s,l) : l('셔터가 반쯤 내려갔다. 골목에서 구둣소리가 둘로 갈린다. 전화가 울린다.',
      'The shutter sticks halfway down. Two sets of footsteps split off in the alley. The phone rings.')}</p>
    <div class="till">${l('잔고','Cash')} ${money(s.cash)} · ${l('빚','Debt')} ${money(DEBT)}</div>
    <div class="slips">${records}</div>
    <small class="fine-print">${!privatePrint ? l('남은 비공개 탁본이 없다.','No private prints left.') :
      talking ? l('번호 일치 · 보호와 $120 / 불일치 · 체포','Match · Protection +$120 / Wrong number · Arrest') :
      l('비공개 탁본 중 수배 번호와 일치하는 한 건을 넘기면 보호와 $120. 틀리면 체포된다.',
      'Trade one private match for protection and $120. A wrong number means arrest.')}</small>
    ${talking ? `<div class="phone-actions"><div class="countdown"><span id="call-time">${LAST_CALL}s</span><i><b></b></i></div>
      ${s.lifeline ? `<button class="secondary rescue" data-action="rescue">${s.lifeline==='confession' ? l('비토를 고발한다 +$180','Testify against Vito +$180') : s.lifeline==='boat' ? l('루카의 배로 도망친다','Take Luca’s boat') : l('비토의 녹음을 재생한다','Play Vito’s orders')} · ${l('위험 해소','Clear risks')}</button>` : ''}
      ${s.dirty || s.bound ? `<button class="secondary" data-action="sell-book">${l('조직에 장부를 판다 · 경찰 +1 / 조직 0','Sell out to the mob · Police +1 / Mob 0')}</button>` : ''}
      ${primary('silence',l('침묵한다','Say nothing'),'receiver')}</div>` :
      `<p class="warning-line">${s.suspicion>=LIMIT ? l('조직이 입막음을 지시했다. 보호가 필요하다.','The mob ordered a hit. Get protection.') :
        s.heat>=LIMIT ? l('경찰이 가게를 포위했다. 보호가 필요하다.','Police surround the shop. Get protection.') :
        l('경찰이나 조직의 위협이 4칸이면 자정을 넘기기 어렵다.', 'At four bars, either side can end your night.')}</p>
      ${primary('answer-phone',l('전화를 받는다','Pick up')+' · '+LAST_CALL+'s','receiver')}`}`,false)
}

export function phoneClock(h,s) {
  const out = h.modal.querySelector('#call-time')
  if (!out) return
  out.textContent = Math.ceil(s.remaining)+'s'
  out.nextElementSibling.firstElementChild.style.transform = `scaleX(${s.remaining/LAST_CALL})`
  out.parentNode.classList.toggle('last-seconds',s.remaining<=6)
}

// Explain one decisive cause of this run, even for a bad call or a tie.
export function verdict(s) {
  const l=(ko,en)=>({ko,en})
  const {action,paid}=s.resolution
  if(s.ending==='arrested') return action==='witness' && !paid
    ? l('전단과 다른 번호를 읽었다. 형사는 내 목소리까지 증거로 남겼다.',
      'I read the wrong number. The detective kept my voice as evidence.')
    : l('경찰이 장부의 빈칸을 셌다. 네 번째에서 수갑이 닫혔다.',
      'The police counted the gaps in my books. On the fourth, the cuffs clicked shut.')
  if(s.ending==='silenced') return l('네 번째 경고를 무시했다. 비토는 내 이름을 증인 명단에서 지웠다.',
    'I ignored a fourth warning. Vito crossed me off the witness list.')
  if(s.ending==='marked') return s.cash<0
    ? l(`빚을 갚기엔 ${money(-s.cash)}가 모자랐다. 대신 전당포를 넘겼다.`,
        `I fell ${money(-s.cash)} short. They took the shop instead.`)
    : l('두 번이나 가짜라고 우겼다. 진짜 사기꾼은 나였다.', 'Two bluffs called. I was the only fake in the room.')
  if(s.ending==='hook') return s.bound
    ? l('비토가 빚을 갚아 줬다. 오늘부터 이 전당포는 조직이 운영한다.', 'Vito settled the debt. The mob runs my counter now.')
    : l('장부 밖에서 번 돈은 세지 못했다. 비토가 먹지를 갖고 있었다.', 'I lost track of the dirty money. Vito kept the carbon.')
  if(action==='rescue' && s.lifeline==='confession')
    return l('세 사람의 진술과 한 통의 전화. 새벽 신문에 실린 건 내 부고가 아니라 비토의 체포 사진이었다.',
      'Three statements, one phone call. The morning paper ran Vito’s mugshot. My obituary could wait.')
  if(action==='rescue') return s.lifeline==='tape' ?
    l('루카가 찬 도청기와 마라가 남긴 녹음. 형사가 비토의 계약서를 찢었다.', 'Luca wore the wire. Mara kept the tape. The detective tore up Vito’s contract.') :
    l('마라의 배에서 뱃고동이 두 번 울렸다. 루카가 정말로 내 자리를 남겨 놨다.', 'Two blasts from Mara’s ship. Luca really did save me a seat.')
  if(paid) return l('비공개 탁본 한 장과 내일 아침을 맞바꿨다. 형사는 약속을 지켰다.', 'A private print bought me tomorrow. The detective kept his word.')
  return l('빚을 갚고도 가게 열쇠를 지켰다. 비토에겐 내 서명이 없다.', 'I cleared the debt and kept my keys. Vito never got my signature.')
}

// Persist only the branches already seen. No saved progress ever unlocks
// testimony, evidence or a phone choice on a subsequent playthrough.
export function fileNight(s) {
  const record = new Set((preference('branches-v4') || '').split(',').filter(Boolean))
  s.history.forEach((row,i)=>{
    record.add(i+'-'+row.choice.id)
    if(row.branch) record.add('path-'+row.branch.id)
  })
  record.add('call-'+s.resolution.action)
  record.add(s.ending)
  preference('branches-v4',[...record].join(','))
  s.record = record
}
function path(s,id,selected,label) {
  const seen=s.record.has(id)
  return `<span class="${selected?'followed':seen?'known':'other'}">
    ${icon(selected?'tick':seen?'branch':'lock')}${label}</span>`
}

export function chart(h,s) {
  const {pick:l,translate:t}=h
  const replay=(i,who,title)=>`<button class="return-node" data-action="rewind" data-index="${i}"
    aria-label="${who} · ${title}">${icon('undo')}${title}</button>`
  const visits = s.history.map((row,i)=>{
    const lot=s.lineup[i]
    const options=Object.keys(names).filter(id=>id!=='contract' || i===2)
      .map(id=>path(s,i+'-'+id,row.choice.id===id,t(names[id]))).join('')
    const alternatives = [['shelter','wire','shut','ran'],['tape','boat','betray','walk'],['trap','bribe','quiet']]
    const crossing = row.branch ? alternatives[i].map(id=>
      path(s,'path-'+id,row.branch.id===id,t(routes[id]))).join('') : ''
    const moment=row.caught ? l('허세 적발','Caught bluffing') : row.rushed ? l('시간 초과','Out of time') :
      row.falseTip ? l('허위 신고','False report') : row.sealed ? l('탁본 보관','Kept print') :
      row.told ? l('금기를 건드림','Asked too much') : row.shown ? l('탁본 공개','Exposed print') :
      row.witness ? l('목격 증언 확보','Witness found') : t(lot.item)
    return `<article class="chapter-node"><header><time>${lot.hour}</time><h3>${t(lot.name)}</h3>
        ${replay(i,t(lot.name),l('여기서 다시','Revisit'))}</header>
      <div class="branch-copy">
        <small>${t(lot.questions[row.question][0])}</small>
        <div class="branch-numbers">${icon('book')} ${row.found.length+row.tests.length} · ${icon('stamp')} ${row.called.length} · ${money(row.cash)}</div>
        <strong>${moment}</strong>${row.told && row.sealed ? ' · '+l('금고 진술','Vault testimony'):''}
      </div>
      <div class="paths">${options}</div>
      ${row.branch ? `<div class="turning">${icon('branch')}${['22:32','23:27','23:57'][i]} · ${money(row.branch.cash)}
        ${row.branch.timedOut ? ' · '+l('시간 초과','Timed out'):''}</div>
        <div class="paths">${crossing}</div>`:`<div class="turning unseen">${icon('lock')}23:57 · ${l('금고 진술 두 건 필요','Two vault admissions needed')}</div>`}
      ${i!==2 ? '':`<div class="turning">${icon('receiver')}00:00 · ${l('마지막 전화','Last call')}</div>
        <div class="paths">${[
          ['witness',l('탁본을 넘겼다','Handed over a print')],['rescue',l('도움을 청했다','Called for help')],
          ['sell',l('장부를 팔았다','Sold the ledger')],['silence',l('침묵했다','Stayed silent')]
        ].map(([id,title])=>path(s,'call-'+id,s.resolution.action===id,title)).join('')}</div>`}
      ${exposure(row.branch || row,l)}
    </article>`
  }).join('')
  const close=s.resolution
  const final= close.timedOut ? l('수화기 너머 침묵','The line went quiet') :
    close.action==='rescue' && s.lifeline==='confession' ? l('비토를 고발했다','Testified against Vito') :
    close.action==='rescue' ? (s.lifeline==='boat' ? l('루카의 배에 탔다','Escaped with Luca') : l('녹음을 넘겼다','Handed over the tape')) :
    close.action==='sell' ? l('조직에 장부를 팔았다','Sold the ledger') :
    close.action==='witness' ? (close.paid ? l('증인 보호','Under protection') : l('거짓 증언','False witness'))+' · '+t(s.lineup[close.index].name) :
    l('아무 말도 하지 않았다','Said nothing')
  const endingsList=Object.entries(endings).sort((a,b)=>a[1].number.localeCompare(b[1].number)).map(([id,card])=>`<span class="${s.ending===id?'followed':''}">
    ${s.record.has(id) ? t(card.title) : icon('lock')+' '+card.number}</span>`).join('')
  h.open('chart',`<header class="case-heading"><span class="subtitle">Pawnshop Noir</span>
    <h2 id="modal-title">${l('내가 쓴 장부','My night ledger')}</h2>
      <div class="time-travel">
        <small>${l('손님을 다시 만나거나 전화를 다시 받으세요. 그 시점의 돈과 증거로 돌아갑니다.',
          'Revisit the same night. Your cash and evidence return to that moment.')}</small>
        ${replay(s.history.length,'23:59',l('마지막 전화 다시 받기','Replay last call'))}
      </div></header>
    <div class="branches">${visits}</div>
    <div class="decision-node">${icon('receiver')} 00:00 · ${final}</div>
    <p class="reason">${t(verdict(s))}</p>
    <div class="final-nodes">${endingsList}</div>
    <small class="fine-print">${l('금색은 오늘의 선택, 자물쇠는 아직 가 보지 않은 길입니다.', 'Gold marks this shift. Locks mark paths you haven’t taken.')}</small>
    ${primary('restart',l('새로운 밤을 시작한다','Start a new night'),'retry')}`)
}

// The price is settled. A decision about the witness now changes the next
// scene, with an actual no-answer path rather than a timeout retry.
export function fork(h,s) {
  const {pick:l,translate:t}=h, {options,lead,title,hour,intro}=s.fork
  const aftermath=s.phase==='aftermath'
  const group=s.history.at(-1)
  const row=option=>{
    const {id,title,lock,money:amount,mob,police}=option
    const detail=lock ? t(lock) : [
      amount!==0 && (amount>0?'+':'')+money(amount),
      police!==0 && l('경찰 ','Police ')+(police>0?'+':'')+police,
      mob!==0 && l('조직 ','Mob ')+(mob>0?'+':'')+mob,
      id==='betray' && l('약점 노출','Blackmail'),
      id==='bribe' && l('증거 양도','Surrender proof'),
      id==='trap' && l('고발 가능','Unlock testimony'),
      id==='shut' || id==='walk' ? l('침묵','Silence') : ''
    ].filter(Boolean).join(' · ')
    return `<button class="branch-btn" data-action="fork" data-id="${id}" ${lock?'disabled':''}>
        ${icon(lock?'lock':id==='shut'||id==='walk'||id==='quiet'?'time':'branch')}
        <span>${t(title)}<small>${detail}</small></span>${lock?'':icon('chevron')}</button>`
  }
  h.open('crossroads',`<div class="fork-card">
      <header class="cut-header"><div><span>${hour} · ${t(s.current.name)}</span>
      <h2 id="modal-title">${t(title)}</h2></div>${exposure(s,l)}</header>
      <blockquote>“${t(aftermath ? s.line : intro)}”</blockquote>
      ${aftermath ? `<div class="turning">${icon('branch')}${t(routes[group.branch.id])}</div>
        ${primary('move-on',s.index===2?l('자정의 전화','Midnight call'):l('다음 손님','Next customer'))}` :
        `<div class="countdown"><span id="choice-time">${WINDOW}s</span><i><b></b></i></div>
        ${lead ? `<div class="fork-proof">${icon('book')}${t(lead)} · ${l('새 선택지','New lead')}</div>` : ''}
        <div class="fork-paths">${options.map(row).join('')}</div>`}
    </div>`,false)
}
export function forkClock(h,s) {
  const out=h.modal.querySelector('#choice-time')
  if (!out) return
  out.textContent=Math.ceil(s.remaining)+'s'
  out.nextElementSibling.firstElementChild.style.transform=`scaleX(${s.remaining/WINDOW})`
  out.parentNode.classList.toggle('last-seconds',s.remaining<=5)
}
