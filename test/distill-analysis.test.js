import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildDistillAnalysisUser,
  normalizeDistillAnalysis,
  buildDistillGenerationUser,
  ANALYSIS_CALL_OPTIONS,
  collectModelOutput,
} from '../lib/generate/analysis.js'

test('conversation detection asks for a proposal rather than plugin code', () => {
  const prompt = buildDistillAnalysisUser('用户：整理照片\n助手：完成')
  assert.match(prompt, /先判断/)
  assert.match(prompt, /不要生成插件代码/)
  assert.match(prompt, /当前版本/)
  assert.match(prompt, /二进制/)
  assert.match(prompt, /命令/)
  assert.match(prompt, /浏览器自动化/)
  assert.doesNotMatch(prompt, /compute/)
})

test('a suitable detection result becomes a concise proposal', () => {
  const result = normalizeDistillAnalysis({
    suitable: true,
    name: '照片整理',
    description: '按规则整理照片',
    capability: '扫描目录并生成整理方案',
    inputs: ['照片目录', '整理规则'],
    permissions: ['读取文件'],
    riskNotes: [],
  })
  assert.deepEqual(result, {
    suitable: true,
    name: '照片整理',
    description: '按规则整理照片',
    capability: '扫描目录并生成整理方案',
    inputs: ['照片目录', '整理规则'],
    permissions: ['读取文件'],
    riskNotes: [],
  })
})

test('generation uses the approved proposal without resending the conversation', () => {
  const prompt = buildDistillGenerationUser({
    name: '照片整理',
    description: '按规则整理照片',
    capability: '扫描目录并生成整理方案',
    inputs: ['照片目录'],
    permissions: ['读取文件'],
    riskNotes: [],
  })
  assert.match(prompt, /用户已经确认/)
  assert.match(prompt, /照片整理/)
  assert.doesNotMatch(prompt, /会话记录/)
})

test('an unsuitable result keeps a short reason', () => {
  assert.deepEqual(
    normalizeDistillAnalysis({ suitable: false, reason: '只是一次闲聊' }),
    { suitable: false, reason: '只是一次闲聊' },
  )
})

test('detection leaves enough output budget and inherits the selected model effort', () => {
  assert.equal(ANALYSIS_CALL_OPTIONS.reasoningEffort, undefined)
  assert.ok(ANALYSIS_CALL_OPTIONS.maxTokens >= 8192)
})

test('structured detection can recover JSON emitted on the reasoning channel', async () => {
  async function* chunks() {
    yield { type: 'reasoning-delta', text: '{"suitable":' }
    yield { type: 'reasoning-delta', text: 'false,"reason":"闲聊"}' }
    yield { type: 'finish', reason: 'stop' }
  }
  assert.equal(await collectModelOutput(chunks()), '{"suitable":false,"reason":"闲聊"}')
})

test('structured detection accepts adapters that only emit completed blocks', async () => {
  async function* chunks() {
    yield { type: 'block-end', block: { type: 'text', text: '{"suitable":false,"reason":"闲聊"}' } }
    yield { type: 'finish', reason: 'stop' }
  }
  assert.equal(await collectModelOutput(chunks()), '{"suitable":false,"reason":"闲聊"}')
})
