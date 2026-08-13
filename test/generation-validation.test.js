import test from 'node:test'
import assert from 'node:assert/strict'

import { buildGeneratedPluginValidation } from '../lib/generate/validation.js'

test('generated drafts are structurally loaded without pretending to execute the real task', () => {
  const options = buildGeneratedPluginValidation({
    code: 'export default function plugin() {}',
    toolName: 'demo.tool',
    harnessBin: 'dsh-bin.js',
  })

  assert.equal(options.pluginCode, 'export default function plugin() {}')
  assert.equal(options.toolName, 'demo.tool')
  assert.equal(options.harnessBin, 'dsh-bin.js')
  assert.equal(options.keepOnFailure, false)
  assert.ok(options.timeoutMs > 0)
  assert.equal('behavior' in options, false)
})
