import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const context = await browser.newContext()
  const links = Array.from({ length: 22 }, (_, i) => ({
    title: 'Site ' + i,
    url: 'https://example.org/' + i,
  }))
  const html =
    '<html><head><link rel="stylesheet" href="/start.css"></head><body><div id="root"></div><script type="application/json" id="dial">' +
    JSON.stringify(links) +
    '</script><script src="/start.js"></script></body></html>'
  await context.route('https://start.ely.invalid/**', (r) => {
    const path = new URL(r.request().url()).pathname
    return path === '/'
      ? r.fulfill({ body: html, contentType: 'text/html' })
      : r.fulfill({ path: 'dist' + path })
  })
  const page = await context.newPage()
  await page.goto('https://start.ely.invalid/')
  for (const [width, height, count] of [
    [390, 500, 3],
    [700, 650, 8],
    [1200, 760, 12],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction((n) => document.querySelectorAll('.tile').length === n, count)
    assert.ok(await page.evaluate(() => document.querySelector('main').scrollWidth <= innerWidth))
  }
  await page.getByTitle('Next shortcuts').click()
  assert.equal(await page.locator('.tile').count(), 10)
  await page.getByText('Add shortcut').click()
  await page.getByLabel('Name', { exact: true }).fill('New site')
  await page.getByLabel('Website address').fill('example.net')
  await page.getByRole('button', { name: 'Save' }).click()
  assert.equal(
    await page.getByTitle('New site', { exact: true }).getAttribute('href'),
    'https://example.net/',
  )
  await page.getByTitle('Customize start page').click()
  await page.getByRole('button', { name: 'Ember', exact: true }).click()
  await page.getByLabel('Show clock').uncheck()
  await page.reload()
  await page.locator('main.Ember').waitFor()
  assert.equal(await page.locator('.time').count(), 0)
  await page.getByTitle('Customize start page').click()
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'wall.png', mimeType: 'image/png', buffer: await page.screenshot() })
  await page.locator('main.Photo').waitFor()
  await page.reload()
  await page.locator('main.Photo').waitFor()
  console.log('Responsive speed dial, shortcut editing, clock, preset and local wallpaper passed')
} finally {
  await browser.close()
}
