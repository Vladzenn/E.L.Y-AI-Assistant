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
  const tabs = page.locator('.siteTabs>div')
  const tab = (i) => tabs.nth(i).locator('button').first()
  const folders = page.locator('.folderLabel')
  const menu = page.locator('.tabOptions')
  const action = (name) => menu.getByText(name, { exact: true }).click()
  const rename = async (i, name) => {
    await folders.nth(i).dblclick()
    await page.getByLabel('Group name').fill(name)
    await page.keyboard.press('Enter')
  }
  const drag = async (i, to) => {
    const start = await tab(i).boundingBox()
    const end = await to.boundingBox()
    await page.mouse.move(start.x + 12, start.y + 14)
    await page.mouse.down()
    await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 10 })
    await page.mouse.up()
  }
  const top = async () => (await page.locator('.browserPanes').boundingBox()).y
  const baseline = await top()
  assert(await page.locator('.addressBar .extPins').count())
  assert(await page.locator('.addressBar [title="Extensions"]').count())
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent('browserStatus', {
        detail: {
          key: 'tab1',
          url: 'https://example.org/',
          title: 'Example',
          favicon:
            'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        },
      }),
    ),
  )
  await page.waitForFunction(() => document.querySelector('.tabIcon')?.naturalWidth === 1)
  for (let i = 0; i < 4; i++) await click('New tab')
  await tab(0).click()
  await tab(2).click({ modifiers: ['Control'] })
  assert.equal(await page.locator('[data-picked]').count(), 2)
  await tab(2).click({ button: 'right' })
  assert.equal(await top(), baseline)
  await action('Add to group')
  assert.equal(await folders.first().innerText(), 'Untitled')
  assert.equal(await page.locator('.folderChip small').first().innerText(), '2')
  await tab(2).click()
  await tab(3).click({ modifiers: ['Shift'] })
  assert.equal(await page.locator('[data-picked]').count(), 2)
  await tab(3).click({ button: 'right' })
  await action('Add to group')
  assert.deepEqual(await folders.allTextContents(), ['Untitled', 'Untitled'])
  await rename(0, 'Reading')
  await rename(1, 'Work')
  assert.equal(await top(), baseline)
  await page.getByTitle('Collapse group').first().click()
  assert.equal(await page.locator('.siteTabs>div:visible').count(), 3)
  await click('Expand group')
  await drag(4, folders.first())
  assert.equal(await page.locator('.folderChip small').first().innerText(), '3')
  await drag(2, page.getByTitle('New tab', { exact: true }))
  assert.equal(await page.locator('.folderChip small').first().innerText(), '2')
  assert.equal(await tabs.last().getAttribute('data-group'), '')
  await folders.first().click({ button: 'right' })
  await page.screenshot({
    path: '.test/inline-menu.png',
    clip: { x: 0, y: 0, width: 1100, height: 360 },
  })
  assert.equal(await menu.getByText('Split with Work').count(), 0)
  await page.keyboard.press('Escape')
  const gap = page.locator('.splitGap')
  await gap.first().hover()
  await gap.first().click()
  const panes = () =>
    page.evaluate(() => {
      const state = sent.filter((m) => m.op === 'session' && m.data.action === 'save').at(-1)
        .data.state
      return [state.web[state.left]?.name, state.web[state.active]?.name]
    })
  assert.deepEqual(await panes(), ['Reading', 'Work'])
  assert.equal(await top(), baseline)
  await page.waitForTimeout(400)
  const bounds = await page
    .locator('.siteViewport')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))

  assert(bounds.length === 2 && bounds.every((b) => b.width > 500))
  await page.screenshot({
    path: '.test/groups.png',
    clip: { x: 0, y: 0, width: 1100, height: 190 },
  })
  const sourceGroup = await tabs.nth(0).getAttribute('data-group')
  const focused = await page.locator('.siteTabs .chosen').allTextContents()
  await tab(0).click({ button: 'middle' })
  assert.deepEqual(await page.locator('.siteTabs .chosen').allTextContents(),focused)
  assert.equal(await tabs.nth(1).evaluate(el=>el.classList.contains('chosen')),false)
  assert.equal(await tabs.count(), 6)
  assert.equal(await tabs.nth(1).getAttribute('data-group'), sourceGroup)
  assert.equal(await page.locator('.siteTabs .chosen').count(), 2)
  await tabs.nth(1).getByTitle('Close tab').click()
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent('browserStatus', {
        detail: { key: 'tab1', newTab: 'https://link.example/' },
      }),
    ),
  )
  assert.equal(await tabs.count(), 6)
  assert.equal(await tabs.nth(1).getAttribute('data-group'), sourceGroup)
  await tabs.nth(1).getByTitle('Close tab').click()
  await tab(1).click()
  await click('New tab')
  assert.equal(await tabs.count(), 6)
  assert.equal(await tabs.last().getAttribute('data-group'), '')
  await tab(4).click({ button: 'right' })
  await action('Add to group')
  await rename(2, 'Third')
  await gap.first().click()
  assert.deepEqual(await panes(), ['Reading', 'Work'])
  for (let i = 0; i < 3; i++) await page.getByTitle('Collapse group').first().click()
  await gap.nth(1).hover()
  await page.waitForTimeout(150)
  assert.equal(
    await gap
      .nth(1)
      .locator('svg')
      .evaluate((el) => getComputedStyle(el).opacity),
    '1',
  )
  await gap.nth(1).click()
  assert.equal(await page.getByTitle('Expand group').count(), 3)
  assert.deepEqual(await panes(), ['Work', 'Third'])
  const swap = async () => {
    const a = await folders.nth(1).boundingBox(),
      b = await folders.nth(2).boundingBox()
    await page.mouse.move(a.x + 6, a.y + 9)
    await page.mouse.down()
    await page.mouse.move(b.x + 6, b.y + 9, { steps: 15 })
    await page.mouse.up()
    await page.waitForTimeout(80)
  }
  await swap()
  assert.deepEqual(await folders.allInnerTexts(), ['Reading', 'Third', 'Work'])
  assert.deepEqual(await panes(), ['Third', 'Work'])
  await swap()
  assert.deepEqual(await panes(), ['Work', 'Third'])
  for (let i = 0; i < 3; i++) await page.getByTitle('Expand group').first().click()
  await gap.first().click()
  assert.equal(await page.locator('.siteTabs .chosen').count(), 2)
  await folders.first().click({ button: 'right' })
  await action('Close group')
  assert.equal(await page.locator('.browserPanes.dual').count(), 0)
  await tab(0).click({ button: 'right' })
  await action('Remove from group')
  assert.equal(await page.locator('.folderChip small').first().innerText(), '1')
  const pull = async () => {
    const b = await tab(0).boundingBox()
    await page.mouse.move(b.x + 15, b.y + 12)
    await page.mouse.down()
    await page.mouse.move(b.x + 30, b.y + 110)
    await page.mouse.up()
  }
  await pull()
  await page.waitForFunction(() => sent.some((m) => m.data?.action === 'drop'))
  while ((await tabs.count()) > 1) await tabs.last().getByTitle('Close tab').click()
  await pull()
  await page.waitForFunction(() => sent.some((m) => m.op === 'windowDrag'))
  await page.setViewportSize({ width: 390, height: 500 })
  await page.screenshot({ path: '.test/narrow.png', clip: { x: 0, y: 0, width: 390, height: 160 } })
  console.log('Passed')
} finally {
  await browser.close()
}
