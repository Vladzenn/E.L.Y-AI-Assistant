import { test } from 'node:test'
import assert from 'node:assert/strict'
import { activity, category, publicItem, delta, approvalResult } from '../src/events.ts'
test('Public summaries only', () => {
  const row = publicItem({ type: 'reasoning', content: ['excluded'], summary: [] })
  delta('item/reasoning/textDelta', row, { delta: 'excluded' })
  delta('item/reasoning/summaryTextDelta', row, { summaryIndex: 0, delta: 'public' })
  assert.deepEqual(row.summary, ['public'])
  assert.equal(row.content, undefined)
  assert.equal(category(row), null)
})
test('Dialogue and activity', () => {
  assert.equal(category({ type: 'agentMessage', phase: 'commentary' }), 'Progress')
  assert.equal(category({ type: 'agentMessage', text: 'Ready?' }), 'Questions')
  assert.equal(category({ type: 'agentMessage', phase: 'final_answer' }), 'Final')
  for (const type of ['commandExecution', 'fileChange', 'webSearch', 'plan', 'mcpToolCall'])
    assert.equal(category({ type }), null)
  assert.equal(activity([{ type: 'commandExecution' }]), 'Executing')
  assert.equal(activity([{ type: 'fileChange' }]), 'Editing')
  assert.equal(activity([{ type: 'fileChange', completed: true }]), 'Thinking')
})
test('Grants are limited to the requested scope', () => {
  const p = { permissions: { network: { enabled: true } } }
  assert.deepEqual(approvalResult('item/permissions/requestApproval', p, false), {
    permissions: {},
    scope: 'turn',
  })
  assert.deepEqual(approvalResult('item/permissions/requestApproval', p, true), { ...p, scope: 'turn' })
  for (const kind of ['commandExecution', 'fileChange']) {
    assert.equal(approvalResult('item/' + kind + '/requestApproval', {}, true).decision, 'accept')
    assert.equal(approvalResult('item/' + kind + '/requestApproval', {}, false).decision, 'decline')
  }
  assert.throws(() => approvalResult('unknown', {}, true))
})
