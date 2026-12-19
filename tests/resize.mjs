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
                    text: 'Restored the conversation.\n\n[Visit example](https://example.org) [Unsafe](javascript:alert)',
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
          if(op==='openCodeApi'){
            const session={id:'ses_one',title:'OpenCode test',location:{directory:'R:/Fixtures'},time:{},agent:'build'}
            const old={type:'assistant',id:'old',finish:'stop',content:[{type:'text',text:'Historic reply'}]}
            if(data.action==='prompt')window.ocSent=data.body
            const result={sessions:{data:[session]},projects:[{canonical:'R:/Fixtures'}],models:[{id:'test',providerID:'local',name:'Fixture',variants:['high']}],agents:[{id:'build',name:'Build'}],info:{data:session},permissions:{data:[]},messages:{data:window.ocSent?[{type:'assistant',id:'answer',finish:'stop',content:[{type:'reasoning',text:'Hidden test'},{type:'text',text:'New response.'}]},{type:'user',id:'msg',text:window.ocSent.text},old]:[old]},prompt:{data:{id:'msg'}}}[data.action]
            setTimeout(()=>incoming({id:host,result}),1)
            return
          }
          if(op?.startsWith('openCode')){
             if(op==='openCodeBounds') window.ocArea=data
             setTimeout(()=>incoming({id:host,result:op==='openCodeActivity'?'Ready':true}),1)
             return
          }
          if(op==='messengerPoll'||op==='messengerSnapshot' || op==='messengerEnglish'){
            const id=window.contact || 'first'
            const result=op!=='messengerEnglish'?{id,name:id,kind:window.threadKind||'direct',rows:id===data?window.messages||[]:[]}:'Good morning'
            if(op==='messengerEnglish') (window.translated??=[]).push(data)
            setTimeout(()=>incoming({id:host,result}),1)
            return
          }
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
          if (op === 'webChatReply') {
            const result = { path: '/c/test', busy: window.generating, text: data ? 'Online reply!' : '' }
            setTimeout(() => incoming({ id: host, result }), 1)
            return
          }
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
  await page.waitForSelector('.panels > .grip')
  const mode=name=>page.locator('.workModes').getByRole('button',{name,exact:true})
  if(!process.argv.includes('--messenger')){
  await page.getByLabel('Codex accent').fill('#4488dd')
  await mode('OpenCode').click()
  await page.locator('.children').getByText('OpenCode test').click()
  await page.locator('.ocLog').getByText('Historic reply').waitFor()
  assert.equal(await page.evaluate(()=>window.played.length),0)
  await page.getByLabel('Model',{exact:true}).selectOption('local/test')
  await page.getByLabel('Reasoning effort').selectOption('high')
  await page.locator('#draft').fill('Hello OpenCode')
  await page.locator('#draft').press('Enter')
  await page.locator('.ocLog').getByText('New response.').waitFor()
  await page.waitForFunction(()=>window.played.length===1)
  assert.ok(await page.evaluate(()=>!window.played[0].includes('Historic')&&!window.played[0].includes('Hidden test')))
  await page.locator('.children').getByText('OpenCode test').waitFor()
  await page.screenshot({path:'.test/oc-layout.png'})

  await page.getByLabel('OpenCode accent').fill('#bb33cc')
  await page.waitForFunction(()=>document.querySelector('.app').style.getPropertyValue('--accent')==='#bb33cc')
  assert.equal(await page.locator('#draft:visible').count(),1)
  const companion=page.locator('.companion')
  const character=page.getByLabel('OpenCode character color')
  assert.equal(await character.inputValue(),'#bb33cc')
  await character.fill('#dbb345')
  await page.waitForFunction(()=>{
    const canvas=document.querySelector('.companion .face > canvas')
    if(!canvas||!canvas.width||!canvas.height)return false
    const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
    let gold=0
    for(let i=0;i<pixels.length;i+=16)if(pixels[i]>160&&pixels[i+1]>110&&pixels[i+2]<115&&pixels[i+3]>200)gold++
    return gold>100
  })
  assert.equal(await companion.locator('.instruments').evaluate(n=>getComputedStyle(n).color),'rgb(219, 179, 69)')
  assert.equal(await page.getByLabel('OpenCode accent').inputValue(),'#bb33cc')
  await companion.screenshot({path:'.test/oc-gold.png'})
  await page.getByTitle('Match character to mode color').click()
  await page.waitForFunction(()=>document.querySelector('.characterColor input').value==='#bb33cc')

  await page.getByRole('button',{name:'Chat',exact:true}).click()
  await page.locator('.ocLog').waitFor({state:'hidden'})
  await page.getByRole('button',{name:'Work',exact:true}).click()
  await page.locator('.ocLog').waitFor()
  await page.getByTitle('Switch OpenCode interface').click()
  await page.waitForFunction(()=>window.ocArea?.w>300)
  await page.getByTitle('Switch OpenCode interface').click()
  await page.waitForFunction(()=>window.ocArea===null)
  await mode('Codex').click()
  assert.equal(await page.getByLabel('Codex accent').inputValue(),'#4488dd')
  await page.getByTitle('Reset mode color').click()
  console.log('Work switching and independent accents passed')
  for(const [width,height] of [[1440,880],[690,900],[570,600]]){
    await page.setViewportSize({width,height})
    await page.waitForTimeout(200)
    const handle=page.locator('.panels > .grip')
    const vertical=width<=height
    const axis=vertical?'height':'width'
    const sizes=async()=>Promise.all(['.panels > .companion','.panels > .work'].map(async k=>(await page.locator(k).boundingBox())[axis]))
    await handle.dblclick({force:true})
    await page.waitForTimeout(120)
    const [a,b]=await sizes()
    assert.ok(Math.abs(a-b)<2,JSON.stringify({width,height,a,b}))
    const drag=async d=>{
      const h=await handle.boundingBox()
      const x=h.x+h.width/2, y=h.y+h.height/2
      await page.mouse.move(x,y)
      await page.mouse.down()
      await page.mouse.move(x+(vertical?0:d),y+(vertical?d:0),{steps:6})
      await page.mouse.up()
      await page.waitForTimeout(140)
      return (await sizes())[1]
    }
    const small=await drag(42), large=await drag(-84)
    console.log({width,height,a,b,small,large})
    assert.ok(small<b-15 && large>b+15)
  }
  }
  await page.setViewportSize({width:1440,height:900})
  await page.evaluate(()=>{
    localStorage.setItem('ely.cards',JSON.stringify({Sample:{renderer:'Vector',bodyType:'Chibi',engine:'Windows'}}))
    window.messages=[{key:'old',text:'Old'}]
  })
  await page.getByRole('button',{name:'Chat',exact:true}).click()
  await page.getByRole('button',{name:'Messenger',exact:true}).click()
  await page.getByRole('button',{name:'Assign character',exact:true}).click()
  await page.getByRole('button',{name:/Sample/}).click()
  const read=page.getByLabel('Read new messages')
  assert.equal(await read.isChecked(),false)
  await page.getByText('Read past messages',{exact:true}).click()
  assert.equal(await page.getByLabel(/As written/).count(),0)
  await page.getByRole('button',{name:/Old/}).click()
  await page.waitForFunction(()=>window.played.includes('Old'))
  assert.equal(await read.isChecked(),false)
  await page.screenshot({path:'.test/messenger-card.png'})
  await read.click()
  await page.waitForFunction(()=>document.querySelector('.mRead input')?.checked)
  await page.waitForTimeout(1000)
  await page.evaluate(()=>window.messages.push({key:'next',text:'Buenos dias'}))
  await page.waitForFunction(()=>window.played.includes('Buenos dias'))
  assert.equal(await page.evaluate(()=>window.translated),undefined)
  await page.evaluate(()=>window.contact='second')
  await page.getByText('No character assigned',{exact:true}).waitFor()
  assert.equal(await read.count(),0)
  await page.evaluate(()=>window.contact='first')
  await read.waitFor()
  assert.equal(await read.isChecked(),true)
  assert.equal(await page.evaluate(()=>window.translated),undefined)
  await page.evaluate(()=>window.threadKind='group')
  await page.getByText('Character assignment is disabled in group chats.').waitFor()
  assert.ok(await page.getByRole('button',{name:'Assign character'}).isDisabled())
  assert.equal(await read.count(),0)
  await page.evaluate(()=>window.threadKind='unknown')
  await page.getByText(/Open chat info/).waitFor()
  assert.ok(await page.getByRole('button',{name:'Assign character'}).isDisabled())
  console.log('Messenger assignment, opt-in and switching passed')
} finally {await browser.close()}