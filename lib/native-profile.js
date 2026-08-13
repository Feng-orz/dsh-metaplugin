import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'

const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/

export function profileLayout(profileDir) {
  const absolute = resolve(profileDir)
  if (basename(dirname(absolute)) !== 'profiles') {
    throw new Error(`invalid DSH profile directory: ${absolute}`)
  }
  return {
    profileDir: absolute,
    profileName: basename(absolute),
    dshHome: dirname(dirname(absolute)),
  }
}

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'))
}

export function spawnCommand(executable, args, options) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(executable, args, options)
    let stdout = ''
    let stderr = ''
    child.stdout?.on('data', (chunk) => { stdout += chunk })
    child.stderr?.on('data', (chunk) => { stderr += chunk })
    child.once('error', reject)
    child.once('close', (code) => resolvePromise({ code: code ?? 1, stdout, stderr }))
  })
}

async function runOfficialCli({ harnessBin, profileDir, action, operand, runner }) {
  const { profileName, dshHome } = profileLayout(profileDir)
  const result = await runner(process.execPath, [
    harnessBin,
    'plugin',
    '--profile',
    profileName,
    action,
    operand,
  ], {
    cwd: dirname(resolve(profileDir)),
    env: { ...process.env, DSH_HOME: dshHome },
    shell: false,
    windowsHide: true,
  })
  if (result.code !== 0) {
    const detail = result.stderr.trim() || result.stdout.trim() || `exit code ${result.code}`
    throw new Error(`official dsh plugin ${action} failed: ${detail}`)
  }
}

function isInstalled(manifest, packageName) {
  return Object.hasOwn(manifest.dependencies ?? {}, packageName)
    && (manifest.dsh?.profile?.bundles ?? []).includes(packageName)
}

export async function inspectNativePackage(packageDir) {
  const absolute = resolve(packageDir)
  const manifest = await readJson(resolve(absolute, 'package.json'))
  if (typeof manifest.name !== 'string' || !PACKAGE_NAME.test(manifest.name)
    || typeof manifest.dsh?.bundle?.patch !== 'string') {
    throw new Error('the selected directory is not a standard DSH bundle package')
  }
  await fs.access(resolve(absolute, manifest.dsh.bundle.patch))
  return { packageDir: absolute, packageName: manifest.name, manifest }
}

export async function installNativePackage({
  harnessBin,
  profileDir,
  packageDir,
  runner = spawnCommand,
}) {
  const inspected = await inspectNativePackage(packageDir)
  await runOfficialCli({
    harnessBin,
    profileDir,
    action: 'add',
    operand: inspected.packageDir,
    runner,
  })
  const profile = await readJson(resolve(profileDir, 'package.json'))
  if (!isInstalled(profile, inspected.packageName)) {
    throw new Error(`official dsh plugin add did not activate bundle ${inspected.packageName}`)
  }
  return inspected
}

export async function removeNativePackage({
  harnessBin,
  profileDir,
  packageName,
  runner = spawnCommand,
}) {
  if (typeof packageName !== 'string' || !PACKAGE_NAME.test(packageName)) {
    throw new Error('invalid plugin package name')
  }
  await runOfficialCli({ harnessBin, profileDir, action: 'remove', operand: packageName, runner })
  const profile = await readJson(resolve(profileDir, 'package.json'))
  if (isInstalled(profile, packageName)) {
    throw new Error(`official dsh plugin remove left bundle active: ${packageName}`)
  }
  return { packageName }
}
