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
    let restored = false
    window.chrome.webview = {
      addEventListener: (_, cb) => (recv = cb),
      postMessage(msg) {
        const { op, data, host } = msg
        events.push({ op, data })
        let result = null
        if (op === 'extensionPins') result = []

        if (op === 'session') {
          const tab = (group, name) => ({
            group,
            name,
            title: name,
            url: 'https://' + name + '.example/',
            collapsed: false,
            last: false,
          })
          result = {
            startup: true,
            crashed: !location.search.includes('clean'),
            available: !restored,
            external: location.search.includes('external'),
          }
          if (data.action === 'restore') {
            restored = true
            result = {
              state: {
                web: [tab('a', 'work'), tab('a', 'lazy'), tab('b', 'read')],
                media: [],
                left: 0,
                active: 2,
                focusLeft: false,
                selected: 2,
                video: -1,
                split: false,
              },
            }
          }
        }
        queueMicrotask(() => recv({ data: { id: host, result } }))
      },
    }
  })
  const url = 'https://ely.local/detached.html?first=tab1&prefix=w1_'
  const tabs = page.locator('.siteTabs>div')
  const click = (title) => page.getByTitle(title, { exact: true }).click()
  const menu = () => click('Browser menu')
  const recovery = page.getByRole('button',{name:'Restore',exact:true})
  const history = async () => {
    await menu()
    await click('Browsing history')
  }
  await page.goto(url)
  await recovery.waitFor()
  await click('Dismiss recovery prompt')
  await history()
  await page.getByText('Restore previous session', { exact: true }).click()
  await tabs.nth(2).waitFor()
  assert.deepEqual(await page.locator('.folderLabel').allInnerTexts(), ['work', 'read'])
  await page.waitForFunction(() =>
    events.some((e) => e.data?.initialUrl === 'https://read.example/'),
  )
  const loads = await page.evaluate(() => events.map((e) => e.data?.initialUrl).filter(Boolean))
  assert(loads.includes('https://work.example/'))
  assert(!loads.includes('https://lazy.example/'))
  await page.keyboard.press('Control+w')
  assert.equal(await tabs.count(), 2)
  await page.keyboard.press('Control+Shift+t')
  await tabs.nth(2).waitFor()
  assert.equal(await page.locator('.folderLabel').count(), 2)
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent('browserStatus', {
        detail: {
          key: document.querySelector('.siteTabs .chosen')?.dataset.key || 'w1_tab5',
          url: 'https://example.org/?token=secret',
          title: 'Sensitive',
        },
      }),
    ),
  )
  await menu()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  assert(await page.getByRole('radio', { name: 'Continue where you left off' }).isChecked())
  const states = await page.evaluate(() =>
    events.filter((e) => e.data?.action === 'save').map((e) => e.data.state),
  )
  assert(!JSON.stringify(states).includes('secret'))
  assert(states.some((s) => s.left === 0 && s.active === 2))
  await page.goto(url+'&clean')
  await recovery.waitFor()
  assert.equal(await tabs.count(),1)
  await page.getByTitle('Dismiss recovery prompt').click()
  await menu()
  await page.getByRole('button',{name:'Settings',exact:true}).click()
  await page.getByLabel('Ask before restoring after a normal exit').uncheck()
  await page.goto(url + '&clean&external')
  await tabs.nth(3).waitFor()
  assert.equal(await recovery.count(), 0)
  await page.goto(url)
  await recovery.waitFor()
  assert.equal(await tabs.count(), 1)
  assert.deepEqual(errors, [])
  console.log(
    'Crash prompt, manual and automatic restore, split panes, lazy loading, shortcuts and external launch passed',
  )
} finally {
  await edge.close()
}
