import type { Row } from './client'
export function publicItem(item: Row): Row {
  if (item.type === 'reasoning')
    return { type: item.type, id: item.id, summary: item.summary || [] }
  return item
}
export function category(item: Row) {
  if (item.audit || /^\s*Automatic approval review\b/i.test(item.text || '')) return null
  if (item.type === 'warning') return 'Warnings'
  if (item.type === 'question') return 'Questions'
  if (item.type !== 'agentMessage') return null
  if (item.questions?.length || /\?\s*$/.test(item.text)) return 'Questions'
  if (item.phase === 'commentary') return 'Progress'
  return 'Final'
}
export function activity(items: Row[]) {
  for (let i = items.length - 1; i >= 0; i--) {
    const x = items[i]
    if (x.completed) continue
    if (x.type === 'commandExecution') return 'Executing'
    if (x.type === 'fileChange') return 'Editing'
  }
  return 'Thinking'
}
export function delta(method: string, row: Row, p: Row) {
  switch (method) {
    case 'item/agentMessage/delta':
    case 'item/plan/delta':
      row.text = (row.text || '') + p.delta
      break
    case 'item/reasoning/summaryTextDelta':
      row.summary[p.summaryIndex] = (row.summary[p.summaryIndex] || '') + p.delta
      break
    case 'item/commandExecution/outputDelta':
      row.aggregatedOutput = (row.aggregatedOutput || '') + p.delta
      break
    case 'item/fileChange/outputDelta':
      row.output = (row.output || '') + p.delta
      break
    case 'item/fileChange/patchUpdated':
      row.changes = p.changes
      break
    case 'item/mcpToolCall/progress':
      row.progress = [...(row.progress || []), p.message]
      break
  }
}
export function approvalResult(method: string, params: Row, approve: boolean, values: Row = {}) {
  switch (method) {
    case 'item/commandExecution/requestApproval':
    case 'item/fileChange/requestApproval':
      return { decision: approve ? 'accept' : 'decline' }
    case 'item/permissions/requestApproval':
      return { permissions: approve ? params.permissions : {}, scope: 'turn' }
    case 'item/tool/requestUserInput':
      return {
        answers: approve
          ? Object.fromEntries(
              params.questions.map((q: Row) => [q.id, { answers: [values[q.id] || ''] }]),
            )
          : {},
      }
    case 'mcpServer/elicitation/request':
      return { action: approve ? 'accept' : 'decline', content: approve ? values : null }
    case 'execCommandApproval':
    case 'applyPatchApproval':
      return { decision: approve ? 'approved' : 'abort' }
    default:
      throw Error('Unsupported request')
  }
}
export function requestText(m: string, p: Row) {
  if (m === 'item/tool/requestUserInput') return p.questions.map((q: Row) => q.question).join('\n')
  if (m === 'mcpServer/elicitation/request') return p.message || 'An MCP server needs your input.'
  if (m.includes('fileChange') || m === 'applyPatchApproval')
    return p.reason || 'May I apply these file changes?'
  if (m.includes('permissions'))
    return p.reason || 'May I use the requested permissions for this turn?'
  return p.reason || 'May I run this command?'
}
