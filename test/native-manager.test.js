import test from 'node:test'
import assert from 'node:assert/strict'
import { access, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { NativePluginManager } from '../lib/native-manager.js'

async function setup() {
  const home = await mkdtemp(join(tmpdir(), 'dsh-native-manager-'))
  const profileDir = join(home, 'profiles', 'web')
  await mkdir(profileDir, { recursive: true })
  const manifestPath = join(profileDir, 'package.json')
  await writeFile(manifestPath, JSON.stringify({ dependencies: {}, dsh: { profile: { bundles: [] } } }))
  const entries = []
  const loader = {
    entries: () => entries,
    create: async (options) => {
      entries.push({ id: options.id, options, disabled: false, fiber: { state: 2 } })
      return options.id
    },
    update: async (id, options) => {
      const entry = entries.find((item) => item.id === id)
      entry.options = { ...entry.options, ...options }
      entry.disabled = options.disabled === true
      entry.fiber = entry.disabled ? undefined : { state: 2 }
    },
    remove: async (id) => entries.splice(entries.findIndex((item) => item.id === id), 1),
  }
  const install = async ({ packageDir }) => {
    const pkg = JSON.parse(await readFile(join(packageDir, 'package.json'), 'utf8'))
    const profile = JSON.parse(await readFile(manifestPath, 'utf8'))
    profile.dependencies[pkg.name] = `file:${packageDir}`
    profile.dsh.profile.bundles.push(pkg.name)
    await writeFile(manifestPath, JSON.stringify(profile))
    return { packageName: pkg.name, packageDir }
  }
  const removeNative = async ({ packageName }) => {
    const profile = JSON.parse(await readFile(manifestPath, 'utf8'))
    delete profile.dependencies[packageName]
    profile.dsh.profile.bundles = profile.dsh.profile.bundles.filter((name) => name !== packageName)
    await writeFile(manifestPath, JSON.stringify(profile))
  }
  return {
    home,
    manager: new NativePluginManager({ profileDir, harnessBin: 'bin.js', loader, install, removeNative }),
    entries,
  }
}

const record = {
  name: '文件统计器', description: '统计文件', callName: 'count_files',
  source: 'ai-generated', permissions: ['读取文件'], riskNotes: [],
  code: 'export function apply() {}\n',
}

test('generated plugin becomes a native package, official profile bundle, and Loader entry', async () => {
  const f = await setup()
  try {
    const installed = await f.manager.installGenerated(record, '文件统计器')
    assert.equal(installed.entryId, 'dsh-metaplugin-generated-plugin')
    const status = await f.manager.status()
    assert.equal(status.managed.length, 1)
    assert.equal(status.managed[0].name, '文件统计器')
    assert.equal(status.managed[0].loader.active, true)
    const pkg = JSON.parse(await readFile(join(f.home, 'metaplugin', 'packages', installed.entryId, 'package.json'), 'utf8'))
    assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
    await assert.rejects(() => access(join(f.home, 'metaplugin', 'packages', installed.entryId, 'manifest.json')))
  } finally { await rm(f.home, { recursive: true, force: true }) }
})

test('confirmation and enablement update native package metadata and Loader truth', async () => {
  const f = await setup()
  try {
    const { entryId } = await f.manager.installGenerated(record, '文件统计器')
    await f.manager.confirmAvailable(entryId)
    await f.manager.setEnabled(entryId, false)
    const status = await f.manager.status()
    assert.equal(status.managed[0].untested, false)
    assert.equal(status.managed[0].enabled, false)
    assert.equal(status.managed[0].loader.enabled, false)
    assert.match(await readFile(join(f.home, 'metaplugin', 'packages', entryId, 'cordis.patch.yml'), 'utf8'), /disabled: true/)
  } finally { await rm(f.home, { recursive: true, force: true }) }
})

test('remove uses native uninstall, removes Loader entry, then removes generated source', async () => {
  const f = await setup()
  try {
    const { entryId } = await f.manager.installGenerated(record, '文件统计器')
    await f.manager.remove(entryId)
    assert.equal((await f.manager.status()).managed.length, 0)
    assert.equal(f.entries.length, 0)
    await assert.rejects(() => access(join(f.home, 'metaplugin', 'packages', entryId)))
  } finally { await rm(f.home, { recursive: true, force: true }) }
})
