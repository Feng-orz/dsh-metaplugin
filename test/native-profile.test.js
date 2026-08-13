import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import {
  installNativePackage,
  profileLayout,
  removeNativePackage,
} from '../lib/native-profile.js'

async function fixture() {
  const home = await mkdtemp(join(tmpdir(), 'dsh-native-profile-'))
  const profileDir = join(home, 'profiles', 'web')
  const packageDir = join(home, 'generated', 'demo')
  await mkdir(packageDir, { recursive: true })
  await writeFile(join(packageDir, 'package.json'), JSON.stringify({
    name: 'dsh-metaplugin-generated-demo',
    dsh: { bundle: { patch: './cordis.patch.yml' } },
  }))
  await writeFile(join(packageDir, 'cordis.patch.yml'), '[]\n')
  await mkdir(profileDir, { recursive: true })
  await writeFile(join(profileDir, 'package.json'), JSON.stringify({
    dependencies: {},
    dsh: { profile: { bundles: [] } },
  }))
  return { home, profileDir, packageDir }
}

test('profileLayout derives the active profile and DSH home', () => {
  const value = profileLayout(resolve('C:/Users/test/.dsh/profiles/web'))
  assert.equal(value.profileName, 'web')
  assert.equal(value.dshHome, resolve('C:/Users/test/.dsh'))
})

test('installNativePackage delegates to official dsh plugin add and verifies reconciliation', async () => {
  const f = await fixture()
  const calls = []
  try {
    const runner = async (executable, args, options) => {
      calls.push({ executable, args, options })
      const manifest = JSON.parse(await readFile(join(f.profileDir, 'package.json'), 'utf8'))
      manifest.dependencies['dsh-metaplugin-generated-demo'] = `file:${f.packageDir}`
      manifest.dsh.profile.bundles.push('dsh-metaplugin-generated-demo')
      await writeFile(join(f.profileDir, 'package.json'), JSON.stringify(manifest))
      return { code: 0, stdout: '', stderr: '' }
    }
    const result = await installNativePackage({
      harnessBin: 'C:/Harness/bin.js',
      profileDir: f.profileDir,
      packageDir: f.packageDir,
      runner,
    })
    assert.equal(result.packageName, 'dsh-metaplugin-generated-demo')
    assert.deepEqual(calls[0].args, ['C:/Harness/bin.js', 'plugin', '--profile', 'web', 'add', f.packageDir])
    assert.equal(calls[0].options.env.DSH_HOME, f.home)
    assert.equal(calls[0].options.shell, false)
  } finally {
    await rm(f.home, { recursive: true, force: true })
  }
})

test('installNativePackage rejects a package that is not a DSH bundle', async () => {
  const f = await fixture()
  try {
    await writeFile(join(f.packageDir, 'package.json'), JSON.stringify({ name: 'plain-package' }))
    await assert.rejects(() => installNativePackage({
      harnessBin: 'bin.js', profileDir: f.profileDir, packageDir: f.packageDir,
      runner: async () => ({ code: 0, stdout: '', stderr: '' }),
    }), /standard DSH bundle/)
  } finally {
    await rm(f.home, { recursive: true, force: true })
  }
})

test('removeNativePackage delegates to official dsh plugin remove and verifies removal', async () => {
  const f = await fixture()
  try {
    const manifestPath = join(f.profileDir, 'package.json')
    await writeFile(manifestPath, JSON.stringify({
      dependencies: { 'dsh-metaplugin-generated-demo': `file:${f.packageDir}` },
      dsh: { profile: { bundles: ['dsh-metaplugin-generated-demo'] } },
    }))
    const calls = []
    await removeNativePackage({
      harnessBin: 'bin.js', profileDir: f.profileDir,
      packageName: 'dsh-metaplugin-generated-demo',
      runner: async (executable, args, options) => {
        calls.push({ executable, args, options })
        await writeFile(manifestPath, JSON.stringify({ dependencies: {}, dsh: { profile: { bundles: [] } } }))
        return { code: 0, stdout: '', stderr: '' }
      },
    })
    assert.deepEqual(calls[0].args, ['bin.js', 'plugin', '--profile', 'web', 'remove', 'dsh-metaplugin-generated-demo'])
  } finally {
    await rm(f.home, { recursive: true, force: true })
  }
})

test('official CLI failure is reported without claiming installation', async () => {
  const f = await fixture()
  try {
    await assert.rejects(() => installNativePackage({
      harnessBin: 'bin.js', profileDir: f.profileDir, packageDir: f.packageDir,
      runner: async () => ({ code: 1, stdout: '', stderr: 'pnpm failed' }),
    }), /pnpm failed/)
  } finally {
    await rm(f.home, { recursive: true, force: true })
  }
})
