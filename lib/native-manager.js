import { promises as fs } from 'node:fs'
import { join } from 'node:path'

import { createNativeBundle, updateNativeBundleState, writeNativeBundle } from './native-package.js'
import { installNativePackage, profileLayout, removeNativePackage } from './native-profile.js'

const GENERATED_PREFIX = 'dsh-metaplugin-generated-'

function sanitizeSlug(name) {
  const slug = String(name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return slug || 'plugin'
}

async function exists(path) {
  try { await fs.access(path); return true } catch (error) {
    if (error.code === 'ENOENT') return false
    throw error
  }
}

export class NativePluginManager {
  constructor({ profileDir, harnessBin, loader, install = installNativePackage, removeNative = removeNativePackage }) {
    this.profileDir = profileDir
    this.harnessBin = harnessBin
    this.loader = loader
    this.installNative = install
    this.removeNative = removeNative
    this.packagesRoot = join(profileLayout(profileDir).dshHome, 'metaplugin', 'packages')
  }

  async uniqueSlug(name) {
    const base = sanitizeSlug(name)
    let value = base
    let sequence = 2
    while (await exists(join(this.packagesRoot, GENERATED_PREFIX + value))) {
      value = `${base}-${sequence}`
      sequence += 1
    }
    return value
  }

  findEntry(packageName) {
    return [...this.loader.entries()].find((entry) =>
      entry.options?.id === packageName || entry.options?.name === packageName)
  }

  loaderState(packageName) {
    const entry = this.findEntry(packageName)
    if (entry === undefined) return { present: false, enabled: false, active: false }
    return {
      present: true,
      enabled: !entry.disabled,
      active: !entry.disabled && entry.fiber?.state === 2,
    }
  }

  async installedBundleNames() {
    const profile = JSON.parse(await fs.readFile(join(this.profileDir, 'package.json'), 'utf8'))
    const dependencies = new Set(Object.keys(profile.dependencies ?? {}))
    return (profile.dsh?.profile?.bundles ?? []).filter((name) => dependencies.has(name))
  }

  async status() {
    await fs.mkdir(this.packagesRoot, { recursive: true })
    const installed = new Set(await this.installedBundleNames())
    const directories = await fs.readdir(this.packagesRoot, { withFileTypes: true })
    const managed = []
    for (const directory of directories) {
      if (!directory.isDirectory()) continue
      try {
        const packageDir = join(this.packagesRoot, directory.name)
        const manifest = JSON.parse(await fs.readFile(join(packageDir, 'package.json'), 'utf8'))
        const meta = manifest.dsh?.metaplugin
        if (meta === undefined || !installed.has(manifest.name)) continue
        const patch = await fs.readFile(join(packageDir, 'cordis.patch.yml'), 'utf8')
        managed.push({
          entryId: manifest.name,
          slug: directory.name,
          name: meta.displayName,
          description: meta.description,
          callName: meta.callName ?? null,
          source: meta.source,
          enabled: !/\n\s*disabled:\s*true(?:\s|$)/.test(patch),
          untested: meta.untested !== false,
          permissions: meta.permissions ?? [],
          riskNotes: meta.riskNotes ?? [],
          installedAt: meta.installedAt ?? null,
          loader: this.loaderState(manifest.name),
        })
      } catch {
        // A broken source package is never presented as manageable.
      }
    }
    return { ok: true, managed }
  }

  async installGenerated(record, requestedName) {
    const displayName = typeof requestedName === 'string' && requestedName.trim() !== ''
      ? requestedName.trim()
      : record.name
    const slug = await this.uniqueSlug(displayName)
    const bundle = createNativeBundle({
      slug,
      displayName,
      description: record.description,
      callName: record.callName,
      source: record.source,
      permissions: record.permissions,
      riskNotes: record.riskNotes,
      untested: true,
      enabled: true,
      code: record.code,
    })
    bundle.metadata.installedAt = new Date().toISOString()
    const manifest = JSON.parse(bundle.files['package.json'])
    manifest.dsh.metaplugin.installedAt = bundle.metadata.installedAt
    bundle.files['package.json'] = JSON.stringify(manifest, null, 2) + '\n'
    const packageDir = join(this.packagesRoot, bundle.packageName)
    await writeNativeBundle(packageDir, bundle)
    let installed = false
    try {
      await this.installNative({ harnessBin: this.harnessBin, profileDir: this.profileDir, packageDir })
      installed = true
      if (this.findEntry(bundle.packageName) === undefined) {
        await this.loader.create({ id: bundle.entryId, name: bundle.packageName })
      }
      return { entryId: bundle.entryId, slug }
    } catch (error) {
      if (installed) {
        await this.removeNative({
          harnessBin: this.harnessBin,
          profileDir: this.profileDir,
          packageName: bundle.packageName,
        }).catch(() => {})
      }
      await fs.rm(packageDir, { recursive: true, force: true })
      throw error
    }
  }

  async packageDirFor(entryId) {
    if (typeof entryId !== 'string' || entryId === '') throw new Error('invalid plugin entry id')
    const directories = await fs.readdir(this.packagesRoot, { withFileTypes: true })
    for (const directory of directories) {
      if (!directory.isDirectory()) continue
      const dir = join(this.packagesRoot, directory.name)
      try {
        const manifest = JSON.parse(await fs.readFile(join(dir, 'package.json'), 'utf8'))
        if (manifest.name === entryId && manifest.dsh?.metaplugin !== undefined) return dir
      } catch {
        // keep looking
      }
    }
    throw new Error(`plugin package not found: ${entryId}`)
  }

  async installLocal(record, requestedName) {
    const installed = new Set(await this.installedBundleNames())
    if (installed.has(record.packageName)) throw new Error(`该原生插件已经安装：${record.packageName}`)
    const displayName = typeof requestedName === 'string' && requestedName.trim() !== ''
      ? requestedName.trim()
      : record.name
    const directoryName = `local-${sanitizeSlug(record.packageName)}`
    const packageDir = join(this.packagesRoot, directoryName)
    if (await exists(packageDir)) throw new Error(`本地插件副本已经存在：${record.packageName}`)
    await fs.mkdir(this.packagesRoot, { recursive: true })
    try {
      await fs.cp(record.originPath, packageDir, {
        recursive: true,
        filter: (source) => !/(?:^|[\\/])(?:node_modules|\.git)(?:[\\/]|$)/.test(source),
      })
      const manifestPath = join(packageDir, 'package.json')
      const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
      manifest.dsh = {
        ...manifest.dsh,
        metaplugin: {
          displayName,
          description: record.description,
          callName: record.callName ?? null,
          source: 'local',
          untested: true,
          permissions: record.permissions ?? [],
          riskNotes: record.riskNotes ?? [],
          installedAt: new Date().toISOString(),
        },
      }
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8')
      await this.installNative({ harnessBin: this.harnessBin, profileDir: this.profileDir, packageDir })
      if (this.findEntry(record.packageName) === undefined) {
        await this.loader.create({ id: record.packageName, name: record.packageName })
      }
      return { entryId: record.packageName, slug: directoryName }
    } catch (error) {
      if ((await this.installedBundleNames()).includes(record.packageName)) {
        await this.removeNative({
          harnessBin: this.harnessBin,
          profileDir: this.profileDir,
          packageName: record.packageName,
        }).catch(() => {})
      }
      await fs.rm(packageDir, { recursive: true, force: true })
      throw error
    }
  }

  async confirmAvailable(entryId) {
    await updateNativeBundleState(await this.packageDirFor(entryId), { untested: false })
    return { entryId, untested: false }
  }

  async setEnabled(entryId, enabled) {
    const packageDir = await this.packageDirFor(entryId)
    const entry = this.findEntry(entryId)
    if (entry === undefined) throw new Error(`Loader entry not found: ${entryId}`)
    await updateNativeBundleState(packageDir, { enabled: enabled !== false })
    try {
      await this.loader.update(entry.id, { disabled: enabled === false })
    } catch (error) {
      await updateNativeBundleState(packageDir, { enabled: enabled === false }).catch(() => {})
      throw error
    }
    return { entryId, enabled: enabled !== false }
  }

  async remove(entryId) {
    const packageDir = await this.packageDirFor(entryId)
    const entry = this.findEntry(entryId)
    await this.removeNative({
      harnessBin: this.harnessBin,
      profileDir: this.profileDir,
      packageName: entryId,
    })
    try {
      if (entry !== undefined) await this.loader.remove(entry.id)
    } catch (error) {
      await this.installNative({ harnessBin: this.harnessBin, profileDir: this.profileDir, packageDir }).catch(() => {})
      throw error
    }
    await fs.rm(packageDir, { recursive: true, force: true })
    return { removed: true, entryId }
  }
}
