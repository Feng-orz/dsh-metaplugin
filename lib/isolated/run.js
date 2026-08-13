/**
 * Hermetic load test: boots a fresh DeepSeek Harness in a throwaway DSH_HOME
 * with exactly two entries — the generated plugin and the trusted validator —
 * and lets the validator report whether the plugin activated, registered its
 * tool, and cleaned up on removal. The host process that runs the Metaplugin
 * is never touched; no real DSH_HOME data is read or written.
 */
import { spawn } from 'node:child_process'
import { cp, mkdir, mkdtemp, open, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pathToFileURL } from 'node:url'

const VALIDATOR_SOURCE = join(dirname(fileURLToPath(import.meta.url)), 'validator-plugin.js')

const PORT_BASE = 32100
const POLL_MS = 500

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * @param options.pluginCode - generated plugin source written into the temp home.
 * @param options.pluginDir - instead of pluginCode: an existing plugin directory
 *   copied wholesale under the temp profiles tree (so its relative and
 *   @deepseek-ai/* imports resolve exactly as after a real install); options.entryFile
 *   names the entry file inside it.
 * @param options.entryFile - entry file relative to pluginDir (pluginDir mode).
 * @param options.toolName - the tool the plugin must register, or null to only
 *   require activation.
 * @param options.behavior - real tool execution: { kind: 'execute'|'success'|'reject',
 *   sampleArgs, expectNoWrite }.
 * @param options.harnessBin - absolute path of the running harness's bin.js.
 * @param options.timeoutMs - overall test budget (boot plus validation).
 * @param options.keepOnFailure - keep the temp home for inspection on failure.
 * @returns { ok, report, tempHome }
 */
export async function runIsolatedLoadTest(options) {
  const { pluginCode, pluginDir, entryFile, toolName, harnessBin, behavior, timeoutMs = 90000, keepOnFailure = false } = options
  const tempHome = await mkdtemp(join(tmpdir(), 'dsh-metaplugin-load-'))
  const validatorDir = join(tempHome, 'validator')
  const profileDir = join(tempHome, 'profiles', 'web')
  const reportPath = join(tempHome, 'report.json')

  let pluginEntryFile
  if (pluginDir !== undefined) {
    const target = join(tempHome, 'profiles', 'local-test', 'plugin')
    await mkdir(dirname(target), { recursive: true })
    await cp(pluginDir, target, { recursive: true })
    const relativeEntry = relative(pluginDir, entryFile)
    pluginEntryFile = join(target, relativeEntry)
  } else {
    const pluginTargetDir = join(tempHome, 'plugin')
    await mkdir(pluginTargetDir, { recursive: true })
    await writeFile(join(pluginTargetDir, 'plugin.js'), pluginCode, 'utf8')
    pluginEntryFile = join(pluginTargetDir, 'plugin.js')
  }

  await mkdir(validatorDir, { recursive: true })
  await mkdir(profileDir, { recursive: true })
  await writeFile(join(validatorDir, 'validator.js'), await readFile(VALIDATOR_SOURCE, 'utf8'), 'utf8')

  const behaviorLines = []
  if (behavior !== undefined) {
    behaviorLines.push('        behavior:')
    behaviorLines.push(`          kind: ${behavior.kind ?? 'execute'}`)
    if (behavior.sampleArgs !== undefined) {
      behaviorLines.push('          sampleArgs:')
      for (const [key, value] of Object.entries(behavior.sampleArgs)) {
        behaviorLines.push(`            ${key}: ${JSON.stringify(value)}`)
      }
    }
    if (typeof behavior.expectNoWrite === 'string') {
      behaviorLines.push(`          expectNoWrite: '${behavior.expectNoWrite.replace(/\\/g, '/')}'`)
    }
  }

  const patch = [
    '# isolated metaplugin load test',
    '- insert:',
    '    - id: metaplugin-test-target',
    `      name: '${pathToFileURL(pluginEntryFile).href}'`,
    '    - id: metaplugin-test-validator',
    `      name: '${pathToFileURL(join(validatorDir, 'validator.js')).href}'`,
    '      config:',
    '        entryId: metaplugin-test-target',
    `        toolName: '${toolName ?? ''}'`,
    '        expect: active',
    ...behaviorLines,
    `        reportPath: '${reportPath.replace(/\\/g, '/')}'`,
    `        patchPath: '${join(profileDir, 'cordis.patch.yml').replace(/\\/g, '/')}'`,
    `        patchWithoutTargetPath: '${join(tempHome, 'patch-without-target.yml').replace(/\\/g, '/')}'`,
    `        timeoutMs: ${Math.min(timeoutMs - 15000, 45000)}`,
    '',
  ].join('\n')
  const patchWithoutTarget = [
    '# isolated metaplugin load test (target removed)',
    '- insert:',
    '    - id: metaplugin-test-validator',
    `      name: '${pathToFileURL(join(validatorDir, 'validator.js')).href}'`,
    '      config:',
    '        entryId: metaplugin-test-target',
    `        toolName: '${toolName ?? ''}'`,
    '        expect: absent',
    ...behaviorLines,
    `        reportPath: '${reportPath.replace(/\\/g, '/')}'`,
    `        patchPath: '${join(profileDir, 'cordis.patch.yml').replace(/\\/g, '/')}'`,
    `        patchWithoutTargetPath: '${join(tempHome, 'patch-without-target.yml').replace(/\\/g, '/')}'`,
    `        timeoutMs: ${Math.min(timeoutMs - 15000, 45000)}`,
    '',
  ].join('\n')
  await writeFile(join(profileDir, 'cordis.patch.yml'), patch, 'utf8')
  await writeFile(join(tempHome, 'patch-without-target.yml'), patchWithoutTarget, 'utf8')

  const port = PORT_BASE + (Date.now() % 400)
  const logPath = join(tempHome, 'boot.log')
  const logFd = await open(logPath, 'w')
  const child = spawn(process.execPath, [harnessBin, '--profile', 'web', '--port', String(port)], {
    env: { ...process.env, DSH_HOME: tempHome },
    stdio: ['ignore', logFd, logFd],
  })

  const deadline = Date.now() + timeoutMs
  let report = null
  try {
    while (Date.now() < deadline) {
      try {
        const raw = await readFile(reportPath, 'utf8')
        report = JSON.parse(raw)
        break
      } catch {
        await sleep(POLL_MS)
      }
    }
  } finally {
    try {
      child.kill()
    } catch {
      // already exited
    }
    await logFd.close()
  }

  if (report === null) {
    let logTail = ''
    try {
      const log = await readFile(logPath, 'utf8')
      logTail = log.slice(-4000)
    } catch {
      // no log available
    }
    if (!keepOnFailure) await rm(tempHome, { recursive: true, force: true })
    return { ok: false, report: { timeout: true, logTail }, tempHome: keepOnFailure ? tempHome : null }
  }
  if (!keepOnFailure || report.ok === true) {
    await rm(tempHome, { recursive: true, force: true })
    return { ok: report.ok === true, report, tempHome: null }
  }
  return { ok: false, report, tempHome }
}
