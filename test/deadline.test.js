import test from 'node:test'
import assert from 'node:assert/strict'

import { withDeadline } from '../lib/deadline.js'

test('deadline returns a fast operation result', async () => {
  assert.equal(await withDeadline(async () => 'ok', 100, '检测'), 'ok')
})

test('deadline aborts and rejects a stuck operation', async () => {
  await assert.rejects(
    withDeadline((signal) => new Promise((resolve) => signal.addEventListener('abort', resolve)), 10, '检测'),
    /检测超时/,
  )
})
