import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createNativeBundle, writeNativeBundle } from '../lib/native-package.js'

const harnessBin = resolve(process.argv[2] || '')
if (!process.argv[2]) throw new Error('usage: node scripts/native-lifecycle.mjs <dsh-bin.js>')

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dshHome = await mkdtemp(join(tmpdir(), 'dsh-metaplugin-native-e2e-'))
const repoLink = join(dshHome, 'metaplugin-source')
const env = { ...process.env, DSH_HOME: dshHome }

function run(args) {
  const result = spawnSync(process.execPath, [harnessBin, ...args], {
    env,
    cwd: repoRoot,
    encoding: 'utf8',
    windowsHide: true,
    shell: false,
    timeout: 180000,
  })
  if (result.status !== 0) {
    throw new Error(`dsh ${args.join(' ')} failed\n${result.stdout}\n${result.stderr}`)
  }
  return result.stdout
}

try {
  // The rc.6 CLI forwards local specs through pnpm without preserving spaces.
  // A junction keeps this lifecycle probe faithful without depending on cwd.
  await symlink(repoRoot, repoLink, 'junction')
  run(['plugin', '--profile', 'web', 'add', repoLink])
  let profile = JSON.parse(await readFile(join(dshHome, 'profiles', 'web', 'package.json'), 'utf8'))
  if (!profile.dsh.profile.bundles.includes('dsh-metaplugin')) throw new Error('Metaplugin was not reconciled as a native bundle')

  const generated = createNativeBundle({
    slug: 'native-probe',
    displayName: 'Native Probe',
    description: 'Native lifecycle probe',
    callName: null,
    source: 'test',
    code: 'export function apply() {}\n',
  })
  const generatedDir = join(dshHome, 'metaplugin', 'packages', generated.packageName)
  await writeNativeBundle(generatedDir, generated)
  run(['plugin', '--profile', 'web', 'add', generatedDir])

  profile = JSON.parse(await readFile(join(dshHome, 'profiles', 'web', 'package.json'), 'utf8'))
  if (!profile.dsh.profile.bundles.includes(generated.packageName)) throw new Error('Generated package was not reconciled as a native bundle')
  const dump = run(['--profile', 'web', '--dump-config'])
  if (!dump.includes('dsh-metaplugin-generated-native-probe')) throw new Error('Generated native entry is absent from composed restart config')

  run(['plugin', '--profile', 'web', 'remove', generated.packageName])
  const afterRemove = run(['--profile', 'web', '--dump-config'])
  if (afterRemove.includes('dsh-metaplugin-generated-native-probe')) throw new Error('Removed native entry remains in composed config')

  process.stdout.write(JSON.stringify({
    ok: true,
    dshHome,
    metapluginBundle: true,
    generatedBundle: true,
    restartComposition: true,
    nativeRemoval: true,
  }, null, 2) + '\n')
} finally {
  await rm(dshHome, { recursive: true, force: true })
}
