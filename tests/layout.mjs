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
    window.dictationCalls = []
    window.played = []
    window.sent = []
    let receive
    const incoming = (window.incoming = (data) => receive({ data }))
    const rpc = (m) =>
      ({
        'config/read': { config: { developer_instructions: 'Keep project guidance.' } },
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
        'project/list': {
          data: [
            { id: 'p1', name: 'Workspace', roots: [{ path: 'R:\\Tests' }] },
            { id: 'p2', name: 'Studio', roots: [{ path: 'R:\\Media' }] },
          ],
        },
        'thread/list': {
          data: [
            { id: 'first', name: 'Review a component', cwd: 'R:\\Tests', updatedAt: 1000 },
            {
              id: 'second',
              name: 'Render the timeline',
              cwd: 'R:\\Elsewhere',
              projectId: 'p2',
              updatedAt: 800,
            },
            { id: 'loose', name: 'Standalone chat', cwd: 'R:\\Loose', updatedAt: 500 },
          ],
        },
        'thread/resume': {
          thread: {
            id: 'first',
            name: 'Review a component',
            cwd: 'R:\\Tests',
            turns: [
              {
                id: '1',
                items: [{ type: 'agentMessage', text: 'Restored the conversation.', id: 'old1' }],
              },
            ],
          },
        },
        'account/rateLimits/read': {
          rateLimitsByLimitId: {
            codex: {
              primary: { windowDurationMins: 300, usedPercent: 20, resetsAt: 1900000000 },
              secondary: { windowDurationMins: 10080, usedPercent: 6, resetsAt: 1900000100 },
            },
          },
        },
        'thread/start': { thread: { id: 'test', cwd: 'R:\\Tests' } },
        'turn/start': { turn: { id: 'turn' } },
      })[m]
    Object.defineProperty(window.chrome, 'webview', {
      value: {
        postMessage: ({ rpc: r, op, host, data }) => {
          if (op === 'talk') {
            window.completeSpeech = (result, error) => {
              incoming({ voiceStage: 'Transcribing' })
              setTimeout(() => incoming({ id: host, result, error }), 80)
            }
            setTimeout(() => incoming({ voiceStage: 'Listening' }), 20)
            return
          }
          if (op === 'cancelTalk') window.completeSpeech('cancelled result')
          if (op === 'releaseTalk') window.completeSpeech('Build the project.')
          if (op === 'dictationKey' || op === 'dictate') {
            window.dictationCalls.push({ op, data, focused: document.activeElement.id })
            if (data === 'Ctrl+Alt+X') {
              setTimeout(() => incoming({ id: host, error: { message: 'Shortcut already in use' } }), 1)
              return
            }
          }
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
                        ? [{ name: 'Test voice', gender: 'Female', language: 'en-US' }]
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
  if (!(await page.locator('aside').count())) await page.keyboard.press('Control+b')
  await page.getByText('80% left', { exact: true }).waitFor()
  await page.getByText('94% left', { exact: true }).waitFor()
  await page.evaluate(() =>
    window.incoming({ method: 'configWarning', params: { summary: 'Ignored setting in config.toml' } }),
  )
  await page.evaluate(() =>
    window.incoming({ method: 'warning', params: { message: 'Ignored setting in config.toml' } }),
  )
  await page.getByTitle('Codex configuration notices').click()
  await page.getByText('Ignored setting in config.toml').waitFor()
  assert.equal(await page.evaluate(() => window.played.length), 0)
  await page.keyboard.press('Escape')
  await page.locator('.usageCard').click()
  await page.getByText('Usage limits', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.children').getByText('Render the timeline').waitFor()
  await page.getByTitle('Collapse Workspace').click()
  await page.getByTitle('Expand Workspace').click()
  await page.locator('.children').getByText('Review a component').click()
  await page.getByText('Restored the conversation.', { exact: true }).first().waitFor()
  await page.getByTitle('New chat in Workspace').click()
  await page.getByText('What’s next?').waitFor()
  console.log('Passed project matching, resume, configuration notices and account usage')
  await page.screenshot({ path: '.test/navigation.png' })
  const hold = page.getByRole('button', { name: 'Hold to speak and release to send' })
  const press = async () => {
    await page.evaluate(() => window.incoming({ dictate: true }))
    await phase('Listening')
  }
  const turns = () => page.evaluate(() => window.sent.filter((x) => x.method === 'turn/start'))
  await page.locator('#draft').fill('Keep this private draft')
  await press()
  await page.keyboard.press('Escape')
  await phase('Idle')
  await press()
  await page.evaluate(() => window.completeSpeech('  '))
  await phase('Idle')
  await press()
  await page.evaluate(() => window.completeSpeech('', { message: 'Speech unavailable' }))
  await phase('Idle')
  assert.equal((await turns()).length, 0)
  await press()
  await page.evaluate(() => window.incoming({ dictate: true }))
  assert.equal((await turns()).length, 0)
  await page.evaluate(() => window.completeSpeech('Run tests.'))
  await phase('Thinking')
  assert.deepEqual(
    (await turns()).map((t) => t.params.input),
    [[{ type: 'text', text: 'Run tests.' }]],
  )
  assert.equal(await page.locator('#draft').inputValue(), 'Keep this private draft')
  const finished = async () => {
    await page.evaluate(() =>
      window.incoming({
        method: 'turn/completed',
        params: { threadId: 'test', turn: { status: 'completed', id: 'turn' } },
      }),
    )
    await phase('Completed')
  }
  await finished()
  await hold.hover()
  await page.mouse.down()
  await phase('Listening')
  await page.screenshot({ path: '.test/listening.png' })
  assert.equal((await turns()).length, 1)
  await page.mouse.up()
  await phase('Thinking')
  assert.equal((await turns()).length, 2)
  assert.equal((await turns())[1].params.input[0].text, 'Build the project.')
  await finished()
  const instructions = await page.evaluate(() =>
    window.sent
      .filter((x) => ['thread/start', 'thread/resume'].includes(x.method))
      .map((t) => t.params.developerInstructions),
  )
  assert.equal(instructions.length, 2)
  assert.ok(instructions.every((i) => i.includes('E.L.Y') && i.includes('Keep project guidance.')))
  console.log('Passed push-to-talk, cancellation, errors, silence, draft isolation and identity')
  await page.evaluate(() => {
    window.sent = []
  })
  await page.getByTitle('New chat in Workspace').click()
  await phase('Idle')
  await page.keyboard.press('Control+,')
  const mic = page.getByRole('button', { name: 'Start voice typing' })
  const hotkey = page.getByLabel('Shortcut key')
  await hotkey.selectOption('X')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await page.getByText('Shortcut already in use').waitFor()
  await page.getByText('Global shortcut · Ctrl + Alt + Space').waitFor()
  await page.getByRole('button', { name: 'Disable', exact: true }).click()
  await page.getByText('Global shortcut off').waitFor()
  await page.getByLabel('Shortcut modifiers').selectOption('Ctrl+Shift')
  await hotkey.selectOption('F9')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await page.getByText('Global shortcut · Ctrl + Shift + F9').waitFor()
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.preferences).dictationKey),
    'Ctrl+Shift+F9',
  )
  await page.screenshot({ path: '.test/voice-settings.png' })
  await page.getByLabel('Voice input mode').selectOption('edit')
  await page.getByText('Appearance', { exact: true }).click()
  await page.getByLabel('Layout', { exact: true }).selectOption('Portrait')
  await page.waitForSelector('.portrait')
  await page.getByLabel('Layout', { exact: true }).selectOption('Auto')
  await page.keyboard.press('Escape')
  const draft = page.locator('#draft')
  await draft.fill('Keep this draft. ')
  await mic.click()
  await page.waitForFunction(() => window.dictationCalls.some((x) => x.op === 'dictate'))
  await page.keyboard.insertText('Dictated phrase')
  assert.equal(await draft.inputValue(), 'Keep this draft. Dictated phrase')
  await page.keyboard.press('Backspace')
  assert.equal(await draft.inputValue(), 'Keep this draft. Dictated phras')
  await page.keyboard.press('Control+,')
  await page.evaluate(() => window.incoming({ dictate: true }))
  await page.waitForFunction(() => window.dictationCalls.filter((x) => x.op === 'dictate').length === 2)
  assert.ok(
    await page.evaluate(() =>
      window.dictationCalls.filter((x) => x.op === 'dictate').every((x) => x.focused === 'draft'),
    ),
  )
  assert.ok(await page.evaluate(() => !window.sent.some((x) => x.method === 'turn/start')))
  await draft.fill('')
  console.log('Passed hotkey change, conflict, disable, focus and editable dictation without sending')
  await page.locator('#draft').pressSequentially('Test prompt', { delay: 2 })
  assert.equal(await page.locator('#draft').inputValue(), 'Test prompt')
  await page.locator('#draft').press('Enter')
  await page.waitForSelector('.running', { timeout: 3000 })
  await phase('Thinking')
  assert.equal(
    await page.evaluate(() => window.sent.find((x) => x.method === 'thread/start').params.projectId),
    'p1',
  )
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
