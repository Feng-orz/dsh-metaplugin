import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  createNativeBundle,
  generatedPackageName,
  writeNativeBundle,
} from '../lib/native-package.js'

const input = {
  slug: 'file-counter',
  displayName: '文件统计器',
  description: '统计目录中的文件类型',
  callName: 'count_files',
  source: 'ai-generated',
  permissions: ['读取文件'],
  riskNotes: [],
  untested: true,
  enabled: true,
  code: 'export function apply() {}\n',
}

test('generated packages use a deterministic valid npm package name', () => {
  assert.equal(generatedPackageName('file-counter'), 'dsh-metaplugin-generated-file-counter')
  assert.throws(() => generatedPackageName('../escape'), /slug/)
  assert.throws(() => generatedPackageName('UPPER'), /slug/)
})

test('createNativeBundle produces a standard DSH bundle and no custom manifest', () => {
  const bundle = createNativeBundle(input)
  const manifest = JSON.parse(bundle.files['package.json'])

  assert.equal(manifest.name, 'dsh-metaplugin-generated-file-counter')
  assert.equal(manifest.type, 'module')
  assert.equal(manifest.main, './lib/index.js')
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.deepEqual(manifest.dsh.metaplugin, {
    displayName: '文件统计器',
    description: '统计目录中的文件类型',
    callName: 'count_files',
    source: 'ai-generated',
    untested: true,
    permissions: ['读取文件'],
    riskNotes: [],
  })
  assert.match(bundle.files['cordis.patch.yml'], /id: dsh-metaplugin-generated-file-counter/)
  assert.match(bundle.files['cordis.patch.yml'], /name: 'dsh-metaplugin-generated-file-counter'/)
  assert.equal(bundle.files['lib/index.js'], input.code)
  assert.equal('manifest.json' in bundle.files, false)
})

test('disabled generated bundles persist disabled state in their own bundle patch', () => {
  const bundle = createNativeBundle({ ...input, enabled: false })
  assert.match(bundle.files['cordis.patch.yml'], /disabled: true/)
})

test('writeNativeBundle atomically creates the complete package directory', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-native-package-test-'))
  const target = join(root, 'file-counter')
  try {
    const bundle = createNativeBundle(input)
    await writeNativeBundle(target, bundle)

    assert.deepEqual((await readdir(target)).sort(), ['cordis.patch.yml', 'lib', 'package.json'])
    assert.equal(await readFile(join(target, 'lib', 'index.js'), 'utf8'), input.code)
    await assert.rejects(() => writeNativeBundle(target, bundle), /already exists/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
