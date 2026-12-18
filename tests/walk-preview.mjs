import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 1160, height: 870 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL('design/walk-preview.html').href)
  await page.waitForFunction(() => document.querySelector('output').value === '3 / 8', null, {
    timeout: 10000,
  })
  await page.click('#play')
  await page.selectOption('#speed', '460')
  for (let i = 0; i < 8; i++) {
    await page.locator('#step').fill(String(i))
    assert.equal(await page.locator('#index').innerText(), i + 1 + ' / 8')
    await page.screenshot({ path: '.test/shared-' + i + '.png' })
  }
  assert.deepEqual(errors, [])
  console.log('All eight playback steps passed')
} finally {
  await browser.close()
}
