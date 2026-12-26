import { $, primary, count } from './markup.js'
import { icon } from './icons.js'
import { INVENTORY, MARKET, MASS, PERKS, REVIEW, ROUNDS, kg } from '../game/balance.js'

const frame = (id, extra = '') => `<i aria-hidden="true" class="swag swag-${id} ${extra}"></i>`
const card = (action, text, image = 'arrow', cls = '') =>
  `<button class="deal-button ${cls}" data-action="${action}">${icon(image)}${text}</button>`
const stock = {
  fake_gem: ['가짜 보석','Fake gem'], broken_watch: ['고장 난 시계','Broken watch'],
  scrap_iron: ['쇳덩이','Scrap iron'], gilt_bar: ['가짜 금괴','Fool’s gold'], velvet: ['붉은 천','Velvet']
}
const notes = {
  fake_gem: ['한 칸씩 무게를 조절하는 유리 보석.', 'A glass stone for the last 0.2 kg.'],
  broken_watch: ['가짜 보석 두 개 무게의 멈춘 시계.', 'A stopped watch weighs as much as two glass gems.'],
  scrap_iron: ['가장 무겁다. 0.8 kg 이상 넘기면 저울이 무너진다.', 'The heaviest piece. At 0.8 kg over, take one back quickly.'],
  gilt_bar: ['쇳덩이보다 0.2 kg 가볍다. 상점에서 보충한다.', '0.2 kg lighter than iron. Restock at the market.'],
  velvet: ['물건을 덮어 35G를 더 받는다. 한 거래에 한 장.', 'Cover the goods for an extra 35G. One per deal.']
}
const wares = {
  gift: ['coins', '팁 한 줌', 'Loose change', '지금 55G를 받는다.', 'Pocket 55G now.'],
  bars: ['gilt_bar', '가짜 금괴', 'Fool’s gold', '0.6 kg 금괴 2개', 'Two 0.6 kg bars'],
  veil: ['velvet', '붉은 천', 'Red velvet', '물건을 덮으면 +35G', 'Cover a pile for +35G'],
  alarm: ['broken_watch', '느린 시계', 'Slow watch', '한눈파는 시간 +1.25초', '1.25s longer to swap'],
  rewind: ['stamp', '위조 통행증', 'Forged pass', '되감기 1회 추가', 'One extra rewind'],
  polish: ['fake_gem', '보석 광택제', 'Gem polish', '이후 거래마다 +45G', '+45G on each next lot'],
  tip: ['coins', '눈감아 주기', 'Hush money', '실수 1회 무마 · 유지 시 +55G', 'Block a slip · +55G if unused']
}

export class BalanceView {
  constructor(hud) {
    this.hud = hud
    this.root = hud.balance
  }

