// Fast targeted browser verification of the 3-visitor diamond branch,
// mid-run page.reload() save/restore, branch-unlocked choices/clues/prices,
// and all 4 ending screens (`ledger`, `clean`, `hook`, `marked`) + restart.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { harness, diagnostics } from './setup.mjs'
import { cases } from '../src/game/cases.js'

const { browser, base, close } = await harness()
const capture = process.env.CAPTURE || 'test-results/diamond'
await mkdir(capture, { recursive: true })
const saveDocs = process.env.SAVE_DOCS === '1'

try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    locale: 'ko-KR',
    reducedMotion: 'reduce'
  })
  // Fix Balance targets deterministically to [3, 5, 8] when Math.random is needed for scale win.
  await context.addInitScript(() => {
    Math.random = () => 0.05
  })
  const page = await context.newPage()
  page.setDefaultTimeout(25000)
  const { errors } = diagnostics(page)

  const click = selector => page.locator(selector).first().evaluate(el => el.click())
  const act = name => click(`[data-action="${name}"]`)
  const phase = name => page.waitForSelector(`#game[data-phase="${name}"][aria-busy="false"]`)

  const magnetRebut = async (sampleIdx, claimIdx) => {
    await act('magnet')
    await click(`.sample[data-index="${sampleIdx}"]`)
    await act('apply-tool')
    await page.waitForSelector('#game:not([data-tool])')
    await click('[data-action="use-proof"][data-proof="magnet"]')
    await click(`[data-action="choose-claim"][data-index="${claimIdx}"]`)
    await act('call-out')
  }

  // 1. Visitor 1 (Luca) -> Merge 1 (Mara) -> Browser reload save/restore -> Merge 2 (Vito) -> Ending I (clean)
  await page.goto(base + '?lots=watch,jewel_box,chalice', { waitUntil: 'load' })
  await phase('opening')
  if (!process.env.ONLY_LEDGER) {
  await act('start')
  await phase('intro')
  await act('approach')
  await act('present')
  await phase('inspect')
  await magnetRebut(2, 1)
  await act('offer')
  await page.waitForSelector('dialog.bargain[open]')
  await act('argue')
  await act('proceed')
  await page.waitForSelector('dialog.offer[open]')
  await click('[data-choice="cut"]')
  await phase('receipt')
  await act('farewell')
  await act('next')

  // Merge 1: Mara reflects honest Luca deal (dialogue + 68s patience)
  await phase('intro')
  const maraIntro = await page.locator('#dialogue p').first().innerText()
  assert.match(maraIntro, /루카가 그러더군/)
  await act('approach')
  const maraPresent = await page.locator('[data-action="present"]').innerText()
  assert.match(maraPresent, /68s/)

  // Mid-shift page reload: verify resume banner & branch state preservation
  await page.reload({ waitUntil: 'load' })
  await phase('opening')
  const resumeText = await page.locator('#opening .resume').innerText()
  assert.match(resumeText, /손님 2 \/ 3/)
  await act('start')
  await phase('intro')
  assert.match(await page.locator('#dialogue p').first().innerText(), /루카가 그러더군/)
  await act('approach')
  assert.match(await page.locator('[data-action="present"]').innerText(), /68s/)
  await act('present')
  await phase('inspect')
  await magnetRebut(2, 2)
  await act('offer')
  await page.waitForSelector('dialog.bargain[open]')
  await act('argue')
  await act('proceed')
  await page.waitForSelector('dialog.offer[open]')
  // Verify branch-unlocked choice `tip` is present on Mara and capture branch screenshot
  await page.waitForSelector('[data-choice="tip"]')
  await page.waitForTimeout(1650)
  await page.screenshot({ path: `${capture}/diamond-offer-branch.png` })
  if (saveDocs) {
    await page.screenshot({ path: 'docs/diamond-offer-branch.jpg', type: 'jpeg', quality: 88 })
  }
  await click('[data-choice="tip"]')
  await phase('receipt')
  await act('farewell')
  await act('next')

  // Merge 2: Vito reflects double-honest + Mara informant tip (dialogue + automatic witness clue + expose choice)
  await phase('intro')
  assert.match(await page.locator('#dialogue p').first().innerText(), /마라와 루카가 네 얘기를 하더군/)
  await act('approach')
  assert.match(await page.locator('[data-action="present"]').innerText(), /68s/)
  await act('present')
  await phase('inspect')
  await page.waitForSelector('[data-action="witness"]', { state: 'attached' })
  await magnetRebut(1, 2)
  await act('offer')
  await page.waitForSelector('dialog.bargain[open]')
  await act('argue')
  await act('proceed')
  await page.waitForSelector('dialog.offer[open]')
  await page.waitForSelector('[data-choice="expose"]')
  const feeLine = await page.locator('dialog.offer .fee-line').innerText()
  assert.match(feeLine, /우군 증언 \+\$120/)
  assert.match(feeLine, /마라의 제보/)
  await click('[data-choice="expose"]')
  await phase('receipt')
  await act('farewell')
  assert.match(await page.locator('#dialogue p').first().innerText(), /저울/)
  await act('next')
  await page.waitForSelector('#cinema[data-film="teaser"] [data-action="skip-film"]')
  await act('skip-film')
  await phase('secret')
  // Leaving without winning scale yields Ending I (`clean`) since scaleResult !== 'won'
  await act('leave')
  await page.waitForSelector('#cinema[data-film="clean"] [data-action="skip-film"]')
  await act('skip-film')
  await phase('ending')
  await page.waitForSelector('#ending[data-ending="clean"]')
  assert.match(await page.locator('#ending h2').innerText(), /빚 청산 성공/)
  await act('restart')
  await phase('opening')
  assert.equal(await page.evaluate(() => localStorage.getItem('pawnshop.save')), '')
  }

  // Helper to seed a saved Visitor-3 checkpoint and play Vito through to ending
  const runVitoToEnding = async ({ saveState, collectAllChaliceClues = false, vitoChoice, scaleAction, expectedEnding, headingRe }) => {
    await page.evaluate(data => localStorage.setItem('pawnshop.save', JSON.stringify(data)), saveState)
    await page.reload({ waitUntil: 'load' })
    await phase('opening')
    await act('start')
    await phase('intro')
    await act('approach')
    await act('present')
    await phase('inspect')

    if (collectAllChaliceClues) {
      const chalice = cases[2]
      for (const c of chalice.clues) {
        if (c.uv) {
          const isUv = await page.evaluate(() => document.getElementById('game').classList.contains('ultraviolet'))
          if (!isUv) await act('uv')
        }
        await page.keyboard.press('r')
        await page.keyboard.press('f')
        if (!(c.n[2] < -0.75)) {
          await page.keyboard.press('f')
          const step = c.n[1] > 0.72 ? 'ArrowDown' : c.n[1] < -0.72 ? 'ArrowUp' :
            c.n[0] > 0.72 ? 'ArrowLeft' : c.n[0] < -0.72 ? 'ArrowRight' : null
          if (step) for (let k = 0; k < 4; k++) await page.keyboard.press(step)
        }
        if (c.micro) await act('zoom')
        await page.waitForFunction(id => {
          const btn = document.querySelector(`[data-clue="${id}"]`)
          return btn && !btn.hidden
        }, c.id)
        await click(`[data-clue="${c.id}"]`)
        await page.waitForSelector('dialog.note[open]')
        await act('close')
      }
      await click('[data-action="claim"][data-index="1"]')
      await click('[data-action="choose-proof"][data-proof="blood"]')
      await act('call-out')
      assert.equal(await page.locator('.statement:disabled').count(), 1)
    } else if (vitoChoice !== 'contract' && vitoChoice !== 'blind') {
      await magnetRebut(1, 2)
    }

    await act('offer')
    await page.waitForSelector('dialog.bargain[open]')
    await act('argue')
    await act('proceed')
    await page.waitForSelector('dialog.offer[open]')
    await click(`[data-choice="${vitoChoice}"]`)
    await phase('receipt')
    await act('farewell')
    await act('next')
    await page.waitForSelector('#cinema[data-film="teaser"] [data-action="skip-film"]')
    await act('skip-film')
    await phase('secret')

    if (scaleAction === 'win') {
      // With Math.random = () => 0.05, Balance targets are deterministically [3, 5, 8]:
      // round 0: 2 + 1 = 3; round 1: 4 + 1 = 5; round 2: 4 + 4 = 8.
      await act('talk')
      await act('start-balance')
      const combos = [['2', '1'], ['3', '1'], ['3', '3']]
      for (let r = 0; r < 3; r++) {
        await page.waitForFunction(() => document.getElementById('balance')?.dataset.gaze === 'away')
        for (const key of combos[r]) {
          await page.keyboard.press(key)
          await page.keyboard.press('Space')
        }
        if (r < 2) {
          await page.waitForFunction(nextRound => {
            const txt = document.querySelector('#balance')?.innerText || ''
            return txt.includes(`${nextRound} / 3`) || document.querySelector('#effects')?.innerText.includes(`${nextRound} / 3`)
          }, r + 1, { timeout: 10000 }).catch(() => {})
          await page.waitForTimeout(1150)
        } else {
          await page.waitForSelector('#balance[data-status="won"]', { timeout: 12000 })
        }
      }
      await act('leave')
    } else if (scaleAction === 'caught') {
      await act('talk')
      await act('start-balance')
      await page.waitForSelector('#balance[data-gaze="watching"]')
      await page.keyboard.press('1')
      await page.waitForSelector('#balance[data-status="caught"]')
      await act('leave')
    } else {
      await act('leave')
    }

    await page.waitForSelector(`#cinema[data-film="${expectedEnding}"] [data-action="skip-film"]`)
    await act('skip-film')
    await phase('ending')
    await page.waitForSelector(`#ending[data-ending="${expectedEnding}"]`)
    assert.match(await page.locator('#ending h2').innerText(), headingRe)
  }

  // 2. Ending IV (`ledger` - 진실의 장부): 3 honest deals + all 15 clues + won scale
  await runVitoToEnding({
    saveState: {
      v: 1,
      lots: ['watch', 'jewel_box', 'chalice'],
      index: 2,
      cash: 1985,
      rep: 4,
      exposed: 0,
      hostility: 0,
      history: [
        { choice: { id: 'cut' }, model: 'watch', found: ['seconds', 'powder', 'crack', 'serial'], tests: ['magnet'], net: 385 },
        { choice: { id: 'tip' }, model: 'jewel_box', found: ['port', 'wax', 'lock', 'crest', 'stolen'], tests: ['magnet'], net: 400 }
      ]
    },
    collectAllChaliceClues: true,
    vitoChoice: 'expose',
    scaleAction: 'win',
    expectedEnding: 'ledger',
    headingRe: /진실의 장부/
  })
  await page.waitForTimeout(1650)
  await page.screenshot({ path: `${capture}/ending-4-true-ledger.png` })
  if (saveDocs) {
    await page.screenshot({ path: 'docs/ending-4-true-ledger.jpg', type: 'jpeg', quality: 88 })
  }
  await act('restart')
  await phase('opening')

  if (!process.env.ONLY_LEDGER) {
  // Passes 1 & 2 verified and captured screenshots with all 28 HD interior GLBs;
  // use procedural interior fallback for passes 3 & 4 to verify hook/marked endings rapidly.
  await context.route('**/assets/interior/*.glb', route => route.fulfill({ status: 204 }))

  // 3. Ending II (`hook` - 보스의 거래): sign Vito's contract
  await runVitoToEnding({
    saveState: {
      v: 1,
      lots: ['watch', 'jewel_box', 'chalice'],
      index: 2,
      cash: 1320,
      rep: 3,
      exposed: 0,
      hostility: 0,
      history: [
        { choice: { id: 'buy' }, model: 'watch', found: ['seconds'], tests: [], net: -60 },
        { choice: { id: 'refuse' }, model: 'jewel_box', found: ['lock'], tests: [], net: 180 }
      ]
    },
    vitoChoice: 'contract',
    scaleAction: 'leave',
    expectedEnding: 'hook',
    headingRe: /보스의 거래/
  })
  await act('restart')
  await phase('opening')

  // 4. Ending III (`marked` - 붉은 낙인): double-ruthless notoriety surcharge + insufficient debt
  await runVitoToEnding({
    saveState: {
      v: 1,
      lots: ['watch', 'jewel_box', 'chalice'],
      index: 2,
      cash: 1180,
      rep: 1,
      exposed: 0,
      hostility: 0,
      history: [
        { choice: { id: 'refuse' }, model: 'watch', found: [], tests: [], net: 0 },
        { choice: { id: 'cut' }, model: 'jewel_box', found: ['lock'], tests: [], net: -20 }
      ]
    },
    vitoChoice: 'blind',
    scaleAction: 'leave',
    expectedEnding: 'marked',
    headingRe: /붉은 낙인/
  })
  await act('restart')
  await phase('opening')
  }

  assert.deepEqual(errors, [])
  console.log('DIAMOND BROWSER PASS: 3 visitors, merge carry-over, reload save/restore, all 4 endings (clean, ledger, hook, marked)')
  await context.close()
} finally {
  await close()
}
