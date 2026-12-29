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
    const rpc = (m, params) =>
      ({
        initialize: { codexHome: 'R:/Tests' },
        'fs/readFile': { dataBase64: window.png },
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
                items: [
                  {
                    type: 'agentMessage',
                    text: 'Restored the conversation.\n\n[Visit example](https://example.org) [Unsafe](javascript:alert) [Report](file:///R:/My%20Docs/index.html) [Draft](out/draft.pdf)',
                    id: 'old1',
                  },
                ],
              },
            ],
          },
        },
        'thread/turns/list':
          m === 'thread/turns/list' && params?.itemsView === 'full'
            ? { data: rpc('thread/resume').thread.turns.slice().reverse(), nextCursor: 'next' }
            : { data: [{ id: window.lastTurn || 'turn', status: 'failed' }] },
        'account/rateLimits/read': {
          rateLimitsByLimitId: {
            codex: {
              primary: window.limit || {
                windowDurationMins: 300,
                usedPercent: 20,
                resetsAt: 1900000000,
              },
              secondary: { windowDurationMins: 10080, usedPercent: 6, resetsAt: 1900000100 },
            },
          },
        },
        'thread/start': { thread: { id: 'test', cwd: 'R:\\Tests' } },
        'turn/settings/update': { status: 'applied' },
        'turn/start': { turn: { id: 'turn' } },
      })[m]
    Object.defineProperty(window.chrome, 'webview', {
      value: {
        postMessage: ({ rpc: r, op, host, data }) => {
          if (op === 'notify') {
            ;(window.taskAlerts ??= []).push(data)
            setTimeout(() => incoming({ id: host, result: true }), 1)
            return
          }
          if (op === 'metrics') {
            setTimeout(
              () =>
                incoming({
                  id: host,
                  result: {
                    cpu: 18,
                    gpu: 12,
                    ram: 42,
                    drives: [{ name: 'C:', free: 70000000000, total: 200000000000 }],
                  },
                }),
              1,
            )
            return
          }
          if (op === 'notebook' || op === 'reminders') {
            const result =
              op === 'reminders'
                ? data
                  ? [data]
                  : []
                : data.file
                  ? {
                      text:
                        data.file === 'Board.canvas'
                          ? '{"nodes":[],"edges":[]}'
                          : data.file === 'Example.md'
                            ? '### Example\n[[Next]]'
                            : 'Next note',
                      hash: 'hash',
                    }
                  : { title: 'Vault', files: ['Example.md', 'Folder/Next.md', 'Board.canvas'] }
            setTimeout(() => incoming({ id: host, result }), 1)
            return
          }
          if (op === 'translateVoice') {
            setTimeout(
              () =>
                incoming({
                  id: host,
                  result: window.badTranslation ? 'ABC' : '日本語のセリフです。',
                }),
              1,
            )
            return
          }
          if (op === 'rewrite') window.rewriteRequest = data
          if (op === 'dialogueStatus' || op === 'rewrite') {
            const line =
              op === 'dialogueStatus'
                ? data
                  ? 'Ready'
                  : 'Off'
                : data.text.startsWith('The build passed.')
                  ? 'Case update. ' + data.text
                  : data.text.includes('hmph')
                    ? data.text.replace('I will test', 'I will carefully test')
                    : data.text
            setTimeout(() => incoming({ id: host, result: line }), 1)
            return
          }
          if (op === 'openBrowser') window.browserLaunched = true
          if (op === 'chatLocal') {
            window.localRequest = data
            setTimeout(() => incoming({ id: host, result: window.longReply || 'Local reply!' }), 1)
            return
          }
          if (op === 'clipboardFiles') {
            if (window.clipboardFailure) {
              setTimeout(() => incoming({ id: host, error: { message: 'Error' } }), 1)
              return
            }
            setTimeout(() => incoming({ id: host, result: window.copiedPaths || [] }), 1)
            return
          }
          if (op === 'openLink') window.opened = data
          if (op === 'openLocalFile') window.openedFile = data
          if (op === 'copy') window.copied = data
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
          if (op === 'dictationKey' || op === 'dictate' || op === 'openSpeechSettings') {
            window.dictationCalls.push({ op, data, focused: document.activeElement.id })
            if (data === 'Ctrl+Alt+X') {
              setTimeout(
                () => incoming({ id: host, error: { message: 'Shortcut already in use' } }),
                1,
              )
              return
            }
          }
          if (op === 'speak') {
            window.lastVoice = data
            window.played.push(data.text)
            if (window.longReply) setTimeout(() => incoming({ id: host, result: 'dummy' }), 5)
            return
          }
          if (r) window.sent.push(r)
          if (r?.method === 'thread/list' && !window.retried) {
            window.retried = true
            setTimeout(() => incoming({ id: r.id, error: { message: 'thread/list timed out' } }), 5)
            return
          }
          if (r?.method === 'thread/list' && (r.params.searchTerm || r.params.archived)) {
            const item = window.sample
            const data =
              item &&
              !!item.archived === !!r.params.archived &&
              item.name.includes(r.params.searchTerm || '')
                ? [item]
                : []
            setTimeout(() => incoming({ id: r.id, result: { data } }), 5)
            return
          }
          if (r?.params?.threadId === 'sample') {
            if (r.method === 'thread/name/set') window.sample.name = r.params.name
            else if (r.method === 'thread/delete') window.sample = null
            else if (['thread/archive', 'thread/unarchive'].includes(r.method))
              window.sample.archived = r.method === 'thread/archive'
            else throw Error(r.method)
            setTimeout(() => incoming({ id: r.id, result: {} }), 5)
            return
          }
          if (r?.method === 'thread/resume') {
            setTimeout(
              () =>
                incoming({
                  id: r.id,
                  result: { thread: { ...rpc('thread/resume').thread, turns: [] } },
                }),
              650,
            )
            return
          }
          if (r?.method === 'turn/steer' && window.rejectSteer) {
            window.rejectSteer = false
            setTimeout(() => incoming({ id: r.id, error: { message: 'Steer rejected' } }), 10)
            return
          }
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
          if (r?.id) setTimeout(() => incoming({ id: r.id, result: rpc(r.method, r.params) }), 1)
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
    assert.ok(
      await page.locator('.face > canvas').evaluate((canvas) => {
        const pixels = canvas
          .getContext('2d')
          .getImageData(canvas.width / 2 - 5, canvas.height / 2 - 5, 10, 10).data
        return pixels.some((v, i) => i % 4 === 3 && v > 128)
      }),
      'Avatar face must be visible',
    )
    console.log(width, height, stats)
    assert.deepEqual(stats, [width <= height, true, true, true, true, true])
    if ([1360, 1080, 480].includes(width))
      await page.screenshot({ path: '.test/view' + width + '.png' })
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
    window.incoming({
      method: 'configWarning',
      params: { summary: 'Ignored setting in config.toml' },
    }),
  )
  await page.evaluate(() =>
    window.incoming({ method: 'warning', params: { message: 'Ignored setting in config.toml' } }),
  )
  await page.getByTitle('Codex configuration notices').click()
  await page.getByText('Ignored setting in config.toml').waitFor()
  assert.equal(await page.evaluate(() => window.played.length), 0)
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('aside .usageCard').count(), 0)
  await page.locator('.companion > .usageCard').click()
  await page.getByText('Usage limits', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.children').getByText('Render the timeline').waitFor()
  async function exerciseLibrary(label) {
    const button = (name) => page.getByRole('button', { name, exact: true })
    const action = (name) => button('Actions for ' + name).click()
    await action(label)
    await button('Rename').click()
    await page.getByLabel('Conversation title', { exact: true }).fill('Sample renamed')
    await button('Save').click()
    await action('Sample renamed')
    await button('Archive').click()
    await button('Archived').click()
    await action('Sample renamed')
    await button('Restore').click()
    await button('Active').click()
    await action('Sample renamed')
    await button('Delete').click()
    await page.locator('.conversationActions').getByText('Cancel').click()
    await action('Sample renamed')
    await button('Delete').click()
    await button('Delete permanently').click()
    await button('Actions for Sample renamed').waitFor({ state: 'detached' })
  }
  await page.evaluate(() => (window.sample = { id: 'sample', name: 'Sample work' }))
  const search = page.getByLabel('Search conversations', { exact: true })
  await search.fill('Sample')
  await exerciseLibrary('Sample work')
  assert.equal(await page.evaluate(() => window.sample), null)
  await search.fill('')
  await page.getByTitle('Collapse Workspace').click()
  await page.getByTitle('Expand Workspace').click()
  await page.locator('.children').getByText('Review a component').click()
  await page.locator('.threadPreview').filter({ hasText: 'Restored the conversation.' }).waitFor()
  assert.equal(await page.locator('.composer textarea').isEditable(), false)
  assert.deepEqual(
    await page.evaluate(() =>
      window.sent
        .filter((r) => r.method === 'thread/list')
        .slice(0, 2)
        .map((r) => r.params.limit),
    ),
    [10, 5],
  )
  await page.getByText('Restored the conversation.', { exact: true }).first().waitFor()
  await page.getByRole('link', { name: 'Visit example' }).first().click()
  assert.equal(
    await page.evaluate(() =>
      window.sent
        .filter((r) => r.method === 'thread/list')
        .every((r) => r.params.useStateDbOnly && r.params.limit <= 10),
    ),
    true,
  )
  assert.equal(
    await page.evaluate(
      () => window.sent.find((r) => r.method === 'thread/resume').params.excludeTurns,
    ),
    true,
  )
  assert.equal(
    await page.evaluate(
      () => window.sent.find((r) => r.method === 'thread/turns/list').params.limit,
    ),
    2,
  )
  await page.getByText('Load earlier turns').waitFor()
  assert.equal(await page.evaluate(() => window.opened), 'https://example.org')
  assert.equal(await page.getByRole('link', { name: 'Unsafe' }).count(), 0)
  const report = page.getByRole('link', { name: 'Report', exact: true }).first()
  await report.click()
  assert.equal(await page.evaluate(() => window.openedFile), 'R:\\My Docs\\index.html')
  await report.locator('..').getByTitle('Copy').click()
  assert.equal(await page.evaluate(() => window.copied), 'R:\\My Docs\\index.html')
  await page.getByRole('link', { name: 'Draft', exact: true }).first().click()
  assert.equal(await page.evaluate(() => window.openedFile), 'R:\\Tests\\out\\draft.pdf')
  await page.evaluate(() => window.incoming({
    id: 8001, method: 'item/tool/requestUserInput',
    params: {
      threadId: 'first', turnId: 't', itemId: 'ask', isBlocking: true,
      questions: [
        { id: 'format', header: 'Format', question: 'Which format?', options: [
          { label: 'HTML', description: 'Open in a browser' },
          { label: 'PDF', description: 'Ready to print' },
        ] },
        { id: 'name', header: 'Name', question: 'Which name?', options: null },
      ],
    },
  }))
  const form = page.getByRole('form', { name: 'Questions from Codex' })
  await form.getByRole('button', { name: /HTML/ }).click()
  assert.equal(await form.getByLabel('Which format?').inputValue(), 'HTML')
  assert.ok(await form.getByText('Submit').isDisabled())
  await form.getByLabel('Which format?').fill('Markdown')
  await form.getByLabel('Which name?').fill('Preview')
  await form.getByText('Submit').click()
  assert.deepEqual(await page.evaluate(() => window.sent.find(r => r.id === 8001)?.result), {
    answers: { format: { answers: ['Markdown'] }, name: { answers: ['Preview'] } },
  })
  console.log('Passed local file links, copy and structured questions')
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
  const settingsButton = page.getByRole('button', { name: 'Open Speech settings' })
  assert.equal(await settingsButton.count(), 0)
  await press()
  await page.evaluate(() => window.completeSpeech('', { message: 'Nothing sent (0x80045509).' }))
  await phase('Idle')
  await settingsButton.click()
  assert.equal(await page.evaluate(() => window.dictationCalls.at(-1).op), 'openSpeechSettings')
  assert.equal(await page.locator('#draft').inputValue(), 'Keep this private draft')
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
  await press()
  await page.evaluate(() => window.completeSpeech('Check the output.'))
  await page.waitForFunction(() =>
    window.sent.some(
      (x) => x.method === 'turn/steer' && x.params.input[0].text === 'Check the output.',
    ),
  )
  await phase('Thinking')
  assert.equal(await page.locator('#draft').inputValue(), 'Keep this private draft')
  assert.equal((await turns()).length, 1)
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
  const sounds = page.getByLabel('Sound effects', { exact: true })
  const thinking = page.getByRole('checkbox', {name:'Thinking', exact:true})
  await thinking.click()
  await page.getByTitle('Preview Thinking').and(page.locator(':disabled')).waitFor()
  assert.ok(await page.getByTitle('Preview Completed').isEnabled())
  await page.evaluate(() => {
    window.pings = 0
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      window.pings++
      return start.apply(this, args)
    }
  })
  await page.getByRole('button', { name: 'Completed', exact: true }).click()
  await page.waitForFunction(() => window.pings === 2)
  const muteEffects = page.getByLabel('Mute speech and sound effects')
  const sample = page.getByRole('button', { name: 'Completed', exact: true })
  await muteEffects.click()
  await sample.and(page.locator(':disabled')).waitFor()
  assert.ok(await sample.isDisabled())
  assert.ok(!(await thinking.isChecked()))
  await page
    .locator('.settings button:enabled')
    .first()
    .evaluate((el) => el.dispatchEvent(new MouseEvent('click', { bubbles: false })))
  assert.equal(await page.evaluate(() => window.pings), 2)
  await muteEffects.click()
  await page.locator('.effectSamples button:enabled').first().waitFor()
  assert.ok(await sounds.isChecked())
  await sample.click()
  await page.waitForFunction(() => window.pings === 4)
  await sounds.click()
  await page.locator('.effectSamples').waitFor({ state: 'hidden' })
  const engine = page.getByLabel('Engine', { exact: true })
  await engine.selectOption('Kokoro')
  await page.locator('option[value=ely_rin]').waitFor({ state: 'attached' })
  assert.equal(await page.getByLabel('Voice', { exact: true }).locator('option').count(), 21)
  const lang = page.getByLabel('Audio language', { exact: true })
  await lang.selectOption('Japanese')
  await page.locator('option[value=jf_hikari]').waitFor({ state: 'attached' })
  const jpVoice = page.getByLabel('Voice', { exact: true })
  assert.equal(await jpVoice.locator('option').count(), 8)
  await page.evaluate(() => {
    window.origPlay = HTMLMediaElement.prototype.play
    window.auditions = []
    HTMLMediaElement.prototype.play = function () {
      if (this.src.startsWith('data:audio/mpeg'))
        this.addEventListener('playing', () => window.auditions.push(this.duration), { once: true })
      return window.origPlay.call(this)
    }
  })
  const filter = page.getByLabel('Voice filter', { exact: true })
  assert.equal(await filter.inputValue(), 'Off')
  await filter.selectOption('Robot')
  const beforeRobot = await page.evaluate(() => window.pings)
  await jpVoice.selectOption('jf_hikari')
  await page.waitForFunction(() => window.auditions[0] > 0)
  assert.equal(await page.evaluate(() => window.pings), beforeRobot + 1)
  for (const effect of ['Radio', 'Warm', 'Hologram']) await filter.selectOption(effect)
  assert.equal(await page.evaluate(() => window.pings), beforeRobot + 2)
  await filter.selectOption('Off')
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await page.waitForFunction(() => window.auditions[1] > 0)
  await page.evaluate(() => (HTMLMediaElement.prototype.play = window.origPlay))
  await lang.selectOption('English')
  await page.locator('option[value=ely_rin]').waitFor({ state: 'attached' })
  await jpVoice.selectOption('ely_rin')
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await page.waitForFunction(() => window.lastVoice?.kokoro === 'ely_rin')
  await page.getByLabel('Voice', { exact: true }).selectOption('bf_emma')
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await page.waitForFunction(() => window.lastVoice?.kokoro === 'bf_emma')
  assert.equal(
    await page.evaluate(() => window.lastVoice.text),
    'Hello, I’m Ellie. I’m ready to help with your project.',
  )
  await engine.selectOption('Windows')
  await page.evaluate(() => {
    window.played = []
  })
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
  await page.getByRole('button', { name: 'Personality', exact: true }).click()
  await page.getByLabel('Personality', { exact: true }).selectOption('Analyst')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Customize character' }).click()
  await page.getByText('Character studio').waitFor()
  assert.equal(await page.getByLabel('Trim', { exact: true }).inputValue(), 'Mint')
  assert.equal(await page.getByLabel('Hair', { exact: true }).locator('option').count(), 12)
  assert.equal(await page.getByLabel('Clothing', { exact: true }).locator('option').count(), 6)
  await page.getByRole('button', { name: 'Personality', exact: true }).click()
  await page.getByText(/A cool, deadpan anime detective/).waitFor({ state: 'attached' })
  const studio = page.getByRole('dialog')
  assert.equal(await studio.getByText('Adjust nose').count(), 0)
  await studio.getByRole('button', { name: 'HUD', exact: true }).click()
  await studio.getByLabel('Floating HUD').selectOption('Orbit')
  await page.locator('.companion .orbitHud').waitFor({ state: 'attached' })
  await studio.locator('.monitors .Storage').waitFor()
  await studio.getByLabel('System panels').click()
  await studio.locator('.flairs .east').waitFor()
  await studio.locator('.face[data-look="west"]').waitFor({ timeout: 10000 })
  await studio.locator('.face[data-look="east"]').waitFor({ timeout: 10000 })
  assert.ok(
    await studio.locator('.face').evaluate((el) => {
      const box = el.getBoundingClientRect(),
        clear = Math.min(box.width, box.height) * 0.24,
        center = box.left + box.width / 2
      return (
        el.querySelector('.west').getBoundingClientRect().right <= center - clear &&
        el.querySelector('.east').getBoundingClientRect().left >= center + clear
      )
    }),
  )
  await studio.getByLabel('System panels').click()
  await studio.locator('.avatarPreview').screenshot({ path: '.test/hud.png' })
  await studio.getByRole('button', { name: 'Appearance', exact: true }).click()
  const nameField = studio.getByLabel('Display name')
  assert.equal(await nameField.inputValue(), 'Anon')
  await nameField.fill('Yuna')
  await studio.getByLabel('Nickname').fill('Yu')
  await studio.getByRole('button', { name: 'Personality', exact: true }).click()
  const exaggeration = studio.getByLabel('Exaggeration', { exact: true })
  assert.equal(await exaggeration.inputValue(), '1')
  await exaggeration.fill('3')
  await page.screenshot({ path: '.test/studio.png' })
  await studio.getByRole('button', { name: 'Appearance', exact: true }).click()
  const render = studio.getByLabel('Renderer', { exact: true })
  const styles = await render.locator('option').evaluateAll((list) => list.map((o) => o.value))
  const costs = await render
    .locator('option')
    .evaluateAll((list) =>
      list.map((o) => ['Low', 'Medium', 'High'].indexOf(o.text.split(' · ')[1])),
    )
  assert.equal(styles.length, 12)
  const jaw = studio.getByLabel('Jaw width value', { exact: true })
  const initialJaw = await jaw.inputValue()
  await jaw.fill('73')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.preferences).faceShape.jawWidth), 73)
  await jaw.fill(initialJaw)
  const bodyType=studio.getByLabel('Body type',{exact:true})
  await bodyType.selectOption('Chibi')
  await page.waitForFunction(()=>JSON.parse(localStorage.preferences).bodyType==='Chibi')
  await bodyType.selectOption('Classic')
  assert.equal(costs.includes(-1), false)
  assert.deepEqual(costs, [...costs].sort())
  const nose = studio.getByLabel('Nose', { exact: true })
  assert.equal(await nose.inputValue(), 'Minimal')
  assert.equal(await nose.locator('option').count(), 10)
  for (const [i, style] of styles.entries()) {
    await render.selectOption(style)
    await nose.selectOption({ index: i % 10 })
    await page.locator('.avatarPreview canvas[data-renderer="' + style + '"]').waitFor()
    await page.waitForTimeout(100)
    await page.locator('.avatarPreview').screenshot({ path: '.test/render-' + style + '.png' })
  }
  await render.selectOption('Monochrome Anime')
  await nose.selectOption('Minimal')
  assert.equal(await page.getByLabel('Face shape',{exact:true}).locator('input[type=range]').count(),6)
  for(const outfit of ['Ribbon blazer','Cloud hoodie','Ribbed pullover','Haori','Flight suit','Celestial']){
    await page.getByLabel('Clothing',{exact:true}).selectOption(outfit)
    await page.waitForTimeout(95)
    await page.locator('.avatarPreview').screenshot({path:'.test/face-'+outfit+'.png'})
  }
  await page.getByLabel('Hair', { exact: true }).selectOption('Long waves')
  await page.getByLabel('Clothing').selectOption('Cloud hoodie')
  await page.waitForTimeout(250)
  await page.locator('.avatarPreview').screenshot({ path: '.test/hood.png' })
  await page.getByLabel('Renderer', { exact: true }).selectOption('ASCII')
  await page.getByLabel('Renderer', { exact: true }).selectOption('Vector')
  await page.getByLabel('Layout', { exact: true }).selectOption('Portrait')
  await page.waitForSelector('.portrait')
  assert.equal(await page.locator('.companion > .usageCard').count(), 1)
  assert.equal(await page.locator('aside .usageCard').count(), 0)
  const preview = page.locator('.avatarPreview .face > canvas')
  await preview.waitFor()
  for (const [name, values] of Object.entries({
    Hair: ['Bob', 'Long waves', 'Pinned bun'],
    Glasses: ['Square', 'Cat-eye', 'None', 'Round'],
    'Hair clip': ['Bunny', 'Cross', 'None', 'Star'],
    Charm: ['Moon', 'Heart', 'None', 'Star'],
    Trim: ['Mint', 'Lilac', 'Honey', 'Monochrome', 'Sakura'],
    Clothing: ['Celestial', 'Haori', 'Cloud hoodie', 'Flight suit', 'Ribbon blazer'],
    Earrings: ['Hoops', 'None', 'Drops'],
  })) {
    for (const value of values) await page.getByLabel(name, { exact: true }).selectOption(value)
  }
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
  await page.waitForFunction(
    () => window.dictationCalls.filter((x) => x.op === 'dictate').length === 2,
  )
  assert.ok(
    await page.evaluate(() =>
      window.dictationCalls.filter((x) => x.op === 'dictate').every((x) => x.focused === 'draft'),
    ),
  )
  assert.ok(await page.evaluate(() => !window.sent.some((x) => x.method === 'turn/start')))
  await draft.fill('')
  console.log(
    'Passed hotkey change, conflict, disable, focus and editable dictation without sending',
  )
  const paste = async (image) =>
    draft.evaluate(async (el, image) => {
      const dt = new DataTransfer()
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 8
      const png = await new Promise((resolve) => canvas.toBlob(resolve))
      dt.items.add(
        new File([png], image ? 'clip.png' : 'notes.txt', {
          type: image ? 'image/png' : 'text/plain',
        }),
      )
      el.dispatchEvent(
        new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }),
      )
      return canvas.toDataURL()
    }, image)
  await page.evaluate(
    () => (window.copiedPaths = ['R:/Tests/notes.txt', 'R:/Tests/doc.pdf', 'R:/Tests/photo.jpg']),
  )
  await paste(false)
  await page.getByTitle('R:/Tests/notes.txt').click()
  await page.getByTitle('R:/Tests/doc.pdf').click()
  await page.getByTitle('R:/Tests/photo.jpg').click()
  await page.evaluate(() => (window.copiedPaths = []))
  const auto = page.getByRole('switch', { name: 'Auto-allow' })
  assert.equal(await auto.getAttribute('aria-checked'), 'false')
  await auto.click()
  await page.evaluate(() => (window.clipboardFailure = true))
  await paste(false)
  await page
    .getByText(/Paste failed/)
    .first()
    .waitFor({ timeout: 3000 })
  const png = await paste(true)
  await page.evaluate(() => (window.clipboardFailure = false))
  await page.getByAltText('Pasted image').evaluate((img) => img.decode())
  await page.locator('#draft').pressSequentially('Test prompt', { delay: 2 })
  assert.equal(await page.locator('#draft').inputValue(), 'Test prompt')
  await page.locator('#draft').press('Enter')
  await page.waitForSelector('.running', { timeout: 3000 })
  await phase('Thinking')
  assert.equal(
    await page.evaluate(
      () => window.sent.find((x) => x.method === 'thread/start').params.projectId,
    ),
    'p1',
  )
  assert.doesNotMatch(
    await page.evaluate(
      () => window.sent.find((x) => x.method === 'thread/start').params.developerInstructions,
    ),
    /Separate facts/,
  )
  assert.deepEqual((await turns()).at(-1).params.input.at(-1), {
    type: 'image',
    url: png,
  })
  assert.equal((await turns()).at(-1).params.approvalsReviewer, 'auto_review')
  assert.ok(await auto.isEnabled())
  for (const reviewer of ['user', 'auto_review']) {
    await auto.click()
    await page.waitForFunction(
      (v) =>
        window.sent.findLast((x) => x.method === 'turn/settings/update')?.params
          .approvalsReviewer === v,
      reviewer,
    )
    assert.deepEqual(
      await page.evaluate(
        () => window.sent.findLast((x) => x.method === 'turn/settings/update').params,
      ),
      { threadId: 'test', turnId: 'turn', approvalsReviewer: reviewer },
    )
  }
  await page.evaluate(() => (window.rejectSteer = true))
  await paste(true)
  await page.getByAltText('Pasted image').waitFor()
  await draft.fill('Try again')
  await page.getByTitle('Steer current task').click()
  await page.getByText('Steer rejected').waitFor()
  assert.equal(await draft.inputValue(), 'Try again')
  await phase('Thinking')
  await page.evaluate(() =>
    window.incoming({
      method: 'item/completed',
      params: {
        threadId: 'test',
        turnId: 'turn',
        item: {
          type: 'agentMessage',
          text: 'I am working on the earlier request.',
          id: 'presteer',
          phase: 'commentary',
        },
      },
    }),
  )
  await phase('Speaking')
  await draft.fill('Use the updated file')
  await draft.press('Enter')
  await page.waitForFunction(
    () => window.sent.filter((x) => x.method === 'turn/steer').length === 2,
  )
  assert.deepEqual(
    await page.evaluate(() => window.sent.findLast((x) => x.method === 'turn/steer').params),
    {
      threadId: 'test',
      expectedTurnId: 'turn',
      input: [
        { type: 'text', text: 'Use the updated file' },
        { type: 'image', url: png },
      ],
    },
  )
  await page.getByTitle('Interrupt Codex').waitFor()
  const emit = async (method, p) =>
    page.evaluate(
      ([method, p]) =>
        window.incoming({ method, params: { threadId: 'test', turnId: 'turn', ...p } }),
      [method, p],
    )
  await phase('Thinking')
  await emit('item/completed', {
    item: {
      type: 'agentMessage',
      id: 'poststeer',
      text: 'I will test “hmph” with the active speaker.',
      phase: 'commentary',
    },
  })
  await page.waitForFunction(() => window.played.at(-1)?.includes('humph'))
  await page.locator('.quote').filter({ hasText: 'hmph' }).waitFor()
  assert.match(await page.locator('.quote').innerText(), /hmph/)
  assert.notEqual(
    await page.locator('.quote').innerText(),
    'I will test “hmph” with the active speaker.',
  )
  assert.match(await page.evaluate(() => window.rewriteRequest.context), /Exaggeration 3/)
  await emit('item/started', { item: { id: 'overlap', type: 'commandExecution' } })
  await phase('Speaking')
  await page.locator('.companion .rain > div').first().waitFor()
  assert.equal(
    await page
      .locator('.companion .rain > div')
      .first()
      .evaluate((el) => getComputedStyle(el).animationIterationCount),
    '1',
  )
  await page.locator('.companion .face[data-look]').waitFor()
  await page.screenshot({ path: '.test/paired.png' })
  await emit('item/completed', { item: { id: 'overlap', type: 'commandExecution' } })
  await page.getByTitle('Stop speech').click()
  assert.ok(await page.locator('.companion .rain > div').count())
  const drops = page.locator('.companion .rain > div')
  await drops.nth(1).waitFor()
  const starts = await drops.evaluateAll(nodes => nodes.map(n => n.getAnimations()[0].startTime))
  assert.ok(starts[1] - starts[0] > 2000, 'Waterfall blocks should enter separately')

  const sampleImage = await page.evaluate(
    () => (window.png = document.createElement('canvas').toDataURL().split(',')[1]),
  )
  for (const [id, data] of [
    ['inline', { result: sampleImage }],
    ['saved', { savedPath: 'R:/Tests/generated_images/thread/test.png' }],
  ]) {
    await emit('item/completed', {
      item: { type: 'imageGeneration', id, status: 'completed', ...data },
    })
    const thumb = page.locator('.generated .thumbnail').last()
    await page.waitForFunction(
      (n) =>
        [...document.querySelectorAll('.thumbnail img')].filter((x) => x.naturalWidth).length === n,
      id === 'inline' ? 1 : 2,
    )
    await page.locator('.Image img').waitFor({ state: 'attached' })
    await thumb.click()
    await page.locator('.imageViewer[open] img').click()
    assert.equal(await page.locator('.imageViewer[open] img.zoom').count(), 1)
    await page.keyboard.press('Escape')
    await page.locator('.imageViewer[open]').waitFor({ state: 'hidden' })
  }
  await page.evaluate(() => (window.played = []))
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
      params: { turnId: 'turn', threadId: 'test', command: 'Write-Output test'.repeat(600) },
    }),
  )
  await phase('Awaiting approval')
  assert.ok(
    await page.locator('.approvalDetails').evaluate((el) => el.scrollHeight > el.clientHeight),
  )
  assert.ok(
    await page.getByText('Allow once', { exact: true }).evaluate((el) => {
      const rect = el.getBoundingClientRect()
      return (
        rect.top >= document.querySelector('.approvalDetails').getBoundingClientRect().bottom &&
        rect.bottom <= innerHeight
      )
    }),
  )
  await page.setViewportSize({ width: 420, height: 520 })
  await page.waitForSelector('.portrait')
  await page.waitForTimeout(200)
  assert.ok(
    await page.getByText('Allow once', { exact: true }).evaluate((el) => {
      const rect = el.getBoundingClientRect()
      return rect.top > 0 && rect.bottom <= innerHeight && rect.right <= innerWidth
    }),
  )
  await page.setViewportSize({ width: 1360, height: 840 })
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
    item: { type: 'agentMessage', text: 'I’m E.L.Y.', id: 'stream', phase: 'commentary' },
  })
  await phase('Speaking')
  await emit('item/completed', {
    item: { type: 'agentMessage', text: 'I’m E.L.Y.', id: 'again', phase: 'commentary' },
  })
  await emit('item/completed', {
    item: { type: 'agentMessage', text: 'Outdated update.', id: 'old', phase: 'commentary' },
  })
  await emit('item/completed', {
    item: { type: 'agentMessage', text: 'Fresh update.', id: 'new', phase: 'commentary' },
  })
  await page.getByTitle('Skip', { exact: true }).click()
  await page.waitForTimeout(80)
  const spokenUpdates = await page.evaluate(() => window.played.slice(1))
  assert.equal(spokenUpdates.length, 2)
  assert.equal(spokenUpdates[0], 'I’m Ellie.')
  assert.match(spokenUpdates[1], /Fresh update\.$/)
  assert.doesNotMatch(spokenUpdates[1], /Outdated/)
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
    document.hasFocus = () => false
    event('turn/completed', { turn: { status: 'completed', id: 'turn' } })
    delete document.hasFocus
  })
  assert.equal(await page.evaluate(() => window.taskAlerts.at(-1)), 'A task finished.')
  await page.waitForTimeout(650)
  const latestButton = page.getByTitle('Latest', { exact: true })
  if (await latestButton.isVisible()) await latestButton.click()
  await page.locator('.agent').filter({ hasText: 'The build passed' }).waitFor()
  await page.getByTitle('Stop speech').click()
  await phase('Completed')
  assert.ok((await page.locator('.event').count()) < 150)
  const eventRow = page.locator('.event').last()
  assert.equal(await eventRow.locator('pre').count(), 0)
  await eventRow.locator('summary').click()
  await eventRow.locator('pre').first().waitFor()
  await eventRow.locator('summary').click()
  await eventRow.locator('pre').first().waitFor({ state: 'detached' })
  assert.match(await page.locator('.quote').innerText(), /build passed/)
  assert.doesNotMatch(await page.locator('.agent').last().innerText(), /Case update/)
  assert.match(await page.locator('.agent').last().innerText(), /The build passed/)
  await emit('guardianWarning', {
    message: 'Automatic approval review approved (risk: medium, authorization: high)',
    turnId: 'turn',
  })
  await page.waitForTimeout(150)
  assert.match(await page.locator('.quote').innerText(), /Case update/)
  assert.equal(await page.locator('.agent [title="Show original reply"]').count(), 0)
  await page.getByTitle('Show original', { exact: true }).click()
  assert.doesNotMatch(await page.locator('.quote').innerText(), /Case update/)
  await page.getByTitle('Show personality', { exact: true }).click()
  assert.match(await page.locator('.quote').innerText(), /Case update/)
  await page.getByTitle('Dialogue log').click()
  await page.getByLabel('Search dialogue').fill('Case update')
  assert.match(await page.locator('.logLines article').first().innerText(), /Case update/)
  assert.match(await page.evaluate(() => window.played.at(-1)), /Case update/)
  await page.locator('.logLines article').first().waitFor()
  await page.screenshot({ path: '.test/log.png' })
  await page.keyboard.press('Escape')
  const toggle = page.getByRole('switch', { name: 'Personality translation' })
  await toggle.click()
  await page.locator('.personalitySwitch[aria-checked=false]').waitFor()
  assert.equal(await toggle.getAttribute('aria-checked'), 'false')
  assert.doesNotMatch(await page.locator('.quote').innerText(), /Case update/)
  await toggle.click()
  await page.screenshot({ path: '.test/chat.png' })
  await auto.click()
  await draft.fill('Ask me again')
  await draft.press('Enter')
  await page.waitForSelector('.running')
  assert.equal((await turns()).at(-1).params.approvalsReviewer, 'user')
  await emit('turn/completed', { turn: { status: 'failed', id: 'turn' } })
  await phase('Error')
  assert.equal(await page.locator('.resetNotice').count(), 0)
  const exhausted = async () => {
    await page.evaluate(() => {
      window.limit = { usedPercent: 100, resetsAt: Date.now() / 1000 + 1, windowDurationMins: 300 }
    })
    await emit('turn/started', { turn: { id: 'turn' } })
    await emit('turn/completed', {
      turn: {
        status: 'failed',
        id: 'turn',
        error: { codexErrorInfo: 'usageLimitExceeded', message: 'Usage limit reached' },
      },
    })
    await page
      .locator('.resetNotice')
      .getByText(/Resume in/)
      .waitFor()
  }
  const before = (await turns()).length
  await exhausted()
  await page.getByText('Cancel resume', { exact: true }).click()
  await page.locator('.resetNotice').waitFor({ state: 'hidden' })
  await draft.fill('Keep this private draft')
  await exhausted()
  await page.screenshot({ path: '.test/reset.png' })
  await page.evaluate(() => (window.limit = null))
  await page.waitForFunction(
    (n) => window.sent.filter((x) => x.method === 'turn/start').length === n + 1,
    before,
    { timeout: 7000 },
  )
  const continued = (await turns()).at(-1).params
  assert.equal(continued.threadId, 'test')
  assert.match(continued.input[0].text, /Continue the task interrupted/)
  assert.equal(await draft.inputValue(), 'Keep this private draft')
  await emit('turn/completed', { turn: { id: 'turn', status: 'completed' } })
  await exhausted()
  await page.evaluate(() => {
    window.limit = null
    window.lastTurn = 'new-work'
  })
  await page.locator('.resetNotice').waitFor({ state: 'hidden', timeout: 7000 })
  assert.equal((await turns()).length, before + 1)
  console.log('Passed cancellation, reset, draft isolation and changed-turn protection')
  const ask = async (id, questions) => emit('item/completed', {
    item: { type: 'agentMessage', phase: 'final_answer', id, text: 'Which color?\n- Blue\n- Green\n- Purple', questions },
  })
  const choices = page.getByRole('form', { name: 'Reply to Codex' })
  await emit('turn/started', { turn: { id: 'turn' } })
  await ask('color', [{ title: 'Which color?', options: ['Blue', 'Green', 'Purple'] }])
  await choices.getByRole('button', { name: 'Green' }).click()
  await choices.getByText('Submit').click()
  await choices.waitFor({ state: 'hidden' })
  assert.deepEqual(await page.evaluate(() => window.sent.findLast(x => x.method === 'turn/steer').params), {
    threadId: 'test', expectedTurnId: 'turn', input: [{ type: 'text', text: 'Green' }],
  })
  await ask('more', [{ title: 'Which color?', options: ['Blue', 'Green'] }, { title: 'Name?' }])
  await emit('turn/completed', { turn: { id: 'turn', status: 'completed' } })
  await page.setViewportSize({ width: 420, height: 520 })
  await choices.getByLabel('Which color?').fill('Violet')
  assert.ok(await choices.getByText('Submit').isDisabled())
  await choices.getByLabel('Name?').fill('Iris')
  await choices.getByText('Submit').click()
  await choices.waitFor({ state: 'hidden' })
  assert.equal((await turns()).at(-1).params.input[0].text, 'Which color?\nViolet\n\nName?\nIris')
  assert.equal(await draft.inputValue(), 'Keep this private draft')
  await page.setViewportSize({ width: 1360, height: 840 })
  await emit('turn/completed', { turn: { id: 'turn', status: 'completed' } })
  console.log('Passed visual novel choices, steering and custom answers after turn completion')
  await page.evaluate(() => window.incoming({ offline: 'Testing offline' }))
  await phase('Disconnected')
  assert.equal(await page.locator('.top .voiceToggle').count(), 0)
  await page.locator('.dialogue .voiceToggle').click()
  await page.locator('.dialogue [title="Unmute Codex dialogue"]').waitFor()
  const calls = await turns()
  await page.getByRole('button', { name: 'Chat', exact: true }).click()
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.preferences).mute),false)
  await page.locator('.story [title="Mute voice"]').waitFor()
  await page.getByRole('button', { name: 'Yu', exact: true }).waitFor()
  await page.getByLabel('Local message').fill('How was your day?')
  await page.getByTitle('Send locally').click()
  await page.getByText('Local reply!', { exact: true }).waitFor()
  await page.waitForFunction(() => window.played.at(-1) === 'Local reply!')
  await page.getByTitle('Open default browser').click()
  assert.equal(await page.evaluate(() => window.browserLaunched), true)
  await page.getByText('Local reply!', { exact: true }).waitFor()
  assert.equal(await page.evaluate(() => 'example' in window.rewriteRequest), false)
  assert.match(await page.evaluate(() => window.localRequest.messages[0].content), /Exaggeration 3/)
  await page.getByTitle('Character studio', { exact: true }).click()
  await page.getByRole('button', { name: 'Presets', exact: true }).click()
  await page.getByRole('button', { name: 'Moonlight', exact: true }).click()
  await page.getByPlaceholder('Outfit & voice name').fill('My pair')
  await page.getByRole('button', { name: 'Save preset', exact: true }).click()
  const pair = await page.evaluate(
    () => JSON.parse(localStorage.getItem('ely.lookVoice'))['My pair'],
  )
  assert.equal(pair.outfit, 'Cloud hoodie')
  assert.ok(pair.engine && pair.kokoro)
  await page.getByRole('button', { name: 'Academy', exact: true }).click()
  await page.getByTitle('Apply My pair').click()
  await page.waitForFunction(() => JSON.parse(localStorage.preferences).outfit === 'Cloud hoodie')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(250)
  await page.screenshot({ path: '.test/chat2.png' })
  await page.setViewportSize({ width: 420, height: 650 })
  await page.screenshot({ path: '.test/chat-narrow.png' })
  assert.equal(
    await page.locator('.localChat').evaluate((x) => x.scrollWidth <= x.clientWidth),
    true,
  )
  await page.setViewportSize({ width: 1360, height: 840 })
  await page.getByTitle('Memories', { exact: true }).click()
  await page.getByPlaceholder('Add a memory').fill('I like anime')
  await page.getByText('Save memory', { exact: true }).click()
  await page.getByLabel('Local message').fill('My interests?')
  await page.getByTitle('Send locally').click()
  await page.getByText('Local reply!', { exact: true }).waitFor()
  assert.equal(
    await page.evaluate(() => JSON.stringify(window.localRequest).includes('I like anime')),
    true,
  )
  await page.getByRole('button', { name: 'Chats', exact: true }).click()
  await exerciseLibrary('How was your day?')
  assert.equal(await page.evaluate(() => localStorage.getItem('ely.rooms')), '[]')
  await page.locator('.localNav').getByText('Profile', { exact: true }).click()
  await page
    .locator('.localNav label')
    .filter({ hasText: 'Relationship' })
    .locator('select')
    .selectOption('Lover')
  await page.getByRole('button', { name: 'Chats', exact: true }).click()
  await page.getByText('Temporary', { exact: true }).click()
  await page.getByLabel('Local message').fill('Private chat')
  await page.getByTitle('Send locally').click()
  await page.getByText('Local reply!', { exact: true }).waitFor()
  assert.ok(
    await page.evaluate(() =>
      JSON.stringify(window.localRequest).includes('loving romantic partner'),
    ),
  )
  assert.equal(
    await page.evaluate(() => localStorage.getItem('ely.rooms').includes('Private chat')),
    false,
  )
  assert.equal(
    await page.evaluate(() => JSON.stringify(window.localRequest).includes('I like anime')),
    false,
  )

  await page.evaluate(() => {
    window.longReply =
      'Hmph! This is the first cue. This is the next sentence, after the sound ends.'
    window.Audio = function () {
      const el = document.createElement('audio')
      el.play = async () => {
        window.cueAudio = el
        el.onplaying()
      }
      return el
    }
  })
  await page.getByLabel('Local message').fill('Test captions')
  await page.getByTitle('Send locally').click()
  await page.waitForFunction(() => window.cueAudio)
  await page.getByTitle('Pause voice').click()
  assert.doesNotMatch(await page.locator('.quote').innerText(), /first cue/)
  assert.equal(await page.locator('.storyText').innerText(), 'Hmph! This is the first cue.')
  await page.getByTitle('Resume voice').click()
  await page.evaluate(() => window.cueAudio.onended())
  await page.locator('.storyText').filter({ hasText: 'This is the next sentence' }).waitFor()
  assert.equal(
    await page.locator('.storyText').innerText(),
    'This is the next sentence, after the sound ends.',
  )
  const setLanguage = async (audio, dialogue) => {
    await page.keyboard.press('Control+,')
    await page.getByLabel('Audio language', { exact: true }).selectOption(audio)
    await page.getByLabel('Dialogue language', { exact: true }).selectOption(dialogue)
    if (audio === 'Japanese')
      await page.locator('option[value=jf_alpha]').waitFor({ state: 'attached' })
    else await page.locator('option[value=jf_alpha]').waitFor({ state: 'detached' })
    await page.waitForFunction(
      (v) => JSON.parse(localStorage.getItem('preferences')).dialogueLanguage === v,
      dialogue,
    )
    await page.keyboard.press('Escape')
    await page.evaluate(() => {
      window.longReply = 'Testing audio and dialogue.'
      window.cueAudio = null
    })
    await page.getByLabel('Local message').fill('Language test')
    await page.getByTitle('Send locally').click()
    if (await page.evaluate(() => window.badTranslation)) {
      await page
        .getByText(/Speech skipped/)
        .first()
        .waitFor({ timeout: 4000 })
      return
    }
    await page.waitForFunction(() => window.cueAudio)
    await page.waitForTimeout(90)
  }
  await setLanguage('Japanese', 'English')
  assert.match(await page.evaluate(() => window.lastVoice.text), /日本語/)
  assert.equal(await page.locator('.storyText').innerText(), 'Testing audio and dialogue.')
  await setLanguage('English', 'Japanese')
  assert.match(await page.evaluate(() => window.lastVoice.text), /Testing audio/)
  assert.match(await page.locator('.storyText').innerText(), /日本語/)
  await page.evaluate(() => {
    window.badTranslation = true
    window.lastVoice = null
  })
  await setLanguage('Japanese', 'English')
  assert.equal(await page.evaluate(() => window.lastVoice), null)
  assert.equal((await turns()).length, calls.length)
  await page.getByRole('button', { name: 'Codex', exact: true }).click()
  assert.equal(await draft.inputValue(), 'Keep this private draft')
  console.log('Passed offline mode, local chat isolation and temporary memory')
  await page.setViewportSize({ width: 1360, height: 840 })
  await page.getByTitle('Hide transcript').click()
  await page.locator('.work').waitFor({ state: 'detached' })
  await page.locator('.companion .composer').waitFor()
  if (await page.locator('.body aside').isVisible())
    await page.getByTitle(/Projects and conversations/).click()
  await page.locator('.monitors').waitFor()
  await page.getByText('18%', { exact: true }).waitFor()
  await page.screenshot({ path: '.test/dashboard.png' })
  await page.setViewportSize({ width: 720, height: 1280 })
  await page.waitForTimeout(450)
  await page.screenshot({ path: '.test/vertical.png' })
  await page.getByTitle('Edit HUD').click()
  await page.locator('.designing').waitFor()
  await page.screenshot({ path: '.test/designer.png' })
  const pane = page.locator('.designing .System')
  const dragHud = async (target, x, y) => {
    const box = await target.boundingBox()
    const px = box.x + box.width / 2,
      py = box.y + box.height / 2
    await page.mouse.move(px, py)
    await page.mouse.down()
    await page.mouse.move(px + x, py + y, { steps: 8 })
    await page.mouse.up()
    await page.waitForTimeout(100)
  }
  const width = await pane.evaluate((e) => e.offsetWidth)
  await dragHud(pane, 15, -90)
  await dragHud(pane.locator('.resizeGrip'), 22, -6)
  assert.ok((await pane.evaluate((e) => e.offsetWidth)) > width)
  await dragHud(pane.locator('.angleGrip'), 30, 25)
  assert.ok(Number(await page.getByLabel('Widget roll').inputValue()) > 0)
  const adjust = page.getByLabel('Widget vertical position')
  await adjust.fill('55')
  await page.getByLabel('Widget angle').fill('-42')
  await page.getByLabel('Grid snap').selectOption('5')
  await page.getByLabel('Widget horizontal position').fill('27')
  await page.getByLabel('Widget opacity').fill('64')
  await page.getByLabel('Character layer').selectOption('back')
  await page.getByText('Mirror copy', { exact: true }).click()
  assert.equal(await page.getByLabel('Widget horizontal position').inputValue(), '73')
  assert.equal(await page.getByLabel('Widget angle').inputValue(), '42')
  await page.getByTitle('Remove widget').click()
  await page.getByTitle('Add widget').click()
  await page.getByTitle('Remove widget').click()
  await page.getByTitle('Save HUD').click()
  await page.locator('.designing').waitFor({ state: 'hidden' })
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.preferences).hudTall[0].y), 55)
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.preferences).hudTall[0].opacity),
    64,
  )
  assert.equal(
    await page.locator('.companion .instruments').evaluate((e) => getComputedStyle(e).zIndex),
    'auto',
  )
  await page.locator('.companion .Visualizer .voiceTrace').waitFor()
  assert.equal(await page.locator('.dialogue .voiceTrace').count(), 0)
  await page.getByTitle('Toggle audio visualizer').click()
  await page.locator('.companion .voiceTrace').waitFor({ state: 'detached' })
  await page.getByTitle('Toggle audio visualizer').click()
  await page.setViewportSize({ width: 1360, height: 840 })
  await page.getByTitle('Show transcript').click()
  await page.getByRole('button', { name: 'Notebook', exact: true }).click()
  await page.getByRole('button', { name: 'Example.md' }).click()
  await page.locator('.noteLink').click()
  await page.getByText('Next note', { exact: true }).waitFor()
  await page.getByLabel('Edit note').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' edited')
  await page.keyboard.press('Control+b')
  await page.locator('.notebook nav').waitFor({ state: 'hidden' })
  await page.getByTitle('Notebook sidebar · Ctrl B').click()
  await page.locator('.notebook nav').waitFor()
  assert.match(await page.locator('.liveNote').innerText(), /edited/)
  await page.keyboard.press('Control+s')
  await page.getByText('Saved', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Board.canvas' }).click()
  await page.getByText('+ Card', { exact: true }).click()
  await page.getByLabel('Edit card').fill('Test canvas')
  await page.keyboard.press('Control+b')
  await page.locator('.notebook nav').waitFor({ state: 'hidden' })
  await page.keyboard.press('Control+b')
  await page.keyboard.press('Control+s')
  await page.getByText('Saved', { exact: true }).waitFor()
  await page.getByTitle('Schedules and alarms').click()
  await page.getByPlaceholder('Reminder', { exact: true }).fill('Test')
  await page.locator('input[type=datetime-local]').fill('2035-01-01T21:00')
  await page.getByText('Add alarm', { exact: true }).click()
  await page.getByTitle('Delete alarm').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Codex', exact: true }).click()
  assert.deepEqual(errors, [])
  console.log(
    'Passed nine states, rapid typing, permissions, queue, virtualization and manual layout',
  )
} finally {
  await browser.close()
}
