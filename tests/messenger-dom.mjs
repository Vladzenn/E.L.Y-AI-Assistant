import {readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const script=readFileSync('Messenger.cs','utf8').split('$$"""')[1].split('"""')[0].replace('{{JsonSerializer.Serialize(allowed)}}','""')
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
const page=await browser.newPage()
await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<main></main>'}))
await page.goto('https://www.facebook.com/messages/e2ee/t/123/')
async function read(info){
await page.setContent('<nav><a href="/messages/e2ee/t/123/"><span dir="auto">Example</span></a></nav><main><section role="log"><button>Profile</button></section><div contenteditable="true">Message</div></main><aside>'+info+'</aside>')
return page.evaluate(script)
}
const direct=await read('<a aria-label="Open profile page">Profile</a>')
assert.deepEqual(direct,{id:'123',name:'Example',kind:'direct',rows:[]})
assert.equal((await read('<button>Profile</button><button>Chat members</button>')).kind,'group')
assert.equal((await read('')).kind,'unknown')
await page.goto('https://www.facebook.com/messages/t/789/')
await page.setContent('<main><h2>Person</h2><button>View profile</button></main>')
assert.equal((await page.evaluate(script)).kind,'direct')
await page.setContent('<main><h2>Person</h2><button>Profile</button><section role="log"><div role="row"><span dir="auto">Incoming</span><button dir="auto">React</button></div><div role="row" style="text-align:right"><span dir="auto">My reply</span></div><div role="row"><span dir="auto">7:45 AM</span></div><div role="row"><span dir="auto">Another</span></div></section></main>')
assert.deepEqual((await page.evaluate(script.replace('id !== ""','id !== "789"'))).rows.map(r=>r.text),['Incoming','','Another'])
const watch=readFileSync('Messenger.cs','utf8').split('$"""')[2].split('"""')[0].replace('{{JsonSerializer.Serialize(id)}}','"123"')
await page.setContent('<nav><a href="/messages/t/123/"><span dir="auto">Example</span><span dir="auto">Hello</span></a><a aria-label="Unread" href="/messages/t/789/">Other</a></nav>')
assert.equal((await page.evaluate(watch)).incoming,false)
await page.locator('a').first().evaluate(a=>a.setAttribute('aria-label','Unread'))
const fresh=await page.evaluate(watch)
assert.equal(fresh.incoming,true)
assert.equal(JSON.stringify(fresh).includes('Hello'),false)
await page.goto('https://www.facebook.com/messages/t/123/')
await page.setContent('<main><section role="log"><div role="row"><span dir="auto">Message</span></div></section></main>')
assert.equal((await page.evaluate(watch)).incoming,true)
await page.locator('[role=row]').evaluate(row=>row.setAttribute('aria-label','You sent a message'))
assert.equal((await page.evaluate(watch)).incoming,false)
console.log('Messenger DOM fixtures passed')
}finally{await browser.close()}