  build(state, practice = this.practice) {
    this.practice = practice
    const l = this.hud.pick
    const { status } = state
    this.root.dataset.status = status
    this.root.classList.remove('carrying','overloaded')
    delete this.root.dataset.preview
    this.previous = {}
    this.zone = null
    this.ghost = null
    this.exit = practice ? l('타이틀로', 'Back to title') : l('자정 결산', 'Settle at midnight')
    const brief = status === 'brief'
    if (brief || status === 'ready') {
      const stake = {
        ledger: l('세 판을 이기면 사본이 열린다. 발각되면 가게를 잃는다.', 'Win three to read the copy. Get caught and lose the shop.'),
        clean: l('빚은 갚았다. 들키면 가게를 잃는다.', 'Debt paid. If caught, I lose the shop.'),
        hook: l('계약은 남는다. 들키면 열쇠도 빼앗긴다.', 'Still in his debt. If caught, I lose the keys too.'),
        marked: l('이미 낙인이 찍혔다. 마지막 한 판을 걸까?', 'Already marked. Risk one last deal?'),
        practice: l('연습 중 · 본편 기록은 그대로 유지됩니다.', 'Practice · Your story progress is safe.')
      }
      this.root.innerHTML = `<div class="trial-title"><small>${state.tipSeconds ? l(`마라의 제보 · 빈틈 +${state.tipSeconds}초`, `Mara’s tip · +${state.tipSeconds}s`) : l('비밀 거래', 'Secret deal') + ' ◇ 01'}</small>
          <h2>${l('사기꾼의 저울', 'Scales of the Swindler')}</h2>
          <p class="stake">${stake[this.hud.stakes] || stake.practice}</p></div>
        <div class="brief">
          <div class="speaker"><h2>${brief ? l('전당포 주인', 'The pawnbroker') : l('나', 'Me')}</h2>
            <i></i><span>${l('자정 직전', 'A minute to midnight')}</span></div>
          <p>${brief ? l('비토가 자넬 시험해 보라더군. 왼쪽은 내 루비야. 오른쪽에 같은 무게만큼 채워. 딱 세 번. 내 눈은 속일 생각 말고.',
            'Vito says you’ve got a good eye. These rubies go on the left. Match them on the right. Three lots. And keep those hands where I can see them.')
            : l('한눈팔 때 가짜를 누르고 오른쪽 접시를 누른다. 목표 무게가 되면 손을 떼고 기다린다. 돌아볼 땐 빈손이어야 한다.',
              'When he looks away, tap a fake, then tap the right pan. Match the target and wait. Keep your hands empty when he turns.')}</p>
          ${brief ? primary('talk', l('어디 한번 재 보시죠.', 'Let’s weigh them.'), 'bubble') :
            primary('start-balance', l('비밀 거래 시작 · 60초', 'Start the deal · 60s'), 'time')}
          <button data-action="leave" class="text-btn">${practice ? this.exit : l('거래를 거절하고 결산', 'Decline and settle')}</button>
        </div>`
      if (this.hud.busy) this.hud.loading(true)
      return
    }
    const wallet=`<div class="purse enamel">
      ${icon('coins')}<b id="gold">${state.gold}G</b>
      <i></i>${icon('time')}<time id="remaining"></time></div>`
    const label=`<div class="lot-label">${l('거래','Deal')} <b id="round">${state.round+1}</b> / ${ROUNDS}</div>`
    let output = wallet
    if (status === 'playing') {
      output += `<div id="gaze" class="enamel">
          <div><span id="look-icon"></span><strong id="look"></strong><time id="turn-clock"></time></div>
          <div class="meter"><i id="alertness"></i></div><span id="caution" role="status"></span>
        </div>
        <div class="recovery">${card('rewind',l('되감기','Rewind')+' ×'+state.rewinds,'undo')}
          ${state.safe?`<span>${l('보호 1회','One pass')}</span>`:''}</div>
        <button id="drop-zone" data-action="drop" aria-label="${l('오른쪽 접시에 놓기', 'Place on right pan')}" hidden>
          <i></i><span>${l('여기에 놓기', 'Drop here')}</span>
        </button>
        <div class="readout">
          <div id="balance-message" role="status"></div>
          <div class="ruler"><span>${l('주인', 'Boss')} <b>${kg(state.target)}</b></span>
            <div class="beam-track"><i id="cursor"></i><em></em></div>
            <span><b id="weight"></b> ${l('나', 'You')}</span></div>
        </div>
        <div class="satchel">
          <div class="bounty enamel">${label}<div class="tracks">${Array.from({length:ROUNDS},(_,i)=>
            `<i class="${i<=state.round?'lit':''}"></i>`).join('')}</div><strong id="bounty"></strong></div>
          <div class="cargo enamel">${INVENTORY.map((id,i)=>`<button data-good="${id}" aria-label="${l(...stock[id])} ${MASS[id]?kg(MASS[id]):'+35G'}"
            aria-description="${l(...notes[id])}" aria-pressed="false">
            <kbd>${i+1}</kbd>${frame(id)}<span>${l(...stock[id])}</span>
            <small>${MASS[id]?kg(MASS[id]):'+35G'}</small><em></em></button>`).join('')}</div>
          <div class="orders">
            <button data-action="seal" class="seal-now"><i id="hold"></i><b>${l('거래 확정','Seal deal')}</b>${icon('stamp')}</button>
            ${card('undo',l('하나 빼기','Take one back'),'undo','undo')}
          </div>
        </div>
        <div id="rush" hidden></div><div id="ghost" hidden></div>`
    } else if(status==='review'){
      output=`<div class="review-clock"><b id="countdown"></b><span>${l('버텨!', 'Hold!')}</span></div>
        <div class="verdict">${l('주인이 확인한다', 'The boss checks the scales')}</div>
        ${card('sign',l('건너뛰기','Skip'),'skip','skip-check')}`
    } else if(status==='won'||status==='haul'){
      output+=this.reward(state)
    } else if(status==='gift'||status==='shop'){
      output+=this.market(state)
    } else {
      output+=this.loss(state)
    }
    this.root.innerHTML=output
    this.zone=$('drop-zone')
    this.ghost=$('ghost')
    this.read(state)
  }

