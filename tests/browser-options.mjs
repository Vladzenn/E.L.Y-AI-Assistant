import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { mkdir } from 'node:fs/promises'
await mkdir('.test', { recursive: true })
const edge = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await edge.newPage({ viewport: { width: 920, height: 600 } })
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.route('**/*', (r) => {
    const url = new URL(r.request().url())
    if (url.hostname !== 'ely.local') return r.abort()
    return r.fulfill({ path: resolve('dist', url.pathname.slice(1)) })
  })
  await page.addInitScript(() => {
    window.events = []
    let recv
    let enabled = true
    window.chrome.webview = {
      addEventListener: (_, cb) => (recv = cb),
      postMessage(msg) {
        const { op, data, host } = msg
        events.push({ op, data })
        let result = null
        if (op === 'browserTools' && data.action === 'options')
          result = { privateMode: false, gpu: true, profile: 'Default' }
        if (op === 'browserTools' && data.action === 'vaultList')
          result = {
            enabled: true,
            rows: [
              { id: '1', origin: 'https://accounts.example.org', username: 'demo' },
              { id: '2', origin: 'https://accounts.example.org', username: 'work' },
              { id: '3', origin: 'https://other.example.org', username: 'tester' },
            ],
          }
        if (op === 'extensionPins') result = []
        if (op === 'browserProfiles') result = ['Brave / Default', 'Firefox / demo']
        if (op === 'importSelected')
          result = {
            bookmarks: [{ url: 'https://demo.example/', title: 'Demo' }],
            visits: 3,
            homepage: 'https://home.example/',
          }
        if (op === 'suggestionSetting') result = enabled
        if (op === 'setSuggestionSetting') result = enabled = data
        if (op === 'googleSuggestions') result = [data + ' example']
        queueMicrotask(() => recv({ data: { id: host, result } }))
      },
    }
  })
  await page.goto('https://ely.local/detached.html?first=tab1&prefix=w1_')
  const input = page.getByLabel('Address or search')
  const settings = async () => {
    await page.getByTitle('Browser menu').click()
    await page
      .locator('.browserFlyout')
      .getByRole('button', { name: 'Settings', exact: true })
      .click()
  }
  const toggle = page.getByRole('switch', { name: 'Google search suggestions' })
  const requests = () =>
    page.evaluate(() => events.filter((e) => e.op === 'googleSuggestions').map((e) => e.data))
  await settings()
  assert.equal(await toggle.isChecked(), true)
  await page.screenshot({ path: '.test/settings-full.png' })
  await toggle.uncheck()
  await input.fill('offline phrase')
  await page.waitForTimeout(480)
  assert.deepEqual(await requests(), [])
  await page.keyboard.press('Escape')
  await settings()
  assert.equal(await toggle.isChecked(), false)
  await page.getByText('Import browser data', { exact: true }).click()
  const profile = page.getByLabel('Source browser profile')
  await profile.selectOption('Firefox / demo')
  assert.equal(await page.getByLabel('Browsing history', { exact: true }).isChecked(), false)
  await page.getByLabel('Browsing history', { exact: true }).check()
  await page.getByLabel('Preferences (Home button URL)').check()
  await page.screenshot({
    path: '.test/import-panel.png',
    clip: { x: 530, y: 0, width: 390, height: 550 },
  })
  const submit = page.getByRole('button', { name: 'Import selected data' })
  await submit.click()
  await page.getByText(/1 new bookmarks/).waitFor()
  assert.deepEqual(await page.evaluate(() => events.find((e) => e.op === 'importSelected').data), {
    profile: 'Firefox / demo',
    bookmarks: true,
    history: true,
    preferences: true,
  })
  await submit.click()
  await page.getByText(/0 new bookmarks/).waitFor()
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.preferences).browserBookmarks.length),
    1,
  )
  await page.getByRole('button', { name: 'Import browser data' }).click()
  await toggle.check()
  await page.keyboard.press('Escape')
  await page.locator('.siteTabs>div').first().locator('button').first().click()
  await page.getByTitle('Home page').click()
  assert(await page.evaluate(() => events.some((e) => e.data?.url === 'https://home.example/')))
  await input.fill('https://example.org/private')
  await page.waitForTimeout(480)
  assert.deepEqual(await requests(), [])
  await input.fill('sample')
  await page.getByRole('option').filter({ hasText: 'sample example' }).click()
  assert.deepEqual(await requests(), ['sample'])
  assert(
    await page.evaluate(() =>
      events.some((e) => e.data?.url === 'https://www.google.com/search?q=sample%20example'),
    ),
  )
  await settings()
  await toggle.uncheck()
  await page.keyboard.press('Escape')
  await input.fill('offline again')
  await page.waitForTimeout(480)
  assert.deepEqual(await requests(), ['sample'])
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent('browserStatus', {
        detail: { visited: 'https://example.org/path/to/page', title: 'Example' },
      }),
    ),
  )
  await input.fill('exam')
  assert.deepEqual(await input.evaluate((el) => [el.value, el.selectionStart, el.selectionEnd]), [
    'example.org/path/to/page',
    4,
    24,
  ])
  await page.keyboard.press('Backspace')
  assert.equal(await input.inputValue(), 'exam')
  await page.waitForTimeout(250)
  assert.equal(await input.inputValue(), 'exam')
  await page.keyboard.press('Backspace')
  assert.equal(await input.inputValue(), 'exa')
  await page.keyboard.type('m')
  await page.keyboard.press('Tab')
  assert.equal(await input.inputValue(), 'example.org/path/to/page')
  assert.equal(await input.evaluate((el) => el.selectionStart), 24)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() =>
    events.some(
      (e) =>
        e.data?.initialUrl === 'https://example.org/path/to/page' ||
        e.data?.url === 'https://example.org/path/to/page',
    ),
  )
  await input.focus()
  await page.keyboard.press('Control+r')
  await page.waitForFunction(() => events.filter((e) => e.data?.action === 'reload').length === 1)
  await page.keyboard.press('F5')
  await page.waitForFunction(() => events.filter((e) => e.data?.action === 'reload').length === 2)
  await page.getByTitle('Reload page').click()
  await page.waitForFunction(() => events.filter((e) => e.data?.action === 'reload').length === 3)
  const loading = (value) =>
    page.evaluate(
      (loading) =>
        window.dispatchEvent(
          new CustomEvent('browserStatus', {
            detail: {
              key: events.findLast((e) => e.data?.action === 'reload').data.key,
              url: 'https://example.org/',
              title: 'Example',
              loading,
            },
          }),
        ),
      value,
    )
  await loading(true)
  await page.locator('.tabSpinner').waitFor()
  await page.getByTitle('Stop loading').click()
  await page.waitForFunction(() => events.some((e) => e.data?.action === 'stop'))
  await loading(false)
  await page.locator('.tabSpinner').waitFor({ state: 'hidden' })
  await page.keyboard.press('Control+Shift+a')
  await page.getByPlaceholder('Search open tabs').fill('Settings')
  await page.keyboard.press('Escape')
  const tab = page.locator('.siteTabs>div').first()
  await tab.click({ button: 'right' })
  await page.getByRole('button', { name: 'Pin tab', exact: true }).click()
  assert.equal(await tab.getAttribute('data-pinned'), 'true')
  await tab.locator('button').first().click()
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent('browserStatus', { detail: { key: 'tab1', zoom: 125 } })),
  )
  await page.locator('.zoomBadge', { hasText: '125%' }).waitFor()
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent('browserStatus', { detail: { key: 'tab1', zoom: 100, quiet: true } }),
    ),
  )
  await page.locator('.zoomBadge').waitFor({ state: 'hidden' })
  await page.getByTitle('Browser menu').click()
  await page.locator('.browserFlyout').getByText('Passwords and autofill').click()
  await page.getByPlaceholder('Search passwords').fill('accounts')
  assert.equal(await page.locator('.loginSite').count(), 1)
  await page.getByText('2 accounts').click()
  assert.equal(await page.locator('.loginEntry').count(), 2)
  await page.getByRole('button', { name: 'Show password' }).first().click()
  assert(
    await page.evaluate(() =>
      events.some((e) => e.data?.action === 'vaultReveal' && e.data.id === '1'),
    ),
  )
  await page.screenshot({ path: '.test/password-manager.png' })
  await page.getByRole('button', { name: 'System', exact: true }).click()
  assert(await page.getByRole('switch', { name: /graphics acceleration/ }).isChecked())
  await page.keyboard.press('Control+h')
  await page.getByPlaceholder('Search history').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Profile choices, import deduplication, homepage, inline suggestions, pinning, tab search and zoom passed',
  )
} finally {
  await edge.close()
}
