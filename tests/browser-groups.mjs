import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
await mkdir('.test', { recursive: true })
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 720 } })
  page.setDefaultTimeout(3000)
  page.on('pageerror', console.error)
  await page.route('https://ely.local/**', (route) =>
    route.fulfill({ path: resolve('dist', new URL(route.request().url()).pathname.slice(1)) }),
  )
  await page.addInitScript(() => {
    window.sent = []
    let recv
    window.chrome.webview = {
      addEventListener: (_, cb) => (recv = cb),
      postMessage: (m) => {
        sent.push(m)
        queueMicrotask(() =>
          recv({ data: { id: m.host, result: m.op === 'extensionPins' ? [] : null } }),
        )
      },
    }
  })
  await page.goto('https://ely.local/detached.html?first=tab1&prefix=w1_')
  const click = (t) => page.getByTitle(t, { exact: true }).click()
  const create = async (n) => {
    await page.getByLabel('New group name').fill(n)
    await page.getByText('Create group', { exact: true }).click()
  }
  const tabs = page.locator('.siteTabs>div')
  await click('Tab groups')
  await create('Reading')
  await click('New tab')
  await create('Work')
  await page.getByLabel('Split with').selectOption('Reading')
  await click('Done')
  await page.waitForTimeout(400)
  const bounds = await page
    .locator('.siteViewport')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))

  assert(bounds.length === 2 && bounds.every((b) => b.width > 500))
  await page.screenshot({
    path: '.test/groups.png',
    clip: { x: 0, y: 0, width: 1100, height: 190 },
  })
  await tabs.first().locator('button').first().click()
  await click('New tab')
  assert.equal(await tabs.count(), 3)
  assert.equal(await page.locator('.siteTabs .chosen').count(), 2)
  await tabs.last().getByTitle('Close tab').click()
  await tabs.first().getByTitle('Close tab').click()
  assert.equal(await page.locator('.browserPanes.dual').count(), 0)
  const b = await tabs.first().boundingBox()
  await page.mouse.move(b.x + 30, b.y + 12)
  await page.mouse.down()
  await page.mouse.move(b.x + 90, b.y + 120)
  await page.mouse.up()
  await page.waitForTimeout(150)
  assert.deepEqual(
    await page.evaluate(() => sent.find((m) => m.op === 'windowDrag').data.map((t) => t.group)),
    ['Work'],
  )
  await click('New tab')
  await page.mouse.move(30, 20)
  await page.mouse.down()
  await page.mouse.move(35, 120)
  await page.mouse.up()
  await page.waitForFunction(() => sent.some((m) => m.data?.action === 'drop'))
  await tabs.last().getByTitle('Close tab').click()
  await page.setViewportSize({ width: 390, height: 500 })
  await page.screenshot({ path: '.test/narrow.png', clip: { x: 0, y: 0, width: 390, height: 160 } })
  console.log('Passed')
} finally {
  await browser.close()
}