  loss(state) {
    const l=this.hud.pick
    const {status,reason}=state
    const caught=status==='caught', collapse=reason==='collapse'
    const title = !caught ? l('시간 초과', 'Time’s up') : collapse ? l('저울 붕괴!', 'Overloaded!') : l('현장 적발!', 'Caught!')
    return `<div class="busted"><div class="result enamel">
      <div class="lot-label">${l('비밀 거래','Secret deal')} · ${state.round+1} / ${ROUNDS}</div>
      <h2>${title}</h2>
      <p>${!caught ? l('“늦었어. 오늘 거래는 여기까지야.”', '“Too slow. I’m closing up for the night.”')
        : collapse ? l('“이러다 내 저울이 부러지겠어!” 무게를 초과하면 빨리 하나 덜어 내세요.', '“You’ll snap the beam!” Take a piece off quickly when the right pan is too heavy.')
        : l('“내 눈앞에서 바꿔치기를 해?” 경고음이 울리면 손을 떼세요.', '“Switching goods right under my nose?” Hands off when you hear the warning.')}</p>
      ${caught&&!this.practice?`<small>${l('지금 결산하면 적발 1회와 낙인이 남습니다.', 'Settle now and be marked with one more detection.')}</small>`:''}
      ${state.canRewind?primary('rewind',l('이번 거래 되감기','Rewind this lot')+' ×'+state.rewinds,'undo'):''}
      <div class="fallback-actions">${card('retry',l('처음부터 재도전','Retry all lots'),'retry')}
        ${card('leave',this.exit,'arrow')}</div></div></div>`
  }

  reward(state) {
    const l=this.hud.pick
    const record=state.receipts.at(-1)
    const won=state.status==='won'
    const exact=!record.mistakes&&!record.slips
    const aftermath = won && (this.hud.stakes === 'ledger'
      ? l('마지막 도장이 찍혔다. 장부 사본에 세 이름이 떠올랐다.',
        'One last seal. Three names appear on the copy.')
      : this.hud.stakes === 'marked'
      ? l('루비는 챙겼다. 하지만 셔터의 붉은 낙인은 그대로다.',
        'The rubies are mine. The red mark is still on the shutter.')
      : this.hud.stakes === 'hook'
      ? l('루비를 숨기는데 비토가 문을 두드린다. 아직 끝나지 않았다.',
        'A knock as I hide the rubies. Vito. It isn’t over yet.')
      : l('마지막 루비가 내 소매로 굴러들었다. 주인은 끝내 눈치채지 못했다.',
        'The last ruby slips into my sleeve. The boss never looks up.'))
    const title=exact?l('완벽한 사기!', 'Perfect swindle!'):l('거래 성사!', 'Deal sealed!')
    return `<div class="payout result"><div class="lot-label">${l('거래','Deal')} ${state.round+1} / ${ROUNDS}</div>
        <h2>${title}</h2><strong id="gain">+${record.prize}G</strong>
        <p>${l('속인 무게','False weight')} ${kg(record.mass)} · ${record.count}${l('개',record.count===1?' piece':' pieces')}</p>
        <div class="scores">${exact?`<span>${l('첫 시도 정밀 감정','First try')} +25G</span>`:''}
          ${record.cover?`<span>${l('천 위장','Under cover')} +35G</span>`:''}
          ${state.extra?`<span>${l('광택','Polish')} +${state.extra}G</span>`:''}
          ${state.safe?`<span>${l('보호 유지','Pass intact')} +55G</span>`:''}</div>
      </div>
      ${won ? `<div class="teaser">
        <strong>${l('세 번의 거래, 세 개의 도장', 'Three deals, three seals')}</strong>
        <span>${aftermath}</span>
        <div>${card('retry',l('한 판 더','Play again'),'retry')}${primary('leave',this.exit)}</div>
      </div>` : `<div class="take">${primary('collect',l('챙겨 가자','Pocket the loot'),'coins')}</div>`}`
  }

