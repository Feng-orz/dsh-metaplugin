import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../src/client-main.js', import.meta.url), 'utf8')

test('conversation action is labelled as distill, never entity', () => {
  assert.match(source, /distillButton: '提炼'/)
  assert.doesNotMatch(source, /entityButton: '实体'/)
  assert.doesNotMatch(source, /提炼当前对话为实体/)
})

test('conversation distillation shows analysis before generation', () => {
  assert.match(source, /kind: 'analysis'/)
  assert.match(source, /generateDistilled/)
  assert.match(source, /继续生成/)
  assert.match(source, /unsuitableTitle: '当前版本暂不支持'/)
})
