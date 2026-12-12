import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
await mkdir('.test', { recursive: true })
const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required'],
})
const page = await browser.newPage()
page.setDefaultTimeout(4500)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
try {
  await page.addInitScript(() => {
    window.played = []
    window.sent = []
    let receive
    const incoming = (window.incoming = (data) => receive({ data }))
    const rpc = (m) =>
      ({
        'account/read': { account: { type: 'chatgpt', planType: 'plus' } },
        'model/list': {
          data: [
            {
              model: 'test',
              displayName: 'GPT-6.2 Sol',
              defaultReasoningEffort: 'medium',
              supportedReasoningEfforts: [{ reasoningEffort: 'medium' }],
              serviceTiers: [{ id: 'fast', name: 'Fast' }],
            },
          ],
        },
        'thread/list': { data: [] },
        'account/rateLimits/read': {},
        'thread/start': { thread: { id: 'test', cwd: 'R:\\Tests' } },
        'turn/start': { turn: { id: 'turn' } },
      })[m]
    Object.defineProperty(window.chrome, 'webview', {
      value: {
        postMessage: ({ rpc: r, op, host, data }) => {
          if (op === 'speak') {
            window.played.push(data.text)
            return
          }
          if (r) window.sent.push(r)
          if (host)
            setTimeout(
              () =>
                incoming({
                  id: host,
                  result:
                    op === 'folder'
                      ? 'R:\\Tests'
                      : op === 'voices'
                        ? [{ name: 'Test', gender: 'Female' }]
                        : null,
                }),
              1,
            )
          if (r?.id) setTimeout(() => incoming({ id: r.id, result: rpc(r.method) }), 1)
        },
        addEventListener: (k, f) => (receive = f),
      },
    })
  })
  await page.goto(pathToFileURL('dist/index.html').href)
  await page.waitForSelector('.picker', { timeout: 6000 }).catch(() => {
    throw Error('Startup ' + errors)
  })
  for (const [width, height] of [
    [1920, 1080],
    [2560, 1440],
    [3440, 1440],
    [1080, 1920],
    [1440, 2560],
    [1360, 840],
    [820, 640],
    [480, 760],
    [420, 520],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(230)
    const stats = await page.evaluate(() => {
      const rect = (q) => document.querySelector(q).getBoundingClientRect()
      return [
        !!document.querySelector('.portrait'),
        rect('.composer').bottom <= innerHeight,
        rect('.composer').right <= innerWidth,
        rect('.face').height > 0,
        rect('.dialogue').bottom <= innerHeight,
        document.documentElement.scrollWidth <= innerWidth,
      ]
    })
    console.log(width, height, stats)
    assert.deepEqual(stats, [width <= height, true, true, true, true, true])
    if ([1360, 1080, 480].includes(width)) await page.screenshot({ path: '.test/view' + width + '.png' })
  }
  await page.setViewportSize({ width: 1360, height: 840 })
  const phase = async (name) =>
    (await page.locator('.phase').getByText(name, { exact: true }).count()) ||
    (await page.waitForFunction((n) => document.querySelector('.phase')?.textContent === n, name, {
      timeout: 4000,
    }))
  await phase('Idle')
  await page.keyboard.press('Control+,')
  await page.getByText('Appearance', { exact: true }).click()
  await page.getByLabel('Layout', { exact: true }).selectOption('Portrait')
  await page.waitForSelector('.portrait')
  await page.getByLabel('Layout', { exact: true }).selectOption('Auto')
  await page.keyboard.press('Escape')
  await page.locator('#draft').pressSequentially('Test prompt', { delay: 2 })
  assert.equal(await page.locator('#draft').inputValue(), 'Test prompt')
  await page.locator('#draft').press('Enter')
  await page.waitForSelector('.running', { timeout: 3000 })
  await phase('Thinking')
  const emit = async (method, p) =>
    page.evaluate(
      ([method, p]) => window.incoming({ method, params: { threadId: 'test', turnId: 'turn', ...p } }),
      [method, p],
    )
  for (const [type, name] of [
    ['commandExecution', 'Executing'],
    ['fileChange', 'Editing'],
  ]) {
    await emit('item/started', { item: { type, id: type } })
    await phase(name)
    await emit('item/completed', { item: { type, id: type } })
  }
  await page.evaluate(() =>
    window.incoming({
      id: 9999,
      method: 'item/commandExecution/requestApproval',
      params: { turnId: 'turn', threadId: 'test', command: 'Write-Output test' },
    }),
  )
  await phase('Awaiting approval')
  await page.getByText('Decline', { exact: true }).click()
  await phase('Speaking')
  await page.getByTitle('Pause', { exact: true }).click()
  await phase('Thinking')
  await page.getByTitle('Resume', { exact: true }).click()
  await phase('Speaking')
  await page.getByTitle('Stop speech').click()
  await phase('Thinking')
  assert.deepEqual(await page.evaluate(() => window.sent.find((x) => x.id === 9999).result), {
    decision: 'decline',
  })
  await emit('item/started', { item: { id: 'stream', type: 'agentMessage', text: '' } })
  await emit('item/agentMessage/delta', { itemId: 'stream', delta: 'Not done' })
  await page.waitForTimeout(150)
  assert.equal(await page.evaluate(() => window.played.length), 1)
  await emit('item/completed', {
    item: { type: 'agentMessage', text: 'Now complete.', id: 'stream', phase: 'commentary' },
  })
  await phase('Speaking')
  await emit('item/completed', {
    item: { type: 'agentMessage', text: 'Now complete.', id: 'again', phase: 'commentary' },
  })
  await emit('item/completed', {
    item: { type: 'agentMessage', text: 'Outdated update.', id: 'old', phase: 'commentary' },
  })
  await emit('item/completed', {
    item: { type: 'agentMessage', text: 'Fresh update.', id: 'new', phase: 'commentary' },
  })
  await page.getByTitle('Skip', { exact: true }).click()
  await page.waitForTimeout(80)
  assert.deepEqual(await page.evaluate(() => window.played.slice(1)), ['Now complete.', 'Fresh update.'])
  await page.getByTitle('Stop speech').click()
  await page.evaluate(() => {
    const event = (method, p) =>
      window.incoming({ method, params: { threadId: 'test', turnId: 'turn', ...p } })
    for (let i = 0; i < 1000; i++)
      event('item/completed', {
        item: {
          type: 'commandExecution',
          command: 'npm test ' + i,
          id: String(i),
          aggregatedOutput: 'example',
          exitCode: 0,
        },
      })
    event('item/completed', {
      item: {
        type: 'agentMessage',
        phase: 'commentary',
        text: 'The build passed. I’m checking the layout now.',
        id: 'a',
      },
    })
    event('turn/completed', { turn: { status: 'completed', id: 'turn' } })
  })
  await page.waitForTimeout(650)
  await page.getByTitle('Stop speech').click()
  await phase('Completed')
  assert.ok((await page.locator('.event').count()) < 150)
  assert.match(await page.locator('.quote').innerText(), /build passed/)
  await page.screenshot({ path: '.test/chat.png' })
  await emit('turn/completed', { turn: { status: 'failed', id: 'turn' } })
  await phase('Error')
  await page.evaluate(() => window.incoming({ offline: 'Testing offline' }))
  await phase('Disconnected')
  assert.deepEqual(errors, [])
  console.log('Passed nine states, rapid typing, permissions, queue, virtualization and manual layout')
} finally {
  await browser.close()
}
