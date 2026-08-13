import test from 'node:test'
import assert from 'node:assert/strict'
import { remoteMethods } from '@deepseek-ai/dsh-typert-protocol'

import { registerRemoteMethods } from '../lib/index.js'

test('all client-facing methods are visible to the official Typert gateway', () => {
  class Probe {
    status() {}
    distill() {}
    generateDistilled() {}
    generate() {}
    discard() {}
    confirm() {}
    addLocal() {}
    confirmLocal() {}
    setEnabled() {}
    uninstall() {}
    confirmAvailable() {}
  }
  const probe = new Probe()
  registerRemoteMethods(probe)
  assert.deepEqual(remoteMethods(probe).map((item) => item.method), [
    'status', 'distill', 'generateDistilled', 'generate', 'discard', 'confirm', 'addLocal',
    'confirmLocal', 'setEnabled', 'uninstall', 'confirmAvailable',
  ])
})
