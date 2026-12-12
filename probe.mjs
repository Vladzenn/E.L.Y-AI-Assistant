import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { strict as assert } from 'node:assert'
const exe =
  process.env.ELY_CODEX ||
  process.env.APPDATA +
    String.raw`\npm\node_modules\@openai\codex\node_modules\@openai\codex-win32-x64\vendor\x86_64-pc-windows-msvc\bin\codex.exe`
const child = spawn(exe, ['app-server'], { stdio: ['pipe', 'pipe', 'ignore'] })
const pending = new Map()
let n = 0,
  deltas = '',
  answer = '',
  done
const completed = new Promise((r) => (done = r))
const send = (x) => child.stdin.write(JSON.stringify(x) + '\n')
function rpc(method, params = {}) {
  return new Promise((resolve, reject) => {
    pending.set(++n, { resolve, reject })
    send({ id: n, method, params })
  })
}
createInterface({ input: child.stdout }).on('line', (line) => {
  const { method, params, id, result, error } = JSON.parse(line)
  if (!method) {
    if (error) pending.get(id)?.reject(Error(error.message))
    else pending.get(id)?.resolve(result)
    return
  }
  if (id != null) {
    send({ id, error: { code: -32601, message: 'Not available in probe' } })
    return
  }
  if (method === 'item/agentMessage/delta') deltas += params.delta
  if (method === 'item/completed' && params.item.type === 'agentMessage') answer = params.item.text
  if (method === 'error') console.log(params.error.message.slice(0, 250))
  if (method === 'turn/completed') done(params.turn.status)
})
const timer = setTimeout(() => {
  child.kill()
  process.exit(1)
}, 90000)
try {
  await rpc('initialize', {
    clientInfo: { name: 'ely_desktop', title: 'E.L.Y', version: '1.0.0' },
    capabilities: { experimentalApi: true },
  })
  send({ method: 'initialized' })
  const { account } = await rpc('account/read')
  console.log('Authentication', account?.type, account?.planType)
  assert.equal(account?.type, 'chatgpt')
  const { data } = await rpc('model/list', { limit: 100 })
  console.log(
    data
      .slice(0, 1)
      .map((m) => [
        m.model,
        m.isDefault,
        m.supportedReasoningEfforts.map((e) => e.reasoningEffort),
        m.serviceTiers,
        m.additionalSpeedTiers,
      ]),
  )
  const { thread, model } = await rpc('thread/start', {
    cwd: process.cwd(),
    model: data.find((m) => m.isDefault).model,
    ephemeral: true,
    sandbox: 'read-only',
    approvalPolicy: 'never',
  })
  console.log('Started', model)
  await rpc('turn/start', {
    threadId: thread.id,
    model,
    effort: 'low',
    input: [{ type: 'text', text: 'Reply with exactly ELY_READY. Do not use tools.' }],
  })
  console.log(await completed, 'stream:', deltas, 'completed:', answer)
  assert.equal(deltas, answer)
  assert.ok(answer.includes('ELY_READY'))
} finally {
  clearTimeout(timer)
  child.kill()
}
