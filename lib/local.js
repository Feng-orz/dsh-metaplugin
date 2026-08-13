import { promises as fs } from 'node:fs'
import { basename, join, relative, resolve } from 'node:path'
import { runIsolatedLoadTest } from './isolated/run.js'

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export async function inspectLocalBundleStructure(path) {
  const dir = resolve(String(path))
  let manifest
  try {
    manifest = JSON.parse(await fs.readFile(join(dir, 'package.json'), 'utf8'))
  } catch {
    throw new Error('请选择一个原生 DSH bundle 目录（必须包含 package.json）')
  }
  if (typeof manifest.name !== 'string' || typeof manifest.main !== 'string'
    || typeof manifest.dsh?.bundle?.patch !== 'string') {
    throw new Error('该目录不是原生 DSH bundle：缺少 name、main 或 dsh.bundle.patch')
  }
  const entry = resolve(dir, manifest.main)
  const patchPath = resolve(dir, manifest.dsh.bundle.patch)
  await fs.access(entry)
  const patch = await fs.readFile(patchPath, 'utf8')
  const packageName = escapeRegExp(manifest.name)
  const idMatches = new RegExp(`\\bid:\\s*['\"]?${packageName}['\"]?(?:\\s|$)`).test(patch)
  const nameMatches = new RegExp(`\\bname:\\s*['\"]${packageName}['\"](?:\\s|$)`).test(patch)
  if (!idMatches || !nameMatches) {
    throw new Error('当前版本只添加“包名即条目名”的原生单入口 DSH bundle')
  }
  return { dir, packageName: manifest.name, manifest, entry, entryFile: relative(dir, entry).replace(/\\/g, '/'), patchPath }
}

export async function inspectLocalPlugin(ctx, path, harnessBin) {
  const value = await inspectLocalBundleStructure(path)
  const code = await fs.readFile(value.entry, 'utf8')
  const callNameMatch = /name:\s*['"]([a-z][a-z0-9_]{0,63})['"]/.exec(code)
  const load = await runIsolatedLoadTest({
    pluginDir: value.dir,
    entryFile: value.entry,
    toolName: null,
    harnessBin,
    timeoutMs: 90000,
    keepOnFailure: false,
  })
  if (!load.ok) throw new Error(`该原生插件未通过隔离加载：${load.report?.error ?? '插件未激活'}`)
  return {
    originPath: value.dir,
    packageName: value.packageName,
    name: value.manifest.dsh?.metaplugin?.displayName ?? value.manifest.name ?? basename(value.dir),
    description: value.manifest.description ?? '本地原生 DSH 插件',
    callName: callNameMatch?.[1] ?? null,
    permissions: [],
    riskNotes: ['本地代码会以 Harness 插件权限运行'],
    warnings: ['已确认它是标准原生 DSH bundle；不会包装成另一套插件格式'],
  }
}
