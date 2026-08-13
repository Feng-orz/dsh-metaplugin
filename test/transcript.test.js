import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderEvent, renderTranscript } from '../lib/transcript.js'

test('renders user and assistant messages with text blocks', () => {
  assert.equal(
    renderEvent({ type: 'user/message', data: { message: { content: [{ type: 'text', text: '你好' }] } } }),
    '用户：你好',
  )
  assert.equal(
    renderEvent({ type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '收到' }] } } }),
    '助手：收到',
  )
})

test('renders tool calls and results with outcome markers', () => {
  const call = renderEvent({ type: 'tool/call', data: { name: 'pwsh', arguments: '{"a":1}' } })
  assert.ok(call.includes('[调用工具 pwsh]'))
  const okResult = renderEvent({ type: 'tool/result', data: { message: { content: [{ type: 'text', text: 'done' }] } } })
  assert.ok(okResult.includes('完成'))
  const failed = renderEvent({ type: 'tool/result', data: { error: { name: 'X' }, message: { content: [] } } })
  assert.ok(failed.includes('失败'))
})

test('skips events without a message payload', () => {
  assert.equal(renderEvent({ type: 'turn/start', data: {} }), '')
  assert.equal(renderEvent(null), '')
})

test('long tool results are truncated with a marker', () => {
  const text = 'x'.repeat(5000)
  const line = renderEvent({ type: 'tool/result', data: { message: { content: [{ type: 'text', text }] } } })
  assert.ok(line.length < 3000)
  assert.ok(line.includes('截断'))
})

test('the transcript is compact enough for detection and keeps both goal and outcome', () => {
  const events = []
  for (let index = 0; index < 600; index += 1) {
    events.push({ type: 'user/message', data: { message: { content: [{ type: 'text', text: `line-${index}-` + 'x'.repeat(400) }] } } })
  }
  const transcript = renderTranscript(events)
  assert.ok(transcript.length <= 32000 + 200)
  assert.ok(transcript.includes('line-0-'))
  assert.ok(transcript.includes('line-599'))
  assert.ok(transcript.includes('已省略中间过程'))
})
