// Capture the first frame of the actual 3D stage, before any HUD text.
// These two small covers can paint during GLB downloads on a cold connection.
import { writeFile } from 'node:fs/promises'
import { harness, diagnostics } from '../tests/setup.mjs'

const { browser,base,close } = await harness()
try {
  for (const [name,width,height] of [['lobby',1600,900],['lobby-tall',768,1664]]) {
    const page = await browser.newPage({ viewport:{width,height}, reducedMotion:'reduce' })
    const { errors } = diagnostics(page)
    await page.goto(base+'?lots=watch,jewel_box,chalice')
    await page.waitForSelector('#venue:not([hidden])', { timeout: 35000 })
    const snap = async (key, quality) => {
      if (errors.length) throw Error(errors.join('\n'))
      const bytes = await page.locator('#venue').evaluate((c,q) => c.toDataURL('image/webp',q), quality)
      if (!bytes.startsWith('data:image/webp;base64,')) throw Error('WebP encoder unavailable')
      await writeFile('assets/'+key+'.webp',Buffer.from(bytes.split(',')[1],'base64'))
    }
    await snap(name,.93)
    if (name === 'lobby') {
      await page.locator('[data-action=start]').click()
      await page.waitForSelector('#game[data-phase=intro][aria-busy=false] #venue:not([hidden])')
      await snap('counter',.86)
    }
    await page.close()
  }
} finally { await close() }