  market(state) {
    const l=this.hud.pick
    const shop=state.status==='shop'
    const items=shop?Object.keys(MARKET):PERKS
    const title=shop?l('뒷골목 상점','Back alley market'):l('하나를 가져간다','Take your pick')
    return `<div class="trade ${shop?'shopping':'gifts'}">
      <div class="stock">
        <div class="lot-label">${l('다음 거래','Next deal')} ${state.round+2} / ${ROUNDS} · ${kg(state.targets[state.round+1])} · ${l('시간 정지','Clock paused')}</div>
        <h2>${title}</h2>
        <div class="offers">${items.map((id,i)=>{
          const [prop,ko,en,kdesc,edesc]=wares[id]
          const taken=shop&&(state.purchases.includes(id)||id==='tip'&&state.safe)
          const disabled=shop&&(taken||state.gold<MARKET[id])
          return `<button data-action="${shop?'buy':'perk'}" data-id="${id}" ${disabled?'disabled':''}>
            ${frame(prop)}<strong>${l(ko,en)}</strong>
            <span>${l(kdesc,edesc)}</span>
            <small>${shop?taken?l('구매 완료','Bought'):MARKET[id]+'G':'◇ 0'+(i+1)}</small></button>`
        }).join('')}</div>
        ${shop?`<div class="inventory">${frame('gilt_bar')} ×${state.bars} ${frame('velvet')} ×${state.cloth}
          ${icon('undo')} ×${state.rewinds}</div>
          ${primary('next-lot',l('다음 거래','Next deal'))}`:''}
      </div></div>`
  }

  position(point) {
    if (!this.zone?.isConnected || !point) return
    const css = this.zone.style
    css.left = (100 * point.x) + '%'
    css.top = (100 * point.y) + '%'
    css.width = (100 * point.width) + '%'
    this.zone.hidden = false
  }

