import { chromium } from 'playwright-core'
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
  if (process.argv.includes('--perf'))
    await page.addInitScript(() => {
      window.frames = []
      let draws = 0,
        tris = 0,
        start = 0
      for (const name of [
        'drawArrays',
        'drawElements',
        'drawArraysInstanced',
        'drawElementsInstanced',
      ]) {
        const proto = WebGL2RenderingContext.prototype,
          draw = proto[name]
        proto[name] = function (...args) {
          if (!draws) {
            start = performance.now()
            requestAnimationFrame(() => {
              window.frames.push([draws, tris, start])
              draws = tris = 0
            })
          }
          draws++
          if (args[0] === 4)
            tris +=
              (args[name.startsWith('drawArrays') ? 2 : 1] *
                (name.endsWith('Instanced') ? args.at(-1) : 1)) /
              3
          return draw.apply(this, args)
        }
      }
    })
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
        'plugin/list':{marketplaces:[{name:'test',plugins:[{name:'Example plugin',installed:true,enabled:true}]}]},
        'skills/list':{data:[{skills:[{name:'Example skill',enabled:true}]}]},
        'mcpServer/tool/call':{structuredContent:{items:params?.arguments?.space_id?[{page_id:'p',title:'My drawing',url:'https://example.org'}]:[{id:'s',name:'Personal space'}]}},
        'review/start':{turn:{id:'rev'}},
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
                    text: 'Restored the conversation. [Nano proof](R:/Tests/Nano.gif)\n\n[Visit example](https://example.org) [Unsafe](javascript:alert)',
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
          if(op==='workFiles'){incoming({id:host,result:data.paths.map(path=>data.folder+'/'+path)});return}
          if(op==='messengerWatch'){window.watch=data;incoming({id:host,result:null});return}
          if(op==='messengerSnapshot'||op==='messengerPoll'){incoming({id:host,result:{id:'mom',name:'Mom',kind:'direct'}});return}
          if(op==='priorityVoice'){window.alertSaved=data;incoming({id:host,result:null});return}
          if(op==='tabPreview'||op==='tabStrip'||op==='extensionPanel'||op==='extensionPins'){incoming({id:host,result:op==='extensionPins'?[]:null});return}
          if(op==='extensionTools'){
            incoming({id:host,result:[{name:'Test extension',id:'fixture',enabled:true,popup:true,options:true}]});return
          }
          if(op==='browserImport'){
            const page={title:'Test bookmark',url:'https://example.net/'}
            incoming({id:host,result:data===null?{id:'test',total:1,bookmarks:[page]}:[{...page,last:Date.now(),visits:1}]});return
          }
          if(op==='browser'){
            window.pages??=[]
            window.pages.push(data)
            const result=data.key==='spotify'?{playing:false,site:'open.spotify.com',title:'Spotify'}:{key:data.key,url:'https://example.org/',title:'Example',back:true,forward:false}
            incoming({id:host,result});return
          }
          if(op==='outputPeak'){incoming({id:host,result:0.28});return}
          if(op==='previewPicture'){incoming({id:host,result:'data:image/gif;base64,'+window.proof});return}
          if (op === 'workplaceProvider') {
            const model = { providerID: 'orcarouter', id: 'orcarouter/free', zeroCost: true }
            const { action, id, body } = data
            window.calls ??= []
            window.calls.push(data)
            let result
            if (action === 'chat') result = { data: { text: 'Hello friend' } }
            if (action === 'models')
              result = [model, {id:'private-free',providerID:'provider',zeroCost:true}, { id: 'premium', providerID: 'router', zeroCost: false }]
            if (action === 'create')
              result = {
                data: { id: String(window.calls.filter((x) => x.action === 'create').length) },
              }
            if (action === 'info') result = { data: { model, time: { idle: 9, busy: 2 } } }
            if (action === 'permission') window.decision = body.decision
            if (action === 'permissions')
              result = {
                data:
                  id === '5' && !window.decision
                    ? [{ id: 'ask', action: 'Run tests', resources: ['sample'] }]
                    : [],
              }
            if (action === 'messages')
              result = {
                data: [
                  { type: 'idle' },
                  {
                    type: 'assistant',
                    content: [
                      { type: 'text', text: ['','[{"agent":"Miku","task":"Build site","stage":"work"}]','Miku done','Site ready','[{"agent":"Miku","task":"Edit site","stage":"work"}]','Edited','Changes ready'][id] },
                    ],
                  },
                ],
              }
            setTimeout(() => incoming({ id: host, result }), 2)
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
            const result = {
              path: '/c/test',
              busy: window.generating,
              text: data ? 'Online reply!' : '',
            }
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
                    op === 'workplaceProvider'
                      ? [{ providerID: 'orcarouter', id: 'orcarouter/free', zeroCost: true }]
                      : op === 'folder'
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
  await page.route('https://ely.local/**', (route) =>
    route.fulfill({ path: 'dist/' + new URL(route.request().url()).pathname.slice(1) }),
  )
  if(process.argv.includes('--tools'))await page.addInitScript(p=>window.proof=p,(await import('node:fs')).readFileSync('design/rc4-walk.gif','base64'))
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(){if(this.src.endsWith('.ogg'))window.bed=this;return play.call(this)}
  })
  if(process.argv.includes('--inbox'))await page.addInitScript(()=>{
    localStorage.preferences=JSON.stringify({houseFolder:'R:/Tests',workplace:false})
    localStorage['ely.house.v2.R:/Tests']=JSON.stringify({jobs:[
      {id:'1',agent:'Miku',status:'Done',task:'Make archive',answer:'DELIVER: results/archive.zip'},
      {id:'2',agent:'Ely',status:'Failed',task:'Check logs',answer:'Quota reached'},
      {id:'3',agent:'Teto',status:'Working',task:'Design',answer:''},
      {id:'4',agent:'Ely',status:'Done',task:'Send a note',answer:'Routine text\nDELIVER MESSAGE: Your draft is ready.'},
      {id:'5',agent:'Neru',status:'Done',task:'Review',answer:'See [report](report.md)',changes:[{file:'report.md'}]}
    ]})
  })
  if(process.argv.includes('--night'))await page.addInitScript(view=>{
    localStorage['ely.estate3']=JSON.stringify({floor:3,walls:0})
    localStorage['ely.house.hour']='0'
    localStorage['ely.house.camera']=JSON.stringify(view)
  },[Number(process.argv[3]),Number(process.argv[4]),2.5,-8,3.25])
  await page.goto('https://ely.local/index.html')
  await page.waitForSelector('.picker', { timeout: 6000 }).catch(() => {
    throw Error('Startup ' + errors)
  })

  page.setDefaultTimeout(16000)
  await page.setViewportSize({ width: 1400, height: 860 })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 550))
  })
  if(process.argv.includes('--inbox')){
    const nav=label=>page.locator('.workModes').getByText(label,{exact:true}).click()
    await nav('Workplace')
    await page.getByTitle('Workplace inbox').click()
    await page.locator('.delivery summary').first().click()
    await page.getByTitle('R:/Tests/results/archive.zip').waitFor()
    assert.equal(await page.locator('.delivery').count(),2)
    await page.locator('.delivery summary').nth(1).click()
    await page.locator('.delivery p').getByText('Your draft is ready.',{exact:true}).waitFor()
    assert.doesNotMatch(await page.locator('.housePanel').innerText(),/Routine text|Quota reached|Disconnected|report.md/)
    const stage=await page.locator('.companion .stage').boundingBox()
    const mail=await page.getByTitle('Workplace inbox').boundingBox()
    assert(mail.y>stage.y+stage.height-65 && mail.x>stage.x+stage.width-65)
    const button=await page.locator('.projectPick').boundingBox()
    assert(button.x<(await page.getByTitle('Workplace inbox').boundingBox()).x)
    await page.screenshot({path:'.test/inbox.png'})
    await nav('Chat')
    await page.locator('.chatModes').getByText('Messenger').click()
    await page.getByText('Star chat',{exact:false}).first().click()
    await page.getByLabel('Priority alert message').fill('Mom sent you a message')
    await page.getByLabel('Turn on priority alerts').check()
    await page.waitForFunction(()=>window.watch?.inChat&&window.watch?.priority[0]?.text==='Mom sent you a message')
    assert.equal(await page.evaluate(()=>window.alertSaved.id),'mom')
    await nav('Browser')
    await page.waitForFunction(()=>window.watch?.inChat===false)
    await nav('Chat')
    await page.waitForFunction(()=>window.watch?.inChat===true)
    console.log('Restored inbox, output paths and priority alert gating passed')
  }else   if(process.argv.includes('--saver')){
    await page.locator('.workModes').getByText('Workplace',{exact:true}).click()
    await page.locator('.diorama').waitFor()
    await page.evaluate(()=>{
      window.drawCalls=0
      const gl=WebGL2RenderingContext.prototype
      const draw=gl.drawElements
      gl.drawElements=function(...args){window.drawCalls++;return draw.apply(this,args)}
      window.initialCanvas=document.querySelector('.diorama')
      window.initialCanvas.addEventListener('webglcontextlost',()=>window.released=true)
    })
    await page.waitForFunction(()=>window.drawCalls>0)
    await page.evaluate(()=>window.incoming({appFocus:false}))
    await page.waitForTimeout(600)
    const start=await page.evaluate(()=>window.drawCalls)
    await page.waitForTimeout(1600)
    assert.equal(await page.evaluate(()=>window.drawCalls),start)
    await page.waitForFunction(()=>window.released,null,{timeout:38000})
    await page.evaluate(()=>window.incoming({appFocus:true}))
    await page.waitForFunction(n=>window.drawCalls>n && document.querySelector('.diorama')!==window.initialCanvas,start)
    console.log('Background WebGL draws stopped, context released and graphics restored')
  }else if(process.argv.includes('--browser')){
    const nav=label=>page.locator('.workModes').getByText(label,{exact:true}).click()
    const button=title=>page.getByTitle(title,{exact:true}).click()
    const capture=async name=>{await page.waitForTimeout(400);await page.screenshot({path:'.test/nav-'+name+'.png'})}
    const seen=(key,action)=>page.waitForFunction(([k,a])=>window.pages?.some(x=>x.key===k&&x.action===a),[key,action],{timeout:4000})
    assert.deepEqual(await page.locator('.workModes button').allTextContents(),['Codex','Workplace','Chat','Browser','Notebook'])
    await nav('Codex')
    await page.keyboard.press('Control+,')
    await page.locator('.settings nav').getByText('Interface',{exact:true}).click()
    await page.getByLabel('Pure black').click()
    await page.locator('.app.black').waitFor()
    assert.equal(await page.locator('.app').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(0, 0, 0)')
    await page.getByLabel(/Auto-hide top/).click()
    await page.locator('.app.hideTop').waitFor()
    await button('Close settings')
    await page.mouse.move(50,200)
    await page.waitForTimeout(350)
    assert.ok((await page.locator('header.top').boundingBox()).y < -40)
    await page.mouse.move(50,1)
    await page.waitForTimeout(350)
    assert.ok((await page.locator('header.top').boundingBox()).y >= -1)
    await page.keyboard.press('Control+,')
    await page.locator('.settings nav').getByText('Interface',{exact:true}).click()
    await page.getByLabel(/Auto-hide top/).click()
    await page.locator('.app.hideTop').waitFor({state:'detached'})
    await button('Close settings')
    await button('Mute Codex dialogue')
    await page.getByTitle('Unmute Codex dialogue').waitFor()
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.preferences).mute),false)
    await nav('Chat')
    assert.deepEqual(await page.locator('.chatModes button').allTextContents(),['Local','Messenger'])
    await nav('Browser')
    assert.deepEqual(await page.locator('.chatModes button').allTextContents(),['Web','YouTube'])
    await seen('tab1','show')
    await page.locator('.chatModes').getByText('YouTube').click()
    await seen('youtube1','show')
    await page.getByLabel('Address or search').fill('new music')
    await page.keyboard.press('Enter')
    await seen('youtube1','go')
    assert.equal(await page.evaluate(()=>window.pages.find(p=>p.action==='go').url),'https://www.youtube.com/results?search_query=new%20music')
    await page.locator('.chatModes').getByText('Web').click()
    await seen('youtube1','hide')
    await seen('tab1','show')
    await button('Browser menu')
    await button('Browsing history')
    await page.getByPlaceholder('Search history').fill('Test')
    await page.locator('.importHistory span').getByText('Test bookmark').click()
    await seen('tab1','go')
    await page.waitForTimeout(380)
    const pane=page.locator('.browserPanes>.siteViewport')
    const original=await pane.boundingBox()
    await button('Extensions')
    await page.locator('.extMenu').waitFor()
    assert.deepEqual(await pane.boundingBox(),original)
    await button('Pin Test extension')
    await button('Close extensions')
    await page.getByTitle('Test extension',{exact:true}).waitFor()
    await page.evaluate(()=>window.incoming({browserStatus:{key:'youtube1',url:'https://www.youtube.com/',title:'Track',playing:true,muted:false}}))
    await button('Mute tab')
    await seen('youtube1','mute')
    assert.equal(await page.evaluate(()=>window.pages.find(x=>x.action==='mute').muted),true)
    await page.evaluate(()=>window.incoming({browserStatus:{key:'youtube1',url:'https://www.youtube.com/',title:'Track',playing:false,muted:true}}))
    await button('Unmute tab')
    await page.waitForFunction(()=>window.pages.some(x=>x.action==='mute'&&!x.muted))
    await button('Browser menu')
    await button('Bookmarks')
    assert.equal(await page.locator('.browserFlyout [title="https://example.net/"]').count(),1)
    await button('Bookmark page')
    await page.keyboard.press('Escape')
    await button('New tab')
    await seen('tab2','show')
    await capture('browser')
    await page.getByTitle('Close tab').last().click()
    await seen('tab2','close')
    await page.keyboard.press('Control+l')
    assert.equal(await page.getByLabel('Address or search').evaluate(el=>el===document.activeElement),true)
    await page.keyboard.press('Control+t')
    await seen('tab3','show')
    await page.keyboard.press('Control+w')
    await seen('tab3','close')
    await page.locator('.chatModes').getByText('YouTube').click()
    await button('Split screen')
    await capture('split')
    const widths=await page.locator('.browserPanes .siteViewport').evaluateAll(nodes=>nodes.map(n=>n.clientWidth))
    assert.ok(widths.length===2 && widths[0]>100 && Math.abs(widths[0]-widths[1])<=1)
    await button('New YouTube tab')
    await seen('youtube4','show')
    await page.evaluate(()=>window.dispatchEvent(new CustomEvent('browserStatus',{detail:{key:'youtube4',newTab:'https://www.youtube.com/watch?v=test'}})))
    await page.getByTitle('www.youtube.com',{exact:true}).click()
    await seen('youtube5','show')
    assert.equal(await page.evaluate(()=>window.pages.find(x=>x.key==='youtube5').initialUrl),'https://www.youtube.com/watch?v=test')
    const tab=page.locator('.siteTabs .chosen button[draggable]').first()
    const position=await tab.boundingBox()
    await page.mouse.move(position.x+12,position.y+12)
    await page.mouse.down()
    await page.mouse.move(position.x+12,position.y+180,{steps:12})
    await page.mouse.up()
    await seen('youtube5','drop')
    assert.equal(await page.locator('.tearTab,.returnTab').count(),0)
    await nav('Notebook')
    await nav('Workplace')
    await button('Connect Spotify')
    await seen('spotify','show')
    await button('Minimize player')
    await seen('spotify','hide')
    await button('Play or pause')
    await seen('spotify','playpause')
    await capture('player')
    await button('Close Spotify and stop playback')
    await seen('spotify','close')
    await page.setViewportSize({width:480,height:740})
    await nav('Browser')
    await page.setViewportSize({width:1400,height:860})
    for(const kind of ['true','false']){
      const strip=page.locator('.siteTabs[data-video="'+kind+'"]')
      while(await strip.getByTitle('Close tab').count())await strip.getByTitle('Close tab').last().click()
    }
    await page.waitForTimeout(250)
    assert.equal(await page.locator('.emptyBrowser button').count(),2)
    assert.equal(await page.locator('.siteTabs>div').count(),0)
    assert.equal(await page.evaluate(()=>window.pages.some(x=>!x.key)),false)
    await page.locator('.emptyBrowser').last().getByRole('button').click()
    await page.getByLabel('Address or search').fill('example.net')
    await page.getByRole('option').filter({hasText:'Test bookmark'}).waitFor()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await page.waitForFunction(()=>window.pages.some(x=>x.action==='go'&&x.url==='https://example.net/'))
    await page.setViewportSize({width:480,height:740})
    await capture('narrow')
    assert.equal(await page.locator('.app').evaluate(x=>x.scrollWidth<=x.clientWidth),true)
    console.log('Five workspaces, scoped mute, sites, bookmarks, tabs and Spotify controls passed')
  }else if(process.argv.includes('--tools')){
    const button=title=>page.getByTitle(title,{exact:true}).click()
    const capture=async n=>{await page.waitForTimeout(550);await page.screenshot({path:'.test/rc5-'+n+'.png'})}
    const tool=n=>page.locator('.codexSections').getByText(n,{exact:true}).click()
    const tabs=page.locator('.workModes button')
    await capture('codex')
    assert.equal(await page.locator('.pageTools:visible').count(),0)
    await button('Hide transcript')
    await button('Projects and conversations')
    await button('Show transcript')
    await button('Projects and conversations')
    await tool('Plugins')
    await page.getByText('Example plugin').waitFor()
    await page.getByText('Skills',{exact:true}).click()
    await page.getByText('Example skill').waitFor()
    await button('Close section')
    await tool('Space')
    await page.getByText('Personal space').click()
    await page.getByText('My drawing').waitFor()
    await button('Close section')
    if(await page.getByTitle('Expand Workspace',{exact:true}).isVisible())await button('Expand Workspace')
    await page.locator('.children').getByText('Review a component').first().click()
    await page.locator('.work .log a').filter({hasText:'Nano proof'}).first().click()
    await page.waitForTimeout(600)
    await page.waitForFunction(()=>document.querySelector('.pictureDialog img')?.naturalWidth>0)
    await button('Actual size')
    await capture('viewer')
    await page.keyboard.press('Escape')
    await tool('Code Review')
    await page.getByText('Start review').click()
    await page.waitForFunction(()=>window.sent.some(x=>x.method==='review/start'&&x.params.threadId==='first'))
    await page.evaluate(()=>window.incoming({method:'turn/completed',params:{threadId:'first',turn:{id:'rev',status:'completed'}}}))
    await tabs.nth(1).click()
    await button('Estate settings')
    assert.equal(await page.getByTitle('View floor plan').count(),0)
    await button('Estate settings')
    await button('Suites')
    await button('Walls: Cutaway')
    await button('Walls: Full')
    await button('Walls: Hidden')
    await button('Ambient conversations')
    const canvas=page.locator('.diorama')
    await canvas.hover()
    await page.mouse.wheel(0,-360)
    await page.waitForTimeout(1050)
    const camera=()=>page.evaluate(()=>JSON.parse(localStorage['ely.house.camera']))
    const view=await camera()
    assert.ok(view[2]>1)
    async function verify(){
      await page.locator('.diorama').waitFor()
      await page.waitForTimeout(950)
      assert.equal(await page.getByTitle('Suites',{exact:true}).getAttribute('aria-pressed'),'true')
      assert.equal(await page.getByTitle('Ambient conversations').getAttribute('aria-pressed'),'false')
      assert.ok(await page.getByTitle('Walls: Partial').isVisible())
      assert.deepEqual(await camera(),view)
    }
    await tabs.nth(0).click()
    await tabs.nth(1).click()
    await verify()
    await page.locator('.roster button').nth(1).click()
    await page.getByRole('button',{name:'Chat',exact:true}).last().click()
    await page.waitForTimeout(1050)
    assert.deepEqual(await camera(),view)
    await page.reload()
    await page.waitForSelector('.workModes')
    if(!await canvas.isVisible())await tabs.nth(1).click()
    await verify()
    await capture('restored')
    assert.deepEqual(errors,[])
    console.log('Tools, images, camera, chat and reload passed')
  } else {
  await page.locator('.workModes button').nth(1).click()
  await page.waitForSelector('.residentHit[data-pose]', { state: 'attached' })
  if (process.argv.includes('--night')) {
    await page.waitForFunction(()=>document.querySelectorAll('[data-pose="Sleeping"]').length===4)
    await page.waitForTimeout(1300)
    await page.locator('.diorama').screenshot({path:'.test/bed-'+process.argv[3]+'.png'})
  } else if (process.argv.includes('--social')) {
    await page.locator('.houseClock').click()
    const bubble=page.locator('.residentHit:visible em:not(:empty)').first()
    await bubble.waitFor({timeout:60000})
    const first=await bubble.textContent()
    await page.screenshot({path:'.test/social.png'})
    await page.waitForFunction(text=>Array.from(document.querySelectorAll('.residentHit:not([hidden]) em')).some(e=>e.textContent && e.textContent!==text),first,{timeout:15000})
    assert.equal(await page.evaluate(()=>window.played.length),0)
    await page.getByTitle('Ambient conversations',{exact:true}).click()
    await page.waitForSelector('.residentHit em:not(:empty)',{state:'detached'})
    console.log('Visible speech bubbles advanced without TTS')
  } else if (process.argv.includes('--perf')) {
    async function bench(label) {
      await page.waitForTimeout(1200)
      await page.evaluate(() => (window.frames = []))
      await page.waitForTimeout(3500)
      console.log(
        label,
        await page.evaluate(() => {
          let f = window.frames
          return [
            f.length,
            f.at(-1),
            f.length > 1 ? (f.at(-1)[2] - f[0][2]) / (f.length - 1) : null,
          ]
        }),
      )
    }
    await bench('ground')
    await page.getByTitle('Estate settings', { exact: true }).click()
    await page.getByTitle('Exterior', { exact: true }).click()
    await bench('exterior')
  } else {
    const shot = async (n) => {
      await page.waitForTimeout(1200)
      await page.screenshot({ path: '.test/3-' + n + '.png' })
    }
    const btn = async (title) => page.getByTitle(title, { exact: true }).click()
    await page.locator('.houseClock').click()
    await page.locator('.workModes button').first().click()
    await page.locator('.houseClock').waitFor({state:'detached'})
    await page.locator('.workModes button').nth(1).click()
    assert.equal((await page.locator('.houseClock').innerText()).trim(),'Day')
    assert.equal(await page.locator('.sceneTools').count(),0)
    await shot('all')
    await page.getByRole('button',{name:'Agents',exact:true}).click()
    const voices=page.locator('.housePanel details').filter({hasText:'Personal chat voice'})
    assert.equal(await voices.count(),3)
    const voice=voices.first()
    await voice.locator('summary').first().click()
    await voice.getByLabel('Read personal replies aloud').check()
    await voice.getByLabel('Engine',{exact:true}).selectOption('Windows')
    await voice.getByPlaceholder('Preset name').fill('Studio')
    await voice.getByText('Save preset',{exact:true}).click()
    await voice.getByText('Studio',{exact:true}).click()
    await voice.getByText('Preview',{exact:true}).click()
    await page.waitForFunction(()=>window.lastVoice?.engine==='Windows' && window.lastVoice.text.includes('Miku'))
    await voice.getByText('Stop',{exact:true}).click()
    await btn('Return to house')
    const houseCanvas = page.locator('canvas.diorama')
    await houseCanvas.focus()
    await page.keyboard.press('t')
    await page.waitForTimeout(1200)
    await shot('overhead')
    await page.keyboard.press('Home')
    await page.waitForTimeout(1000)
    await btn('Estate settings')
    await btn('Exterior')
    await shot('outside')
    await btn('Walls: Full')
    await btn('Walls: Hidden')
    await btn('Walls: Partial')
    await btn('Roof terrace')
    await shot('studio')
    await btn('Living floor')
    await btn('Estate settings')
    await page.locator('input[type=date]').fill('2026-09-15')
    await btn('Estate settings')
    await shot('party')
    await btn('All floors')
    await btn('Separate all floors')
    await shot('exploded')
    await btn('Separate all floors')
    await btn('Suites')
    await shot('rooms')
    await btn('Walls: Cutaway')
    await shot('doors')
    assert.equal(await page.getByTitle('All floors',{exact:true}).getAttribute('aria-pressed'),'true')
    await btn('Walls: Full')
    assert.equal(await page.getByTitle('Suites',{exact:true}).getAttribute('aria-pressed'),'true')
    await btn('Walls: Hidden')
    await btn('Walls: Partial')
    await btn('Ground floor')
    const draft = page.locator('#draft')
    await draft.evaluate((el) => {
      const clip = new DataTransfer()
      clip.items.add(new File([new Uint8Array([1, 2])], 'mock.png', { type: 'image/png' }))
      el.dispatchEvent(
        new ClipboardEvent('paste', { bubbles: true, clipboardData: clip, cancelable: true }),
      )
    })
    await page.locator('.teamDock img').waitFor()
    await page.locator('.teamDock button:has(img)').click()
    await page.locator('#draft').fill('A site')
    await page.locator('#draft').press('Home')
    await page.keyboard.type('make ')
    assert.equal(await page.inputValue('#draft'), 'make A site')
    await page.press('#draft', 'Enter')
    await page.locator('.roster button').nth(1).click()
    await page.getByRole('button', { name: 'Chat', exact: true }).last().click()
    await page.getByLabel('Personal chat model',{exact:true}).selectOption('provider/private-free')
    await page.fill('.talkBox textarea', 'hey')
    await page.press('.talkBox textarea', 'Enter')
    await page.getByText('Hello friend', { exact: true }).waitFor()
    assert.equal(await page.evaluate(()=>window.calls.find(x=>x.action==='chat').body.model.id),'private-free')
    assert.equal(await page.evaluate(()=>window.calls.find(x=>x.action==='create').body.model.id),'orcarouter/free')
    await page.waitForFunction(()=>window.lastVoice?.text.includes('Hello friend'))
    await shot('chat')
    await page.fill('.talkBox textarea', 'Save this draft')
    await btn('Follow this resident')
    await shot('follow')
    await page.locator('.stopFollow').click()
    await page.locator('.roster button').nth(1).click()
    await page.getByText('Miku done', { exact: true }).waitFor()
    await page.waitForFunction(()=>window.calls.filter(x=>x.action==='prompt').length===3)
    assert.equal(
      await page.evaluate(() => window.calls.filter((x) => x.action === 'prompt').length),
      3,
    )
    await shot('log')
    await btn('Return to house')
    await page.setViewportSize({ width: 620, height: 1080 })
    await shot('portrait')
    await btn('Estate settings')
    assert.doesNotMatch(await page.locator('.estateMenu').innerText(),/Scrapbook|Floor plan|Call Nano|Call to dinner/)
    await btn('Estate settings')
    await btn('Workplace sound settings')
    assert.equal(await page.getByText('Preview birds').count(),0)
    await page.getByText('Preview rain').click()
    await page.waitForFunction(()=>window.bed?.src.endsWith('rain.ogg') && window.bed.currentTime>.1)
    await btn('Return to house')
    await page.fill('#draft', 'apply edits')
    await page.press('#draft', 'Enter')
    await page.locator('.roster button').nth(1).click()
    await page.getByRole('button', { name: 'Chat', exact: true }).last().click()
    assert.equal(await page.inputValue('.talkBox textarea'), 'Save this draft')
    await page.getByText('Allow once', { exact: true }).click()
    await btn('Return to team')
    await page.waitForFunction(() => window.decision === 'once')
    await page.setViewportSize({ width: 1400, height: 860 })
    await btn('Suites')
    await page.locator('.houseClock').click()
    await page.locator('.houseClock').click()
    await page.waitForFunction(
      () => document.querySelectorAll('[data-pose="Sleeping"]').length === 4,
      null,
      { timeout: 115000 },
    )
    await shot('sleep')
    await page.locator('.workModes button').first().click()
    await page.waitForSelector('.composer')
  }
  }
  assert.deepEqual(errors, [])
  console.log('pass')
} finally {
  console.log(errors)
  await browser.close()
}
