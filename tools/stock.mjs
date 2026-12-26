// Re-render the inventory atlas from the local scans. No downloaded
// thumbnails, product artwork or runtime image requests per card.
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { harness, diagnostics } from '../tests/setup.mjs'
import { bundle } from './build.mjs'

const {browser,base,close}=await harness()
try {
  const page=await browser.newPage()
  const {errors}=diagnostics(page)
  const {outputFiles}=await bundle({entryPoints:['tools/stock.js'],write:false,logLevel:'error'})
  await page.route('**/inventory',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body>'}))
  await page.goto(base+'inventory')
  await page.addScriptTag({content:outputFiles[0].text})
  const pixels=await page.evaluate(()=>window.renderStock())
  assert.deepEqual(errors,[])
  await writeFile(process.argv[2] || 'assets/props/swindler.png',Buffer.from(pixels.split(',')[1],'base64'))
} finally { await close() }