  read(state) {
    if(this.root.dataset.status!==state.status) return this.build(state)
    const l=this.hud.pick
    const previous=this.previous
    const { status, gaze, carry, difference, total, age }=state
    if(status==='review'){
      const left=Math.ceil(REVIEW-age-.36)
      $('countdown').textContent=left>0 ? left : '✓'
      this.root.style.setProperty('--count', Math.max(0, 1-age/REVIEW)+'turn')
      return
    }
    const left=Math.ceil(state.remaining)
    const readings={remaining:count(Math.floor(left/60))+':'+count(left%60)}
    if(status==='won'||status==='haul'){
      const prize=state.receipts.at(-1).prize
      const gain=Math.round(prize*Math.min(1,age/.943))
      readings.gold=(state.gold-prize+gain)+'G'
      readings.gain='+'+gain+'G'
    }
    if(status==='playing'){
      const watch=gaze==='watching', away=gaze==='away'
      const urgent=state.overload>0
      const tenths=Math.ceil(state.lookLeft*10)/10
      readings['turn-clock']=tenths.toFixed(1)+'s'
      readings['balance-message']=urgent ? l('과적! 하나 빼세요','Overload! Take one back')
        : difference>0 ? l('오른쪽이 가볍다','Right pan too light')
        : difference<0 ? l('오른쪽이 무겁다','Right pan too heavy')
        : state.cover ? l('붉은 천으로 위장 · 수평 유지','Under cover · hold steady')
        : l('수평 유지 중…','Hold steady…')
      if(carry){
        const next=total+(MASS[carry]||0)
        const remainder=state.target-next
        this.root.dataset.preview=remainder===0?'exact':remainder<0?'over':'under'
        this.zone.querySelector('span').textContent=carry==='velvet'?l('덮기 +35G','Cover +35G'):kg(next)
        if(!urgent)readings['balance-message']=carry==='velvet'
          ?l('천으로 가리기 · +35G','Cover the goods · +35G')
          : remainder===0 ? l('딱 맞는다!','Exact match!')
          : kg(Math.abs(remainder))+(remainder>0?l(' 부족',' short'):l(' 초과',' over'))
      }else if(this.root.dataset.preview){
        delete this.root.dataset.preview
        this.zone.querySelector('span').textContent=l('여기에 놓기', 'Drop here')
      }
      readings.weight=kg(total)
      readings.bounty='+'+state.award+'G'
      if(previous.gaze!==gaze){
        this.root.dataset.gaze=gaze
        $('look-icon').innerHTML=icon(away?'away':'eye')
        $('look').textContent=watch?l('감시 중','Watching'):away?l('한눈파는 중','Looking away'):l('돌아본다!','Turning back!')
        $('caution').textContent=watch?l('손대면 들킵니다.','Hands off the goods.'):
          away?l(state.tipSeconds?'마라의 신호 · 지금 놓으세요.':'오른쪽 접시에 놓으세요.',state.tipSeconds?'Mara’s signal · Place now.':'Place on the right pan.'):l('지금 손을 떼세요!','Let go now!')
      }
      const order=[carry,total,state.cover,state.bars,state.cloth,state.rewinds].join('-')
      if(previous.order!==order){
        this.root.dataset.pieces=state.goods.join(' ')
        this.root.classList.toggle('carrying',!!carry)
        this.root.querySelector('.undo').disabled=!state.goods.length || !!carry
        const rewind=this.root.querySelector('[data-action="rewind"]')
        rewind.disabled=!state.canRewind
        const supply={gilt_bar:state.bars,velvet:state.cloth}
        for(const b of this.root.querySelectorAll('[data-good]')){
          const id=b.dataset.good
          b.disabled=!state.usable(id)&&carry!==id
          b.setAttribute('aria-pressed',String(id===carry))
          b.querySelector('em').textContent=id in supply?'×'+supply[id]:''
        }
        this.ghost.hidden=true
        if(carry)this.ghost.className='swag swag-'+carry
        if(!carry)this.zone.classList.remove('over')
        previous.order=order
      }
      const badge=$('rush')
      if(previous.held!==!!state.held||previous.urgent!==urgent){
        badge.hidden=!state.held&&!urgent
        badge.textContent=urgent?l('위험!','Danger!'):l('한가운데!','Dead center!')
        this.root.classList.toggle('overloaded',urgent)
        this.root.querySelector('[data-action=seal]').disabled=!state.held
      }
      this.root.dataset.tilt=difference>0?'light':difference<0?'heavy':'level'
      $('alertness').style.transform=`scaleX(${state.alertness})`
      $('hold').style.transform=`scaleX(${state.progress})`
      $('cursor').style.left=(50-161*state.angle)+'%'
      $('remaining').classList.toggle('urgent-time',left<=10)
    }
    for(const [id,value] of Object.entries(readings)){
      if(previous[id]!==value)$(id).textContent=value
    }
    this.previous={...readings,order:previous.order,gaze,held:!!state.held,urgent:state.overload>0}
  }

  contains(e) {
    if(!this.zone?.isConnected||this.zone.hidden)return false
    const rect=this.zone.getBoundingClientRect()
    const x=e.clientX-(rect.left+rect.width/2)
    const y=e.clientY-(rect.top+rect.height/2)
    return Math.abs(x)<=rect.width*.61 && Math.abs(y)<=rect.height*.68
  }

  drag(point,event) {
    if(!this.ghost?.isConnected)return
    this.ghost.hidden=false
    this.ghost.style.left=point.x+'px'
    this.ghost.style.top=point.y+'px'
    this.zone.classList.toggle('over',this.contains(event))
  }
}
