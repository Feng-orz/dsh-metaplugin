import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { inspectLocalBundleStructure } from '../lib/local.js'

async function makeBundle(overrides = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'metaplugin-local-native-'))
  await mkdir(join(dir, 'lib'), { recursive: true })
  const manifest = {
    name: 'dsh-demo-native',
    type: 'module',
    main: './lib/index.js',
    dsh: { bundle: { patch: './cordis.patch.yml' } },
    ...overrides,
  }
  await writeFile(join(dir, 'package.json'), JSON.stringify(manifest))
  await writeFile(join(dir, 'lib', 'index.js'), 'export function apply() {}\n')
  await writeFile(join(dir, 'cordis.patch.yml'), "- insert:\n    - id: dsh-demo-native\n      name: 'dsh-demo-native'\n")
  return dir
}

test('local add accepts a standard single-entry native DSH bundle', async () => {
  const dir = await makeBundle()
  try {
    const result = await inspectLocalBundleStructure(dir)
    assert.equal(result.packageName, 'dsh-demo-native')
    assert.equal(result.entryFile, 'lib/index.js')
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('local add rejects loose plugin.js projects and bundle-less packages', async () => {
  const loose = await mkdtemp(join(tmpdir(), 'metaplugin-local-loose-'))
  try {
    await writeFile(join(loose, 'plugin.js'), 'export function apply() {}\n')
    await assert.rejects(() => inspectLocalBundleStructure(loose), /原生 DSH bundle/)
  } finally { await rm(loose, { recursive: true, force: true }) }
})

test('local add rejects bundles whose patch does not mount their package entry', async () => {
  const dir = await makeBundle()
  try {
    await writeFile(join(dir, 'cordis.patch.yml'), "- insert:\n    - id: another\n      name: 'another'\n")
    await assert.rejects(() => inspectLocalBundleStructure(dir), /单入口/)
  } finally { await rm(dir, { recursive: true, force: true }) }
})
