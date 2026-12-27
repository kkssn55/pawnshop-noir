// Read-only inventory of authored f0bc6fe lines. Run from the repository root.
// The CSV is an optional pickup list for the recording team, never a TTS job.
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { pools, incidents, deadlines } from '../src/game/catalog.js'
import { endings } from '../src/game/cases.js'
import { callback, printFor } from '../src/game/ledger.js'
import { Session } from '../src/game/session.js'
import { testimony, reactions } from '../src/game/testimony.js'
import { crossroads, confrontation } from '../src/game/witness.js'
import { reply } from '../src/game/deals.js'
import { cueSheet, opening, phoneLine, filmCue } from '../src/voice/lines.js'
import plan from '../src/voice/key-scenes.json' with { type: 'json' }
import '../assets/voice.js'

// Keep the original assignments only when reconstructing the 690-line pickup list.
const initialCast = { owner:'Clive', narration:'Quentin', luca:'Henry', mara:'Jolene', vito:'Ronald', han:'Daniel' }
const clean = s => s.replace(/\s+/gu, ' ').trim()
const subtitles = JSON.parse(await readFile(new URL('../src/subtitles.json',import.meta.url)))

export function audit(pack = globalThis.PawnshopVoice) {
  const take = cueSheet(pack)
  const cast = pack.keys.length === 690 ? initialCast : plan.cast
  const found = new Map(), missing = new Map()
  function record(speaker, text, context, tape = false) {
    if (!text?.en) throw Error('Expected a bilingual line in ' + context)
    const cue = take(speaker, text)
    if (cue) {
      const row = found.get(cue.id) || { ...cue, tape, contexts:new Set() }
      if (clean(text.en)!==clean(row.text.en) || clean(text.ko)!==clean(row.text.ko)) throw Error('Conflicting take '+cue.id)
      row.contexts.add(context)
      found.set(cue.id,row)
    } else {
      const key = speaker+'|'+clean(text.en)
      if (!missing.has(key)) missing.set(key,{speaker,voice:cast[speaker],context,ko:clean(text.ko),en:clean(text.en)})
    }
    return cue
  }
  record('narration',opening,'opening')
  for (const lot of pools.flat()) {
    const {character:g,model:m} = lot
    const lotLine = (actor, text, part, tape) => record(actor,text,g+'/'+m+' '+part,tape)
    for(const type of ['entrance','opening','story']) lotLine(g,lot[type],type)
    for(const type of ['question','parting']) lotLine('owner',lot[type],type)
    for(const [q,a] of lot.questions) {
      lotLine('owner',q,'approach-q')
      lotLine(g,a,'approach-a')
    }
    for(const clue of lot.clues) {
      lotLine('narration',clue.description,'clue:'+clue.id)
      lotLine('owner',clue.question,'clue-q:'+clue.id)
      lotLine(g,clue.story,'clue-story:'+clue.id)
      lotLine(g,clue.reply,'clue-reply:'+clue.id)
    }
    for(const option of lot.options) lotLine(g,option.reply,'option:'+option.id)
    for(const [key,line] of Object.entries(lot.farewell)) lotLine(g,line,'farewell:'+key)
    for(const c of lot.challenges) {
      lotLine(g,c.claim,'challenge-claim',true)
      lotLine('owner',c.prompt,'challenge-prompt',true)
      for(const a of c.answers) lotLine('owner',a,'challenge-answer',true)
      lotLine('narration',c.reason,'challenge-reason',true)
      lotLine(g,c.concession,'concession',true)
      lotLine(g,c.deflect,'deflect',true)
    }
    lotLine('narration',lot.advice,'advice',true)
    const file = testimony[m]
    record('narration',file.original.proof,m+' original-proof')
    record('owner',file.original.bluff,m+' bluff-line')
    for(const c of file.claims) {
      record(g,c.words,m+' claim')
      record(g,c.reply,m+' claim-reply')
    }
    record('narration',incidents[m].result,'incident:'+m)
  }
  pools.forEach(([base], i) => {
    const g=base.character
    const lot=printFor(base,'123','123')
    const reg=lot.clues.at(-1)
    record('owner',reg.question,'ledger:serial-question')
    for(const line of [reg.story,reg.reply,lot.warrant.claim.reply])record(g,line,'ledger:serial')
    record(g,lot.warrant.claim.words,'ledger:serial-claim')
    for(const [key,text] of Object.entries(reactions[g]))record(g,text,'reaction:'+key)
    record('narration',deadlines[i].text,'deadline:'+i)
    const s=new Session()
    s.index=i
    for(const [id,context] of [['report','report-reply'],['wash','wash-reply'],['false','false-tip'],
      ...(i===2 ? [['refuse','gone'],['contract','contract']] : [])]) {
      const row = {choice:{id:id==='false'?'report':id},falseTip:id==='false'}
      record(g,reply(s,row),'deal:'+context)
      if(['report','wash','false'].includes(id)) {
        s.history=[row]
        s.phase='receipt'
        s.farewell()
        record(g,s.line,'farewell:'+id)
      }
    }
    // Use an already exposed claim with a different acceptable exhibit.
    const claim=s.claims.findIndex(c=>c.accepts.length>1)
    const [a,b]=s.claims[claim].accepts
    s.phase='bargain'
    s.found=new Set([a,b])
    s.called.set(claim,a)
    s.used.add(a)
    if (!s.callOut(claim,b)?.second) throw Error('Expected reinforced claim')
    record(g,s.line,'claim:reinforced')
    if(i>0) {
      for(const id of ['report','wash','refuse','bluff','buy'])
        record(g,callback({choice:{id}},i),'ledger:door-echo')
      for(const id of (i===1 ? ['shelter','wire','ran']:['betray','tape','boat']))
        record(g,callback({branch:{id},rushed:id==='ran'},i),'ledger:callback')
      for(const extra of [{falseTip:true},{caught:true},{hot:true},{told:true}])
        record(g,callback({...extra,choice:{id:extra.told?'refuse':'buy'}},i),'ledger:callback')
    }
    if(i<2) {
      for(const id of (i===0?['report','refuse']:['shut','wire','shelter'])) {
        const row={choice:{id},found:[],model:base.model}
        const scene=crossroads({current:lot,index:i,history:i?[{branch:{id}},row]:[row]})
        for(const line of [scene.intro,...scene.options.map(o=>o.reply)])record(g,line,'witness:'+g+'-branch')
      }
    }
  })
  for(const opt of confrontation({history:[],admissions:3}).options)record('vito',opt.reply,'witness:confrontation')
  // Audit the same sentence boundaries the player uses, independent of subtitle language.
  for(const {model} of pools.flat()) {
    const {introLines}=confrontation({history:[{told:true,model}],admissions:2})
    record('vito',introLines[0],'vault:fact-'+model)
  }
  for(const admissions of [2,3]) {
    const {introLines}=confrontation({history:[],admissions})
    record('vito',introLines.at(-1),'vault:tail-'+admissions)
  }
  for(const state of [{lifeline:'confession'},{suspicion:4},{heat:4},{dirty:1},{}])record('han',phoneLine(state),'phone:han')
  record('narration',phoneLine({phase:'midnight'}),'phone:midnight')
  for (const [key,end] of Object.entries(endings)) {
    record('narration',end.text,'ending:'+key)
    for (const cue of subtitles[key]) {
      if (cue.en.startsWith('[')) continue
      filmCue((actor,text)=>record(actor,text,'ending-film:'+key),key,cue)
    }
  }
  const pickups = [...missing.values()].map((row,i)=>({proposed_id:'pn'+String(pack.keys.length+i+1).padStart(4,'0'),...row}))
  const unused=pack.keys.map((_,i)=>'pn'+String(i+1).padStart(4,'0')).filter(id=>!found.has(id))
  return {found,pickups,unused}
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const {found,pickups,unused}=audit()
  const archive=[...found.values()].filter(r=>r.tape).length
  const selected=new Map()
  for(const [scene,ids] of Object.entries(plan.scenes)) {
    for(const id of ids) {
      if (Number(id.slice(2))>globalThis.PawnshopVoice.keys.length) continue
      if (!found.has(id) || found.get(id).tape || selected.has(id)) throw Error('Invalid scene ID '+id)
      selected.set(id,scene)
    }
  }
  console.log({mapped:found.size,archive,selected:selected.size,subtitlesOnly:found.size-selected.size,
    voicePack:globalThis.PawnshopVoice.revision===plan.revision,unused,pickups:pickups.length})
  const [command,output]=process.argv.slice(2)
  if (command) {
    let path=command
    let rows
    if (command==='--scenes' || command==='--pickup-scope') {
      if (!output) throw Error('Provide a local CSV output path')
      path=output
      const ids=command==='--scenes' ? [...selected.keys()] : [...found.keys()].filter(id=>id>'pn0690').sort()
      rows=[['id','scene','speaker','voice','context','ko','en'],...ids.map(id=>{
        const {speaker,contexts,text}=found.get(id)
        return [id,selected.get(id)||'subtitles-only',speaker,selected.has(id)?plan.cast[speaker]:'',[...contexts].join('; '),clean(text.ko),clean(text.en)]
      })]
    } else {
      rows=[['proposed_id','speaker','voice','context','ko','en'],...pickups.map(row=>Object.values(row))]
    }
    await writeFile(path,'\ufeff'+rows.map(r=>r.map(s=>'"'+s.replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
  }
}
