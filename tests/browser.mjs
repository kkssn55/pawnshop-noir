// Public browser regression runner. Keep each game in a fresh process:
// storage and the 3D/cinema caches of a previous run must not hide a bug.
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const runs={
  desktop:{ROUTE:'clean',COMPLETE:1,ARGUE:1,LOCALE:'en-US'},
  mobile:{ROUTE:'silenced',COMPLETE:1,VARIANT:1,IPHONE:1,LOCALE:'ko-KR'},
  third:{ROUTE:'arrested',COMPLETE:1,VARIANT:2,LOCALE:'fr-FR'},
  trap:{ROUTE:'trap',SHOWDOWN:'trap',COMPLETE:1,ARGUE:1,LOCALE:'ko-KR'},
  second:{ROUTE:'tape',VARIANT:1},
  touch2:{ROUTE:'tape',VARIANT:1,IPHONE:1,LOCALE:'en-US'},
  touch3:{ROUTE:'arrested',VARIANT:2,IPHONE:1,LOCALE:'ko-KR'},
  early:{ROUTE:'marked',LOCALE:'fr-FR'},
  contract:{ROUTE:'hook',LOCALE:'en-US'},
  fallback:{ROUTE:'marked',FALLBACK:1},
  fallback2:{ROUTE:'hook',VARIANT:1,FALLBACK:1},
  fallback3:{ROUTE:'marked',VARIANT:2,FALLBACK:1},
  expiry:{ROUTE:'expiry'},
  idle:{ROUTE:'idle'},
  pace:{ROUTE:'trap',SHOWDOWN:'trap',PACED:1,LOCALE:'ko-KR'}
}
for (const id of (process.env.RUNS||'desktop,mobile,third,early,contract').split(',')) {
  const run=runs[id]
  assert.ok(run,'Unknown route '+id)
  const env={...run,...process.env,CAPTURE:join(process.env.CAPTURE||'test-results/browser',id)}
  if(env.IPHONE && !env.BROWSER)env.BROWSER='webkit'
  console.log('Playing',id)
  const result=spawnSync(process.execPath,['tests/night.mjs'],{stdio:'inherit',env})
  if(result.error)throw result.error
  assert.equal(result.status,0,id+' failed')
}
